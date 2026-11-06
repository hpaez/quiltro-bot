import { orNothing } from '../helper/optional';
import { getGif } from '../integrations/giphy';

/** Longest we wait for Giphy: gifs are decoration, nobody should wait long for them. */
const TIMEOUT_MS = 3000;

/**
 * Gets a gif for a search. It is only decoration, so any failure or delay just
 * means the reply goes without it.
 *
 * @param tag - What to search on Giphy.
 * @returns The gif URL, or `undefined` when there is none in time.
 */
export const getOptionalGif = (tag: string): Promise<string | undefined> =>
  orNothing(getGif(tag), TIMEOUT_MS);
