import { vi } from 'vitest';

/**
 * Builds a Discord client that only has the emojis of the application.
 *
 * @param owned - Emojis the bot already has.
 * @param total - How many emojis the bot says it has; by default, those of `owned`.
 * @returns The client, and the functions that record what was asked of it.
 */
export function fakeEmojiClient(
  owned: { name: string; id: string }[] = [],
  total = owned.length,
) {
  const create = vi.fn(({ name }: { name: string }) =>
    Promise.resolve({ toString: () => `<:${name}:99>` }),
  );
  const fetch = vi.fn(() => Promise.resolve());
  const cache = {
    size: total,
    find: (test: (emoji: { name: string }) => boolean) => {
      const found = owned.find(emoji => test(emoji));
      return found && { toString: () => `<:${found.name}:${found.id}>` };
    },
  };

  return {
    client: { application: { emojis: { fetch, cache, create } } } as never,
    create,
    fetch,
  };
}
