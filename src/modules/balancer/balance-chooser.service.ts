import { Injectable } from '@nestjs/common';
import { BalanceListSessionStore } from './balance-list-session.store';
import { BalancerService } from './balancer.service';
import { PublicListService } from './public-list.service';
import { buildBalanceChooserMessage } from './views/balance-teams.view';

// Discord expects an answer within 3 seconds.
const ANALYSIS_WAIT_MS = 1_500;

/** Builds the "Balance" screen, which several handlers open. */
@Injectable()
export class BalanceChooserService {
  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly publicList: PublicListService,
    private readonly balancerService: BalancerService,
  ) {}

  async render(messageId: string) {
    const state = await this.publicList.waitForAnalysis(
      messageId,
      ANALYSIS_WAIT_MS,
    );

    return buildBalanceChooserMessage({
      state,
      players: this.sessionStore.get(messageId) ?? [],
      settings: this.sessionStore.getSettings(messageId),
      priorities: this.sessionStore.getPriorities(messageId),
      algorithms: this.balancerService.listAlgorithms(),
      canUndoGame: this.sessionStore.getLastGame(messageId) !== undefined,
    });
  }
}
