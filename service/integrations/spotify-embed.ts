import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type {
  SpotifyCollection,
  SpotifyCollectionKind,
  SpotifyEmbedTrack,
} from './types/spotify-embed.types';

/**
 * Page of the player that Spotify lets other sites embed. It is public and lists the songs,
 * while the Web API no longer gives albums and playlists to apps in development mode.
 */
const EMBED_URL = 'https://open.spotify.com/embed';
const CACHE_TTL_MS = 10 * 60_000;
/** The embedded player is built with Next.js, which leaves the data in this script tag. */
const NEXT_DATA = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;
const TRACK_URI = /^spotify:track:([A-Za-z0-9]+)$/;

/**
 * Checks one song of the list.
 *
 * @param raw - What the page has for one song.
 * @returns The song, or `undefined` when it has no title.
 */
function parseTrack(raw: unknown): SpotifyEmbedTrack | undefined {
  if (!isRecord(raw)) return undefined;

  const title = stringOf(raw.title);
  if (!title) return undefined;

  const id = TRACK_URI.exec(stringOf(raw.uri) ?? '')?.[1];
  return {
    title,
    artist: stringOf(raw.subtitle),
    durationMs: numberOf(raw.duration),
    url: id ? `https://open.spotify.com/track/${id}` : undefined,
  };
}

/**
 * Pulls the album or playlist out of the page of the embedded player.
 *
 * @param html - The page, as Spotify sends it.
 * @returns Its name and its songs.
 * @throws {Error} When the page no longer has the expected shape.
 */
function readCollection(html: unknown): SpotifyCollection {
  const json = typeof html === 'string' ? NEXT_DATA.exec(html)?.[1] : undefined;
  if (!json) throw new Error('Spotify embed without data');

  const entity = dig(
    JSON.parse(json),
    'props',
    'pageProps',
    'state',
    'data',
    'entity',
  );
  const list = dig(entity, 'trackList');
  if (!Array.isArray(list)) throw new Error('Unexpected Spotify embed data');

  return {
    name: stringOf(dig(entity, 'name')) ?? stringOf(dig(entity, 'title')),
    tracks: (list as unknown[]).flatMap(raw => parseTrack(raw) ?? []),
  };
}

/**
 * Reads the songs of a Spotify album or playlist, including the ones Spotify makes
 * (Top 50, This Is...).
 *
 * @param kind - Album or playlist.
 * @param id - The id in its link (`open.spotify.com/playlist/<id>`).
 * @returns Its name and its songs (about the first 100).
 * @throws {UpstreamError} When Spotify fails or changes its page.
 */
export function getSpotifyCollection(
  kind: SpotifyCollectionKind,
  id: string,
): Promise<SpotifyCollection> {
  return cachedUpstream(
    `spotify-embed:${kind}:${id}`,
    CACHE_TTL_MS,
    'Spotify embed',
    '🛠️ No pude leer esa lista de Spotify. Revisa que sea pública o prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(`${EMBED_URL}/${kind}/${id}`);
      return readCollection(data);
    },
  );
}
