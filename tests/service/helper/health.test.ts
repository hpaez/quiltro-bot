import { writeFileSync } from 'node:fs';
import type * as Fs from 'node:fs';
import type { Client } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HEARTBEAT_FILE,
  startHealthHeartbeat,
} from '../../../service/helper/health';
import { logger } from '../../../service/helper/logger';

vi.mock('node:fs', async importOriginal => ({
  ...(await importOriginal<typeof Fs>()),
  writeFileSync: vi.fn(),
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const clientThatIs = (ready: () => boolean): Client =>
  ({ isReady: ready }) as unknown as Client;

describe('startHealthHeartbeat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('[ERROR] does not write while the client is disconnected, so Docker notices', () => {
    let connected = true;
    startHealthHeartbeat(clientThatIs(() => connected));

    connected = false;
    vi.advanceTimersByTime(120_000);
    expect(writeFileSync).toHaveBeenCalledTimes(1);

    connected = true;
    vi.advanceTimersByTime(30_000);
    expect(writeFileSync).toHaveBeenCalledTimes(2);
  });

  it('[ERROR] logs a failed write and keeps going', () => {
    vi.mocked(writeFileSync).mockImplementation(() => {
      throw new Error('disk full');
    });

    expect(() => {
      startHealthHeartbeat(clientThatIs(() => true));
      vi.advanceTimersByTime(30_000);
    }).not.toThrow();

    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] writes the heartbeat right away when the client is connected', () => {
    startHealthHeartbeat(clientThatIs(() => true));

    expect(writeFileSync).toHaveBeenCalledTimes(1);
    expect(writeFileSync).toHaveBeenCalledWith(
      HEARTBEAT_FILE,
      expect.stringMatching(/^\d+$/) as unknown,
    );
  });

  it('[SUCCESS] keeps writing it every 30 seconds', () => {
    startHealthHeartbeat(clientThatIs(() => true));

    vi.advanceTimersByTime(90_000);

    expect(writeFileSync).toHaveBeenCalledTimes(4);
  });
});
