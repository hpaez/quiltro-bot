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
export async function getOptionalGif(tag: string): Promise<string | undefined> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<undefined>(resolve => {
    timer = setTimeout(() => resolve(undefined), TIMEOUT_MS);
  });

  try {
    return await Promise.race([getGif(tag), timeout]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
