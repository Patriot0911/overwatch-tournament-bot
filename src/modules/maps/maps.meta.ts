import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export function setupMapsMeta() {
  return new SlashCommandBuilder()
    .setName('setup-maps')
    .setDescription('Choose which maps can be drawn in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .toJSON();
}

export function randomMapMeta() {
  return new SlashCommandBuilder()
    .setName('random-map')
    .setDescription('Draw a random map from the maps of this channel')
    .toJSON();
}
