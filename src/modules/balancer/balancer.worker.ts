import { parentPort, workerData } from 'node:worker_threads';
import type { RoleComposition } from './balancer.constants';
import { BalancerService, InvalidBalancerInputError } from './balancer.service';
import type { PoolAnalysis } from './core/pool-analysis';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';
import type {
  BalancedTeams,
  BalancerOptions,
} from './interfaces/balanced-teams.interface';

export type BalancerTask =
  | {
      type: 'analyze';
      players: BalancerPlayerInput[];
      composition: RoleComposition;
    }
  | {
      type: 'balance';
      players: BalancerPlayerInput[];
      options: BalancerOptions;
    };

export type BalancerTaskResult =
  | { ok: true; value: PoolAnalysis | BalancedTeams }
  | { ok: false; inputError: string };

function runTask(task: BalancerTask): BalancerTaskResult {
  const service = new BalancerService();
  try {
    return {
      ok: true,
      value:
        task.type === 'analyze'
          ? service.analyzePool(task.players, task.composition)
          : service.balanceTeams(task.players, task.options),
    };
  } catch (error) {
    // Error classes do not survive the trip between threads.
    if (error instanceof InvalidBalancerInputError) {
      return { ok: false, inputError: error.message };
    }
    throw error;
  }
}

parentPort?.postMessage(runTask(workerData as BalancerTask));
