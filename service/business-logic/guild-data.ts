import { getGuildDataStore } from '../database';
import type { GuildPurge } from '../database/types/guild-data.types';
import { logger } from '../helper/logger';

/**
 * Deletes everything the bot keeps about a server: its settings, its history
 * of songs and its subscriptions.
 *
 * @param guildId - Discord id of the server.
 * @returns How many rows were deleted from each table.
 */
export function forgetGuild(guildId: string): GuildPurge {
  const purge = getGuildDataStore().purgeGuild(guildId);
  logger.info(
    `Forgot server ${guildId}: ${purge.settings} settings, ${purge.history} songs of the history and ${purge.feeds} subscriptions`,
  );
  return purge;
}

/**
 * Forgets the servers that removed the bot while it was offline, which never
 * got a `guildDelete`. With no servers at all it does nothing, since that more
 * likely means Discord did not send them than that the bot is in none.
 *
 * @param currentGuildIds - The servers the bot is in now.
 * @returns The servers that were forgotten.
 */
export function forgetLeftGuilds(currentGuildIds: string[]): string[] {
  if (currentGuildIds.length === 0) {
    return [];
  }

  const current = new Set(currentGuildIds);
  const left = getGuildDataStore()
    .storedGuildIds()
    .filter(guildId => !current.has(guildId));

  for (const guildId of left) {
    forgetGuild(guildId);
  }

  return left;
}
