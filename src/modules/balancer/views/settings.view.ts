import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  type TextInputBuilder,
} from 'discord.js';
import {
  BACK_BUTTON_ID,
  COMPOSITION_BUTTON_ID,
  COMPOSITION_MODAL_ID,
  RANK_DISPLAY_BUTTON_ID,
  ROLE_DISPLAY,
  ROLES,
} from '../balancer.constants';
import type { SessionSettings } from '../session-settings';
import { baseEmbed, buildTextInputRow } from './balance-list.view';
import { formatComposition } from './composition';

/** The screen the composition form was opened from and returns to. */
export type CompositionFormOrigin = 'settings' | 'balance';

export function buildSettingsMessage({
  composition,
  rankDisplay,
  teamCount,
}: SessionSettings) {
  const showsNumbers = rankDisplay === 'number';

  return {
    embeds: [
      baseEmbed()
        .setTitle('⚙️ Settings')
        .setDescription(
          [
            formatComposition(composition),
            `🏁 Teams: **${teamCount === undefined ? 'as many as possible' : `up to ${teamCount}`}**`,
            `🔢 Ranks are shown as **${showsNumbers ? 'numbers' : 'names'}**`,
          ].join('\n'),
        ),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        buildCompositionButton('settings'),
        new ButtonBuilder()
          .setCustomId(
            `${RANK_DISPLAY_BUTTON_ID}:${showsNumbers ? 'name' : 'number'}`,
          )
          .setLabel(showsNumbers ? 'Show rank names' : 'Show numbers')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${BACK_BUTTON_ID}:main`)
          .setLabel('Back')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildCompositionButton(
  origin: CompositionFormOrigin,
): ButtonBuilder {
  return new ButtonBuilder()
    .setCustomId(`${COMPOSITION_BUTTON_ID}:${origin}`)
    .setLabel('Change composition')
    .setStyle(ButtonStyle.Primary);
}

export function buildCompositionModal(
  { composition, teamCount }: SessionSettings,
  origin: CompositionFormOrigin,
): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`${COMPOSITION_MODAL_ID}:${origin}`)
    .setTitle('Team composition')
    .addComponents(
      ...ROLES.map((role): ActionRowBuilder<TextInputBuilder> =>
        buildTextInputRow(
          role,
          `${ROLE_DISPLAY[role].label} players per team`,
          String(composition[role]),
          true,
        ),
      ),
      buildTextInputRow(
        'teamCount',
        'Teams (empty = as many as possible)',
        teamCount?.toString(),
        false,
      ),
    );
}
