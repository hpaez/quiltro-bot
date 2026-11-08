import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Client } from 'discord.js';
import { logger } from './logger';

/**
 * File the bot touches while it is connected to Discord. The Docker
 * `HEALTHCHECK` (see the Dockerfile) reads its modification time.
 */
export const HEARTBEAT_FILE = join(tmpdir(), 'jarvis-healthy');

/** How often the heartbeat is written. The healthcheck tolerates three misses. */
const HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * Starts writing the heartbeat file while the client is connected to Discord.
 * The bot has no HTTP server, so "the process is alive" is not enough: this
 * also stops when the connection to Discord is lost and does not come back,
 * which makes Docker flag the container as unhealthy.
 *
 * @param client - The Discord client to watch.
 */
export function startHealthHeartbeat(client: Client): void {
  const beat = (): void => {
    if (!client.isReady()) return;
    try {
      writeFileSync(HEARTBEAT_FILE, String(Date.now()));
    } catch (error) {
      logger.error('Could not write the health heartbeat', error);
    }
  };

  beat();
  // `unref` so the timer alone never keeps the process alive.
  setInterval(beat, HEARTBEAT_INTERVAL_MS).unref();
}
