import {
  ROLE_DISPLAY,
  ROLES,
  type RoleComposition,
} from '../balancer.constants';

export function formatComposition(composition: RoleComposition): string {
  const teamSize = ROLES.reduce((sum, role) => sum + composition[role], 0);
  const roles = ROLES.map(
    (role) => `${ROLE_DISPLAY[role].emoji} **${composition[role]}**`,
  ).join(' · ');

  return `🎮 Team of **${teamSize}**: ${roles}`;
}
