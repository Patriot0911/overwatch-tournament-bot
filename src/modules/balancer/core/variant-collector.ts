import type { BalancingProblem, SlotAssignment } from './problem';

export const MAX_VARIANTS = 100;
/** Found variants to choose the MAX_VARIANTS most different ones from. */
const MAX_CANDIDATES = 2_000;

interface Variant {
  assignment: SlotAssignment;
  score: number;
}

/**
 * Identifies who plays with whom. Team order, roles and the order of players
 * do not matter, so the same teams always share one key.
 */
export function teamsKey(
  problem: BalancingProblem,
  assignment: SlotAssignment,
): string {
  return problem.teamSlots
    .map((slots) =>
      slots
        .map((slot) => assignment[slot])
        .sort((a, b) => a - b)
        .join(','),
    )
    .sort()
    .join('/');
}

/**
 * Collects valid assignments whose score is within `tolerance` of the best
 * score seen so far. The same teams are kept once, with their best roles.
 */
export class VariantCollector {
  private bestScore = Infinity;
  private found = new Map<string, Variant>();

  constructor(
    private readonly problem: BalancingProblem,
    private readonly tolerance: number,
  ) {}

  /** True when there are enough candidates and searching on is pointless. */
  get isFull(): boolean {
    return this.found.size >= MAX_CANDIDATES;
  }

  /** Returns true when the teams are new, or got better roles. */
  add(assignment: SlotAssignment, score: number): boolean {
    if (score === Infinity) return false;
    if (score < this.bestScore) this.bestScore = score;
    if (score > this.bestScore + this.tolerance) return false;

    const key = teamsKey(this.problem, assignment);
    const known = this.found.get(key);
    if (known && known.score <= score) return false;

    this.found.set(key, { assignment: assignment.slice(), score });
    if (this.found.size > MAX_CANDIDATES * 2) this.prune();
    return true;
  }

  /** Everything collected so far, best score first. */
  candidates(): SlotAssignment[] {
    return this.sorted().map(({ assignment }) => assignment);
  }

  /** The best variant and the ones that differ most, best score first. */
  results(): SlotAssignment[] {
    return this.pickDifferent(this.sorted().slice(0, MAX_CANDIDATES))
      .sort((a, b) => a.score - b.score)
      .map(({ assignment }) => assignment);
  }

  /**
   * The best MAX_VARIANTS would be near copies of each other, with a player or
   * two swapped. Instead, starts from the best one and keeps adding the variant
   * that is furthest from everything picked before.
   */
  private pickDifferent(variants: Variant[]): Variant[] {
    if (variants.length <= MAX_VARIANTS) return variants;

    const distance = variants.map(() => Infinity);
    const picked: Variant[] = [];
    let next = 0;

    while (picked.length < MAX_VARIANTS) {
      picked.push(variants[next]);
      const pickedTeams = this.teamByPlayer(variants[next].assignment);
      distance[next] = -1;

      variants.forEach(({ assignment }, i) => {
        if (distance[i] < 0) return;
        distance[i] = Math.min(
          distance[i],
          this.countNewTeammates(assignment, pickedTeams),
        );
        if (distance[i] > distance[next]) next = i;
      });
    }
    return picked;
  }

  /** Pairs of teammates in `assignment` who are not together in `teamOf`. */
  private countNewTeammates(
    assignment: SlotAssignment,
    teamOf: number[],
  ): number {
    let count = 0;
    for (const slots of this.problem.teamSlots) {
      for (let a = 0; a < slots.length; a++) {
        const team = teamOf[assignment[slots[a]]];
        for (let b = a + 1; b < slots.length; b++) {
          if (team === -1 || team !== teamOf[assignment[slots[b]]]) count++;
        }
      }
    }
    return count;
  }

  /** Team index of every player, -1 for the bench. */
  private teamByPlayer(assignment: SlotAssignment): number[] {
    const teams = new Array<number>(assignment.length).fill(-1);
    this.problem.teamSlots.forEach((slots, team) => {
      for (const slot of slots) teams[assignment[slot]] = team;
    });
    return teams;
  }

  private sorted(): Variant[] {
    return [...this.found.values()]
      .filter((variant) => variant.score <= this.bestScore + this.tolerance)
      .sort((a, b) => a.score - b.score);
  }

  private prune(): void {
    this.found = new Map(
      this.sorted()
        .slice(0, MAX_CANDIDATES)
        .map((variant) => [
          teamsKey(this.problem, variant.assignment),
          variant,
        ]),
    );
  }
}
