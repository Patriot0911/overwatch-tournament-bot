import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  type TextInputBuilder,
} from 'discord.js';
import { t } from '../../../i18n';
import {
  BACK_BUTTON_ID,
  COMPOSITION_BUTTON_ID,
  COMPOSITION_MODAL_ID,
  RANK_DISPLAY_BUTTON_ID,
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
        .setTitle(`⚙️ ${t().settings.title}`)
        .setDescription(
          [
            formatComposition(composition),
            `🏁 ${t().settings.teams(teamCount)}`,
            `🔢 ${showsNumbers ? t().settings.ranksAsNumbers : t().settings.ranksAsNames}`,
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
          .setLabel(
            showsNumbers ? t().buttons.showRankNames : t().buttons.showNumbers,
          )
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${BACK_BUTTON_ID}:main`)
          .setLabel(t().buttons.back)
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
    .setLabel(t().buttons.changeComposition)
    .setStyle(ButtonStyle.Primary);
}

export function buildCompositionModal(
  { composition, teamCount }: SessionSettings,
  origin: CompositionFormOrigin,
): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`${COMPOSITION_MODAL_ID}:${origin}`)
    .setTitle(t().forms.compositionTitle)
    .addComponents(
      ...ROLES.map((role): ActionRowBuilder<TextInputBuilder> =>
        buildTextInputRow(
          role,
          t().forms.playersPerTeam[role],
          String(composition[role]),
          true,
        ),
      ),
      buildTextInputRow(
        'teamCount',
        t().forms.teamCount,
        teamCount?.toString(),
        false,
      ),
    );
}
