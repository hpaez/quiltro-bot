import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeEmojiClient } from '../../../support/emoji';

vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));

/** Loads the module again, so the emojis it remembers start empty. */
async function load() {
  vi.resetModules();
  const { getTerritoryEmoji } =
    await import('../../../../service/commands/shared/blackdesert-territory-emoji.js');
  const { readFile } = await import('node:fs/promises');
  const { logger } = await import('../../../../service/helper/logger.js');
  return { getTerritoryEmoji, readFile: vi.mocked(readFile), logger };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getTerritoryEmoji', () => {
  it('[ERROR] gives nothing for a territory it does not know', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client } = fakeEmojiClient();

    await expect(getTerritoryEmoji(client, 'Narnia')).resolves.toBeUndefined();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('[ERROR] gives nothing when there is no emblem file for the territory', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockRejectedValue(new Error('ENOENT'));

    await expect(
      getTerritoryEmoji(client, "O'dyllita"),
    ).resolves.toBeUndefined();
    expect(create).not.toHaveBeenCalled();
  });

  it('[ERROR] gives nothing, and logs, when the emoji cannot be created', async () => {
    const { getTerritoryEmoji, readFile, logger } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockResolvedValue(Buffer.from('img'));
    create.mockRejectedValueOnce(new Error('emoji limit'));

    await expect(
      getTerritoryEmoji(client, 'Serendia'),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('emoji limit'),
    );
  });

  it('[ERROR] logs a failure that is not an Error', async () => {
    const { getTerritoryEmoji, readFile, logger } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockResolvedValue(Buffer.from('img'));
    create.mockRejectedValueOnce('boom');

    await getTerritoryEmoji(client, 'Calpheon');

    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });

  it('[ERROR] tries again next time instead of remembering the failure', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockResolvedValue(Buffer.from('img'));
    create.mockRejectedValueOnce(new Error('down'));

    await getTerritoryEmoji(client, 'Mediah');

    await expect(getTerritoryEmoji(client, 'Mediah')).resolves.toBe(
      '<:bdo_territory_mediah:99>',
    );
  });

  it('[SUCCESS] creates the emoji from the emblem of the territory', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockResolvedValue(Buffer.from('img'));

    await expect(getTerritoryEmoji(client, 'Valencia')).resolves.toBe(
      '<:bdo_territory_valencia:99>',
    );
    expect(create).toHaveBeenCalledWith({
      attachment: Buffer.from('img'),
      name: 'bdo_territory_valencia',
    });
  });

  it('[SUCCESS] takes the first image format that exists, png before jpg', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockImplementation(path => {
      const file = typeof path === 'string' ? path : '';
      if (file.endsWith('.png')) {
        return Promise.resolve(Buffer.from('png'));
      }
      if (file.endsWith('.jpg')) {
        return Promise.resolve(Buffer.from('jpg'));
      }
      return Promise.reject(new Error('ENOENT'));
    });

    await getTerritoryEmoji(client, 'Drieghan');

    expect(create.mock.calls[0]?.[0]).toMatchObject({
      attachment: Buffer.from('png'),
    });
  });

  it('[SUCCESS] reuses the emoji the bot already has', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient([
      { name: 'bdo_territory_balenos', id: '3' },
    ]);

    await expect(getTerritoryEmoji(client, 'Balenos')).resolves.toBe(
      '<:bdo_territory_balenos:3>',
    );
    expect(create).not.toHaveBeenCalled();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('[SUCCESS] remembers the emoji of a territory', async () => {
    const { getTerritoryEmoji, readFile } = await load();
    const { client, create } = fakeEmojiClient();
    readFile.mockResolvedValue(Buffer.from('img'));

    await getTerritoryEmoji(client, 'Kamasylvia');
    await getTerritoryEmoji(client, 'Kamasylvia');

    expect(create).toHaveBeenCalledTimes(1);
  });
});
