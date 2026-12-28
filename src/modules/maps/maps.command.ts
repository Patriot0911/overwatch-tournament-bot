import { Injectable } from '@nestjs/common';
import {
  PermissionFlagsBits,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type MessageComponentInteraction,
} from 'discord.js';
import { ButtonClick } from '../discord/decorators/button.decorator';
import { Command } from '../discord/decorators/command.decorator';
import { SelectMenu } from '../discord/decorators/select-menu.decorator';
import { MAP_MODES, type MapMode } from './map-catalog';
import type { MapPool } from './map-pool';
import { MapRandomizerService } from './map-randomizer.service';
import {
  ANOTHER_MAP_BUTTON_ID,
  MAP_CLOSE_BUTTON_ID,
  MAP_FILTER_BUTTON_ID,
  MAP_LIST_SELECT_ID,
  MAP_MODE_DETAILS_SELECT_ID,
  MAP_MODES_SELECT_ID,
  MAP_RESET_BUTTON_ID,
  RANDOM_MAP_BUTTON_ID,
} from './maps.constants';
import { randomMapMeta, setupMapsMeta } from './maps.meta';
import {
  buildDrawnMapMessage,
  buildMapFilterMessage,
  buildRandomizerMessage,
} from './maps.view';

@Injectable()
export class MapsCommand {
  constructor(private readonly randomizers: MapRandomizerService) {}

  @Command(setupMapsMeta())
  async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    const { channelId, user } = interaction;
    await interaction.reply(
      buildRandomizerMessage(this.randomizers.poolOf(channelId)),
    );
    await this.randomizers.open(
      channelId,
      user.id,
      await interaction.fetchReply(),
    );
  }

  @Command(randomMapMeta())
  async handleRandomMapCommand(
    interaction: ChatInputCommandInteraction,
  ): Promise<void> {
    await this.postRandomMap(interaction);
  }

  @ButtonClick(RANDOM_MAP_BUTTON_ID)
  async handleRandomMap(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.authorize(interaction))) return;

    await this.postRandomMap(interaction);
  }

  @ButtonClick(ANOTHER_MAP_BUTTON_ID)
  async handleAnotherMap(interaction: ButtonInteraction): Promise<void> {
    const drawnBy = interaction.message.interactionMetadata?.user.id;
    if (drawnBy !== interaction.user.id && !this.canManage(interaction)) {
      await interaction.reply({
        content:
          'Only the person who drew this map, the person who set up the maps and administrators can change it.',
        ephemeral: true,
      });
      return;
    }

    const { channelId } = interaction;
    const map = this.randomizers.poolOf(channelId).draw();
    await interaction.update(buildDrawnMapMessage(map));
    await this.randomizers.refresh(channelId);
  }

  @ButtonClick(MAP_FILTER_BUTTON_ID)
  async handleFilterButton(interaction: ButtonInteraction): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    await interaction.reply({
      ...buildMapFilterMessage(pool),
      ephemeral: true,
    });
  }

  @SelectMenu(MAP_MODES_SELECT_ID)
  async handleModesSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    pool.setModes(interaction.values.filter(isMapMode));
    await this.showFilter(interaction, pool, argumentOf(interaction));
  }

  @SelectMenu(MAP_MODE_DETAILS_SELECT_ID)
  async handleModeDetailsSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    const [mode] = interaction.values.filter(isMapMode);
    await interaction.update(buildMapFilterMessage(pool, mode));
  }

  @SelectMenu(MAP_LIST_SELECT_ID)
  async handleMapListSelect(
    interaction: AnySelectMenuInteraction,
  ): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    const mode = argumentOf(interaction);
    if (!isMapMode(mode)) return;
    if (!pool.setMaps(mode, interaction.values)) {
      await interaction.reply({
        content: 'At least one map must stay in the pool.',
        ephemeral: true,
      });
      return;
    }
    await this.showFilter(interaction, pool, mode);
  }

  @ButtonClick(MAP_RESET_BUTTON_ID)
  async handleReset(interaction: ButtonInteraction): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    pool.reset();
    await this.showFilter(interaction, pool);
  }

  @ButtonClick(MAP_CLOSE_BUTTON_ID)
  async handleClose(interaction: ButtonInteraction): Promise<void> {
    if (!(await this.authorize(interaction))) return;

    await interaction.update({
      content: 'The map randomizer is closed.',
      embeds: [],
      components: [],
    });
    await this.randomizers.close(interaction.channelId);
  }

  private async showFilter(
    interaction: MessageComponentInteraction,
    pool: MapPool,
    openMode?: string,
  ): Promise<void> {
    await interaction.update(
      buildMapFilterMessage(pool, isMapMode(openMode) ? openMode : undefined),
    );
    await this.randomizers.refresh(interaction.channelId);
  }

  private async postRandomMap(
    interaction: ChatInputCommandInteraction | ButtonInteraction,
  ): Promise<void> {
    const { channelId } = interaction;
    const map = this.randomizers.poolOf(channelId).draw();
    await interaction.reply(buildDrawnMapMessage(map));
    await this.randomizers.refresh(channelId);
  }

  private canManage({
    channelId,
    user,
    memberPermissions,
  }: MessageComponentInteraction): boolean {
    return (
      memberPermissions?.has(PermissionFlagsBits.Administrator) === true ||
      this.randomizers.isOwner(channelId, user.id)
    );
  }

  /** Undefined once the user has been told why the action is refused. */
  private async authorize(
    interaction: MessageComponentInteraction,
  ): Promise<MapPool | undefined> {
    const { channelId } = interaction;
    const isOpen = this.randomizers.isOpen(channelId);
    if (isOpen && this.canManage(interaction))
      return this.randomizers.poolOf(channelId);

    await interaction.reply({
      content: isOpen
        ? 'Only administrators or the person who set up this randomizer can use it.'
        : 'This map randomizer is no longer active. Please run /setup-maps again.',
      ephemeral: true,
    });
    return undefined;
  }
}

function argumentOf({ customId }: MessageComponentInteraction): string {
  return customId.split(':').pop() ?? '';
}

function isMapMode(value: string | undefined): value is MapMode {
  return (MAP_MODES as readonly (string | undefined)[]).includes(value);
}
