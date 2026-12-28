import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  escapeMarkdown,
} from 'discord.js';
import {
  ADD_PLAYER_BUTTON_ID,
  BACK_BUTTON_ID,
  BALANCE_BUTTON_ID,
  BALANCE_LIST_BANNER_URL,
  BALANCE_LIST_COLOR,
  CALL_MANAGER_BUTTON_ID,
  DEV_BUTTON_ID,
  EDIT_LIST_BUTTON_ID,
  EDIT_LIST_PAGE_BUTTON_ID,
  EDIT_LIST_PAGE_SIZE,
  EDIT_LIST_SELECT_ID,
  EDIT_PLAYER_BUTTON_ID,
  EMBED_DESCRIPTION_LIMIT,
  FULL_LIST_BUTTON_ID,
  FULL_LIST_PAGE_BUTTON_ID,
  JOIN_BUTTON_ID,
  LEAVE_BUTTON_ID,
  REMOVE_PLAYER_BUTTON_ID,
  ROLE_DISPLAY,
  ROLES,
  SELECT_OPTION_TEXT_LIMIT,
  SETTINGS_BUTTON_ID,
  type RankDisplay,
} from '../balancer.constants';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import { encodePlayerRef } from '../player-ref';
import { formatRankInput, formatRankValue } from '../rank-parser';
import type { AnalysisState } from '../interfaces/analysis-state.interface';
import type { SessionSettings } from '../session-settings';
import { formatAvailability, formatPriorities } from './availability';
import { formatComposition } from './composition';
import { buildPagerRow, clampPage } from './pager.view';
import { buildPlayerTable } from './player-table';
import { truncate } from './text';

const MAX_TITLE_NAME_LENGTH = 100;

const FULL_LIST_PAGE_SIZE = 50;

/** Facts about the list that only the public message shows. */
export interface PublicListDetails {
  analysis: AnalysisState;
  priorities: Record<string, number>;
}

export function buildListEmbed(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
  details?: PublicListDetails,
): EmbedBuilder {
  return baseEmbed()
    .setTitle('⚖️ Balance list')
    .setDescription(
      buildListDescription(players, settings, {
        details,
        emptyHint: 'Press **Join** to sign up.',
      }).text,
    );
}

export function buildPublicMessage(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
  details?: PublicListDetails,
) {
  const { hidden } = buildListDescription(players, settings, { details });
  return {
    embeds: [buildListEmbed(players, settings, details)],
    components: [buildPublicButtonsRow(hidden > 0)],
  };
}

export function buildClosedMessage(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
) {
  return {
    embeds: [
      baseEmbed()
        .setTitle('⚖️ Balance list · session ended')
        .setDescription(buildListDescription(players, settings).text),
    ],
    components: [],
  };
}

export function buildManagerMessage(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
) {
  return {
    embeds: [buildListEmbed(players, settings)],
    components: [buildManagerButtonsRow(players)],
  };
}

export function buildFullListMessage(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
  requestedPage: number,
) {
  const totalPages = Math.max(
    1,
    Math.ceil(players.length / FULL_LIST_PAGE_SIZE),
  );
  const page = clampPage(requestedPage, totalPages);
  const start = page * FULL_LIST_PAGE_SIZE;
  const { table } = buildPlayerTable(
    players.slice(start, start + FULL_LIST_PAGE_SIZE),
    {
      rankDisplay: settings.rankDisplay,
      limit: EMBED_DESCRIPTION_LIMIT,
      firstNumber: start + 1,
    },
  );

  return {
    embeds: [
      baseEmbed()
        .setTitle(`⚖️ Full list · page ${page + 1} of ${totalPages}`)
        .setDescription(table),
    ],
    components: [buildPagerRow(FULL_LIST_PAGE_BUTTON_ID, page, totalPages)],
  };
}

function buildPublicButtonsRow(
  hasHiddenPlayers: boolean,
): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${JOIN_BUTTON_ID}:join`)
      .setLabel('Join')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`${LEAVE_BUTTON_ID}:leave`)
      .setLabel('Leave')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`${CALL_MANAGER_BUTTON_ID}:call`)
      .setLabel('Call Manager')
      .setStyle(ButtonStyle.Secondary),
  );

  if (hasHiddenPlayers) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${FULL_LIST_BUTTON_ID}:open`)
        .setLabel('Show full list')
        .setStyle(ButtonStyle.Secondary),
    );
  }
  return row;
}

function buildManagerButtonsRow(
  players: BalancerPlayerInput[],
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${ADD_PLAYER_BUTTON_ID}:add`)
      .setLabel('Add Player')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`${EDIT_LIST_BUTTON_ID}:0`)
      .setLabel('Edit List')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(players.length === 0),
    new ButtonBuilder()
      .setCustomId(`${BALANCE_BUTTON_ID}:open`)
      .setLabel('Balance')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(players.length < 2),
    new ButtonBuilder()
      .setCustomId(`${SETTINGS_BUTTON_ID}:open`)
      .setLabel('Settings')
      .setEmoji('⚙️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${DEV_BUTTON_ID}:open`)
      .setLabel('Dev')
      .setEmoji('🛠️')
      .setStyle(ButtonStyle.Secondary),
  );
}

export function buildEditListComponents(
  players: BalancerPlayerInput[],
  requestedPage: number,
  rankDisplay: RankDisplay,
): [
  ActionRowBuilder<StringSelectMenuBuilder>,
  ActionRowBuilder<ButtonBuilder>,
] {
  const totalPages = Math.max(
    1,
    Math.ceil(players.length / EDIT_LIST_PAGE_SIZE),
  );
  // The list may have shrunk since the page button was rendered.
  const page = clampPage(requestedPage, totalPages);
  const start = page * EDIT_LIST_PAGE_SIZE;
  const pagePlayers = players.slice(start, start + EDIT_LIST_PAGE_SIZE);

  const selectRow =
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${EDIT_LIST_SELECT_ID}:${page}`)
        .setPlaceholder('Select a player to edit or remove')
        .addOptions(
          pagePlayers.map((player) => ({
            label: truncate(player.username, SELECT_OPTION_TEXT_LIMIT),
            description: playerRanksText(player, rankDisplay),
            value: player.discordId,
          })),
        ),
    );

  const navRow = buildPagerRow(
    EDIT_LIST_PAGE_BUTTON_ID,
    page,
    totalPages,
  ).addComponents(
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel('Back')
      .setStyle(ButtonStyle.Secondary),
  );

  return [selectRow, navRow];
}

export function buildPlayerActionsRow(
  player: BalancerPlayerInput,
): ActionRowBuilder<ButtonBuilder> {
  const playerRef = encodePlayerRef(player.discordId);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${EDIT_PLAYER_BUTTON_ID}:${playerRef}`)
      .setLabel('Edit ranks')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`${REMOVE_PLAYER_BUTTON_ID}:${playerRef}`)
      .setLabel('Remove player')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`${BACK_BUTTON_ID}:main`)
      .setLabel('Back')
      .setStyle(ButtonStyle.Secondary),
  );
}

export function buildPlayerSummaryEmbed(
  player: BalancerPlayerInput,
): EmbedBuilder {
  return baseEmbed()
    .setTitle(escapeMarkdown(truncate(player.username, MAX_TITLE_NAME_LENGTH)))
    .setDescription(
      `\`${player.discordId}\`\n\n${playerRoleLines(player).join('\n')}`,
    );
}

export function buildTextInputRow(
  customId: string,
  label: string,
  value: string | undefined,
  required: boolean,
): ActionRowBuilder<TextInputBuilder> {
  const input = new TextInputBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(TextInputStyle.Short)
    .setRequired(required);

  if (value !== undefined) {
    input.setValue(value);
  }

  return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
}

export function buildRankInputRow(
  customId: string,
  label: string,
  value: number | undefined,
): ActionRowBuilder<TextInputBuilder> {
  return buildTextInputRow(
    customId,
    label,
    value !== undefined ? formatRankInput(value) : undefined,
    false,
  );
}

export function baseEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(BALANCE_LIST_COLOR)
    .setImage(BALANCE_LIST_BANNER_URL);
}

function playerRanksText(
  player: BalancerPlayerInput,
  rankDisplay: RankDisplay,
): string {
  return ROLES.flatMap((role) => {
    const rating = player[role];
    return rating === undefined
      ? []
      : [
          `${ROLE_DISPLAY[role].label} ${rankDisplay === 'number' ? rating : formatRankValue(rating)}`,
        ];
  }).join(' · ');
}

function playerRoleLines(player: BalancerPlayerInput): string[] {
  return ROLES.flatMap((role) => {
    const rating = player[role];
    if (rating === undefined) return [];

    const { emoji, label } = ROLE_DISPLAY[role];
    return [`${emoji} ${label} · **${formatRankValue(rating)}** \`${rating}\``];
  });
}

function buildListSummary(players: BalancerPlayerInput[]): string {
  const count = players.length;
  const roleCounts = ROLES.map((role) => {
    const { emoji } = ROLE_DISPLAY[role];
    const capable = players.filter((player) => player[role] !== undefined);
    return `${emoji} **${capable.length}**`;
  }).join(' · ');

  return `👥 **${count}** player${count === 1 ? '' : 's'} · can play ${roleCounts}`;
}

// Players that do not fit into the embed are still in the list, only hidden.
function buildListDescription(
  players: BalancerPlayerInput[],
  settings: SessionSettings,
  {
    details,
    emptyHint = '',
  }: { details?: PublicListDetails; emptyHint?: string } = {},
): { text: string; hidden: number } {
  const summary = `${buildListSummary(players)}\n${formatComposition(settings.composition)}`;
  if (players.length === 0) {
    return {
      text: `${summary}\n\n*${emptyHint ? `No players yet. ${emptyHint}` : 'No players.'}*`,
      hidden: 0,
    };
  }

  const footer = details
    ? [
        ...formatAvailability(details.analysis, settings),
        formatPriorities(players, details.priorities),
      ]
        .filter((line) => line !== undefined)
        .map((line) => `\n${line}`)
        .join('')
    : '';

  const moreNoteReserve = 60;
  const { table, shown } = buildPlayerTable(players, {
    rankDisplay: settings.rankDisplay,
    limit:
      EMBED_DESCRIPTION_LIMIT -
      summary.length -
      footer.length -
      moreNoteReserve,
  });
  const hidden = players.length - shown;
  const note = hidden > 0 ? `\n*…and ${hidden} more player(s)*` : '';

  return { text: `${summary}\n${table}${note}${footer}`, hidden };
}
