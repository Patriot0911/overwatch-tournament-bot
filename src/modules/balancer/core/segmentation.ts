import { ROLES, type Role } from '../balancer.constants';
import { InvalidBalancerInputError } from './errors';
import { solveAssignment } from './hungarian';
import type { BalancingProblem } from './problem';
import { roleRating } from './ratings';

const MIN_UNAVAILABLE_COST = 1e9;

type UnsegmentedProblem = Omit<
  BalancingProblem,
  'rolePools' | 'bench' | 'requiredPriority'
>;
type RolePools = Pick<BalancingProblem, 'rolePools' | 'bench'>;

/**
 * Splits players into role pools: decides which player fills each role slot,
 * so that every role slot of every team gets a player who can actually play it.
 *
 * Players with the highest total priority play. Among equal priorities the
 * role-weighted ratings are maximised, so roles that only a few players can
 * play are filled by exactly those players, and the ones who add the least are
 * left out and returned as the bench.
 */
export function segmentRoles(problem: UnsegmentedProblem): RolePools {
  const { players, teamCount, composition, roleWeights } = problem;

  for (const role of ROLES) {
    const needed = teamCount * composition[role];
    const capable = players.filter(
      (player) => roleRating(player, role) !== null,
    ).length;
    if (capable < needed) {
      throw new InvalidBalancerInputError(
        `Not enough players who can play ${role}: need ${needed}, have ${capable}`,
      );
    }
  }

  return assignPlayers(
    problem,
    (player, role) =>
      (roleRating(players[player], role) ?? 0) * roleWeights[role],
  );
}

/**
 * Fills every slot with the highest total priority, then the highest total
 * `value` (which must not be negative).
 */
export function assignPlayers(
  problem: UnsegmentedProblem,
  value: (player: number, role: Role) => number,
): RolePools {
  const { players, slots, priorities } = problem;

  const values = players.map(
    (_, player) =>
      Object.fromEntries(
        ROLES.map((role) => [role, value(player, role)]),
      ) as Record<Role, number>,
  );
  const maxValue = values.reduce(
    (max, byRole) => Math.max(max, ...Object.values(byRole)),
    0,
  );
  // One priority point outweighs the values of a whole line-up, and one
  // unplayable role outweighs everything else.
  const pointCost = maxValue * slots.length + 1;
  const maxCost = Math.max(0, ...priorities) * pointCost + maxValue;
  const unavailableCost = Math.max(
    MIN_UNAVAILABLE_COST,
    (maxCost + 1) * slots.length * 2,
  );

  // Rows are slots, columns are players: with a surplus of players the
  // assignment picks the best player for every slot and leaves the rest out.
  const cost = slots.map(({ role }) =>
    players.map((player, index) =>
      roleRating(player, role) === null
        ? unavailableCost
        : -values[index][role] - priorities[index] * pointCost,
    ),
  );
  const playerOfSlot = solveAssignment(cost);

  const rolePools: Record<Role, number[]> = {
    tank: [],
    damage: [],
    support: [],
  };
  const chosen = new Set<number>();

  slots.forEach((slot, index) => {
    const player = playerOfSlot[index];
    if (roleRating(players[player], slot.role) === null) {
      throw new InvalidBalancerInputError(
        "The players' role choices cannot fill every role slot together (some role is covered only by players who are needed elsewhere)",
      );
    }
    rolePools[slot.role].push(player);
    chosen.add(player);
  });

  const bench = players.map((_, index) => index).filter((i) => !chosen.has(i));
  return { rolePools, bench };
}
