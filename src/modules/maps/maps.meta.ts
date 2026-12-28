import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export default function setupMapsMeta() {
  return new SlashCommandBuilder()
    .setName('setup-maps')
    .setDescription('Set up a map randomizer for this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .toJSON();
}
