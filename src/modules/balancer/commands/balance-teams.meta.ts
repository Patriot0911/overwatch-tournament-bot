import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { en, uk } from '../../../i18n';
import { ALGORITHM_NAMES } from '../balancer.constants';

export default function balanceTeamsMeta() {
  return new SlashCommandBuilder()
    .setName('balance-teams')
    .setDescription(en.commands.balanceTeams)
    .setDescriptionLocalizations({ uk: uk.commands.balanceTeams })
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName('algorithm')
        .setDescription(en.commands.balanceTeamsAlgorithm)
        .setDescriptionLocalizations({ uk: uk.commands.balanceTeamsAlgorithm })
        .addChoices(
          ...ALGORITHM_NAMES.map((name) => ({
            name,
            name_localizations: { uk: uk.algorithms[name].label },
            value: name,
          })),
        ),
    )
    .toJSON();
}
