import { Injectable } from '@nestjs/common';
import {
  ModalBuilder,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { t } from '../../../i18n';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { ModalSubmit } from '../../discord/decorators/modal.decorator';
import { BalanceListSessionStore } from '../balance-list-session.store';
import {
  CALL_MANAGER_BUTTON_ID,
  FULL_LIST_BUTTON_ID,
  FULL_LIST_PAGE_BUTTON_ID,
  JOIN_BUTTON_ID,
  JOIN_MODAL_ID,
  LEAVE_BUTTON_ID,
  PLAYER_FORM_FIELD_DAMAGE,
  PLAYER_FORM_FIELD_SUPPORT,
  PLAYER_FORM_FIELD_TANK,
} from '../balancer.constants';
import {
  balancerPlayerInputSchema,
  emptyToUndefined,
} from '../dto/balancer-input.schema';
import { ManagerAccessService } from '../manager-access.service';
import { PublicListService } from '../public-list.service';
import {
  buildFullListMessage,
  buildManagerMessage,
  buildRankInputRow,
} from '../views/balance-list.view';
import { IssueReportCommand } from './issue-report.command';

/** Controls of the public balancer message: Join, Leave, full list and Call Manager. */
@Injectable()
export class PublicBalancerCommand {
  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly access: ManagerAccessService,
    private readonly publicList: PublicListService,
    private readonly issueReport: IssueReportCommand,
  ) {}

  @ButtonClick(JOIN_BUTTON_ID)
  async handleJoinButton(interaction: ButtonInteraction): Promise<void> {
    const players = this.sessionStore.get(interaction.message.id);
    if (!players) {
      await interaction.reply({
        content: t().common.sessionExpired,
        ephemeral: true,
      });
      return;
    }

    const existing = this.sessionStore.getPlayer(
      interaction.message.id,
      interaction.user.id,
    );

    const modal = new ModalBuilder()
      .setCustomId(`${JOIN_MODAL_ID}:join`)
      .setTitle(existing ? t().forms.updateRanksTitle : t().forms.joinTitle)
      .addComponents(
        buildRankInputRow(
          PLAYER_FORM_FIELD_TANK,
          t().roles.tank,
          existing?.tank,
        ),
        buildRankInputRow(
          PLAYER_FORM_FIELD_DAMAGE,
          t().roles.damage,
          existing?.damage,
        ),
        buildRankInputRow(
          PLAYER_FORM_FIELD_SUPPORT,
          t().roles.support,
          existing?.support,
        ),
      );

    await interaction.showModal(modal);
  }

  @ModalSubmit(JOIN_MODAL_ID)
  async handleJoinModalSubmit(
    interaction: ModalSubmitInteraction,
  ): Promise<void> {
    if (!interaction.isFromMessage()) return;

    const sessionId = interaction.message.id;
    if (!this.sessionStore.get(sessionId)) {
      await interaction.reply({
        content: t().common.sessionExpired,
        ephemeral: true,
      });
      return;
    }

    const result = balancerPlayerInputSchema.safeParse({
      discordId: interaction.user.id,
      username: interaction.user.username,
      tank: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_TANK),
      ),
      damage: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_DAMAGE),
      ),
      support: emptyToUndefined(
        interaction.fields.getTextInputValue(PLAYER_FORM_FIELD_SUPPORT),
      ),
    });
    if (!result.success) {
      await this.issueReport.reply(
        interaction,
        t().validation.formRejected,
        result.error,
      );
      return;
    }

    if (!this.sessionStore.updatePlayer(sessionId, result.data)) {
      this.sessionStore.addPlayer(sessionId, result.data);
    }

    await this.publicList.acknowledgeChange(interaction);
  }

  @ButtonClick(LEAVE_BUTTON_ID)
  async handleLeaveButton(interaction: ButtonInteraction): Promise<void> {
    const sessionId = interaction.message.id;
    if (!this.sessionStore.get(sessionId)) {
      await interaction.reply({
        content: t().common.sessionExpired,
        ephemeral: true,
      });
      return;
    }

    const players = this.sessionStore.removePlayer(
      sessionId,
      interaction.user.id,
    );
    if (!players) {
      await interaction.reply({
        content: t().common.notInList,
        ephemeral: true,
      });
      return;
    }

    await this.publicList.acknowledgeChange(interaction);
  }

  @ButtonClick(FULL_LIST_BUTTON_ID)
  async handleFullListButton(interaction: ButtonInteraction): Promise<void> {
    const message = await this.fullListPage(interaction, 0);
    if (!message) return;

    await interaction.reply({ ...message, ephemeral: true });
    const reply = await interaction.fetchReply();
    this.sessionStore.linkMessage(reply.id, interaction.message.id);
  }

  @ButtonClick(FULL_LIST_PAGE_BUTTON_ID)
  async handleFullListPage(interaction: ButtonInteraction): Promise<void> {
    const page = Number(interaction.customId.split(':').pop());
    const message = await this.fullListPage(interaction, page);
    if (message) await interaction.update(message);
  }

  private async fullListPage(interaction: ButtonInteraction, page: number) {
    const players = this.sessionStore.get(interaction.message.id);
    if (!players) {
      await interaction.reply({
        content: t().common.sessionExpired,
        ephemeral: true,
      });
      return undefined;
    }

    return buildFullListMessage(
      players,
      this.sessionStore.getSettings(interaction.message.id),
      page,
    );
  }

  @ButtonClick(CALL_MANAGER_BUTTON_ID)
  async handleCallManagerButton(interaction: ButtonInteraction): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;

    await interaction.reply({
      ...buildManagerMessage(
        players,
        this.sessionStore.getSettings(interaction.message.id),
      ),
      ephemeral: true,
    });

    const managerMessage = await interaction.fetchReply();
    this.sessionStore.linkMessage(managerMessage.id, interaction.message.id);
  }
}
