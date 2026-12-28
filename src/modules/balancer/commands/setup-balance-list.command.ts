import { Injectable } from '@nestjs/common';
import {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { t } from '../../../i18n';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { Command } from '../../discord/decorators/command.decorator';
import { ModalSubmit } from '../../discord/decorators/modal.decorator';
import { BalanceListSessionStore } from '../balance-list-session.store';
import {
  ADD_PLAYER_BUTTON_ID,
  ADD_PLAYER_MODAL_ID,
  PLAYER_FORM_FIELD_DAMAGE,
  PLAYER_FORM_FIELD_DISCORD_ID,
  PLAYER_FORM_FIELD_SUPPORT,
  PLAYER_FORM_FIELD_TANK,
  PLAYER_FORM_FIELD_USERNAME,
  SETUP_BALANCE_LIST_MODAL_ID,
  SETUP_BALANCE_LIST_MODAL_INPUT_ID,
  SETUP_BALANCER_IMPORT_OPTION,
} from '../balancer.constants';
import {
  balancerInputSchema,
  balancerPlayerInputSchema,
  type BalancerPlayerInput,
  emptyToUndefined,
} from '../dto/balancer-input.schema';
import { ManagerAccessService } from '../manager-access.service';
import { PublicListService } from '../public-list.service';
import { DEFAULT_SESSION_SETTINGS } from '../session-settings';
import {
  buildManagerMessage,
  buildPublicMessage,
  buildRankInputRow,
  buildTextInputRow,
} from '../views/balance-list.view';
import { IssueReportCommand } from './issue-report.command';
import setupBalanceListMeta from './setup-balance-list.meta';

@Injectable()
export class SetupBalanceListCommand {
  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly access: ManagerAccessService,
    private readonly publicList: PublicListService,
    private readonly issueReport: IssueReportCommand,
  ) {}

  @Command(setupBalanceListMeta())
  async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    if (interaction.options.getBoolean(SETUP_BALANCER_IMPORT_OPTION)) {
      await this.showImportModal(interaction);
      return;
    }

    await this.startSession(interaction, []);
  }

  private async startSession(
    interaction: ChatInputCommandInteraction | ModalSubmitInteraction,
    players: BalancerPlayerInput[],
  ): Promise<void> {
    await interaction.reply(
      buildPublicMessage(players, DEFAULT_SESSION_SETTINGS, {
        analysis: { status: 'pending' },
        priorities: {},
      }),
    );

    const message = await interaction.fetchReply();
    this.sessionStore.set(message.id, players, interaction.user.id);
    this.publicList.track(message);
  }

  private async showImportModal(
    interaction: ChatInputCommandInteraction,
  ): Promise<void> {
    const playersInput = new TextInputBuilder()
      .setCustomId(SETUP_BALANCE_LIST_MODAL_INPUT_ID)
      .setLabel(t().forms.playersJson)
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder(
        '[{"discordId":"...","username":"...","tank":"Gold 3","support":"Emerald 5"}]',
      )
      .setRequired(true);

    const modal = new ModalBuilder()
      .setCustomId(`${SETUP_BALANCE_LIST_MODAL_ID}:submit`)
      .setTitle(t().forms.setupTitle)
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(playersInput),
      );

    await interaction.showModal(modal);
  }

  @ModalSubmit(SETUP_BALANCE_LIST_MODAL_ID)
  async handleSubmit(interaction: ModalSubmitInteraction): Promise<void> {
    const raw = interaction.fields.getTextInputValue(
      SETUP_BALANCE_LIST_MODAL_INPUT_ID,
    );

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      await interaction.reply({
        content: t().validation.invalidJson,
        ephemeral: true,
      });
      return;
    }

    const result = balancerInputSchema.safeParse(parsedJson);
    if (!result.success) {
      await this.issueReport.reply(
        interaction,
        t().validation.invalidPlayers,
        result.error,
      );
      return;
    }

    await this.startSession(interaction, result.data);
  }

  @ButtonClick(ADD_PLAYER_BUTTON_ID)
  async handleAddPlayerButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const modal = new ModalBuilder()
      .setCustomId(`${ADD_PLAYER_MODAL_ID}:add`)
      .setTitle(t().forms.addPlayerTitle)
      .addComponents(
        buildTextInputRow(
          PLAYER_FORM_FIELD_DISCORD_ID,
          t().forms.discordId,
          undefined,
          true,
        ),
        buildTextInputRow(
          PLAYER_FORM_FIELD_USERNAME,
          t().forms.username,
          undefined,
          true,
        ),
        buildRankInputRow(PLAYER_FORM_FIELD_TANK, t().roles.tank, undefined),
        buildRankInputRow(
          PLAYER_FORM_FIELD_DAMAGE,
          t().roles.damage,
          undefined,
        ),
        buildRankInputRow(
          PLAYER_FORM_FIELD_SUPPORT,
          t().roles.support,
          undefined,
        ),
      );

    await interaction.showModal(modal);
  }

  @ModalSubmit(ADD_PLAYER_MODAL_ID)
  async handleAddPlayerModalSubmit(
    interaction: ModalSubmitInteraction,
  ): Promise<void> {
    if (!interaction.isFromMessage()) return;

    const current = await this.access.authorize(interaction);
    if (!current) return;

    const sessionId = interaction.message.id;
    const candidate = {
      discordId: interaction.fields
        .getTextInputValue(PLAYER_FORM_FIELD_DISCORD_ID)
        .trim(),
      username: interaction.fields
        .getTextInputValue(PLAYER_FORM_FIELD_USERNAME)
        .trim(),
      tank: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_TANK),
      ),
      damage: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_DAMAGE),
      ),
      support: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_SUPPORT),
      ),
    };

    const result = balancerPlayerInputSchema.safeParse(candidate);
    if (!result.success) {
      await this.issueReport.reply(
        interaction,
        t().validation.formRejected,
        result.error,
      );
      return;
    }

    if (current.some((player) => player.discordId === result.data.discordId)) {
      await interaction.reply({
        content: t().common.alreadyInList(result.data.discordId),
        ephemeral: true,
      });
      return;
    }

    const players = this.sessionStore.addPlayer(sessionId, result.data)!;

    await interaction.update(
      buildManagerMessage(
        players,
        this.sessionStore.getSettings(interaction.message.id),
      ),
    );
    this.publicList.changed(interaction.message.id);
  }
}
