import { Events } from 'discord.js';
import type { Client, ClientUser } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as LavalinkModule from '../../../service/integrations/lavalink';

const hoisted = vi.hoisted(() => {
  const config: {
    LAVALINK_PASSWORD: string | undefined;
    LAVALINK_HOST: string;
    LAVALINK_PORT: number;
    MUSIC_IDLE_MINUTES: number;
    DISCORD_CLIENT_ID: string;
  } = {
    LAVALINK_PASSWORD: 'secret',
    LAVALINK_HOST: 'lavalink',
    LAVALINK_PORT: 2333,
    MUSIC_IDLE_MINUTES: 5,
    DISCORD_CLIENT_ID: 'client-id',
  };

  return { config, logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } };
});

/** What the fake Lavalink client was built with and how it is used. */
const created = vi.hoisted(() => ({
  options: undefined as Record<string, unknown> | undefined,
  nodeEvents: new Map<string, (...args: unknown[]) => void>(),
  init: vi.fn(),
  sendRawData: vi.fn(),
  useable: true,
}));

vi.mock('../../../service/helper/config', () => ({ config: hoisted.config }));
vi.mock('../../../service/helper/logger', () => ({ logger: hoisted.logger }));
vi.mock('lavalink-client', () => ({
  LavalinkManager: class {
    nodeManager = {
      on: (event: string, handler: (...args: unknown[]) => void) => {
        created.nodeEvents.set(event, handler);
      },
    };
    init = created.init;
    sendRawData = created.sendRawData;

    constructor(options: Record<string, unknown>) {
      created.options = options;
    }

    get useable() {
      return created.useable;
    }
  },
}));

/** Loads the module again, so every test starts without a Lavalink client. */
const load = async (): Promise<typeof LavalinkModule> => {
  vi.resetModules();
  return import('../../../service/integrations/lavalink.js');
};

/** A Discord client that remembers the listeners and the packets it was asked to send. */
function fakeClient() {
  const listeners = new Map<string, (packet: unknown) => void>();
  const shardSend = vi.fn();
  const client = {
    on: vi.fn((event: string, listener: (packet: unknown) => void) => {
      listeners.set(event, listener);
    }),
    guilds: { cache: new Map([['guild-1', { shard: { send: shardSend } }]]) },
  };

  return { client: client as unknown as Client, listeners, shardSend };
}

beforeEach(() => {
  vi.resetAllMocks();
  hoisted.config.LAVALINK_PASSWORD = 'secret';
  created.options = undefined;
  created.nodeEvents.clear();
  created.useable = true;
  created.init.mockResolvedValue(undefined);
  created.sendRawData.mockResolvedValue(undefined);
});

describe('setupLavalink', () => {
  it.each([undefined, ''])(
    '[ERROR] keeps music off when LAVALINK_PASSWORD is %j',
    async password => {
      hoisted.config.LAVALINK_PASSWORD = password;
      const { setupLavalink, peekLavalink } = await load();
      const { client } = fakeClient();

      expect(setupLavalink(client)).toBeUndefined();

      expect(peekLavalink()).toBeUndefined();
      expect(created.options).toBeUndefined();
      expect(hoisted.logger.info).toHaveBeenCalledWith(
        'Music is off: LAVALINK_PASSWORD is not set',
      );
    },
  );

  it('[ERROR] logs a voice packet that Lavalink could not take', async () => {
    const failure = new Error('bad packet');
    created.sendRawData.mockRejectedValue(failure);
    const { setupLavalink } = await load();
    const { client, listeners } = fakeClient();
    setupLavalink(client);

    listeners.get(Events.Raw)?.({ t: 'VOICE_STATE_UPDATE' });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(hoisted.logger.error).toHaveBeenCalledWith(
      'Could not hand a voice packet to Lavalink',
      failure,
    );
  });

  it('[SUCCESS] connects to the configured Lavalink server', async () => {
    const { setupLavalink, peekLavalink } = await load();
    const { client } = fakeClient();

    const manager = setupLavalink(client);

    expect(manager).toBeDefined();
    expect(peekLavalink()).toBe(manager);
    expect(created.options).toMatchObject({
      nodes: [
        {
          id: 'main',
          host: 'lavalink',
          port: 2333,
          authorization: 'secret',
          secure: false,
        },
      ],
      autoSkip: true,
      autoSkipOnResolveError: true,
      client: { id: 'client-id', username: 'Jarvis' },
      playerOptions: {
        defaultSearchPlatform: 'ytsearch',
        useUnresolvedData: true,
        onEmptyQueue: { destroyAfterMs: 300_000 },
      },
    });
  });

  it('[SUCCESS] hands the voice packets of a server to its shard', async () => {
    const { setupLavalink } = await load();
    const { client, shardSend } = fakeClient();
    setupLavalink(client);
    const sendToShard = created.options?.sendToShard as (
      guildId: string,
      payload: unknown,
    ) => void;

    sendToShard('guild-1', { op: 4 });
    sendToShard('unknown-guild', { op: 4 });

    expect(shardSend).toHaveBeenCalledTimes(1);
    expect(shardSend).toHaveBeenCalledWith({ op: 4 });
  });

  it('[SUCCESS] logs when the server connects, disconnects or fails', async () => {
    const { setupLavalink } = await load();
    setupLavalink(fakeClient().client);
    const node = { id: 'main' };

    created.nodeEvents.get('connect')?.(node);
    created.nodeEvents.get('disconnect')?.(node, { code: 1006 });
    created.nodeEvents.get('error')?.(node, new Error('refused'));

    expect(hoisted.logger.info).toHaveBeenCalledWith(
      'Lavalink node "main" connected',
    );
    expect(hoisted.logger.warn).toHaveBeenCalledWith(
      'Lavalink node "main" disconnected',
      { code: 1006 },
    );
    expect(hoisted.logger.error).toHaveBeenCalledWith(
      'Lavalink node "main" failed',
      new Error('refused'),
    );
  });

  it('[SUCCESS] passes every raw packet of Discord on to Lavalink', async () => {
    const { setupLavalink } = await load();
    const { client, listeners } = fakeClient();
    setupLavalink(client);

    listeners.get(Events.Raw)?.({ t: 'VOICE_SERVER_UPDATE' });

    expect(created.sendRawData).toHaveBeenCalledWith({
      t: 'VOICE_SERVER_UPDATE',
    });
  });
});

describe('initLavalink', () => {
  const user = { id: 'bot-id', username: 'Jarvis' } as ClientUser;

  it('[ERROR] does nothing when music is off', async () => {
    hoisted.config.LAVALINK_PASSWORD = undefined;
    const { setupLavalink, initLavalink } = await load();
    setupLavalink(fakeClient().client);

    await initLavalink(user);

    expect(created.init).not.toHaveBeenCalled();
  });

  it('[ERROR] logs the failure instead of throwing it', async () => {
    const failure = new Error('cannot start');
    created.init.mockRejectedValue(failure);
    const { setupLavalink, initLavalink } = await load();
    setupLavalink(fakeClient().client);

    await expect(initLavalink(user)).resolves.toBeUndefined();

    expect(hoisted.logger.error).toHaveBeenCalledWith(
      'Could not start the Lavalink client',
      failure,
    );
  });

  it('[SUCCESS] starts the client with the id and name of the bot', async () => {
    const { setupLavalink, initLavalink } = await load();
    setupLavalink(fakeClient().client);

    await initLavalink(user);

    expect(created.init).toHaveBeenCalledWith({
      id: 'bot-id',
      username: 'Jarvis',
    });
  });
});

describe('getLavalink', () => {
  it('[ERROR] tells the user that music is not configured', async () => {
    const { getLavalink } = await load();

    // The module is loaded again for each test, so its error classes are compared by name.
    expect(() => getLavalink()).toThrow(
      expect.objectContaining({
        name: 'UserError',
        message: expect.stringContaining('no está configurada') as string,
      }),
    );
  });

  it('[ERROR] reports an upstream problem while no server is connected', async () => {
    created.useable = false;
    const { setupLavalink, getLavalink } = await load();
    setupLavalink(fakeClient().client);

    expect(() => getLavalink()).toThrow(
      expect.objectContaining({ name: 'UpstreamError' }),
    );
  });

  it('[SUCCESS] gives the client once a server is connected', async () => {
    const { setupLavalink, getLavalink } = await load();
    const manager = setupLavalink(fakeClient().client);

    expect(getLavalink()).toBe(manager);
  });
});
