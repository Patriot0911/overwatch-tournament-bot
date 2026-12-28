import { DEFAULT_VARIETY_LEVEL, VARIETY_LEVELS } from '../balancer.constants';
import { evaluate } from '../core/evaluate';
import {
  meanBestRating,
  withBench,
  type BalancingProblem,
  type SlotAssignment,
} from '../core/problem';
import { createRng } from '../core/rng';
import { assignPlayers } from '../core/segmentation';
import { SlotAllocator } from '../core/slot-allocator';
import type { BalancerAlgorithm } from './balancer-algorithm.interface';
import { SimulatedAnnealingAlgorithm } from './simulated-annealing.algorithm';

const MAX_LINEUPS = 10;

/**
 * Works for any pool that can form teams. Draws a random line-up among those
 * with the highest priority, balances it briefly without touching the bench,
 * and takes the first one that is balanced well enough. If none is, the best
 * of MAX_LINEUPS wins, so the work is always bounded.
 */
export class GuaranteedAlgorithm implements BalancerAlgorithm {
  readonly name = 'guaranteed';
  readonly description =
    'Always finds teams if any exist and rotates who plays; balance comes second.';
  readonly isRandomized = true;

  private readonly balancer = new SimulatedAnnealingAlgorithm({
    iterations: 3_000,
  });

  supports(): boolean {
    return true;
  }

  solve(problem: BalancingProblem): SlotAssignment {
    const rng = createRng(problem.seed);
    const targetScore =
      meanBestRating(problem) * VARIETY_LEVELS[DEFAULT_VARIETY_LEVEL];

    let best: SlotAssignment = [];
    let bestScore = Infinity;
    for (let i = 0; i < MAX_LINEUPS && bestScore > targetScore; i++) {
      const candidate = this.balancer.balanceLineup(
        problem,
        this.drawLineup(problem, rng),
        rng,
        targetScore,
      );
      const { score } = evaluate(problem, candidate);
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    return best;
  }

  private drawLineup(
    problem: BalancingProblem,
    rng: () => number,
  ): SlotAssignment {
    const { rolePools, bench } = assignPlayers(problem, () => rng());
    const allocator = new SlotAllocator(problem);
    const assignment = new Array<number>(problem.slots.length);

    for (const { role } of problem.slots.slice(0, problem.teamSize)) {
      for (let team = 0; team < problem.teamCount; team++) {
        assignment[allocator.take(team, role)] = rolePools[role].shift()!;
      }
    }
    return withBench(problem, assignment, bench);
  }
}
