import { AsyncLocalStorage } from 'node:async_hooks';
import type { Guild } from 'discord.js';

const activeGuild = new AsyncLocalStorage<Guild | null>();

/** Timers and promises started by `run` stay in the same server. */
export function runInGuild<T>(guild: Guild | null, run: () => T): T {
  return activeGuild.run(guild, run);
}

/**
 * Text of a custom emoji of the server being served, or undefined when it has
 * none with this name. Reads the gateway cache, so it costs no request.
 */
export function findGuildEmoji(name: string): string | undefined {
  return activeGuild
    .getStore()
    ?.emojis.cache.find(
      (emoji) => emoji.name === name && emoji.available !== false,
    )
    ?.toString();
}
