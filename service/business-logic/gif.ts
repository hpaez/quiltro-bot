import { NotFoundError, UpstreamError, UserError } from '../helper/errors';
import { orNothing } from '../helper/optional';
import { getGif } from '../integrations/giphy';
import { ErrorMood } from './types/gif.types';

const TIMEOUT_MS = 3000;

const COMMAND_TOPICS: Readonly<Record<string, string>> = {
  airquality: 'smog',
  ask: 'robot thinking',
  battlefield: 'battlefield',
  blackdesert: 'black desert online',
  crypto: 'bitcoin',
  deals: 'shopping sale',
  domain: 'website internet',
  earthquake: 'earthquake',
  freegames: 'free video games',
  helldivers: 'helldivers',
  justwatch: 'movie popcorn',
  music: 'dj music',
  ping: 'ping pong',
  playlist: 'music playlist',
  poll: 'voting',
  rates: 'money dollar',
  solotodo: 'shopping',
  status: 'server down',
  steam: 'steam pc gaming',
  stock: 'stock market',
  teleton: 'charity',
  tracking: 'package delivery',
  valorant: 'valorant',
  weather: 'weather',
};

const MOOD_WORDS: Readonly<Record<ErrorMood, string>> = {
  notFound: 'confused',
  upstream: 'broken',
  user: 'fail',
  bug: 'error',
};

const MOOD_TAGS: Readonly<Record<ErrorMood, string>> = {
  notFound: 'confused searching',
  upstream: 'this is fine fire',
  user: 'oops facepalm',
  bug: 'computer explosion',
};

/**
 * Gets a gif for a search. It is only decoration, so any failure or delay just
 * means the reply goes without it.
 *
 * @param tag - What to search on Giphy.
 * @returns The gif URL, or `undefined` when there is none in time.
 */
export const getOptionalGif = (tag: string): Promise<string | undefined> =>
  orNothing(getGif(tag), TIMEOUT_MS);

/**
 * @param error - What was thrown.
 * @returns What kind of failure it is.
 */
function moodOf(error: unknown): ErrorMood {
  if (error instanceof NotFoundError) {
    return ErrorMood.NotFound;
  }
  if (error instanceof UpstreamError) {
    return ErrorMood.Upstream;
  }
  return error instanceof UserError ? ErrorMood.User : ErrorMood.Bug;
}

/**
 * Lists the searches for the gif of an error, the best first: the one the
 * error chose, then the topic of the command with the kind of failure, then
 * the kind of failure alone.
 *
 * @param error - What was thrown.
 * @param commandName - Name of the command that failed (without `/`).
 * @returns The searches to try, without repeats.
 */
export function errorGifTags(error: unknown, commandName: string): string[] {
  const mood = moodOf(error);
  const topic = COMMAND_TOPICS[commandName];
  const tags = [
    error instanceof UserError ? error.gifTag : undefined,
    topic ? `${topic} ${MOOD_WORDS[mood]}` : undefined,
    MOOD_TAGS[mood],
  ].flatMap(tag => tag ?? []);

  return [...new Set(tags)];
}

/**
 * Finds a gif for an error, about what failed or about the command.
 *
 * @param error - What was thrown.
 * @param commandName - Name of the command that failed (without `/`).
 * @returns The first gif found, or `undefined` when there is none in time.
 */
export const getErrorGif = (
  error: unknown,
  commandName: string,
): Promise<string | undefined> =>
  errorGifTags(error, commandName).reduce<Promise<string | undefined>>(
    async (found, tag) => (await found) ?? getOptionalGif(tag),
    Promise.resolve(undefined),
  );
