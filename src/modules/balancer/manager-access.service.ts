import { Injectable } from '@nestjs/common';
import {
  PermissionFlagsBits,
  type MessageComponentInteraction,
  type ModalMessageModalSubmitInteraction,
} from 'discord.js';
import { t } from '../../i18n';
import { BalanceListSessionStore } from './balance-list-session.store';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';

type ManagerInteraction =
  MessageComponentInteraction | ModalMessageModalSubmitInteraction;

@Injectable()
export class ManagerAccessService {
  constructor(private readonly sessionStore: BalanceListSessionStore) {}

  canManage(interaction: ManagerInteraction): boolean {
    return (
      interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ===
        true ||
      this.sessionStore.isOwner(interaction.message.id, interaction.user.id)
    );
  }

  /**
   * Must run first in every manager handler: a panel stays open after its user
   * loses access. Returns the session's players, or undefined once the user
   * has been told why the action is refused.
   */
  async authorize(
    interaction: ManagerInteraction,
  ): Promise<BalancerPlayerInput[] | undefined> {
    const players = this.sessionStore.get(interaction.message.id);
    if (!players) {
      await interaction.reply({
        content: t().common.sessionExpired,
        ephemeral: true,
      });
      return undefined;
    }

    if (!this.canManage(interaction)) {
      await interaction.reply({
        content: t().common.managersOnly,
        ephemeral: true,
      });
      return undefined;
    }

    return players;
  }
}
