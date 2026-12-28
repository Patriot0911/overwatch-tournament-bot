import { escapeMarkdown } from 'discord.js';
import {
  ROLE_DISPLAY,
  ROLES,
  type RoleComposition,
} from '../balancer.constants';
import type { PoolAnalysis } from '../core/pool-analysis';
import { MIN_TEAM_COUNT } from '../core/problem';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import type { AnalysisState } from '../interfaces/analysis-state.interface';
import type { SessionSettings } from '../session-settings';
import { truncate } from './text';

const MAX_PRIORITY_NAMES = 10;
const MAX_PRIORITY_NAME_LENGTH = 20;

/** How many teams the next balancing makes: the wanted number, if possible. */
export function plannedTeamCount(
  { maxTeams }: PoolAnalysis,
  { teamCount }: Pick<SessionSettings, 'teamCount'>,
): number {
  return Math.min(teamCount ?? maxTeams, maxTeams);
}

/** Lines about the teams the list can form. */
export function formatAvailability(
  state: AnalysisState,
  settings: SessionSettings,
): string[] {
  if (state.status === 'pending') {
    return ['⏳ *Checking which teams are possible…*'];
  }
  if (state.status === 'failed') {
    return ['⚠️ *Could not check which teams are possible.*'];
  }

  const { analysis } = state;
  const { composition, teamCount: wanted } = settings;
  const { maxTeams, playerCount } = analysis;
  if (maxTeams < MIN_TEAM_COUNT) {
    return [
      `⚠️ Not enough players for ${MIN_TEAM_COUNT} teams`,
      ...formatLimit(analysis, composition, MIN_TEAM_COUNT),
    ];
  }

  const teams = plannedTeamCount(analysis, settings);
  const teamSize = sizeOf(composition);
  const benched = playerCount - teams * teamSize;
  const lines = [
    `✅ **${teams}** ${teams < maxTeams ? `of **${maxTeams}** ` : ''}possible teams` +
      (benched > 0 ? ` · 🪑 **${benched}** on the bench` : ''),
  ];

  if (wanted !== undefined && wanted > maxTeams) {
    lines.push(`⚠️ **${wanted}** teams wanted, only **${maxTeams}** possible`);
  }
  // Worth explaining only when the roles, not the head count, are the limit.
  if (teams === maxTeams && playerCount >= (maxTeams + 1) * teamSize) {
    lines.push(...formatLimit(analysis, composition, maxTeams + 1));
  }
  return lines;
}

/** Undefined when nobody has a priority. */
export function formatPriorities(
  players: BalancerPlayerInput[],
  priorities: Record<string, number>,
): string | undefined {
  const waiting = players
    .filter(({ discordId }) => priorities[discordId] > 0)
    .sort((a, b) => priorities[b.discordId] - priorities[a.discordId]);
  if (waiting.length === 0) return undefined;

  const names = waiting
    .slice(0, MAX_PRIORITY_NAMES)
    .map(
      ({ discordId, username }) =>
        `${escapeMarkdown(truncate(username, MAX_PRIORITY_NAME_LENGTH))} **+${priorities[discordId]}**`,
    );
  const hidden = waiting.length - names.length;
  return `⏫ Play first: ${names.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`;
}

function formatLimit(
  { limit }: PoolAnalysis,
  composition: RoleComposition,
  teams: number,
): string[] {
  if (!limit) return [];

  const { roles, perTeam, available } = limit;
  const usedRoles = ROLES.filter((role) => composition[role] > 0);
  const who =
    roles.length === usedRoles.length && roles.length > 1
      ? 'players'
      : `${roles.map((role) => `${ROLE_DISPLAY[role].emoji} ${ROLE_DISPLAY[role].label}`).join(' + ')} players`;
  return [
    `${teams} teams need **${perTeam * teams}** ${who}, there are **${available}**`,
  ];
}

function sizeOf(composition: RoleComposition): number {
  return ROLES.reduce((sum, role) => sum + composition[role], 0);
}
