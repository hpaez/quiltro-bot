/**
 * Waits for something that is only decoration (a gif, a banner). If it fails or
 * takes too long, the reply simply goes without it.
 *
 * @param promise - What is being fetched.
 * @param timeoutMs - Longest we wait, in milliseconds.
 * @returns The result, or `undefined` when it failed or was not ready in time.
 */
export async function orNothing<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T | undefined> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<undefined>(resolve => {
    timer = setTimeout(() => resolve(undefined), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
