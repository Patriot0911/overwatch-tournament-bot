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
import { MapPool } from './map-pool';
import { MapRandomizerService } from './map-randomizer.service';
import {
  MAP_CLOSE_BUTTON_ID,
  MAP_FILTER_BUTTON_ID,
  MAP_LIST_SELECT_ID,
  MAP_MODE_DETAILS_SELECT_ID,
  MAP_MODES_SELECT_ID,
  MAP_RESET_BUTTON_ID,
  RANDOM_MAP_BUTTON_ID,
} from './maps.constants';
import setupMapsMeta from './maps.meta';
import { buildMapFilterMessage, buildRandomizerMessage } from './maps.view';

@Injectable()
export class MapsCommand {
  constructor(private readonly randomizers: MapRandomizerService) {}

  @Command(setupMapsMeta())
  async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    const { channelId, user } = interaction;
    const pool = this.randomizers.getPool(channelId) ?? new MapPool();

    await interaction.reply(buildRandomizerMessage(pool));
    await this.randomizers.open(
      channelId,
      user.id,
      pool,
      await interaction.fetchReply(),
    );
  }

  @ButtonClick(RANDOM_MAP_BUTTON_ID)
  async handleRandomMap(interaction: ButtonInteraction): Promise<void> {
    const pool = await this.authorize(interaction);
    if (!pool) return;

    pool.draw();
    await interaction.update(buildRandomizerMessage(pool));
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

  /** Undefined once the user has been told why the action is refused. */
  private async authorize(
    interaction: MessageComponentInteraction,
  ): Promise<MapPool | undefined> {
    const { channelId, user, memberPermissions } = interaction;
    const pool = this.randomizers.getPool(channelId);
    const canManage =
      memberPermissions?.has(PermissionFlagsBits.Administrator) === true ||
      this.randomizers.isOwner(channelId, user.id);
    if (pool && canManage) return pool;

    await interaction.reply({
      content: pool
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
