import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ChatInputCommandInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { Command } from '../../discord/decorators/command.decorator';
import { ModalSubmit } from '../../discord/decorators/modal.decorator';
import {
  BALANCE_TEAMS_MODAL_ID,
  BALANCE_TEAMS_MODAL_INPUT_ID,
  BALANCE_TEAMS_MODAL_OPTIONS_ID,
  DEFAULT_ALGORITHM,
  DEFAULT_RANK_DISPLAY,
} from '../balancer.constants';
import { BalancerWorkerService } from '../balancer-worker.service';
import {
  BalancerService,
  InvalidBalancerInputError,
} from '../balancer.service';
import {
  balancerInputSchema,
  tryParseJson,
} from '../dto/balancer-input.schema';
import { balancerOptionsSchema } from '../dto/balancer-options.schema';
import { buildBalanceResultEmbed } from '../views/balance-teams.view';
import balanceTeamsMeta from './balance-teams.meta';
import { IssueReportCommand } from './issue-report.command';

@Injectable()
export class BalanceTeamsCommand {
  constructor(
    private readonly balancerService: BalancerService,
    private readonly worker: BalancerWorkerService,
    private readonly issueReport: IssueReportCommand,
  ) {}

  @Command(balanceTeamsMeta())
  async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    const algorithm =
      interaction.options.getString('algorithm') ?? DEFAULT_ALGORITHM;

    const playersInput = new TextInputBuilder()
      .setCustomId(BALANCE_TEAMS_MODAL_INPUT_ID)
      .setLabel('Players JSON')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder(
        '[{"discordId":"1","username":"a","tank":3000,"support":2500}]',
      )
      .setRequired(true);

    const optionsInput = new TextInputBuilder()
      .setCustomId(BALANCE_TEAMS_MODAL_OPTIONS_ID)
      .setLabel('Options JSON (optional)')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder(
        '{"teamCount":2,"composition":{"tank":1,"damage":2,"support":2},"roleWeights":{"tank":1.6}}',
      )
      .setRequired(false);

    const modal = new ModalBuilder()
      .setCustomId(`${BALANCE_TEAMS_MODAL_ID}:${algorithm}`)
      .setTitle('Balance teams')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(playersInput),
        new ActionRowBuilder<TextInputBuilder>().addComponents(optionsInput),
      );

    await interaction.showModal(modal);
  }

  @ModalSubmit(BALANCE_TEAMS_MODAL_ID)
  async handleSubmit(interaction: ModalSubmitInteraction): Promise<void> {
    await interaction.deferReply({ ephemeral: true });

    const algorithm = interaction.customId.split(':').pop() ?? '';
    if (!this.balancerService.isAlgorithmName(algorithm)) {
      await interaction.editReply(`Unknown algorithm "${algorithm}".`);
      return;
    }

    const rawPlayers = interaction.fields.getTextInputValue(
      BALANCE_TEAMS_MODAL_INPUT_ID,
    );
    const rawOptions = interaction.fields
      .getTextInputValue(BALANCE_TEAMS_MODAL_OPTIONS_ID)
      .trim();

    const playersJson = tryParseJson(rawPlayers);
    if (!playersJson) {
      await interaction.editReply(
        'Invalid players JSON. Please check the format and try again.',
      );
      return;
    }

    const optionsJson = rawOptions ? tryParseJson(rawOptions) : { value: {} };
    if (!optionsJson) {
      await interaction.editReply(
        'Invalid options JSON. Please check the format and try again.',
      );
      return;
    }

    const players = balancerInputSchema.safeParse(playersJson.value);
    if (!players.success) {
      await this.issueReport.reply(
        interaction,
        'Invalid players data:',
        players.error,
      );
      return;
    }

    const options = balancerOptionsSchema.safeParse(optionsJson.value);
    if (!options.success) {
      await this.issueReport.reply(
        interaction,
        'Invalid options:',
        options.error,
      );
      return;
    }

    try {
      const isRandomized = this.balancerService
        .listAlgorithms()
        .some(({ name, isRandomized }) => isRandomized && name === algorithm);
      const result = await this.worker.balance(players.data, {
        ...options.data,
        algorithm,
        seed: isRandomized ? randomInt(2 ** 32) : undefined,
      });
      await interaction.editReply({
        embeds: [
          buildBalanceResultEmbed(
            result,
            { algorithm, mode: isRandomized ? 'rotating' : 'accurate' },
            DEFAULT_RANK_DISPLAY,
          ),
        ],
      });
    } catch (error) {
      if (error instanceof InvalidBalancerInputError) {
        await interaction.editReply(error.message);
        return;
      }
      throw error;
    }
  }
}
