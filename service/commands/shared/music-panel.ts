import type { Client, SendableChannels } from 'discord.js';
import type { Message } from 'discord.js';
import type { Player, Track, UnresolvedTrack } from 'lavalink-client';
import { cancelIdleLeave, getNowPlaying } from '../../business-logic/music';
import { logger } from '../../helper/logger';
import { shorten } from '../../helper/string';
import { peekLavalink } from '../../integrations/lavalink';
import { buildPlayerMessage } from '../embeds/music';

/** The message of the player that is on screen in a server. */
interface Panel {
  message: Message;
  /** Page of the song it shows. */
  uri: string | undefined;
}

const panels = new Map<string, Panel>();
const TITLE_LENGTH = 60;

/**
 * Finds the channel where the bot writes about the music of a server.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 * @returns The channel, or `undefined` when it is gone or the bot cannot write there.
 */
async function textChannelOf(
  client: Client,
  player: Player,
): Promise<SendableChannels | undefined> {
  if (!player.textChannelId) return undefined;

  const channel = await client.channels
    .fetch(player.textChannelId)
    .catch(() => null);
  return channel?.isSendable() ? channel : undefined;
}

/**
 * Takes the buttons off the message of the player, so nobody presses them once it is old.
 *
 * @param guildId - The server.
 */
export async function clearPanel(guildId: string): Promise<void> {
  const panel = panels.get(guildId);
  panels.delete(guildId);

  // The message may be gone or the channel closed: then there is nothing left to tidy.
  await panel?.message.edit({ components: [] }).catch(() => undefined);
}

/**
 * Shows the song that has just started, with its buttons, and retires the previous message.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 */
async function showPanel(client: Client, player: Player): Promise<void> {
  const current = player.queue.current;
  if (!current) return;

  // A repeated song starts again and again: its message is already there.
  if (
    player.repeatMode === 'track' &&
    panels.get(player.guildId)?.uri === current.info.uri
  ) {
    return;
  }

  const channel = await textChannelOf(client, player);
  if (!channel) return;

  await clearPanel(player.guildId);
  const message = await channel.send(
    buildPlayerMessage(getNowPlaying(player.guildId)),
  );
  panels.set(player.guildId, { message, uri: current.info.uri });
}

/**
 * Tells the text channel that something went wrong with a song.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 * @param track - The song that failed.
 * @param problem - What happened, in a few words.
 */
async function warnAboutTrack(
  client: Client,
  player: Player,
  track: Track | UnresolvedTrack | null,
  problem: string,
): Promise<void> {
  const channel = await textChannelOf(client, player);
  const title = track ? shorten(track.info.title, TITLE_LENGTH) : 'la canción';

  await channel?.send(`⚠️ ${problem} **${title}**. Paso a la siguiente.`);
}

/**
 * Runs something that nobody waits for, so a failure is only logged.
 *
 * @param what - What was being done, for the log.
 * @param work - The work.
 */
function inBackground(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => {
    logger.error(`Could not ${what}`, error);
  });
}

/**
 * Makes the bot talk about the music: a message with buttons for each song, and a warning when
 * one cannot be played. Does nothing when music is not configured.
 *
 * @param client - The Discord client.
 */
export function watchPlayers(client: Client): void {
  const manager = peekLavalink();
  if (!manager) return;

  manager.on('trackStart', player => {
    inBackground('show the player', showPanel(client, player));
  });

  manager.on('trackError', (player, track, payload) => {
    logger.warn('A song could not be played', payload.exception);
    inBackground(
      'warn about a song',
      warnAboutTrack(client, player, track, 'No pude reproducir'),
    );
  });

  manager.on('trackStuck', (player, track) => {
    inBackground(
      'warn about a song',
      warnAboutTrack(client, player, track, 'Se trabó'),
    );
  });

  manager.on('queueEnd', player => {
    inBackground('tidy the player', clearPanel(player.guildId));
  });

  manager.on('playerDestroy', player => {
    cancelIdleLeave(player.guildId);
    inBackground('tidy the player', clearPanel(player.guildId));
  });
}
