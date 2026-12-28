import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { en, uk } from '../../i18n';

export function setupMapsMeta() {
  return new SlashCommandBuilder()
    .setName('setup-maps')
    .setDescription(en.commands.setupMaps)
    .setDescriptionLocalizations({ uk: uk.commands.setupMaps })
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .toJSON();
}

export function randomMapMeta() {
  return new SlashCommandBuilder()
    .setName('random-map')
    .setDescription(en.commands.randomMap)
    .setDescriptionLocalizations({ uk: uk.commands.randomMap })
    .toJSON();
}
