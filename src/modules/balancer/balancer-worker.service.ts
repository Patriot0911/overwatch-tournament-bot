import { extname, join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { RoleComposition } from './balancer.constants';
import type { BalancerTask, BalancerTaskResult } from './balancer.worker';
import { InvalidBalancerInputError } from './core/errors';
import {
  analyzePool,
  isQuickToAnalyze,
  type PoolAnalysis,
} from './core/pool-analysis';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';
import type {
  BalancedTeams,
  BalancerOptions,
} from './interfaces/balanced-teams.interface';

// The extension differs between the compiled build and ts-node.
const WORKER_FILE = join(__dirname, `balancer.worker${extname(__filename)}`);
const MAX_CONCURRENT_TASKS = 2;
const TASK_TIMEOUT_MS = 30_000;

/**
 * Runs balancing work in separate threads, so the bot keeps answering. Aborting
 * the signal kills the thread at once, whatever it is computing.
 */
@Injectable()
export class BalancerWorkerService implements OnModuleDestroy {
  private readonly shutdown = new AbortController();
  private readonly waiting: (() => void)[] = [];
  private runningTasks = 0;

  /** Lists of a usual size are analysed at once, without a thread. */
  async analyze(
    players: BalancerPlayerInput[],
    composition: RoleComposition,
    signal?: AbortSignal,
  ): Promise<PoolAnalysis> {
    signal?.throwIfAborted();
    if (isQuickToAnalyze(players, composition)) {
      return analyzePool(players, composition);
    }
    return this.run({ type: 'analyze', players, composition }, signal);
  }

  /** @throws InvalidBalancerInputError when the pool cannot be balanced. */
  balance(
    players: BalancerPlayerInput[],
    options: BalancerOptions,
    signal?: AbortSignal,
  ): Promise<BalancedTeams> {
    return this.run({ type: 'balance', players, options }, signal);
  }

  onModuleDestroy(): void {
    this.shutdown.abort();
  }

  private async run<T extends PoolAnalysis | BalancedTeams>(
    task: BalancerTask,
    signal?: AbortSignal,
  ): Promise<T> {
    // The list may change while the task waits for a free thread.
    const snapshot = structuredClone(task);
    await this.acquireThread();
    try {
      return (await this.execute(snapshot, signal)) as T;
    } finally {
      this.releaseThread();
    }
  }

  private execute(
    task: BalancerTask,
    callerSignal?: AbortSignal,
  ): Promise<PoolAnalysis | BalancedTeams> {
    const cancelled = AbortSignal.any(
      [this.shutdown.signal, callerSignal].filter((signal) => !!signal),
    );
    cancelled.throwIfAborted();

    return new Promise((resolve, reject) => {
      const worker = new Worker(WORKER_FILE, { workerData: task });
      const stop = (reason: Error) => {
        reject(reason);
        void worker.terminate();
      };
      const onAbort = () => stop(cancelled.reason as Error);
      const timeout = setTimeout(
        () =>
          stop(
            new InvalidBalancerInputError(
              'The search took too long. Try another algorithm.',
            ),
          ),
        TASK_TIMEOUT_MS,
      );

      cancelled.addEventListener('abort', onAbort, { once: true });
      worker.once('message', (result: BalancerTaskResult) => {
        if (result.ok) resolve(result.value);
        else reject(new InvalidBalancerInputError(result.inputError));
      });
      worker.once('error', reject);
      worker.once('exit', (code) => {
        clearTimeout(timeout);
        cancelled.removeEventListener('abort', onAbort);
        reject(new Error(`Balancer worker exited early with code ${code}`));
      });
    });
  }

  private async acquireThread(): Promise<void> {
    if (this.runningTasks < MAX_CONCURRENT_TASKS) {
      this.runningTasks++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }

  /** Hands the thread over to the next waiting task, if there is one. */
  private releaseThread(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.runningTasks--;
  }
}
