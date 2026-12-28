import { Injectable, Logger } from '@nestjs/common';
import type { Message } from 'discord.js';
import { MapPool } from './map-pool';
import {
  buildClosedRandomizerMessage,
  buildRandomizerMessage,
} from './maps.view';

interface MapRandomizer {
  ownerId: string;
  message: Pick<Message, 'edit'>;
  pool: MapPool;
}

/** Map randomizers in memory, at most one per channel. */
@Injectable()
export class MapRandomizerService {
  private readonly logger = new Logger(MapRandomizerService.name);
  private readonly randomizers = new Map<string, MapRandomizer>();

  getPool(channelId: string): MapPool | undefined {
    return this.randomizers.get(channelId)?.pool;
  }

  isOwner(channelId: string, userId: string): boolean {
    return this.randomizers.get(channelId)?.ownerId === userId;
  }

  /** A randomizer that is already in the channel closes; its pool lives on. */
  async open(
    channelId: string,
    ownerId: string,
    pool: MapPool,
    message: Pick<Message, 'edit'>,
  ): Promise<void> {
    const previous = this.randomizers.get(channelId);
    this.randomizers.set(channelId, { ownerId, message, pool });
    if (previous) {
      await this.edit(previous.message, buildClosedRandomizerMessage('moved'));
    }
  }

  async close(channelId: string): Promise<void> {
    const randomizer = this.randomizers.get(channelId);
    if (!randomizer) return;
    this.randomizers.delete(channelId);
    await this.edit(randomizer.message, buildClosedRandomizerMessage('closed'));
  }

  /** Shows the current state of the pool in the public message. */
  async refresh(channelId: string): Promise<void> {
    const randomizer = this.randomizers.get(channelId);
    if (!randomizer) return;
    await this.edit(
      randomizer.message,
      buildRandomizerMessage(randomizer.pool),
    );
  }

  private async edit(
    message: Pick<Message, 'edit'>,
    content: Parameters<Message['edit']>[0],
  ): Promise<void> {
    try {
      await message.edit(content);
    } catch (error) {
      // The message may have been deleted, or the bot may have lost access.
      this.logger.warn(
        `Could not edit the map randomizer: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
