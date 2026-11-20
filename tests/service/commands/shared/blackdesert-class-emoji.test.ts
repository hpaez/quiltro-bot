import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeEmojiClient } from '../../../support/emoji';

vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../../service/helper/http', () => ({
  http: { getBuffer: vi.fn() },
  describeHttpError: (error: unknown) => `http error: ${String(error)}`,
}));

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#fff"/></svg>';

/** Loads the module again, so the emojis it remembers start empty. */
async function load() {
  vi.resetModules();
  const { getClassEmoji } =
    await import('../../../../service/commands/shared/blackdesert-class-emoji.js');
  const { http } = await import('../../../../service/helper/http.js');
  const { logger } = await import('../../../../service/helper/logger.js');
  vi.mocked(http.getBuffer).mockResolvedValue(Buffer.from(SVG));
  return { getClassEmoji, http, logger };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getClassEmoji', () => {
  it('[ERROR] gives nothing when the icon is not one of a class', async () => {
    const { getClassEmoji, http } = await load();
    const { client } = fakeEmojiClient();

    await expect(
      getClassEmoji(client, 'https://www.sa.playblackdesert.com/other.svg'),
    ).resolves.toBeUndefined();
    expect(http.getBuffer).not.toHaveBeenCalled();
  });

  it('[ERROR] never downloads an icon from outside the official site and its CDN', async () => {
    const { getClassEmoji, http } = await load();
    const { client } = fakeEmojiClient();

    await expect(
      getClassEmoji(client, 'https://attacker.test/class_5.svg'),
    ).resolves.toBeUndefined();
    await expect(
      getClassEmoji(
        client,
        'https://playblackdesert.com.attacker.test/class_5.svg',
      ),
    ).resolves.toBeUndefined();
    await expect(
      getClassEmoji(client, 'http://www.sa.playblackdesert.com/class_5.svg'),
    ).resolves.toBeUndefined();
    await expect(
      getClassEmoji(client, 'not a url class_5'),
    ).resolves.toBeUndefined();
    expect(http.getBuffer).not.toHaveBeenCalled();
  });

  it('[ERROR] gives nothing, and logs, when the icon cannot be downloaded', async () => {
    const { getClassEmoji, http, logger } = await load();
    const { client } = fakeEmojiClient();
    vi.mocked(http.getBuffer).mockRejectedValueOnce('offline');

    await expect(
      getClassEmoji(client, 'https://www.sa.playblackdesert.com/class_5.svg'),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('offline'),
    );
  });

  it('[ERROR] logs the message of an Error when the emoji cannot be created', async () => {
    const { getClassEmoji, logger } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('emoji limit'));

    await getClassEmoji(
      client,
      'https://www.sa.playblackdesert.com/class_6.svg',
    );

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('emoji limit'),
    );
  });

  it('[ERROR] tries again next time instead of remembering the failure', async () => {
    const { getClassEmoji } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('down'));

    await getClassEmoji(
      client,
      'https://www.sa.playblackdesert.com/class_7.svg',
    );

    await expect(
      getClassEmoji(client, 'https://www.sa.playblackdesert.com/class_7.svg'),
    ).resolves.toBe('<:bdo_class_7:99>');
  });

  it('[SUCCESS] turns the icon into a PNG and creates the emoji of the class', async () => {
    const { getClassEmoji } = await load();
    const { client, create } = fakeEmojiClient();

    await expect(
      getClassEmoji(
        client,
        'https://www.sa.playblackdesert.com/img/class_5.svg',
      ),
    ).resolves.toBe('<:bdo_class_5:99>');

    const { attachment, name } = create.mock.calls[0]?.[0] as {
      attachment: Buffer;
      name: string;
    };
    expect(name).toBe('bdo_class_5');
    expect(attachment.subarray(1, 4).toString()).toBe('PNG');
  });

  it('[SUCCESS] accepts an icon served by the CDN of Pearl Abyss', async () => {
    const { getClassEmoji, http } = await load();
    const { client } = fakeEmojiClient();

    await getClassEmoji(client, 'https://s1.pearlcdn.com/img/class_4.svg');

    expect(http.getBuffer).toHaveBeenCalledWith(
      'https://s1.pearlcdn.com/img/class_4.svg',
      { hosts: ['playblackdesert.com', 'pearlcdn.com'], maxBytes: 1024 * 1024 },
    );
  });

  it('[SUCCESS] reuses the emoji the bot already has', async () => {
    const { getClassEmoji, http } = await load();
    const { client, create } = fakeEmojiClient([
      { name: 'bdo_class_8', id: '8' },
    ]);

    await expect(
      getClassEmoji(client, 'https://www.sa.playblackdesert.com/class_8.svg'),
    ).resolves.toBe('<:bdo_class_8:8>');
    expect(create).not.toHaveBeenCalled();
    expect(http.getBuffer).not.toHaveBeenCalled();
  });

  it('[SUCCESS] remembers the emoji of a class', async () => {
    const { getClassEmoji, http } = await load();
    const { client } = fakeEmojiClient();

    await getClassEmoji(
      client,
      'https://www.sa.playblackdesert.com/class_9.svg',
    );
    await getClassEmoji(
      client,
      'https://www.sa.playblackdesert.com/class_9.svg',
    );

    expect(http.getBuffer).toHaveBeenCalledTimes(1);
  });
});
