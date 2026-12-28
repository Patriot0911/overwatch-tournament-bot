import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { en, uk } from '../../../i18n';
import { SETUP_BALANCER_IMPORT_OPTION } from '../balancer.constants';

export default function setupBalanceListMeta() {
  return new SlashCommandBuilder()
    .setName('setup-balancer')
    .setDescription(en.commands.setupBalancer)
    .setDescriptionLocalizations({ uk: uk.commands.setupBalancer })
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addBooleanOption((option) =>
      option
        .setName(SETUP_BALANCER_IMPORT_OPTION)
        .setDescription(en.commands.setupBalancerImport)
        .setDescriptionLocalizations({ uk: uk.commands.setupBalancerImport })
        .setRequired(false),
    )
    .toJSON();
}
