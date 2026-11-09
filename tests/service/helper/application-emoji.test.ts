import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeEmojiClient } from '../../support/emoji';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** Loads the module again, so the emojis it remembers start empty. */
async function load() {
  vi.resetModules();
  const { getApplicationEmoji } =
    await import('../../../service/helper/application-emoji.js');
  const { logger } = await import('../../../service/helper/logger.js');
  return { getApplicationEmoji, logger };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getApplicationEmoji', () => {
  it('[ERROR] gives nothing, and logs, when the emoji cannot be created', async () => {
    const { getApplicationEmoji, logger } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('image too big'));

    await expect(
      getApplicationEmoji(client, 'rank_1', 'https://img/1.png'),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('image too big'),
    );
  });

  it('[ERROR] logs the failure when it is not an Error', async () => {
    const { getApplicationEmoji, logger } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce('boom');

    await getApplicationEmoji(client, 'rank_2', 'https://img/2.png');

    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });

  it('[ERROR] tries again next time instead of remembering the failure', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('down'));

    await getApplicationEmoji(client, 'rank_3', 'https://img/3.png');

    await expect(
      getApplicationEmoji(client, 'rank_3', 'https://img/3.png'),
    ).resolves.toBe('<:rank_3:99>');
  });

  it('[SUCCESS] creates the emoji from the image the first time', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create } = fakeEmojiClient();

    await expect(
      getApplicationEmoji(client, 'rank_4', 'https://img/4.png'),
    ).resolves.toBe('<:rank_4:99>');
    expect(create).toHaveBeenCalledWith({
      attachment: 'https://img/4.png',
      name: 'rank_4',
    });
  });

  it('[SUCCESS] reuses an emoji the bot already has', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create } = fakeEmojiClient([{ name: 'rank_5', id: '5' }]);

    await expect(
      getApplicationEmoji(client, 'rank_5', 'https://img/5.png'),
    ).resolves.toBe('<:rank_5:5>');
    expect(create).not.toHaveBeenCalled();
  });

  it('[SUCCESS] remembers the emoji, and loads the emojis of the bot only once', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create, fetch } = fakeEmojiClient();

    await getApplicationEmoji(client, 'rank_6', 'https://img/6.png');
    await getApplicationEmoji(client, 'rank_6', 'https://img/6.png');
    await getApplicationEmoji(client, 'rank_7', 'https://img/7.png');

    expect(create).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
