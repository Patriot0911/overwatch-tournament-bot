import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type APIEmbed,
  type APIEmbedField,
} from 'discord.js';
import {
  BEST_BALANCE,
  encodeChoice,
  isRandomChoice,
  type BalanceChoice,
  type BalanceMode,
} from '../balance-choice';
import {
  BACK_BUTTON_ID,
  BALANCE_BUTTON_ID,
  BALANCE_SELECT_ID,
  CONFIRM_TEAMS_BUTTON_ID,
  EMBED_FIELD_COUNT_LIMIT,
  EMBED_FIELD_VALUE_LIMIT,
  EMBED_TOTAL_LIMIT,
  REROLL_BUTTON_ID,
  ROLE_DISPLAY,
  ROLES,
  SELECT_OPTION_COUNT_LIMIT,
  SELECT_OPTION_TEXT_LIMIT,
  TEAM_COUNT_SELECT_ID,
  TEAMS_MAP_BUTTON_ID,
  UNDO_CONFIRM_BUTTON_ID,
  VARIETY_LEVELS,
  type AlgorithmName,
  type RankDisplay,
} from '../balancer.constants';
import type { PoolAnalysis, TeamCountOption } from '../core/pool-analysis';
import { MIN_TEAM_COUNT } from '../core/problem';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import type { AnalysisState } from '../interfaces/analysis-state.interface';
import type { BalancedTeams } from '../interfaces/balanced-teams.interface';
import type { SessionSettings } from '../session-settings';
import {
  formatAvailability,
  formatPriorities,
  plannedTeamCount,
} from './availability';
import { baseEmbed } from './balance-list.view';
import { formatComposition } from './composition';
import { formatMap } from '../../maps/maps.view';
import { formatRankCell } from './rank-display';
import { buildCompositionButton } from './settings.view';
import { truncate } from './text';

const MODE_DISPLAY: Record<BalanceMode, { emoji: string; label: string }> = {
  accurate: { emoji: '🎯', label: 'Accurate' },
  best: { emoji: '🏆', label: 'Best balance' },
  varied: { emoji: '🎲', label: 'Varied' },
  wide: { emoji: '🎲', label: 'Wide' },
  rotating: { emoji: '♻️', label: 'Random line-up' },
};

/** Value of the team count menu that removes the wanted number. */
export const AUTO_TEAM_COUNT = 'auto';

/** Argument of the undo button on the Balance screen. */
export const UNDO_FROM_CHOOSER = 'chooser';

const MAX_RESULT_NAME_LENGTH = 20;

const MODE_HELP = [
  '**Pick an algorithm and a mode**',
  `${MODE_DISPLAY.rotating.emoji} **Guaranteed**: always finds teams, a different line-up each time`,
  `${MODE_DISPLAY.accurate.emoji} **Accurate**: the single best split found`,
  `${MODE_DISPLAY.varied.emoji} **Varied**: a random pick among all distinct splits up to ${percent(VARIETY_LEVELS.varied)} off the best`,
  `${MODE_DISPLAY.wide.emoji} **Wide**: the same, with up to ${percent(VARIETY_LEVELS.wide)} room`,
  '',
  `*Players who sat out before play first. Only ${MODE_DISPLAY.best.emoji} **Best balance** ignores that.*`,
];

export interface AlgorithmOption {
  name: AlgorithmName;
  description: string;
  supportsVariety: boolean;
  isRandomized: boolean;
}

export interface BalanceChooserInput {
  state: AnalysisState;
  players: BalancerPlayerInput[];
  settings: SessionSettings;
  priorities: Record<string, number>;
  algorithms: AlgorithmOption[];
  canUndoGame: boolean;
}

function algorithmLabel(name: AlgorithmName): string {
  const text = name.replace(/-/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function percent(factor: number): string {
  return `${Math.round(factor * 100)}%`;
}

export function buildBalanceChooserMessage(input: BalanceChooserInput) {
  const { state, settings, algorithms, canUndoGame } = input;
  const components: ActionRowBuilder<
    StringSelectMenuBuilder | ButtonBuilder
  >[] = [buildAlgorithmRow(algorithms)];

  if (state.status === 'ready' && state.analysis.teamOptions.length > 0) {
    components.push(buildTeamCountRow(state.analysis, settings));
  }
  components.push(
    buildChooserNavRow({
      canRefresh: state.status === 'pending',
      canUndoGame,
    }),
  );

  return { embeds: [buildBalanceChooserEmbed(input)], components };
}

function buildBalanceChooserEmbed({
  state,
  players,
  settings,
  priorities,
}: BalanceChooserInput): EmbedBuilder {
  const priorityLine = formatPriorities(players, priorities);

  return baseEmbed()
    .setTitle('⚖️ Balance teams')
    .setDescription(
      [
        formatComposition(settings.composition),
        `👥 **${players.length}** players`,
        ...formatAvailability(state, settings),
        ...(state.status === 'ready'
          ? formatRoleNeeds(state.analysis, settings)
          : []),
        ...(priorityLine ? [priorityLine] : []),
        '',
        ...MODE_HELP,
      ].join('\n'),
    );
}

function formatRoleNeeds(
  analysis: PoolAnalysis,
  settings: SessionSettings,
): string[] {
  const teams = Math.max(MIN_TEAM_COUNT, plannedTeamCount(analysis, settings));
  const lines = ROLES.filter((role) => settings.composition[role] > 0).map(
    (role) => {
      const { emoji, label } = ROLE_DISPLAY[role];
      const needed = teams * settings.composition[role];
      const available = analysis.available[role];
      const mark = available < needed ? ' ⚠️' : '';
      return `${emoji} ${label}: need **${needed}**, can play **${available}**${mark}`;
    },
  );

  const option = analysis.teamOptions.find(
    ({ teamCount }) => teamCount === teams,
  );
  if (option?.lineups === 1) {
    lines.push(
      `⚠️ Only one line-up makes **${teams}** teams: the same people play the same roles every time.` +
        (teams > MIN_TEAM_COUNT ? ' Choose fewer teams for more variety.' : ''),
    );
  } else if (option?.lineups !== undefined) {
    lines.push(`🔀 ${formatVariety(option)}`);
  }
  return lines;
}

function formatVariety({ lineups, combinations }: TeamCountOption): string {
  if (lineups === undefined || combinations === undefined) return '';
  return `${formatCount(lineups)} line-up${lineups === 1 ? '' : 's'} · ${formatCount(combinations)} team split${combinations === 1 ? '' : 's'}`;
}

function formatCount(count: number): string {
  if (count < 1_000) return String(count);
  if (count < 1_000_000) return `${Math.floor(count / 1_000)}k+`;
  return '1M+';
}

function buildAlgorithmRow(
  algorithms: AlgorithmOption[],
): ActionRowBuilder<StringSelectMenuBuilder> {
  const options = algorithms.flatMap(
    ({ name, description, supportsVariety, isRandomized }) =>
      modesOf({ supportsVariety, isRandomized }).map((mode) => ({
        label:
          mode === 'rotating'
            ? algorithmLabel(name)
            : `${algorithmLabel(name)} · ${MODE_DISPLAY[mode].label}`,
        description: truncate(
          mode === 'varied' || mode === 'wide'
            ? `Random pick among distinct splits up to ${percent(VARIETY_LEVELS[mode])} off the best`
            : description,
          SELECT_OPTION_TEXT_LIMIT,
        ),
        value: encodeChoice({ algorithm: name, mode }),
        emoji: MODE_DISPLAY[mode].emoji,
      })),
  );

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${BALANCE_SELECT_ID}:choose`)
      .setPlaceholder('Choose algorithm and mode')
      .addOptions(options)
      .addOptions({
        label: MODE_DISPLAY.best.label,
        description: 'The most even teams, whoever sat out before',
        value: encodeChoice(BEST_BALANCE),
        emoji: MODE_DISPLAY.best.emoji,
      }),
  );
}

function modesOf({
  supportsVariety,
  isRandomized,
}: Pick<AlgorithmOption, 'supportsVariety' | 'isRandomized'>): BalanceMode[] {
  if (isRandomized) return ['rotating'];
  return supportsVariety ? ['accurate', 'varied', 'wide'] : ['accurate'];
}

function buildTeamCountRow(
  { maxTeams, teamOptions }: PoolAnalysis,
  { teamCount: wanted }: SessionSettings,
): ActionRowBuilder<StringSelectMenuBuilder> {
  const options = teamOptions
    .slice(1 - SELECT_OPTION_COUNT_LIMIT)
    .reverse()
    .map((option) => ({
      label: `${option.teamCount} teams`,
      description: formatVariety(option) || undefined,
      value: String(option.teamCount),
      default: option.teamCount === wanted,
    }));

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${TEAM_COUNT_SELECT_ID}:choose`)
      .setPlaceholder(`Up to ${wanted} teams`)
      .addOptions(
        {
          label: `As many teams as possible (${maxTeams})`,
          value: AUTO_TEAM_COUNT,
          default: wanted === undefined,
        },
        ...options,
      ),
  );
}

export function buildBalanceResultEmbed(
  result: BalancedTeams,
  choice: BalanceChoice,
  rankDisplay: RankDisplay,
): EmbedBuilder {
  const { metrics, variety, priority } = result;
  const mode = MODE_DISPLAY[choice.mode];

  const lines = [
    `🧮 **${algorithmLabel(result.algorithm)}** · ${mode.emoji} ${mode.label}`,
    `Score **${Math.round(metrics.score)}** · total spread **${Math.round(metrics.totalSpread)}** · roles **${Math.round(metrics.roleSpread)}** · stars **${Math.round(metrics.starSpread)}**`,
  ];

  if (variety) {
    lines.push(
      `🎲 Picked 1 of **${variety.count}** distinct split${variety.count === 1 ? '' : 's'} within **${Math.round(variety.tolerance)}** of the best score (**${Math.round(variety.bestScore)}**)`,
    );
    if (variety.count === 1 && choice.mode === 'varied') {
      lines.push(
        '*Only one split is that close. Try **Wide** for more variety.*',
      );
    }
  }

  if (choice.mode === 'best') {
    lines.push('*Who sat out before was ignored.*');
  } else if (priority.total > 0) {
    lines.push(
      `⏫ **${priority.played}** of **${priority.total}** priority points play`,
    );
  }

  const embed = baseEmbed().setTitle('⚖️ Balanced teams');

  const benchFields = buildBenchFields(result);
  const teamFields = buildTeamFields(result, rankDisplay);

  const hiddenNoteReserve = 100;
  let budget = EMBED_TOTAL_LIMIT - lines.join('\n').length - hiddenNoteReserve;
  for (const field of benchFields) budget -= fieldLength(field);

  const shown: APIEmbedField[] = [];
  for (const field of teamFields) {
    budget -= fieldLength(field);
    const slotsLeft =
      EMBED_FIELD_COUNT_LIMIT - benchFields.length - shown.length;
    if (budget < 0 || slotsLeft === 0) break;
    shown.push(field);
  }

  const hidden = teamFields.length - shown.length;
  if (hidden > 0) lines.push(`⚠️ *${hidden} more team(s) do not fit here.*`);

  return embed
    .setDescription(lines.join('\n'))
    .addFields(...shown, ...benchFields);
}

/**
 * The confirmed teams as everyone in the channel sees them. Many teams take
 * several messages, so that nobody is left out.
 */
export function buildTeamsMessages(
  result: BalancedTeams,
  rankDisplay: RankDisplay,
): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
}[] {
  const titleReserve = 200;
  const pages: APIEmbedField[][] = [[]];
  let budget = EMBED_TOTAL_LIMIT - titleReserve;

  for (const field of [
    ...buildTeamFields(result, rankDisplay),
    ...buildBenchFields(result),
  ]) {
    if (
      pages[pages.length - 1].length === EMBED_FIELD_COUNT_LIMIT ||
      fieldLength(field) > budget
    ) {
      pages.push([]);
      budget = EMBED_TOTAL_LIMIT - titleReserve;
    }
    pages[pages.length - 1].push(field);
    budget -= fieldLength(field);
  }

  return pages.map((fields, page) => ({
    embeds: [
      baseEmbed()
        .setTitle(
          pages.length === 1
            ? '⚔️ Teams for the game'
            : `⚔️ Teams for the game · ${page + 1} of ${pages.length}`,
        )
        .addFields(fields),
    ],
    components: page === 0 ? [buildTeamsMapRow('Random map')] : [],
  }));
}

function buildTeamFields(
  { teams }: BalancedTeams,
  rankDisplay: RankDisplay,
): APIEmbedField[] {
  return teams.map((team, index) => ({
    name: `🏁 Team ${index + 1} · ${Math.round(team.totalRating)}`,
    value: truncate(
      team.slots
        .map(
          (slot) =>
            `${ROLE_DISPLAY[slot.role].emoji} \`${formatRankCell(slot.rating, rankDisplay)}\` ${displayName(slot.player)}`,
        )
        .join('\n'),
      EMBED_FIELD_VALUE_LIMIT,
    ),
    inline: true,
  }));
}

function buildBenchFields({ bench }: BalancedTeams): APIEmbedField[] {
  if (bench.length === 0) return [];
  return [
    {
      name: `🪑 Bench · ${bench.length}`,
      value: truncate(
        bench.map((player) => displayName(player)).join(', '),
        EMBED_FIELD_VALUE_LIMIT,
      ),
    },
  ];
}

function displayName(player: BalancerPlayerInput): string {
  return escapeMarkdown(truncate(player.username, MAX_RESULT_NAME_LENGTH));
}

function fieldLength(field: APIEmbedField): number {
  return field.name.length + field.value.length;
}

/** The posted teams with a newly drawn map above them. */
export function buildTeamsWithMap(teamsEmbeds: APIEmbed[], map: string) {
  const [first, ...rest] = teamsEmbeds;
  return {
    embeds: [
      EmbedBuilder.from(first).setDescription(`🗺️ Map: ${formatMap(map)}`),
      ...rest,
    ],
    components: [buildTeamsMapRow('Another map')],
  };
}

function buildTeamsMapRow(label: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${TEAMS_MAP_BUTTON_ID}:draw`)
      .setLabel(label)
      .setEmoji('🗺️')
      .setStyle(ButtonStyle.Primary),
  );
}

/** Replaces the public teams of a game that was undone. */
export function buildCancelledTeamsMessage() {
  return {
    embeds: [
      baseEmbed()
        .setTitle('❌ Teams cancelled')
        .setDescription('A manager took these teams back. Wait for new ones.'),
    ],
    components: [],
  };
}

/** Takes the mark of `buildConfirmedEmbed` off again. */
export function buildUnconfirmedEmbed(resultEmbed: APIEmbed): EmbedBuilder {
  return EmbedBuilder.from(resultEmbed).setFooter(null);
}

/** Marks teams as played; the priorities have been updated by then. */
export function buildConfirmedEmbed(resultEmbed: APIEmbed): EmbedBuilder {
  return EmbedBuilder.from(resultEmbed).setFooter({
    text: '✅ Confirmed and posted: players on the bench play first next time',
  });
}

export function buildBalanceResultRow(
  choice: BalanceChoice,
  { confirmed = false }: { confirmed?: boolean } = {},
): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();
  const againButton = new ButtonBuilder()
    .setCustomId(`${REROLL_BUTTON_ID}:${encodeChoice(choice)}`)
    .setStyle(ButtonStyle.Primary);

  if (confirmed) {
    row.addComponents(
      againButton.setLabel('Next game').setEmoji('⏭️'),
      buildUndoButton(encodeChoice(choice), 'Undo confirm'),
    );
  } else {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${CONFIRM_TEAMS_BUTTON_ID}:${encodeChoice(choice)}`)
        .setLabel('Confirm teams')
        .setStyle(ButtonStyle.Success),
      isRandomChoice(choice)
        ? againButton.setLabel('Re-roll').setEmoji('🎲')
        : againButton.setLabel('Balance again').setEmoji('🔄'),
    );
  }

  return row.addComponents(
    new ButtonBuilder()
      .setCustomId(`${BALANCE_BUTTON_ID}:open`)
      .setLabel('Change algorithm')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel('Back')
      .setStyle(ButtonStyle.Secondary),
  );
}

/** `target`: the choice shown in the result, or the Balance screen. */
function buildUndoButton(target: string, label: string): ButtonBuilder {
  return new ButtonBuilder()
    .setCustomId(`${UNDO_CONFIRM_BUTTON_ID}:${target}`)
    .setLabel(label)
    .setEmoji('↩️')
    .setStyle(ButtonStyle.Danger);
}

function buildChooserNavRow({
  canRefresh,
  canUndoGame,
}: {
  canRefresh: boolean;
  canUndoGame: boolean;
}): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();
  if (canRefresh) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${BALANCE_BUTTON_ID}:open`)
        .setLabel('Refresh')
        .setStyle(ButtonStyle.Success),
    );
  }
  if (canUndoGame) {
    row.addComponents(buildUndoButton(UNDO_FROM_CHOOSER, 'Undo last game'));
  }
  return row.addComponents(
    buildCompositionButton('balance'),
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel('Back')
      .setStyle(ButtonStyle.Secondary),
  );
}
