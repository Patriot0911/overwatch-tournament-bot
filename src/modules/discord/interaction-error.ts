import { MessageFlags, type Interaction } from 'discord.js';

const ERROR_MESSAGE =
  'Something went wrong, the action may not have been completed. Please try again.';

/** Tells the user about an unexpected handler error. */
export async function replyWithError(interaction: Interaction): Promise<void> {
  if (!interaction.isRepliable()) return;

  const message = {
    content: ERROR_MESSAGE,
    flags: MessageFlags.Ephemeral,
  } as const;
  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(message);
  } else {
    await interaction.reply(message);
  }
}
