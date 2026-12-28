import { MessageFlags, type Interaction } from 'discord.js';
import { t } from '../../i18n';

/** Tells the user about an unexpected handler error. */
export async function replyWithError(interaction: Interaction): Promise<void> {
  if (!interaction.isRepliable()) return;

  const message = {
    content: t().common.unexpectedError,
    flags: MessageFlags.Ephemeral,
  } as const;
  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(message);
  } else {
    await interaction.reply(message);
  }
}
