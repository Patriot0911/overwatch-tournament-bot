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
}

/** Map pools and randomizer messages in memory, at most one per channel. */
@Injectable()
export class MapRandomizerService {
  private readonly logger = new Logger(MapRandomizerService.name);
  private readonly randomizers = new Map<string, MapRandomizer>();
  private readonly pools = new Map<string, MapPool>();

  /** Starts with the standard maps in a channel that has no pool yet. */
  poolOf(channelId: string): MapPool {
    let pool = this.pools.get(channelId);
    if (!pool) {
      pool = new MapPool();
      this.pools.set(channelId, pool);
    }
    return pool;
  }

  isOpen(channelId: string): boolean {
    return this.randomizers.has(channelId);
  }

  isOwner(channelId: string, userId: string): boolean {
    return this.randomizers.get(channelId)?.ownerId === userId;
  }

  /** Replaces the randomizer message of the channel; the pool stays. */
  async open(
    channelId: string,
    ownerId: string,
    message: Pick<Message, 'edit'>,
  ): Promise<void> {
    const previous = this.randomizers.get(channelId);
    this.randomizers.set(channelId, { ownerId, message });
    if (previous) {
      await this.edit(previous.message, buildClosedRandomizerMessage('moved'));
    }
  }

  async close(channelId: string): Promise<void> {
    const randomizer = this.randomizers.get(channelId);
    if (!randomizer) return;
    this.randomizers.delete(channelId);
    this.pools.delete(channelId);
    await this.edit(randomizer.message, buildClosedRandomizerMessage('closed'));
  }

  /** Shows the current state of the pool in the public message. */
  async refresh(channelId: string): Promise<void> {
    const randomizer = this.randomizers.get(channelId);
    if (!randomizer) return;
    await this.edit(
      randomizer.message,
      buildRandomizerMessage(this.poolOf(channelId)),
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
