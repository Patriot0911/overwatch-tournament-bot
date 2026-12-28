import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type {
  ButtonInteraction,
  Message,
  ModalMessageModalSubmitInteraction,
} from 'discord.js';
import { BalanceListSessionStore } from './balance-list-session.store';
import { BalancerWorkerService } from './balancer-worker.service';
import type { AnalysisState } from './interfaces/analysis-state.interface';
import { buildPublicMessage } from './views/balance-list.view';

const EDIT_INTERVAL_MS = 4_000;
// Several changes in a row start only one thread.
const ANALYSIS_DELAY_MS = 250;

interface TrackedList {
  message: Pick<Message, 'id' | 'edit'>;
  analysis: AnalysisState;
  /** Resolves when the current analysis ends, or is replaced by a newer one. */
  settled: Promise<void>;
  cancelAnalysis: () => void;
  nextEditAt: number;
  editTimer?: NodeJS.Timeout;
  lastEdit: Promise<void>;
}

/**
 * Keeps the public message of every session up to date. Analyses the list in
 * the background after each change, and edits the message at most once every
 * EDIT_INTERVAL_MS: later changes wait and go out together.
 */
@Injectable()
export class PublicListService implements OnModuleDestroy {
  private readonly logger = new Logger(PublicListService.name);
  private readonly lists = new Map<string, TrackedList>();

  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly worker: BalancerWorkerService,
  ) {}

  onModuleDestroy(): void {
    for (const list of this.lists.values()) this.stop(list);
  }

  /** Call once the message is posted and its session is in the store. */
  track(message: Pick<Message, 'id' | 'edit'>): void {
    const list: TrackedList = {
      message,
      analysis: { status: 'pending' },
      settled: Promise.resolve(),
      cancelAnalysis: () => {},
      nextEditAt: Date.now() + EDIT_INTERVAL_MS,
      lastEdit: Promise.resolve(),
    };
    this.lists.set(message.id, list);
    this.restartAnalysis(list);
  }

  /** The players or the composition changed. */
  changed(messageId: string): void {
    const list = this.find(messageId);
    if (!list) return;
    this.restartAnalysis(list);
    this.scheduleEdit(list);
  }

  /** Something else that is shown changed. */
  refresh(messageId: string): void {
    const list = this.find(messageId);
    if (list) this.scheduleEdit(list);
  }

  /** Same as `changed`, for a change made from the public message itself. */
  async acknowledgeChange(
    interaction: ButtonInteraction | ModalMessageModalSubmitInteraction,
  ): Promise<void> {
    const list = this.find(interaction.message.id);
    if (!list) {
      await interaction.deferUpdate();
      return;
    }

    this.restartAnalysis(list);
    const message = this.render(list.message.id);
    if (message && !list.editTimer && Date.now() >= list.nextEditAt) {
      list.nextEditAt = Date.now() + EDIT_INTERVAL_MS;
      await interaction.update(message);
      return;
    }
    this.scheduleEdit(list);
    await interaction.deferUpdate();
  }

  getAnalysis(messageId: string): AnalysisState {
    return this.find(messageId)?.analysis ?? { status: 'pending' };
  }

  /** Waits for the current analysis, but no longer than `timeoutMs`. */
  async waitForAnalysis(
    messageId: string,
    timeoutMs: number,
  ): Promise<AnalysisState> {
    const list = this.find(messageId);
    if (list?.analysis.status === 'pending') {
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([
        list.settled,
        new Promise((resolve) => (timer = setTimeout(resolve, timeoutMs))),
      ]);
      clearTimeout(timer);
    }
    return this.getAnalysis(messageId);
  }

  /** The public message as it should look now. */
  render(messageId: string) {
    const players = this.sessionStore.get(messageId);
    if (!players) return undefined;

    return buildPublicMessage(
      players,
      this.sessionStore.getSettings(messageId),
      {
        analysis: this.getAnalysis(messageId),
        priorities: this.sessionStore.getPriorities(messageId),
      },
    );
  }

  /** Stops updating the message and leaves `finalMessage` in its place. */
  async close(
    sessionId: string,
    finalMessage: Parameters<Message['edit']>[0],
  ): Promise<void> {
    const list = this.lists.get(sessionId);
    if (!list) return;

    this.lists.delete(sessionId);
    this.stop(list);
    await list.lastEdit;
    await this.edit(list, finalMessage);
  }

  private find(messageId: string): TrackedList | undefined {
    return this.lists.get(this.sessionStore.resolve(messageId));
  }

  private stop(list: TrackedList): void {
    list.cancelAnalysis();
    clearTimeout(list.editTimer);
    list.editTimer = undefined;
  }

  private restartAnalysis(list: TrackedList): void {
    list.cancelAnalysis();
    list.analysis = { status: 'pending' };

    const cancellation = new AbortController();
    list.settled = new Promise((resolve) => {
      const timer = setTimeout(() => {
        void this.analyze(list, cancellation.signal).then(resolve);
      }, ANALYSIS_DELAY_MS);
      timer.unref?.();

      list.cancelAnalysis = () => {
        clearTimeout(timer);
        cancellation.abort();
        resolve();
      };
    });
  }

  private async analyze(list: TrackedList, signal: AbortSignal): Promise<void> {
    const sessionId = list.message.id;
    const players = this.sessionStore.get(sessionId);
    if (!players) return;

    let state: AnalysisState;
    try {
      const { composition } = this.sessionStore.getSettings(sessionId);
      state = {
        status: 'ready',
        analysis: await this.worker.analyze(players, composition, signal),
      };
    } catch (error) {
      if (signal.aborted) return;
      this.logger.error(`Could not analyse the list ${sessionId}`, error);
      state = { status: 'failed' };
    }
    if (signal.aborted) return;

    list.analysis = state;
    if (players.length > 0) this.scheduleEdit(list);
  }

  private scheduleEdit(list: TrackedList): void {
    if (list.editTimer) return;

    const delay = list.nextEditAt - Date.now();
    if (delay <= 0) {
      this.editNow(list);
      return;
    }
    list.editTimer = setTimeout(() => {
      list.editTimer = undefined;
      this.editNow(list);
    }, delay);
    list.editTimer.unref?.();
  }

  private editNow(list: TrackedList): void {
    const message = this.render(list.message.id);
    if (!message) return;

    list.nextEditAt = Date.now() + EDIT_INTERVAL_MS;
    list.lastEdit = this.edit(list, message);
  }

  private async edit(
    { message }: TrackedList,
    content: Parameters<Message['edit']>[0],
  ): Promise<void> {
    try {
      await message.edit(content);
    } catch (error) {
      // The message may have been deleted, or the bot may have lost access.
      this.logger.warn(
        `Could not edit the balancer message ${message.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
