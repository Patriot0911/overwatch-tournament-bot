import type { Interaction } from 'discord.js';
import type { RankDisplay } from './balancer.constants';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';
import {
  buildClosedMessage,
  buildPublicMessage,
} from './views/balance-list.view';

/**
 * Re-renders the public balancer message. Used when the list is changed from
 * an ephemeral manager message, which cannot update the public one directly.
 */
export async function refreshPublicList(
  interaction: Pick<Interaction, 'channel'>,
  publicMessageId: string,
  players: BalancerPlayerInput[],
  rankDisplay: RankDisplay,
): Promise<void> {
  await interaction.channel?.messages.edit(
    publicMessageId,
    buildPublicMessage(players, rankDisplay),
  );
}

/** Closes the public message: the final list stays, its buttons go away. */
export async function closePublicList(
  interaction: Pick<Interaction, 'channel'>,
  publicMessageId: string,
  players: BalancerPlayerInput[],
  rankDisplay: RankDisplay,
): Promise<void> {
  await interaction.channel?.messages.edit(
    publicMessageId,
    buildClosedMessage(players, rankDisplay),
  );
}
