import { SlashCommandBuilder } from 'discord.js';
import { en, uk } from '../../../i18n';

export default function pingMeta() {
  return new SlashCommandBuilder()
    .setName('ping')
    .setDescription(en.commands.ping)
    .setDescriptionLocalizations({ uk: uk.commands.ping })
    .toJSON();
}
