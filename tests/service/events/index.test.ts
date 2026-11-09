import { EventEmitter } from 'node:events';
import type { Client } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerEvents } from '../../../service/events';
import { logger } from '../../../service/helper/logger';

const { eventModules } = vi.hoisted(() => ({
  eventModules: [] as {
    name: string;
    once?: boolean;
    execute: (...args: unknown[]) => unknown;
  }[],
}));

vi.mock('../../../service/events/events.generated', () => ({ eventModules }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const flush = (): Promise<void> =>
  new Promise(resolve => setImmediate(resolve));

beforeEach(() => {
  eventModules.length = 0;
});

describe('registerEvents', () => {
  it('[ERROR] logs a handler that fails and does not take the bot down', async () => {
    eventModules.push({
      name: 'broken',
      execute: () => Promise.reject(new Error('boom')),
    });
    const client = new EventEmitter();
    registerEvents(client as unknown as Client);

    expect(() => client.emit('broken')).not.toThrow();
    await flush();

    expect(logger.error).toHaveBeenCalledWith(
      'Event "broken" failed',
      expect.any(Error) as unknown,
    );
  });

  it('[ERROR] also catches a handler that throws before returning', async () => {
    eventModules.push({
      name: 'sync',
      execute: () => {
        throw new Error('sync boom');
      },
    });
    const client = new EventEmitter();
    registerEvents(client as unknown as Client);

    expect(() => client.emit('sync')).not.toThrow();
    await flush();

    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] passes the arguments of the event to its handler', async () => {
    const execute = vi.fn();
    eventModules.push({ name: 'messageCreate', execute });
    const client = new EventEmitter();
    registerEvents(client as unknown as Client);

    client.emit('messageCreate', 'a', 2);
    await flush();

    expect(execute).toHaveBeenCalledWith('a', 2);
  });

  it('[SUCCESS] keeps listening for events that are not "once"', async () => {
    const execute = vi.fn();
    eventModules.push({ name: 'tick', execute });
    const client = new EventEmitter();
    registerEvents(client as unknown as Client);

    client.emit('tick');
    client.emit('tick');
    await flush();

    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] listens only the first time for "once" events', async () => {
    const execute = vi.fn();
    eventModules.push({ name: 'clientReady', once: true, execute });
    const client = new EventEmitter();
    registerEvents(client as unknown as Client);

    client.emit('clientReady');
    client.emit('clientReady');
    await flush();

    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] registers every event of the list', () => {
    eventModules.push(
      { name: 'one', execute: vi.fn() },
      { name: 'two', once: true, execute: vi.fn() },
    );
    const client = new EventEmitter();

    registerEvents(client as unknown as Client);

    expect(client.eventNames().sort()).toEqual(['one', 'two']);
  });
});
