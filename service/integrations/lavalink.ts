import type { Client, ClientUser } from 'discord.js';
import { Events } from 'discord.js';
import type { VoicePacket } from 'lavalink-client';
import { LavalinkManager } from 'lavalink-client';
import { config } from '../helper/config';
import { UpstreamError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';

/** What is searched when the user types a name instead of a link (YouTube, through Lavalink). */
export const DEFAULT_SEARCH_PLATFORM = 'ytsearch';

const NODE_ID = 'main';
/** Lavalink takes a while to start (it downloads its plugins): the bot keeps trying for about five minutes. */
const NODE_RETRY_AMOUNT = 20;
const NODE_RETRY_DELAY_MS = 15_000;
const MS_PER_MINUTE = 60_000;

let manager: LavalinkManager | undefined;

/**
 * Creates the client of Lavalink, the audio server of the music commands, and makes it
 * receive the voice packets of Discord. Nothing connects yet: see {@link initLavalink}.
 * Without `LAVALINK_PASSWORD` music stays off and the rest of the bot works as always.
 *
 * @param client - The Discord client, which carries the voice packets to Lavalink.
 * @returns The manager, or `undefined` when music is not configured.
 */
export function setupLavalink(client: Client): LavalinkManager | undefined {
  const password = config.LAVALINK_PASSWORD;

  if (!password) {
    logger.info('Music is off: LAVALINK_PASSWORD is not set');
    return undefined;
  }

  const created = new LavalinkManager({
    nodes: [
      {
        id: NODE_ID,
        host: config.LAVALINK_HOST,
        port: config.LAVALINK_PORT,
        authorization: password,
        secure: false,
        retryAmount: NODE_RETRY_AMOUNT,
        retryDelay: NODE_RETRY_DELAY_MS,
      },
    ],
    sendToShard: (guildId, payload) => {
      void client.guilds.cache.get(guildId)?.shard.send(payload);
    },
    // Plays the next track by itself when one ends or fails.
    autoSkip: true,
    // Lists read by the bot (Spotify, YouTube playlists) are searched song by song when their
    // turn comes: one that cannot be found is skipped instead of stopping the queue.
    autoSkipOnResolveError: true,
    client: { id: config.DISCORD_CLIENT_ID, username: 'Jarvis' },
    playerOptions: {
      defaultSearchPlatform: DEFAULT_SEARCH_PLATFORM,
      // A song found by searching keeps the title and artist of the list it came from.
      useUnresolvedData: true,
      onDisconnect: { autoReconnect: true, destroyPlayer: false },
      // The player is destroyed (the bot leaves) when the queue ends and nobody adds anything.
      onEmptyQueue: {
        destroyAfterMs: config.MUSIC_IDLE_MINUTES * MS_PER_MINUTE,
      },
    },
    queueOptions: { maxPreviousTracks: 10 },
  });

  created.nodeManager.on('connect', node => {
    logger.info(`Lavalink node "${node.id}" connected`);
  });
  created.nodeManager.on('disconnect', (node, reason) => {
    logger.warn(`Lavalink node "${node.id}" disconnected`, reason);
  });
  created.nodeManager.on('error', (node, error) => {
    logger.error(`Lavalink node "${node.id}" failed`, error);
  });

  // Lavalink needs the voice state and voice server packets, exactly as Discord sends them.
  client.on(Events.Raw, (packet: unknown) => {
    created.sendRawData(packet as VoicePacket).catch((error: unknown) => {
      logger.error('Could not hand a voice packet to Lavalink', error);
    });
  });

  manager = created;
  return created;
}

/**
 * Connects to the Lavalink server. Called once the bot is logged in, because it needs the bot's id.
 *
 * @param user - The user of the bot.
 * @returns Resolves when the connection has started (a failure is logged, not thrown).
 */
export async function initLavalink(user: ClientUser): Promise<void> {
  if (!manager) return;

  try {
    await manager.init({ id: user.id, username: user.username });
  } catch (error) {
    logger.error('Could not start the Lavalink client', error);
  }
}

/**
 * Gives the Lavalink client without checking that it can be used.
 *
 * @returns The manager, or `undefined` when music is not configured.
 */
export const peekLavalink = (): LavalinkManager | undefined => manager;

/**
 * Gives the Lavalink client, ready to be used.
 *
 * @returns The manager.
 * @throws {UserError} When music is not configured.
 * @throws {UpstreamError} When no Lavalink server is connected.
 */
export function getLavalink(): LavalinkManager {
  if (!manager) {
    throw new UserError('🎵 La música no está configurada en este Jarvis.');
  }
  if (!manager.useable) {
    throw new UpstreamError(
      '🎵 El servidor de música no responde ahora mismo. Prueba de nuevo en un momento.',
    );
  }

  return manager;
}
