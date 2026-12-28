import { ROLES, type Role, type RoleComposition } from '../balancer.constants';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import { findRoleLimit, type RoleLimit } from './feasibility';
import { MIN_TEAM_COUNT } from './problem';
import { roleRating } from './ratings';

/** Up to this many steps the analysis takes a few milliseconds. */
const MAX_QUICK_STEPS = 200_000;
/** Counting line-ups is skipped above this many elementary steps. */
const MAX_COUNTING_STEPS = 1e9;

export interface TeamCountOption {
  teamCount: number;
  /** Ways to choose who plays and in which role; missing in huge pools. */
  lineups?: number;
  /** Distinct splits: line-ups times the ways to divide them into teams. */
  combinations?: number;
}

export interface PoolAnalysis {
  playerCount: number;
  /** Teams that can really be formed; may be below two. */
  maxTeams: number;
  /** Players able to play each role. */
  available: Record<Role, number>;
  /** What stops one more team from being formed. */
  limit?: RoleLimit;
  /** Every possible team count, from two up. */
  teamOptions: TeamCountOption[];
}

export function analyzePool(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
): PoolAnalysis {
  const limit = findRoleLimit(players, composition);
  const maxTeams = limit?.maxTeams ?? 0;

  return {
    playerCount: players.length,
    maxTeams,
    available: Object.fromEntries(
      ROLES.map((role) => [
        role,
        players.filter((player) => roleRating(player, role) !== null).length,
      ]),
    ) as Record<Role, number>,
    limit,
    teamOptions: countOptions(players, composition, maxTeams),
  };
}

/** Whether the analysis is cheaper than starting a thread for it. */
export function isQuickToAnalyze(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
): boolean {
  const maxTeams = findRoleLimit(players, composition)?.maxTeams ?? 0;
  return countingSteps(players, composition, maxTeams) <= MAX_QUICK_STEPS;
}

function countingSteps(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
  maxTeams: number,
): number {
  return ROLES.reduce(
    (steps, role) => steps * (maxTeams * composition[role] + 1),
    players.length,
  );
}

/**
 * Counts line-ups for every team count in one pass. `counts` holds, for each
 * (tanks, damage, supports) triple, the ways to pick that many players for the
 * roles among the players seen so far. Going from the last cell to the first
 * uses every player at most once. Counts are approximate above 2^53.
 */
function countOptions(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
  maxTeams: number,
): TeamCountOption[] {
  if (maxTeams < MIN_TEAM_COUNT) return [];

  const sizes = ROLES.map((role) => maxTeams * composition[role] + 1);
  const strides = [sizes[1] * sizes[2], sizes[2], 1];
  if (countingSteps(players, composition, maxTeams) > MAX_COUNTING_STEPS) {
    return Array.from({ length: maxTeams - MIN_TEAM_COUNT + 1 }, (_, i) => ({
      teamCount: MIN_TEAM_COUNT + i,
    }));
  }

  const counts = new Float64Array(sizes[0] * sizes[1] * sizes[2]);
  counts[0] = 1;

  for (const player of players) {
    const plays = ROLES.map((role) => roleRating(player, role) !== null);
    let cell = counts.length - 1;
    for (let tank = sizes[0] - 1; tank >= 0; tank--) {
      for (let damage = sizes[1] - 1; damage >= 0; damage--) {
        for (let support = sizes[2] - 1; support >= 0; support--, cell--) {
          if (plays[0] && tank > 0) counts[cell] += counts[cell - strides[0]];
          if (plays[1] && damage > 0) counts[cell] += counts[cell - strides[1]];
          if (plays[2] && support > 0) {
            counts[cell] += counts[cell - strides[2]];
          }
        }
      }
    }
  }

  const options: TeamCountOption[] = [];
  for (let teams = MIN_TEAM_COUNT; teams <= maxTeams; teams++) {
    const lineups =
      counts[
        ROLES.reduce(
          (cell, role, index) =>
            cell + teams * composition[role] * strides[index],
          0,
        )
      ];
    options.push({
      teamCount: teams,
      lineups,
      combinations: Math.round(lineups * countTeamSplits(composition, teams)),
    });
  }
  return options;
}

/** Ways to divide a chosen line-up into teams whose order does not matter. */
function countTeamSplits(composition: RoleComposition, teams: number): number {
  let splits = 1;
  for (const role of ROLES) {
    const perTeam = composition[role];
    for (let team = 1; team <= teams; team++) {
      splits *= binomial(team * perTeam, perTeam);
    }
  }
  for (let team = 2; team <= teams; team++) splits /= team;
  return splits;
}

function binomial(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return result;
}
