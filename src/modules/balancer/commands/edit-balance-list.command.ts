import { Injectable } from '@nestjs/common';
import {
  ModalBuilder,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { ModalSubmit } from '../../discord/decorators/modal.decorator';
import { SelectMenu } from '../../discord/decorators/select-menu.decorator';
import { BalanceListSessionStore } from '../balance-list-session.store';
import {
  BACK_BUTTON_ID,
  EDIT_LIST_BUTTON_ID,
  EDIT_LIST_PAGE_BUTTON_ID,
  EDIT_LIST_SELECT_ID,
  EDIT_PLAYER_BUTTON_ID,
  EDIT_PLAYER_MODAL_ID,
  FORM_REJECTED_MESSAGE,
  MODAL_TITLE_LIMIT,
  PLAYER_FORM_FIELD_DAMAGE,
  PLAYER_FORM_FIELD_SUPPORT,
  PLAYER_FORM_FIELD_TANK,
  RANK_DISPLAY_BUTTON_ID,
  REMOVE_PLAYER_BUTTON_ID,
} from '../balancer.constants';
import {
  balancerPlayerInputSchema,
  type BalancerPlayerInput,
  emptyToUndefined,
} from '../dto/balancer-input.schema';
import { refreshPublicList } from '../balance-list.publisher';
import { ManagerAccessService } from '../manager-access.service';
import { encodePlayerRef, parsePlayerRef } from '../player-ref';
import {
  buildEditListComponents,
  buildListEmbed,
  buildManagerMessage,
  buildPlayerActionsRow,
  buildPlayerSummaryEmbed,
  buildRankInputRow,
} from '../views/balance-list.view';
import { truncate } from '../views/text';
import { IssueReportCommand } from './issue-report.command';

@Injectable()
export class EditBalanceListCommand {
  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly access: ManagerAccessService,
    private readonly issueReport: IssueReportCommand,
  ) {}

  @ButtonClick(EDIT_LIST_BUTTON_ID)
  async handleEditListButton(interaction: ButtonInteraction): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;
    if (players.length === 0) {
      await interaction.reply({
        content: 'The list is empty.',
        ephemeral: true,
      });
      return;
    }

    const rankDisplay = this.sessionStore.getRankDisplay(
      interaction.message.id,
    );
    await interaction.update({
      embeds: [buildListEmbed(players, rankDisplay)],
      components: buildEditListComponents(players, 0, rankDisplay),
    });
  }

  @ButtonClick(EDIT_LIST_PAGE_BUTTON_ID)
  async handleEditListPageButton(
    interaction: ButtonInteraction,
  ): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;

    if (players.length === 0) {
      await this.showMainPanel(interaction, players);
      return;
    }

    const page = Number(interaction.customId.split(':').pop());

    const rankDisplay = this.sessionStore.getRankDisplay(
      interaction.message.id,
    );
    await interaction.update({
      embeds: [buildListEmbed(players, rankDisplay)],
      components: buildEditListComponents(players, page, rankDisplay),
    });
  }

  @SelectMenu(EDIT_LIST_SELECT_ID)
  async handleEditListSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    if (!interaction.isStringSelectMenu()) return;
    if (!(await this.access.authorize(interaction))) return;

    const player = this.sessionStore.getPlayer(
      interaction.message.id,
      interaction.values[0],
    );
    if (!player) {
      await interaction.reply({
        content: 'Player not found, the list may have changed.',
        ephemeral: true,
      });
      return;
    }

    await interaction.update({
      embeds: [buildPlayerSummaryEmbed(player)],
      components: [buildPlayerActionsRow(player)],
    });
  }

  @ButtonClick(EDIT_PLAYER_BUTTON_ID)
  async handleEditPlayerButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const player = this.sessionStore.getPlayer(
      interaction.message.id,
      parsePlayerRef(interaction.customId),
    );
    if (!player) {
      await interaction.reply({
        content: 'Player not found, the list may have changed.',
        ephemeral: true,
      });
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(
        `${EDIT_PLAYER_MODAL_ID}:${encodePlayerRef(player.discordId)}`,
      )
      .setTitle(truncate(`Edit ranks: ${player.username}`, MODAL_TITLE_LIMIT))
      .addComponents(
        buildRankInputRow(PLAYER_FORM_FIELD_TANK, 'Tank', player.tank),
        buildRankInputRow(PLAYER_FORM_FIELD_DAMAGE, 'Damage', player.damage),
        buildRankInputRow(PLAYER_FORM_FIELD_SUPPORT, 'Support', player.support),
      );

    await interaction.showModal(modal);
  }

  @ModalSubmit(EDIT_PLAYER_MODAL_ID)
  async handleEditPlayerModalSubmit(
    interaction: ModalSubmitInteraction,
  ): Promise<void> {
    if (!interaction.isFromMessage()) return;
    if (!(await this.access.authorize(interaction))) return;

    const sessionId = interaction.message.id;
    const current = this.sessionStore.getPlayer(
      sessionId,
      parsePlayerRef(interaction.customId),
    );
    if (!current) {
      await interaction.reply({
        content: 'Player not found, the list may have changed.',
        ephemeral: true,
      });
      return;
    }

    const candidate = {
      ...current,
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
        FORM_REJECTED_MESSAGE,
        result.error,
      );
      return;
    }

    const players = this.sessionStore.updatePlayer(sessionId, result.data);
    if (!players) {
      await interaction.reply({
        content: 'Player not found, the list may have changed.',
        ephemeral: true,
      });
      return;
    }

    await interaction.update(
      buildManagerMessage(
        players,
        this.sessionStore.getRankDisplay(interaction.message.id),
      ),
    );
    await refreshPublicList(
      interaction,
      this.sessionStore.resolve(interaction.message.id),
      players,
      this.sessionStore.getRankDisplay(interaction.message.id),
    );
  }

  @ButtonClick(REMOVE_PLAYER_BUTTON_ID)
  async handleRemovePlayerButton(
    interaction: ButtonInteraction,
  ): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const players = this.sessionStore.removePlayer(
      interaction.message.id,
      parsePlayerRef(interaction.customId),
    );
    if (!players) {
      await interaction.reply({
        content: 'Player not found, the list may have changed.',
        ephemeral: true,
      });
      return;
    }

    await interaction.update(
      buildManagerMessage(
        players,
        this.sessionStore.getRankDisplay(interaction.message.id),
      ),
    );
    await refreshPublicList(
      interaction,
      this.sessionStore.resolve(interaction.message.id),
      players,
      this.sessionStore.getRankDisplay(interaction.message.id),
    );
  }

  @ButtonClick(BACK_BUTTON_ID)
  async handleBackButton(interaction: ButtonInteraction): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;

    await this.showMainPanel(interaction, players);
  }

  @ButtonClick(RANK_DISPLAY_BUTTON_ID)
  async handleRankDisplayButton(interaction: ButtonInteraction): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;

    const messageId = interaction.message.id;
    const rankDisplay = interaction.customId.endsWith(':name')
      ? 'name'
      : 'number';
    this.sessionStore.setRankDisplay(messageId, rankDisplay);

    await this.showMainPanel(interaction, players);
    await refreshPublicList(
      interaction,
      this.sessionStore.resolve(messageId),
      players,
      rankDisplay,
    );
  }

  private async showMainPanel(
    interaction: ButtonInteraction,
    players: BalancerPlayerInput[],
  ): Promise<void> {
    await interaction.update(
      buildManagerMessage(
        players,
        this.sessionStore.getRankDisplay(interaction.message.id),
      ),
    );
  }
}
