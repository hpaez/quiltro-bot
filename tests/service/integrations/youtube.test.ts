import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getYoutubeFeed,
  getYoutubePlaylist,
  getYoutubeVideoInfo,
  resolveYoutubeChannel,
} from '../../../service/integrations/youtube';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown) =>
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({
          data,
          status: 200,
          headers: new Headers(),
        } as never),
  );

/** One video of a playlist page, with the shape of a real `lockupViewModel` (trimmed). */
const lockup = ({
  id = 'bMipbYswx1o',
  title = '🔥REGGAE #CYPHER🔥 CYPHER V1',
  channel = 'MusicAdders',
  length = '4:54',
  type = 'LOCKUP_CONTENT_TYPE_VIDEO',
} = {}) => ({
  contentImage: {
    thumbnailViewModel: {
      overlays: [
        {
          thumbnailBottomOverlayViewModel: {
            badges: [{ thumbnailBadgeViewModel: { text: length } }],
          },
        },
        { thumbnailHoverOverlayToggleActionsViewModel: { buttons: [] } },
      ],
    },
  },
  metadata: {
    lockupMetadataViewModel: {
      title: { content: title },
      metadata: {
        contentMetadataViewModel: {
          metadataRows: [
            { metadataParts: [{ text: { content: channel } }] },
            { metadataParts: [{ text: { content: '22 M' } }] },
          ],
        },
      },
    },
  },
  contentId: id,
  contentType: type,
});

/** The page of a playlist, with its data in the `ytInitialData` script. */
const page = (data: unknown): string =>
  `<html><script nonce="x">var ytInitialData = ${JSON.stringify(data)};</script></html>`;

const playlistData = (videos: unknown[], header?: string) => ({
  header: header
    ? {
        pageHeaderRenderer: {
          content: {
            pageHeaderViewModel: {
              title: { dynamicTextViewModel: { text: { content: header } } },
            },
          },
        },
      }
    : undefined,
  contents: {
    twoColumnBrowseResultsRenderer: {
      tabs: [{ content: { listViewModel: { listItems: videos } } }],
    },
  },
});

const CHANNEL = 'UCabcdefghijklmnopqrstuv';

const entry = (id: string, title: string, published: string) =>
  `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${published}</published></entry>`;

const feed = (title: string, entries: string[]) =>
  `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom"><title>${title}</title>${entries.join('')}</feed>`;

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('getYoutubePlaylist', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(getYoutubePlaylist('PLx')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it.each([
    ['text with no data script', '<html></html>'],
    ['something that is not text', { a: 1 }],
  ])('[ERROR] fails when the page has %s', async (_, data) => {
    serve(data);

    await expect(getYoutubePlaylist('PLx')).rejects.toThrow(
      /playlist de YouTube/,
    );
  });

  it('[SUCCESS] reads the name and the videos with their channel and length', async () => {
    const get = serve(
      page(
        playlistData(
          [
            { lockupViewModel: lockup() },
            {
              lockupViewModel: lockup({
                id: 'EDecJQxAjDk',
                title: 'Long mix',
                channel: '',
                length: '1:02:03',
              }),
            },
          ],
          'Reggae Cypher',
        ),
      ),
    );

    const playlist = await getYoutubePlaylist(
      'PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS',
    );

    expect(get).toHaveBeenCalledWith('https://www.youtube.com/playlist', {
      params: { list: 'PLViQmDLtoN0DdS63mEpW4w80mSYheuMMS' },
      headers: { 'accept-language': 'es-CL' },
    });
    expect(playlist).toEqual({
      name: 'Reggae Cypher',
      videos: [
        {
          id: 'bMipbYswx1o',
          title: '🔥REGGAE #CYPHER🔥 CYPHER V1',
          channel: 'MusicAdders',
          durationMs: 294_000,
        },
        {
          id: 'EDecJQxAjDk',
          title: 'Long mix',
          channel: undefined,
          durationMs: 3_723_000,
        },
      ],
    });
  });

  it('[SUCCESS] skips what is not a video and uses the metadata name when there is no header', async () => {
    serve(
      page({
        metadata: { playlistMetadataRenderer: { title: 'Old layout' } },
        ...playlistData([
          { lockupViewModel: null },
          { lockupViewModel: lockup({ id: 'short' }) },
          { lockupViewModel: lockup({ type: 'LOCKUP_CONTENT_TYPE_PLAYLIST' }) },
          { lockupViewModel: lockup({ title: '' }) },
          {
            lockupViewModel: lockup({
              id: 'ZRkvH0o9-v8',
              type: '',
              length: 'EN VIVO',
            }),
          },
        ]),
      }),
    );

    const playlist = await getYoutubePlaylist('PLx');

    expect(playlist.name).toBe('Old layout');
    expect(playlist.videos).toEqual([
      {
        id: 'ZRkvH0o9-v8',
        title: '🔥REGGAE #CYPHER🔥 CYPHER V1',
        channel: 'MusicAdders',
        durationMs: undefined,
      },
    ]);
  });

  it('[SUCCESS] has no name when the page shows none', async () => {
    serve(page(playlistData([{ lockupViewModel: lockup() }])));

    const playlist = await getYoutubePlaylist('PLx');

    expect(playlist.name).toBeUndefined();
    expect(playlist.videos).toHaveLength(1);
  });
});

describe('getYoutubeVideoInfo', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(401));

    await expect(getYoutubeVideoInfo('dQw4w9WgXcQ')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] fails when the answer has no title', async () => {
    serve({ author_name: 'Rick Astley' });

    await expect(getYoutubeVideoInfo('dQw4w9WgXcQ')).rejects.toThrow(
      /video de YouTube/,
    );
  });

  it('[SUCCESS] reads the title and channel of a video', async () => {
    const get = serve({
      title:
        'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
      author_name: 'Rick Astley',
      type: 'video',
    });

    const info = await getYoutubeVideoInfo('dQw4w9WgXcQ');

    expect(get).toHaveBeenCalledWith('https://www.youtube.com/oembed', {
      params: {
        format: 'json',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    });
    expect(info).toEqual({
      title:
        'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
      channel: 'Rick Astley',
    });
  });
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
