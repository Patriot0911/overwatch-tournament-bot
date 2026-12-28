import { ROLES, type Role, type RoleComposition } from '../balancer.constants';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import { roleRating } from './ratings';

/** A group of roles that allows no more than `maxTeams` teams. */
export interface RoleLimit {
  roles: Role[];
  perTeam: number;
  /** Players able to play at least one of the roles. */
  available: number;
  maxTeams: number;
}

/**
 * The group of roles that limits the number of teams most, or undefined for an
 * empty composition.
 *
 * By Hall's theorem teams can be filled exactly when every group of roles has
 * enough players able to play at least one of them, so checking the seven
 * groups gives the true maximum without searching for an assignment.
 */
export function findRoleLimit(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
): RoleLimit | undefined {
  const usedRoles = ROLES.filter((role) => composition[role] > 0);
  let limit: RoleLimit | undefined;
  let missingForLimit = 0;

  for (let mask = 1; mask < 1 << usedRoles.length; mask++) {
    const roles = usedRoles.filter((_, index) => mask & (1 << index));
    const perTeam = roles.reduce((sum, role) => sum + composition[role], 0);
    const available = players.filter((player) =>
      roles.some((role) => roleRating(player, role) !== null),
    ).length;
    const maxTeams = Math.floor(available / perTeam);

    // Of equally limiting groups, the one that lacks the most players for one
    // more team explains the limit best.
    const missing = (maxTeams + 1) * perTeam - available;
    if (
      !limit ||
      maxTeams < limit.maxTeams ||
      (maxTeams === limit.maxTeams && missing > missingForLimit)
    ) {
      limit = { roles, perTeam, available, maxTeams };
      missingForLimit = missing;
    }
  }

  return limit;
}
