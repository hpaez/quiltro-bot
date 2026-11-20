import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getSpotifyCollection } from '../../../service/integrations/spotify';
import { SpotifyCollectionKind } from '../../../service/integrations/types/spotify.types';
import { Language, useLanguage } from '../../support/i18n';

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

/** One song as the embedded player lists it (copied from a real page). */
const song = (overrides: Record<string, unknown> = {}) => ({
  uri: 'spotify:track:4fiOTntQKr24p07FvQDHZE',
  uid: '37303633323533346234373136613966',
  title: 'Raining Blood',
  subtitle: 'Slayer',
  isExplicit: false,
  duration: 255186,
  isPlayable: true,
  playabilityReason: 'PLAYABLE',
  entityType: 'track',
  ...overrides,
});

/** The page of the embedded player, with the album or playlist in its Next.js data. */
const page = (entity: unknown): string =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { state: { data: { entity } } } },
  })}</script></html>`;

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

useLanguage(Language.SpanishLatam);

describe('getSpotifyCollection', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(404));

    await expect(
      getSpotifyCollection(SpotifyCollectionKind.Playlist, 'x'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['text with no data script', '<html></html>'],
    ['something that is not text', { a: 1 }],
    ['data with no song list', page({ name: 'Metal Essentials' })],
    ['a song list that is not a list', page({ trackList: 'x' })],
  ])('[ERROR] fails when the page has %s', async (_, data) => {
    serve(data);

    await expect(
      getSpotifyCollection(SpotifyCollectionKind.Album, 'x'),
    ).rejects.toThrow(/lista de Spotify/);
  });

  it('[SUCCESS] reads the name and the songs, with a link to each one', async () => {
    const get = serve(
      page({
        name: 'Metal Essentials',
        trackList: [
          song(),
          song({
            uri: 'spotify:track:2MuWTIM3b0YEAskbeeFE1i',
            title: 'Master Of Puppets',
            subtitle: 'Metallica',
            duration: 515_000,
          }),
        ],
      }),
    );

    const collection = await getSpotifyCollection(
      SpotifyCollectionKind.Playlist,
      '37i9dQZF1DWWOaP4H0w5b0',
    );

    expect(get).toHaveBeenCalledWith(
      'https://open.spotify.com/embed/playlist/37i9dQZF1DWWOaP4H0w5b0',
    );
    expect(collection).toEqual({
      name: 'Metal Essentials',
      tracks: [
        {
          title: 'Raining Blood',
          artist: 'Slayer',
          durationMs: 255186,
          url: 'https://open.spotify.com/track/4fiOTntQKr24p07FvQDHZE',
        },
        {
          title: 'Master Of Puppets',
          artist: 'Metallica',
          durationMs: 515_000,
          url: 'https://open.spotify.com/track/2MuWTIM3b0YEAskbeeFE1i',
        },
      ],
    });
  });

  it('[SUCCESS] skips songs without a title and keeps the ones missing other details', async () => {
    serve(
      page({
        title: 'The Dark Side of the Moon',
        trackList: [
          null,
          song({ title: '' }),
          { title: 'Breathe (In the Air)', uri: 'spotify:episode:1' },
          { title: 'Time' },
        ],
      }),
    );

    const collection = await getSpotifyCollection(
      SpotifyCollectionKind.Album,
      'x',
    );

    expect(collection).toEqual({
      name: 'The Dark Side of the Moon',
      tracks: [
        {
          title: 'Breathe (In the Air)',
          artist: undefined,
          durationMs: undefined,
          url: undefined,
        },
        {
          title: 'Time',
          artist: undefined,
          durationMs: undefined,
          url: undefined,
        },
      ],
    });
  });

  it('[SUCCESS] remembers a list for a while', async () => {
    const get = serve(page({ name: 'A', trackList: [song()] }));

    await getSpotifyCollection(SpotifyCollectionKind.Album, 'same');
    await getSpotifyCollection(SpotifyCollectionKind.Album, 'same');

    expect(get).toHaveBeenCalledOnce();
  });
});
