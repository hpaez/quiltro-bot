import type { Client } from 'discord.js';
import { pollFreeGames } from './business-logic/notifications';
import type { Announcement } from './business-logic/types/feeds.types';
import { buildFreeGameEmbed } from './commands/embeds/feeds';
import { logger } from './helper/logger';
import { startJob } from './helper/scheduler';
import { languageOf } from './business-logic/language';
import { withLanguage } from './i18n/i18n';

const FREE_GAMES_EVERY_MS = 60 * 60_000;

/**
 * Posts a free game in the channel of its subscription, in the language of its server.
 *
 * @param client - The Discord client.
 * @param announcement - What to tell.
 */
export async function sendAnnouncement(
  client: Client,
  announcement: Announcement,
): Promise<void> {
  try {
    const channel = await client.channels.fetch(announcement.feed.channelId);
    if (!channel?.isSendable()) {
      return;
    }

    await withLanguage({
      language: languageOf({ guildId: announcement.feed.guildId }),
      run: () =>
        channel.send({
          embeds: [buildFreeGameEmbed(announcement.game)],
          allowedMentions: { parse: [] },
        }),
    });
  } catch (error) {
    logger.warn(`Could not announce for feed #${announcement.feed.id}`, error);
  }
}

/**
 * Starts the jobs that run in the background while the bot is connected.
 *
 * @param client - The Discord client.
 */
export function startJobs(client: Client): void {
  /**
   * Sends every announcement, each one to its channel.
   *
   * @param announcements - What to announce.
   */
  const announceAll = async (announcements: Announcement[]): Promise<void> => {
    await Promise.all(
      announcements.map(announcement => sendAnnouncement(client, announcement)),
    );
  };
  startJob({
    name: 'free-games',
    everyMs: FREE_GAMES_EVERY_MS,
    run: async () => announceAll(await pollFreeGames()),
  });
}
