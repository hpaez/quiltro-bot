import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as DiscordJs from 'discord.js';
import {
  deployAllCommands,
  deployCommands,
} from '../../service/deploy-commands';
import { commandList } from '../../service/commands';
import { logger } from '../../service/helper/logger';

const rest = vi.hoisted(() => {
  const client = {
    get: vi.fn(),
    put: vi.fn(),
    // Answers when the module loads, before any test can set anything up.
    setToken: () => client,
  };
  return client;
});

vi.mock('discord.js', async importOriginal => ({
  ...(await importOriginal<typeof DiscordJs>()),
  REST: class {
    constructor() {
      return rest;
    }
  },
}));
vi.mock('../../service/helper/config', () => ({
  config: { DISCORD_TOKEN: 'token', DISCORD_CLIENT_ID: 'app' },
}));
vi.mock('../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  rest.put.mockResolvedValue(undefined);
  rest.get.mockResolvedValue([]);
});

describe('deployCommands', () => {
  it('[ERROR] logs and stops, without touching the guilds, when the global commands fail', async () => {
    rest.put.mockRejectedValueOnce(new Error('rate limited'));

    await expect(deployCommands(['g1'])).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      'Could not register the global commands',
      expect.any(Error),
    );
    expect(rest.get).not.toHaveBeenCalled();
  });

  it('[ERROR] logs the guild and goes on with the next when one cannot be cleaned', async () => {
    rest.get
      .mockRejectedValueOnce(new Error('missing access'))
      .mockResolvedValueOnce([{ id: 'old' }]);

    await deployCommands(['g1', 'g2']);

    expect(logger.error).toHaveBeenCalledWith(
      'Could not clean the commands of guild g1',
      expect.any(Error),
    );
    expect(rest.put).toHaveBeenLastCalledWith(expect.stringContaining('g2'), {
      body: [],
    });
  });

  it('[SUCCESS] registers every command in guilds, DMs and private chats, for guilds and users', async () => {
    await deployCommands([]);

    const [route, { body }] = rest.put.mock.calls[0] as [
      string,
      { body: Record<string, unknown>[] },
    ];
    expect(route).toContain('/applications/app/commands');
    expect(body).toHaveLength(commandList.length);
    expect(body[0]).toMatchObject({
      integration_types: [0, 1],
      contexts: [0, 1, 2],
    });
    expect(logger.info).toHaveBeenCalledWith(
      `Registered ${commandList.length} global commands`,
    );
  });

  it('[SUCCESS] removes the old commands of a guild that still has some', async () => {
    rest.get.mockResolvedValue([{ id: 'old1' }, { id: 'old2' }]);

    await deployCommands(['g1']);

    expect(rest.put).toHaveBeenLastCalledWith(
      expect.stringContaining('/guilds/g1/commands'),
      { body: [] },
    );
    expect(logger.info).toHaveBeenCalledWith(
      'Removed 2 old commands from guild g1',
    );
  });

  it('[SUCCESS] leaves alone a guild that has no old commands', async () => {
    await deployCommands(['g1']);

    expect(rest.put).toHaveBeenCalledTimes(1);
  });
});

describe('deployAllCommands', () => {
  it('[ERROR] fails when Discord cannot list the guilds', async () => {
    rest.get.mockRejectedValueOnce(new Error('unauthorized'));

    await expect(deployAllCommands()).rejects.toThrow('unauthorized');
    expect(rest.put).not.toHaveBeenCalled();
  });

  it('[SUCCESS] registers the commands and cleans every guild of the bot', async () => {
    rest.get
      .mockResolvedValueOnce([{ id: 'g1' }, { id: 'g2' }])
      .mockResolvedValue([{ id: 'old' }]);

    await deployAllCommands();

    expect(
      rest.get.mock.calls.map((call: unknown[]) => call[0] as string),
    ).toEqual([
      expect.stringContaining('/users/@me/guilds'),
      expect.stringContaining('/guilds/g1/commands'),
      expect.stringContaining('/guilds/g2/commands'),
    ]);
  });
});
