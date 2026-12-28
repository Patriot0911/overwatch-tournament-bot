import { t } from '../../../i18n';
import { ROLE_EMOJI, ROLES, type RoleComposition } from '../balancer.constants';

export function formatComposition(composition: RoleComposition): string {
  const teamSize = ROLES.reduce((sum, role) => sum + composition[role], 0);
  const roles = ROLES.map(
    (role) => `${ROLE_EMOJI[role]} **${composition[role]}**`,
  ).join(' · ');

  return `🎮 ${t().list.composition(teamSize, roles)}`;
}
