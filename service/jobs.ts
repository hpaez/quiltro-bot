import type { Client } from 'discord.js';
import { getBossSchedule, takeBossAlert } from './business-logic/bdo-boss';
import {
  pollFreeGames,
  pollTwitch,
  pollYoutube,
} from './business-logic/notifications';
import { deliverDueReminders } from './business-logic/reminders';
import { takeEventReminders } from './business-logic/server-events';
import type { Announcement } from './business-logic/types/feeds.types';
import {
  bossAlertText,
  buildFreeGameEmbed,
  buildStreamEmbed,
} from './commands/embeds/feeds';
import type { Reminder } from './database/types/community-store.types';
import { discordTimestamp } from './helper/date';
import { logger } from './helper/logger';
import { startJob } from './helper/scheduler';

const REMINDERS_EVERY_MS = 30_000;
const EVENTS_EVERY_MS = 60_000;
const YOUTUBE_EVERY_MS = 10 * 60_000;
const TWITCH_EVERY_MS = 2 * 60_000;
const FREE_GAMES_EVERY_MS = 60 * 60_000;
const BOSSES_EVERY_MS = 60_000;
const MAX_PINGS = 50;

/**
 * Sends a reminder to its owner: first by private message and, when they cannot receive it,
 * in the channel where they asked for it.
 *
 * @param client - The Discord client.
 * @param reminder - The reminder.
 * @throws When it could not be sent anywhere.
 */
export async function sendReminder(
  client: Client,
  reminder: Reminder,
): Promise<void> {
  const content = `⏰ <@${reminder.userId}> me pediste que te recordara: **${reminder.text}**`;

  try {
    const user = await client.users.fetch(reminder.userId);
    await user.send({ content, allowedMentions: { parse: [] } });
    return;
  } catch (error) {
    if (!reminder.channelId) {
      throw error;
    }
  }

  const channel = await client.channels.fetch(reminder.channelId);
  if (!channel?.isSendable()) {
    throw new Error('The channel cannot be written in');
  }
  await channel.send({
    content,
    allowedMentions: { users: [reminder.userId] },
  });
}

/**
 * Tells the people who come to an event that it starts soon.
 *
 * @param client - The Discord client.
 */
export async function sendEventReminders(client: Client): Promise<void> {
  await Promise.all(
    takeEventReminders(Date.now()).map(async ({ event, going }) => {
      try {
        const channel = await client.channels.fetch(event.channelId);
        if (!channel?.isSendable()) {
          return;
        }

        await channel.send({
          content:
            `📅 **${event.title}** empieza ${discordTimestamp(event.startsAt, 'R')}. ${going
              .slice(0, MAX_PINGS)
              .map(id => `<@${id}>`)
              .join(' ')}`.trim(),
          allowedMentions: { users: going.slice(0, MAX_PINGS) },
        });
      } catch (error) {
        logger.warn(`Could not remind event #${event.id}`, error);
      }
    }),
  );
}

/**
 * Posts one piece of news in the channel of its subscription.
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

    const noPings = { allowedMentions: { parse: [] } } as const;
    if (announcement.kind === 'youtube') {
      await channel.send({
        content: `📺 **${announcement.feed.label}** publicó: ${announcement.video.url}`,
        ...noPings,
      });
    } else if (announcement.kind === 'twitch') {
      await channel.send({
        embeds: [buildStreamEmbed(announcement.stream)],
        ...noPings,
      });
    } else {
      await channel.send({
        embeds: [buildFreeGameEmbed(announcement.game)],
        ...noPings,
      });
    }
  } catch (error) {
    logger.warn(`Could not announce for feed #${announcement.feed.id}`, error);
  }
}

/**
 * Alerts the servers whose bosses are about to appear.
 *
 * @param client - The Discord client.
 */
export async function sendBossAlerts(client: Client): Promise<void> {
  const schedule = getBossSchedule();
  if (!schedule) {
    return;
  }

  const now = Date.now();
  await Promise.all(
    [...client.guilds.cache.keys()].map(async guildId => {
      const alert = takeBossAlert(guildId, schedule, now);
      if (!alert) {
        return;
      }

      try {
        const channel = await client.channels.fetch(alert.channelId);
        if (!channel?.isSendable()) {
          return;
        }

        const role = alert.roleId ? `<@&${alert.roleId}> ` : '';
        await channel.send({
          content: `${role}${bossAlertText(alert.spawn)}`,
          allowedMentions: { roles: alert.roleId ? [alert.roleId] : [] },
        });
      } catch (error) {
        logger.warn(`Could not alert the bosses in ${guildId}`, error);
      }
    }),
  );
}

/**
 * Starts the jobs that run in the background while the bot is connected.
 *
 * @param client - The Discord client.
 */
export function startJobs(client: Client): void {
  startJob({
    name: 'reminders',
    everyMs: REMINDERS_EVERY_MS,
    run: () =>
      deliverDueReminders(Date.now(), reminder =>
        sendReminder(client, reminder),
      ),
  });
  startJob({
    name: 'event-reminders',
    everyMs: EVENTS_EVERY_MS,
    run: () => sendEventReminders(client),
  });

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
    name: 'youtube',
    everyMs: YOUTUBE_EVERY_MS,
    run: async () => announceAll(await pollYoutube(Date.now())),
  });
  startJob({
    name: 'twitch',
    everyMs: TWITCH_EVERY_MS,
    run: async () => announceAll(await pollTwitch()),
  });
  startJob({
    name: 'free-games',
    everyMs: FREE_GAMES_EVERY_MS,
    run: async () => announceAll(await pollFreeGames()),
  });
  startJob({
    name: 'bdo-bosses',
    everyMs: BOSSES_EVERY_MS,
    run: () => sendBossAlerts(client),
  });
}
