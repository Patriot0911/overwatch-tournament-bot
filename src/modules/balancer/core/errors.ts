import { en } from '../../../i18n/en';
import type { AlgorithmName, Role } from '../balancer.constants';

export type BalancerInputIssue =
  | { code: 'invalid-composition'; role: Role }
  | { code: 'invalid-role-weight'; role: Role }
  | { code: 'empty-composition' }
  | { code: 'invalid-team-count' }
  | {
      code: 'not-enough-players';
      teamCount: number;
      teamSize: number;
      playerCount: number;
    }
  | {
      code: 'not-enough-for-role';
      role: Role;
      needed: number;
      available: number;
    }
  | { code: 'roles-conflict' }
  | { code: 'unsupported-pool'; algorithm: AlgorithmName }
  | { code: 'no-variety'; algorithm: AlgorithmName }
  | { code: 'search-timeout' };

/** The message is for logs; users get `t().balancerIssue(error.issue)`. */
export class InvalidBalancerInputError extends Error {
  constructor(readonly issue: BalancerInputIssue) {
    super(en.balancerIssue(issue));
  }
}
