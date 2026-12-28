import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  escapeMarkdown,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type Message,
  type MessageComponentInteraction,
} from 'discord.js';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { SelectMenu } from '../../discord/decorators/select-menu.decorator';
import { MapRandomizerService } from '../../maps/map-randomizer.service';
import { BalanceChooserService } from '../balance-chooser.service';
import {
  BalanceListSessionStore,
  type ConfirmedGame,
} from '../balance-list-session.store';
import { parseChoice, type BalanceChoice } from '../balance-choice';
import {
  BALANCE_BUTTON_ID,
  BALANCE_SELECT_ID,
  CONFIRM_TEAMS_BUTTON_ID,
  REROLL_BUTTON_ID,
  TEAM_COUNT_SELECT_ID,
  TEAMS_MAP_BUTTON_ID,
  UNDO_CONFIRM_BUTTON_ID,
  VARIETY_LEVELS,
} from '../balancer.constants';
import { BalancerWorkerService } from '../balancer-worker.service';
import { InvalidBalancerInputError } from '../core/errors';
import type { BalancedTeams } from '../interfaces/balanced-teams.interface';
import { ManagerAccessService } from '../manager-access.service';
import { PublicListService } from '../public-list.service';
import {
  AUTO_TEAM_COUNT,
  buildBalanceResultEmbed,
  buildBalanceResultRow,
  buildCancelledTeamsMessage,
  buildConfirmedEmbed,
  buildTeamsMessages,
  buildTeamsWithMap,
  buildUnconfirmedEmbed,
  UNDO_FROM_CHOOSER,
} from '../views/balance-teams.view';
import { truncate } from '../views/text';

const MAX_MISSING_NAMES = 10;

/** The "Balance" section of the ephemeral manager panel. */
@Injectable()
export class BalanceManagerCommand {
  private readonly logger = new Logger(BalanceManagerCommand.name);
  /** Balancing in progress, by the panel's message id. */
  private readonly running = new Map<string, AbortController>();

  /** Sessions whose teams are being posted right now. */
  private readonly publishing = new Set<string>();

  constructor(
    private readonly sessionStore: BalanceListSessionStore,
    private readonly access: ManagerAccessService,
    private readonly worker: BalancerWorkerService,
    private readonly publicList: PublicListService,
    private readonly chooser: BalanceChooserService,
    private readonly mapRandomizers: MapRandomizerService,
  ) {}

  @ButtonClick(BALANCE_BUTTON_ID)
  async handleBalanceButton(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    await interaction.update(await this.chooser.render(interaction.message.id));
  }

  @SelectMenu(TEAM_COUNT_SELECT_ID)
  async handleTeamCountSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    if (!interaction.isStringSelectMenu()) return;
    if (!(await this.access.authorize(interaction))) return;

    const messageId = interaction.message.id;
    const [value] = interaction.values;
    this.sessionStore.updateSettings(messageId, {
      teamCount: value === AUTO_TEAM_COUNT ? undefined : Number(value),
    });
    this.publicList.refresh(messageId);
    await interaction.update(await this.chooser.render(messageId));
  }

  @SelectMenu(BALANCE_SELECT_ID)
  async handleBalanceSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    if (!interaction.isStringSelectMenu()) return;

    const choice = parseChoice(interaction.values[0]);
    if (!choice) {
      await interaction.reply({
        content: 'Unknown algorithm choice.',
        ephemeral: true,
      });
      return;
    }

    await this.runBalance(interaction, choice);
  }

  @ButtonClick(REROLL_BUTTON_ID)
  async handleReroll(interaction: ButtonInteraction): Promise<void> {
    const choice = parseChoice(interaction.customId.split(':').pop() ?? '');
    if (!choice) {
      await interaction.reply({
        content: 'Unknown algorithm choice.',
        ephemeral: true,
      });
      return;
    }

    await this.runBalance(interaction, choice);
  }

  @ButtonClick(CONFIRM_TEAMS_BUTTON_ID)
  async handleConfirmTeams(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const messageId = interaction.message.id;
    const choice = parseChoice(interaction.customId.split(':').pop() ?? '');
    const result = this.sessionStore.getProposal(messageId);
    if (!choice || !result) {
      await interaction.reply({
        content: 'These teams are outdated. Balance again before confirming.',
        ephemeral: true,
      });
      return;
    }

    const missing = this.findMissingPlayers(messageId, result);
    if (missing.length > 0) {
      await interaction.reply({
        content: `Not confirmed: ${missing.join(', ')} left or no longer plays the assigned role. Balance again to get current teams.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferUpdate();
    // A second click while the teams are being posted must not post them again.
    const sessionId = this.sessionStore.resolve(messageId);
    if (this.publishing.has(sessionId)) return;
    this.publishing.add(sessionId);
    try {
      const posts = await this.publishTeams(interaction, result);
      if (!posts) {
        await interaction.followUp({
          content:
            'Could not post the teams in this channel, so they are not confirmed. Check that the bot is allowed to send messages and embeds here, then try again.',
          ephemeral: true,
        });
        return;
      }
      this.sessionStore.recordGame({
        panelMessageId: messageId,
        result,
        posts,
      });
      // Lets the map button under the teams find its session.
      for (const { id } of posts) this.sessionStore.linkMessage(id, sessionId);
    } finally {
      this.publishing.delete(sessionId);
    }

    // A re-roll in progress still uses the old priorities.
    this.running.get(messageId)?.abort();
    this.publicList.refresh(messageId);
    await interaction.editReply({
      embeds: interaction.message.embeds.map((embed) =>
        buildConfirmedEmbed(embed.toJSON()),
      ),
      components: [buildBalanceResultRow(choice, { confirmed: true })],
    });
  }

  /** The button under the posted teams, which everyone sees. */
  @ButtonClick(TEAMS_MAP_BUTTON_ID)
  async handleTeamsMap(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const { channelId, message } = interaction;
    const map = this.mapRandomizers.poolOf(channelId).draw();
    await interaction.update(
      buildTeamsWithMap(
        message.embeds.map((embed) => embed.toJSON()),
        map,
      ),
    );
    await this.mapRandomizers.refresh(channelId);
  }

  @ButtonClick(UNDO_CONFIRM_BUTTON_ID)
  async handleUndoConfirm(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.access.authorize(interaction))) return;

    const messageId = interaction.message.id;
    const target = interaction.customId.split(':').pop() ?? '';
    const choice =
      target === UNDO_FROM_CHOOSER ? undefined : parseChoice(target);

    // Another panel may have confirmed a newer game than the one shown here.
    const lastGame = this.sessionStore.getLastGame(messageId);
    if (!lastGame || (choice && lastGame.panelMessageId !== messageId)) {
      await interaction.reply({
        content: 'Only the last confirmed game can be undone.',
        ephemeral: true,
      });
      return;
    }

    this.sessionStore.undoLastGame(messageId);
    // A run in progress still uses the priorities of the undone game.
    this.running.get(messageId)?.abort();
    this.publicList.refresh(messageId);

    if (choice) {
      this.sessionStore.setProposal(messageId, lastGame.result);
      await interaction.update({
        embeds: interaction.message.embeds.map((embed) =>
          buildUnconfirmedEmbed(embed.toJSON()),
        ),
        components: [buildBalanceResultRow(choice)],
      });
    } else {
      await interaction.update(await this.chooser.render(messageId));
    }
    await this.cancelPosts(lastGame.posts);
  }

  /** Names of players who are in a team but cannot play in it any more. */
  private findMissingPlayers(
    messageId: string,
    { teams }: BalancedTeams,
  ): string[] {
    return teams
      .flatMap((team) => team.slots)
      .filter(
        ({ player, role }) =>
          this.sessionStore.getPlayer(messageId, player.discordId)?.[role] ===
          undefined,
      )
      .map(({ player }) => escapeMarkdown(truncate(player.username, 32)))
      .slice(0, MAX_MISSING_NAMES);
  }

  private async cancelPosts(posts: ConfirmedGame['posts']): Promise<void> {
    for (const post of posts) {
      try {
        await post.edit(buildCancelledTeamsMessage());
      } catch (error) {
        // The message may have been deleted; then there is nothing to cancel.
        this.logger.warn(
          `Could not cancel the posted teams: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  /** Posts the teams for everyone; undefined when it is impossible. */
  private async publishTeams(
    interaction: ButtonInteraction,
    result: BalancedTeams,
  ): Promise<Message[] | undefined> {
    const { channel } = interaction;
    if (!channel?.isSendable()) return undefined;

    const { rankDisplay } = this.sessionStore.getSettings(
      interaction.message.id,
    );
    const posts: Message[] = [];
    try {
      for (const message of buildTeamsMessages(result, rankDisplay)) {
        posts.push(await channel.send(message));
      }
      return posts;
    } catch (error) {
      this.logger.warn(
        `Could not post the teams: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.cancelPosts(posts);
      return undefined;
    }
  }

  private async runBalance(
    interaction: MessageComponentInteraction,
    choice: BalanceChoice,
  ): Promise<void> {
    const players = await this.access.authorize(interaction);
    if (!players) return;

    const messageId = interaction.message.id;
    const cancellation = new AbortController();
    this.running.get(messageId)?.abort();
    this.running.set(messageId, cancellation);

    try {
      await interaction.deferUpdate();
      const { composition, rankDisplay, teamCount } =
        this.sessionStore.getSettings(messageId);
      const result = await this.worker.balance(
        players,
        {
          algorithm: choice.algorithm,
          composition,
          maxTeamCount: teamCount,
          priorities:
            choice.mode === 'best'
              ? undefined
              : this.sessionStore.getPriorities(messageId),
          variety:
            choice.mode === 'varied' || choice.mode === 'wide'
              ? { toleranceFactor: VARIETY_LEVELS[choice.mode] }
              : undefined,
          seed: choice.mode === 'rotating' ? randomInt(2 ** 32) : undefined,
        },
        cancellation.signal,
      );
      if (cancellation.signal.aborted) return;

      this.sessionStore.setProposal(messageId, result);
      await interaction.editReply({
        embeds: [buildBalanceResultEmbed(result, choice, rankDisplay)],
        components: [buildBalanceResultRow(choice)],
      });
    } catch (error) {
      if (cancellation.signal.aborted) return;
      if (!(error instanceof InvalidBalancerInputError)) throw error;
      await interaction.followUp({ content: error.message, ephemeral: true });
    } finally {
      if (this.running.get(messageId) === cancellation) {
        this.running.delete(messageId);
      }
    }
  }
}
