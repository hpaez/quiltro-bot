import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getYoutubeFeed,
  resolveYoutubeChannel,
} from '../../../service/integrations/youtube-feed';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const CHANNEL = 'UCabcdefghijklmnopqrstuv';

const entry = (id: string, title: string, published: string) =>
  `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${published}</published></entry>`;

const feed = (title: string, entries: string[]) =>
  `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom"><title>${title}</title>${entries.join('')}</feed>`;

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockResolvedValue({
    data,
    status: 200,
    headers: new Headers(),
  });
};

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('getYoutubeFeed', () => {
  it('[ERROR] says the channel does not exist when YouTube answers 404', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(404));

    await expect(getYoutubeFeed(CHANNEL)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] turns other failures into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getYoutubeFeed(CHANNEL)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] turns an error that is not from the web into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue('boom');

    await expect(getYoutubeFeed(CHANNEL)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says the channel does not exist when the answer is not text', async () => {
    serve({ not: 'xml' });

    await expect(getYoutubeFeed(CHANNEL)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] reads the videos, the newest first, and skips the broken ones', async () => {
    serve(
      feed('Mi canal', [
        entry('old', 'Viejo', '2026-11-01T10:00:00+00:00'),
        entry('new', 'Nuevo', '2026-11-08T10:00:00+00:00'),
        entry('', 'Sin id', '2026-11-08T10:00:00+00:00'),
        entry('bad', 'Fecha mala', 'ayer'),
      ]),
    );

    const result = await getYoutubeFeed(CHANNEL);

    expect(http.get).toHaveBeenCalledWith(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`,
    );
    expect(result.channelTitle).toBe('Mi canal');
    expect(result.videos).toEqual([
      {
        id: 'new',
        title: 'Nuevo',
        url: 'https://www.youtube.com/watch?v=new',
        publishedAt: Date.parse('2026-11-08T10:00:00+00:00'),
      },
      {
        id: 'old',
        title: 'Viejo',
        url: 'https://www.youtube.com/watch?v=old',
        publishedAt: Date.parse('2026-11-01T10:00:00+00:00'),
      },
    ]);
  });

  it('[SUCCESS] uses the id when the feed has no title', async () => {
    serve(feed('', []));

    await expect(getYoutubeFeed(CHANNEL)).resolves.toMatchObject({
      channelTitle: CHANNEL,
      videos: [],
    });
  });
});

describe('resolveYoutubeChannel', () => {
  it('[ERROR] does not understand what is not a channel', async () => {
    await expect(resolveYoutubeChannel('hola que tal')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] says the channel does not exist when its page names no channel', async () => {
    serve('<html>nothing here</html>');

    await expect(resolveYoutubeChannel('@Nadie')).rejects.toThrow('@Nadie');
  });

  it('[ERROR] says the channel does not exist when the page is not text', async () => {
    serve({ not: 'html' });

    await expect(resolveYoutubeChannel('@Nadie')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] turns a failure of YouTube into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(resolveYoutubeChannel('@Alguien')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] takes an id as it is', async () => {
    const get = vi.spyOn(http, 'get');

    await expect(resolveYoutubeChannel(`  ${CHANNEL} `)).resolves.toBe(CHANNEL);
    expect(get).not.toHaveBeenCalled();
  });

  it('[SUCCESS] takes the id from the link of a channel', async () => {
    await expect(
      resolveYoutubeChannel(
        `https://www.youtube.com/channel/${CHANNEL}/videos`,
      ),
    ).resolves.toBe(CHANNEL);
  });

  it('[SUCCESS] looks for the id of a @name in its page', async () => {
    serve(`<html>"channelId":"${CHANNEL}"</html>`);

    await expect(resolveYoutubeChannel('@Alguien')).resolves.toBe(CHANNEL);
    expect(http.get).toHaveBeenCalledWith('https://www.youtube.com/@Alguien');
  });

  it('[SUCCESS] accepts the link of a @name and a name without the @', async () => {
    serve(`"externalId":"${CHANNEL}"`);

    await resolveYoutubeChannel('https://www.youtube.com/@Alguien/videos');
    await resolveYoutubeChannel('Alguien');

    expect(http.get).toHaveBeenNthCalledWith(
      1,
      'https://www.youtube.com/@Alguien',
    );
    expect(http.get).toHaveBeenNthCalledWith(
      2,
      'https://www.youtube.com/@Alguien',
    );
  });
});
