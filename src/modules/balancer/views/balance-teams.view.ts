import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type APIEmbedField,
  type EmbedBuilder,
} from 'discord.js';
import {
  encodeChoice,
  type BalanceChoice,
  type BalanceMode,
} from '../balance-choice';
import {
  BACK_BUTTON_ID,
  BALANCE_BUTTON_ID,
  BALANCE_SELECT_ID,
  EMBED_FIELD_COUNT_LIMIT,
  EMBED_FIELD_VALUE_LIMIT,
  EMBED_TOTAL_LIMIT,
  REROLL_BUTTON_ID,
  ROLE_DISPLAY,
  SELECT_OPTION_TEXT_LIMIT,
  VARIETY_LEVELS,
  type AlgorithmName,
  type RankDisplay,
} from '../balancer.constants';
import type { TeamPlan } from '../core/problem';
import type { BalancedTeams } from '../interfaces/balanced-teams.interface';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import { baseEmbed } from './balance-list.view';
import { formatRankCell } from './rank-display';
import { truncate } from './text';

const MODE_DISPLAY: Record<BalanceMode, { emoji: string; label: string }> = {
  accurate: { emoji: '🎯', label: 'Accurate' },
  varied: { emoji: '🎲', label: 'Varied' },
  wide: { emoji: '🎲', label: 'Wide' },
};

const MAX_RESULT_NAME_LENGTH = 20;

export interface AlgorithmOption {
  name: AlgorithmName;
  description: string;
  supportsVariety: boolean;
}

function algorithmLabel(name: AlgorithmName): string {
  const text = name.replace(/-/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function percent(factor: number): string {
  return `${Math.round(factor * 100)}%`;
}

export function buildBalanceChooserEmbed(
  playerCount: number,
  plan: TeamPlan,
): EmbedBuilder {
  const { teamCount, teamSize, benchCount, enough } = plan;
  const summary = enough
    ? `👥 **${playerCount}** players → **${teamCount}** teams of **${teamSize}**${benchCount > 0 ? ` · 🪑 **${benchCount}** on the bench` : ''}`
    : `⚠️ **${playerCount}** players is too few: at least **${teamCount * teamSize}** are needed for ${teamCount} teams of ${teamSize}`;

  return baseEmbed()
    .setTitle('⚖️ Balance teams')
    .setDescription(
      [
        summary,
        '',
        '**Pick an algorithm and a mode**',
        `${MODE_DISPLAY.accurate.emoji} **Accurate**: the single best split found`,
        `${MODE_DISPLAY.varied.emoji} **Varied**: a random pick among all distinct splits up to ${percent(VARIETY_LEVELS.varied)} off the best`,
        `${MODE_DISPLAY.wide.emoji} **Wide**: the same, with up to ${percent(VARIETY_LEVELS.wide)} room, so more variety`,
        '',
        '*Varied and Wide are available for algorithms that can list many splits.*',
        '*When players are left over, Simulated annealing and Exhaustive choose who sits out to get the best balance (Varied and Wide change it between runs); the other algorithms bench the weakest players.*',
      ].join('\n'),
    );
}

export function buildBalanceChooserComponents(
  algorithms: AlgorithmOption[],
): [
  ActionRowBuilder<StringSelectMenuBuilder>,
  ActionRowBuilder<ButtonBuilder>,
] {
  const options = algorithms.flatMap(
    ({ name, description, supportsVariety }) => {
      const modes: BalanceMode[] = supportsVariety
        ? ['accurate', 'varied', 'wide']
        : ['accurate'];

      return modes.map((mode) => ({
        label: `${algorithmLabel(name)} · ${MODE_DISPLAY[mode].label}`,
        description: truncate(
          mode === 'accurate'
            ? description
            : `Random pick among distinct splits up to ${percent(VARIETY_LEVELS[mode])} off the best`,
          SELECT_OPTION_TEXT_LIMIT,
        ),
        value: encodeChoice({ algorithm: name, mode }),
        emoji: MODE_DISPLAY[mode].emoji,
      }));
    },
  );

  const selectRow =
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${BALANCE_SELECT_ID}:choose`)
        .setPlaceholder('Choose algorithm and mode')
        .addOptions(options),
    );

  return [selectRow, buildBackRow()];
}

export function buildBalanceResultEmbed(
  result: BalancedTeams,
  choice: BalanceChoice,
  rankDisplay: RankDisplay,
): EmbedBuilder {
  const { metrics, variety } = result;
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

  const embed = baseEmbed().setTitle('⚖️ Balanced teams');

  const benchFields: APIEmbedField[] =
    result.bench.length === 0
      ? []
      : [
          {
            name: `🪑 Bench · ${result.bench.length}`,
            value: truncate(
              result.bench.map((player) => displayName(player)).join(', '),
              EMBED_FIELD_VALUE_LIMIT,
            ),
          },
        ];
  const teamFields = result.teams.map((team, index) => ({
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

function displayName(player: BalancerPlayerInput): string {
  return escapeMarkdown(truncate(player.username, MAX_RESULT_NAME_LENGTH));
}

function fieldLength(field: APIEmbedField): number {
  return field.name.length + field.value.length;
}

export function buildBalanceResultRow(
  choice: BalanceChoice,
): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();

  if (choice.mode !== 'accurate') {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${REROLL_BUTTON_ID}:${encodeChoice(choice)}`)
        .setLabel('Re-roll')
        .setEmoji('🎲')
        .setStyle(ButtonStyle.Success),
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

function buildBackRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel('Back')
      .setStyle(ButtonStyle.Secondary),
  );
}
