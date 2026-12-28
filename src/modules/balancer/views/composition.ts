import { t } from '../../../i18n';
import { ROLES, type RoleComposition } from '../balancer.constants';
import { roleEmoji } from './role-emoji';

export function formatComposition(composition: RoleComposition): string {
  const teamSize = ROLES.reduce((sum, role) => sum + composition[role], 0);
  const roles = ROLES.map(
    (role) => `${roleEmoji(role)} **${composition[role]}**`,
  ).join(' · ');

  return `🎮 ${t().list.composition(teamSize, roles)}`;
}
