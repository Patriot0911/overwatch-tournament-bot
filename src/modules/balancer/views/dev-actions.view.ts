import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  UserSelectMenuBuilder,
  type EmbedBuilder,
} from 'discord.js';
import { inPublicLocale, t } from '../../../i18n';
import {
  APPLY_JSON_BUTTON_ID,
  BACK_BUTTON_ID,
  COPY_JSON_BUTTON_ID,
  DEV_BUTTON_ID,
  END_SESSION_BUTTON_ID,
  END_SESSION_CONFIRM_BUTTON_ID,
  RESPAWN_BUTTON_ID,
  SET_OWNER_BUTTON_ID,
  SET_OWNER_SELECT_ID,
} from '../balancer.constants';
import { baseEmbed } from './balance-list.view';

function ownerLine(ownerId: string | undefined): string {
  return `👑 ${t().dev.owner(ownerId && `<@${ownerId}>`)}`;
}

export function buildDevPanelEmbed(
  playerCount: number,
  ownerId: string | undefined,
): EmbedBuilder {
  return baseEmbed()
    .setTitle(`🛠️ ${t().dev.title}`)
    .setDescription(
      [
        `👥 ${t().dev.players(playerCount)}`,
        ownerLine(ownerId),
        '',
        `📋 ${t().dev.copyJsonHelp}`,
        `📥 ${t().dev.applyJsonHelp}`,
        `🔁 ${t().dev.respawnHelp}`,
        `👑 ${t().dev.setOwnerHelp}`,
        `⛔ ${t().dev.endSessionHelp}`,
      ].join('\n'),
    );
}

export function buildDevPanelRows(): [
  ActionRowBuilder<ButtonBuilder>,
  ActionRowBuilder<ButtonBuilder>,
] {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${COPY_JSON_BUTTON_ID}:copy`)
        .setLabel(t().buttons.copyJson)
        .setEmoji('📋')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${APPLY_JSON_BUTTON_ID}:apply`)
        .setLabel(t().buttons.applyJson)
        .setEmoji('📥')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${RESPAWN_BUTTON_ID}:respawn`)
        .setLabel(t().buttons.respawn)
        .setEmoji('🔁')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${SET_OWNER_BUTTON_ID}:open`)
        .setLabel(t().buttons.setOwner)
        .setEmoji('👑')
        .setStyle(ButtonStyle.Primary),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${END_SESSION_BUTTON_ID}:ask`)
        .setLabel(t().buttons.endSession)
        .setEmoji('⛔')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`${BACK_BUTTON_ID}:main`)
        .setLabel(t().buttons.back)
        .setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export function buildSetOwnerEmbed(ownerId: string | undefined): EmbedBuilder {
  return baseEmbed()
    .setTitle(`👑 ${t().buttons.setOwner}`)
    .setDescription(
      [
        ownerLine(ownerId),
        '',
        t().dev.pickOwner,
        `*${t().dev.pickOwnerWarning}*`,
      ].join('\n'),
    );
}

export function buildOwnershipTransferredEmbed(ownerId: string): EmbedBuilder {
  return baseEmbed()
    .setTitle(`👑 ${t().dev.transferredTitle}`)
    .setDescription(t().dev.transferred(`<@${ownerId}>`));
}

export function buildSetOwnerComponents(): [
  ActionRowBuilder<UserSelectMenuBuilder>,
  ActionRowBuilder<ButtonBuilder>,
] {
  return [
    new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId(`${SET_OWNER_SELECT_ID}:pick`)
        .setPlaceholder(t().dev.ownerPlaceholder)
        .setMinValues(1)
        .setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${DEV_BUTTON_ID}:open`)
        .setLabel(t().buttons.cancel)
        .setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export function buildEndSessionConfirmEmbed(playerCount: number): EmbedBuilder {
  return baseEmbed()
    .setTitle(`⚠️ ${t().dev.endTitle}`)
    .setDescription(t().dev.endWarning(playerCount));
}

export function buildEndSessionConfirmRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${DEV_BUTTON_ID}:open`)
      .setLabel(t().buttons.cancel)
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${END_SESSION_CONFIRM_BUTTON_ID}:confirm`)
      .setLabel(t().buttons.endSessionConfirm)
      .setStyle(ButtonStyle.Danger),
  );
}

export function buildSessionEndedEmbed(): EmbedBuilder {
  return baseEmbed()
    .setTitle(`✅ ${t().dev.endedTitle}`)
    .setDescription(t().dev.ended);
}

/** Replaces the old public message after the balancer was posted again. */
export function buildMovedEmbed(newMessageUrl: string): EmbedBuilder {
  return inPublicLocale(() =>
    baseEmbed()
      .setTitle(`⚖️ ${t().list.movedTitle}`)
      .setDescription(t().list.moved(newMessageUrl)),
  );
}
