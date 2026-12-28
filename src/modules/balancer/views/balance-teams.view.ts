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
import { inPublicLocale, t } from '../../../i18n';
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
  ROLE_EMOJI,
  ROLES,
  SELECT_OPTION_COUNT_LIMIT,
  SELECT_OPTION_TEXT_LIMIT,
  TEAM_COUNT_SELECT_ID,
  TEAMS_MAP_BUTTON_ID,
  UNDO_CONFIRM_BUTTON_ID,
  VARIETY_LEVELS,
  type AlgorithmName,
  type RankDisplay,
  type Role,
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
import { roleEmoji } from './role-emoji';
import { buildCompositionButton } from './settings.view';
import { truncate } from './text';

const MODE_EMOJI: Record<BalanceMode, string> = {
  accurate: '🎯',
  best: '🏆',
  varied: '🎲',
  wide: '🎲',
  rotating: '♻️',
};

/** Value of the team count menu that removes the wanted number. */
export const AUTO_TEAM_COUNT = 'auto';

/** Argument of the undo button on the Balance screen. */
export const UNDO_FROM_CHOOSER = 'chooser';

const MAX_RESULT_NAME_LENGTH = 20;

function modeHelp(): string[] {
  const { chooser } = t();
  return [
    `**${chooser.pick}**`,
    `${MODE_EMOJI.rotating} ${chooser.guaranteedHelp}`,
    `${MODE_EMOJI.accurate} ${chooser.accurateHelp}`,
    `${MODE_EMOJI.varied} ${chooser.variedHelp(percent(VARIETY_LEVELS.varied))}`,
    `${MODE_EMOJI.wide} ${chooser.wideHelp(percent(VARIETY_LEVELS.wide))}`,
    '',
    `*${chooser.priorityHelp(MODE_EMOJI.best)}*`,
  ];
}

export interface AlgorithmOption {
  name: AlgorithmName;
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
    .setTitle(`⚖️ ${t().chooser.title}`)
    .setDescription(
      [
        formatComposition(settings.composition),
        `👥 ${t().chooser.players(players.length)}`,
        ...formatAvailability(state, settings),
        ...(state.status === 'ready'
          ? formatRoleNeeds(state.analysis, settings)
          : []),
        ...(priorityLine ? [priorityLine] : []),
        '',
        ...modeHelp(),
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
      const needed = teams * settings.composition[role];
      const available = analysis.available[role];
      const mark = available < needed ? ' ⚠️' : '';
      return `${roleEmoji(role)} ${t().chooser.roleNeed(t().roles[role], needed, available)}${mark}`;
    },
  );

  const option = analysis.teamOptions.find(
    ({ teamCount }) => teamCount === teams,
  );
  if (option?.lineups === 1) {
    lines.push(
      `⚠️ ${t().chooser.singleLineup(teams)}` +
        (teams > MIN_TEAM_COUNT ? ` ${t().chooser.fewerTeams}` : ''),
    );
  } else if (option?.lineups !== undefined) {
    lines.push(`🔀 ${formatVariety(option)}`);
  }
  return lines;
}

function formatVariety({ lineups, combinations }: TeamCountOption): string {
  if (lineups === undefined || combinations === undefined) return '';
  return t().chooser.variety(
    lineups,
    formatCount(lineups),
    combinations,
    formatCount(combinations),
  );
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
    ({ name, supportsVariety, isRandomized }) =>
      modesOf({ supportsVariety, isRandomized }).map((mode) => ({
        label:
          mode === 'rotating'
            ? t().algorithms[name].label
            : `${t().algorithms[name].label} · ${t().modes[mode]}`,
        description: truncate(
          mode === 'varied' || mode === 'wide'
            ? t().chooser.randomPick(percent(VARIETY_LEVELS[mode]))
            : t().algorithms[name].description,
          SELECT_OPTION_TEXT_LIMIT,
        ),
        value: encodeChoice({ algorithm: name, mode }),
        emoji: MODE_EMOJI[mode],
      })),
  );

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${BALANCE_SELECT_ID}:choose`)
      .setPlaceholder(t().chooser.algorithmPlaceholder)
      .addOptions(options)
      .addOptions({
        label: t().modes.best,
        description: t().chooser.bestDescription,
        value: encodeChoice(BEST_BALANCE),
        emoji: MODE_EMOJI.best,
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
      label: t().chooser.teams(option.teamCount),
      description: formatVariety(option) || undefined,
      value: String(option.teamCount),
      default: option.teamCount === wanted,
    }));

  const automatic = t().chooser.maxTeams(maxTeams);

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${TEAM_COUNT_SELECT_ID}:choose`)
      .setPlaceholder(
        wanted === undefined ? automatic : t().chooser.upToTeams(wanted),
      )
      .addOptions(
        {
          label: automatic,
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

  const lines = [
    `🧮 **${t().algorithms[result.algorithm].label}** · ${MODE_EMOJI[choice.mode]} ${t().modes[choice.mode]}`,
    t().result.metrics(
      Math.round(metrics.score),
      Math.round(metrics.totalSpread),
      Math.round(metrics.roleSpread),
      Math.round(metrics.starSpread),
    ),
  ];

  if (variety) {
    lines.push(
      `🎲 ${t().result.variety(variety.count, Math.round(variety.tolerance), Math.round(variety.bestScore))}`,
    );
    if (variety.count === 1 && choice.mode === 'varied') {
      lines.push(`*${t().result.tryWide}*`);
    }
  }

  if (choice.mode === 'best') {
    lines.push(`*${t().result.priorityIgnored}*`);
  } else if (priority.total > 0) {
    lines.push(`⏫ ${t().result.priority(priority.played, priority.total)}`);
  }

  const embed = baseEmbed().setTitle(`⚖️ ${t().result.title}`);

  const benchFields = buildBenchFields(result);

  const hiddenNoteReserve = 100;
  let budget = EMBED_TOTAL_LIMIT - lines.join('\n').length - hiddenNoteReserve;
  budget -= fieldsLength(benchFields);
  const teamFields = buildTeamFields(result, rankDisplay, budget);

  const shown: APIEmbedField[] = [];
  for (const field of teamFields) {
    budget -= fieldLength(field);
    const slotsLeft =
      EMBED_FIELD_COUNT_LIMIT - benchFields.length - shown.length;
    if (budget < 0 || slotsLeft === 0) break;
    shown.push(field);
  }

  const hidden = teamFields.length - shown.length;
  if (hidden > 0) lines.push(`⚠️ *${t().result.hiddenTeams(hidden)}*`);

  return embed
    .setDescription(lines.join('\n'))
    .addFields(...shown, ...benchFields);
}

interface TeamsMessage {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
}

/**
 * The confirmed teams as everyone in the channel sees them. Many teams take
 * several messages, so that nobody is left out.
 */
export function buildTeamsMessages(
  result: BalancedTeams,
  rankDisplay: RankDisplay,
): TeamsMessage[] {
  return inPublicLocale(() => buildTeamsPages(result, rankDisplay));
}

function buildTeamsPages(
  result: BalancedTeams,
  rankDisplay: RankDisplay,
): TeamsMessage[] {
  const titleReserve = 200;
  const pages: APIEmbedField[][] = [[]];
  let budget = EMBED_TOTAL_LIMIT - titleReserve;

  const benchFields = buildBenchFields(result);
  const teamFields = buildTeamFields(
    result,
    rankDisplay,
    budget - fieldsLength(benchFields),
  );
  for (const field of [...teamFields, ...benchFields]) {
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
            ? `⚔️ ${t().result.postedTitle}`
            : `⚔️ ${t().result.postedTitlePage(page + 1, pages.length)}`,
        )
        .addFields(fields),
    ],
    components: page === 0 ? [buildTeamsMapRow(t().buttons.randomMap)] : [],
  }));
}

/**
 * Codes of custom emojis are long, so standard ones are used when the codes
 * would cut a team or exceed `budget` characters.
 */
function buildTeamFields(
  { teams }: BalancedTeams,
  rankDisplay: RankDisplay,
  budget: number,
): APIEmbedField[] {
  const fields = formatTeams(teams, rankDisplay, roleEmoji);
  const fits =
    fieldsLength(fields) <= budget &&
    fields.every(({ value }) => value.length <= EMBED_FIELD_VALUE_LIMIT);
  if (fits) return fields;

  return formatTeams(teams, rankDisplay, (role) => ROLE_EMOJI[role]).map(
    (field) => ({
      ...field,
      value: truncate(field.value, EMBED_FIELD_VALUE_LIMIT),
    }),
  );
}

function formatTeams(
  teams: BalancedTeams['teams'],
  rankDisplay: RankDisplay,
  emojiOf: (role: Role) => string,
): APIEmbedField[] {
  return teams.map((team, index) => ({
    name: `🏁 ${t().result.team(index + 1, Math.round(team.totalRating))}`,
    value: team.slots
      .map(
        (slot) =>
          `${emojiOf(slot.role)} \`${formatRankCell(slot.rating, rankDisplay)}\` ${displayName(slot.player)}`,
      )
      .join('\n'),
    inline: true,
  }));
}

function buildBenchFields({ bench }: BalancedTeams): APIEmbedField[] {
  if (bench.length === 0) return [];
  return [
    {
      name: `🪑 ${t().result.bench(bench.length)}`,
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

function fieldsLength(fields: APIEmbedField[]): number {
  return fields.reduce((sum, field) => sum + fieldLength(field), 0);
}

function fieldLength(field: APIEmbedField): number {
  return field.name.length + field.value.length;
}

/** The posted teams with a newly drawn map above them. */
export function buildTeamsWithMap(teamsEmbeds: APIEmbed[], map: string) {
  const [first, ...rest] = teamsEmbeds;
  return inPublicLocale(() => ({
    embeds: [
      EmbedBuilder.from(first).setDescription(
        `🗺️ ${t().result.map(formatMap(map))}`,
      ),
      ...rest,
    ],
    components: [buildTeamsMapRow(t().buttons.anotherMap)],
  }));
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
  return inPublicLocale(() => ({
    embeds: [
      baseEmbed()
        .setTitle(`❌ ${t().result.cancelledTitle}`)
        .setDescription(t().result.cancelled),
    ],
    components: [],
  }));
}

/** Takes the mark of `buildConfirmedEmbed` off again. */
export function buildUnconfirmedEmbed(resultEmbed: APIEmbed): EmbedBuilder {
  return EmbedBuilder.from(resultEmbed).setFooter(null);
}

/** Marks teams as played; the priorities have been updated by then. */
export function buildConfirmedEmbed(resultEmbed: APIEmbed): EmbedBuilder {
  return EmbedBuilder.from(resultEmbed).setFooter({
    text: `✅ ${t().result.confirmed}`,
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
      againButton.setLabel(t().buttons.nextGame).setEmoji('⏭️'),
      buildUndoButton(encodeChoice(choice), t().buttons.undoConfirm),
    );
  } else {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${CONFIRM_TEAMS_BUTTON_ID}:${encodeChoice(choice)}`)
        .setLabel(t().buttons.confirmTeams)
        .setStyle(ButtonStyle.Success),
      isRandomChoice(choice)
        ? againButton.setLabel(t().buttons.reroll).setEmoji('🎲')
        : againButton.setLabel(t().buttons.balanceAgain).setEmoji('🔄'),
    );
  }

  return row.addComponents(
    new ButtonBuilder()
      .setCustomId(`${BALANCE_BUTTON_ID}:open`)
      .setLabel(t().buttons.changeAlgorithm)
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel(t().buttons.back)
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
        .setLabel(t().buttons.refresh)
        .setStyle(ButtonStyle.Success),
    );
  }
  if (canUndoGame) {
    row.addComponents(
      buildUndoButton(UNDO_FROM_CHOOSER, t().buttons.undoLastGame),
    );
  }
  return row.addComponents(
    buildCompositionButton('balance'),
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel(t().buttons.back)
      .setStyle(ButtonStyle.Secondary),
  );
}
