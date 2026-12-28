import { Injectable } from '@nestjs/common';
import type { ButtonInteraction, ModalSubmitInteraction } from 'discord.js';
import { t } from '../../../i18n';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { ModalSubmit } from '../../discord/decorators/modal.decorator';
import { BalanceChooserService } from '../balance-chooser.service';
import { BalanceListSessionStore } from '../balance-list-session.store';
import {
  COMPOSITION_BUTTON_ID,
  COMPOSITION_MODAL_ID,
  RANK_DISPLAY_BUTTON_ID,
  SETTINGS_BUTTON_ID,
} from '../balancer.constants';
import { compositionFormSchema } from '../dto/composition-form.schema';
import { ManagerAccessService } from '../manager-access.service';
import { PublicListService } from '../public-list.service';
import {
  buildCompositionModal,
  buildSettingsMessage,
  type CompositionFormOrigin,
} from '../views/settings.view';
import { IssueReportCommand } from './issue-report.command';

/** The "Settings" section of the ephemeral manager panel. */
@Injectable()
export class SettingsCommand {
  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly access: ManagerAccessService,
    private readonly publicList: PublicListService,
    private readonly chooser: BalanceChooserService,
    private readonly issueReport: IssueReportCommand,
  ) {}

  @ButtonClick(SETTINGS_BUTTON_ID)
  async handleSettingsButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    await interaction.update(
      buildSettingsMessage(
        this.sessionStore.getSettings(interaction.message.id),
      ),
    );
  }

  @ButtonClick(RANK_DISPLAY_BUTTON_ID)
  async handleRankDisplayButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const messageId = interaction.message.id;
    const settings = this.sessionStore.updateSettings(messageId, {
      rankDisplay: interaction.customId.endsWith(':name') ? 'name' : 'number',
    });

    await interaction.update(buildSettingsMessage(settings));
    this.publicList.refresh(messageId);
  }

  @ButtonClick(COMPOSITION_BUTTON_ID)
  async handleCompositionButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    await interaction.showModal(
      buildCompositionModal(
        this.sessionStore.getSettings(interaction.message.id),
        parseOrigin(interaction.customId),
      ),
    );
  }

  @ModalSubmit(COMPOSITION_MODAL_ID)
  async handleCompositionSubmit(
    interaction: ModalSubmitInteraction,
  ): Promise<void> {
    if (!interaction.isFromMessage()) return;

    if (!(await this.access.authorize(interaction))) return;

    const result = compositionFormSchema.safeParse({
      tank: interaction.fields.getTextInputValue('tank'),
      damage: interaction.fields.getTextInputValue('damage'),
      support: interaction.fields.getTextInputValue('support'),
      teamCount: interaction.fields.getTextInputValue('teamCount'),
    });
    if (!result.success) {
      await this.issueReport.reply(
        interaction,
        t().validation.compositionRejected,
        result.error,
      );
      return;
    }

    const messageId = interaction.message.id;
    const settings = this.sessionStore.updateSettings(messageId, result.data);
    this.publicList.changed(messageId);

    await interaction.update(
      parseOrigin(interaction.customId) === 'balance'
        ? await this.chooser.render(messageId)
        : buildSettingsMessage(settings),
    );
  }
}

function parseOrigin(customId: string): CompositionFormOrigin {
  return customId.endsWith(':balance') ? 'balance' : 'settings';
}
