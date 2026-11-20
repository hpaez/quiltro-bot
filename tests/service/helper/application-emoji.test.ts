import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeEmojiClient } from '../../support/emoji';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#fff"/></svg>';

/** Loads the module again, so the emojis it remembers start empty, and fakes the downloads. */
async function load(image: Buffer = PNG) {
  vi.resetModules();
  const { http } = await import('../../../service/helper/http.js');
  const getBuffer = vi.spyOn(http, 'getBuffer').mockResolvedValue(image);
  const { getApplicationEmoji, MAX_APPLICATION_EMOJIS } =
    await import('../../../service/helper/application-emoji.js');
  const { logger } = await import('../../../service/helper/logger.js');
  return { getApplicationEmoji, MAX_APPLICATION_EMOJIS, logger, getBuffer };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getApplicationEmoji', () => {
  it('[ERROR] never downloads from an address that is not https on a public host', async () => {
    const { getApplicationEmoji, logger, getBuffer } = await load();
    const { client, create } = fakeEmojiClient();

    const results = await Promise.all(
      [
        'http://img.test/1.png',
        'https://169.254.169.254/latest/meta-data',
        '/app/data/quiltro.db',
      ].map(url =>
        getApplicationEmoji({ client, name: 'rank_1', imageUrl: url }),
      ),
    );

    expect(results).toEqual([undefined, undefined, undefined]);
    expect(getBuffer).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('not allowed'),
    );
  });

  it('[ERROR] never downloads from a host the caller did not allow', async () => {
    const { getApplicationEmoji, getBuffer } = await load();
    const { client } = fakeEmojiClient();

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_1',
        imageUrl: 'https://other.test/1.png',
        hosts: ['img.test'],
      }),
    ).resolves.toBeUndefined();
    expect(getBuffer).not.toHaveBeenCalled();
  });

  it('[ERROR] stops creating emojis when the bot is close to the limit of Discord', async () => {
    const { getApplicationEmoji, MAX_APPLICATION_EMOJIS, logger, getBuffer } =
      await load();
    const { client, create } = fakeEmojiClient([], MAX_APPLICATION_EMOJIS);

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_1',
        imageUrl: 'https://img.test/1.png',
      }),
    ).resolves.toBeUndefined();
    expect(getBuffer).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(`${MAX_APPLICATION_EMOJIS} emojis`),
    );
  });

  it('[ERROR] gives nothing, and logs, when the image cannot be downloaded', async () => {
    const { getApplicationEmoji, logger, getBuffer } = await load();
    getBuffer.mockRejectedValueOnce(new Error('Body too big'));
    const { client, create } = fakeEmojiClient();

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_1',
        imageUrl: 'https://img.test/1.png',
      }),
    ).resolves.toBeUndefined();
    expect(create).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Body too big'),
    );
  });

  it('[ERROR] gives nothing, and logs, when the emoji cannot be created', async () => {
    const { getApplicationEmoji, logger } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('image too big'));

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_1',
        imageUrl: 'https://img.test/1.png',
      }),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('image too big'),
    );
  });

  it('[ERROR] logs the failure when it is not an Error', async () => {
    const { getApplicationEmoji, logger } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce('boom');

    await getApplicationEmoji({
      client,
      name: 'rank_2',
      imageUrl: 'https://img.test/2.png',
    });

    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });

  it('[ERROR] tries again next time instead of remembering the failure', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create } = fakeEmojiClient();
    create.mockRejectedValueOnce(new Error('down'));

    await getApplicationEmoji({
      client,
      name: 'rank_3',
      imageUrl: 'https://img.test/3.png',
    });

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_3',
        imageUrl: 'https://img.test/3.png',
      }),
    ).resolves.toBe('<:rank_3:99>');
  });

  it('[SUCCESS] downloads the image itself and hands Discord the file, never the address', async () => {
    const { getApplicationEmoji, getBuffer } = await load();
    const { client, create } = fakeEmojiClient();

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_4',
        imageUrl: 'https://img.test/4.png',
        hosts: ['img.test'],
      }),
    ).resolves.toBe('<:rank_4:99>');
    expect(getBuffer).toHaveBeenCalledWith('https://img.test/4.png', {
      hosts: ['img.test'],
      maxBytes: 1024 * 1024,
    });
    expect(create).toHaveBeenCalledWith({ attachment: PNG, name: 'rank_4' });
  });

  it('[SUCCESS] draws an SVG as PNG, because Discord does not take SVGs', async () => {
    const { getApplicationEmoji } = await load(Buffer.from(SVG));
    const { client, create } = fakeEmojiClient();

    await getApplicationEmoji({
      client,
      name: 'rank_6',
      imageUrl: 'https://img.test/Rank_06.svg?v=1',
    });

    const [[options]] = create.mock.calls as unknown as [
      [{ attachment: Buffer }],
    ];
    expect(options.attachment.subarray(0, 4)).toEqual(PNG);
  });

  it('[SUCCESS] reuses an emoji the bot already has', async () => {
    const { getApplicationEmoji, getBuffer } = await load();
    const { client, create } = fakeEmojiClient([{ name: 'rank_5', id: '5' }]);

    await expect(
      getApplicationEmoji({
        client,
        name: 'rank_5',
        imageUrl: 'https://img.test/5.png',
      }),
    ).resolves.toBe('<:rank_5:5>');
    expect(create).not.toHaveBeenCalled();
    expect(getBuffer).not.toHaveBeenCalled();
  });

  it('[SUCCESS] remembers the emoji, and loads the emojis of the bot only once', async () => {
    const { getApplicationEmoji } = await load();
    const { client, create, fetch } = fakeEmojiClient();

    await getApplicationEmoji({
      client,
      name: 'rank_6',
      imageUrl: 'https://img.test/6.png',
    });
    await getApplicationEmoji({
      client,
      name: 'rank_6',
      imageUrl: 'https://img.test/6.png',
    });
    await getApplicationEmoji({
      client,
      name: 'rank_7',
      imageUrl: 'https://img.test/7.png',
    });

    expect(create).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
