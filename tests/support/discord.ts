import type { ChatInputCommandInteraction } from 'discord.js';
import { vi } from 'vitest';

/** Options of {@link fakeCommandInteraction}. */
interface FakeInteractionOptions {
  commandName?: string;
  /** What the user typed in the `search` option. */
  search?: string;
}

/**
 * Builds a slash-command interaction that only remembers how it was answered,
 * so the tests do not need Discord. `deferred` and `replied` change like the real ones.
 *
 * @param options - Command name and search text.
 * @returns The interaction and the functions that record its answers.
 */
export function fakeCommandInteraction({
  commandName = 'ping',
  search = 'something',
}: FakeInteractionOptions = {}) {
  const state = { deferred: false, replied: false };

  const deferReply = vi.fn(() => {
    state.deferred = true;
    return Promise.resolve();
  });
  const editReply = vi.fn(() => {
    state.replied = true;
    return Promise.resolve();
  });
  const reply = vi.fn(() => {
    state.replied = true;
    return Promise.resolve();
  });

  const interaction = {
    commandName,
    isChatInputCommand: () => true,
    isAutocomplete: () => false,
    isButton: () => false,
    get deferred() {
      return state.deferred;
    },
    get replied() {
      return state.replied;
    },
    options: { getString: vi.fn(() => search) },
    deferReply,
    editReply,
    reply,
  } as unknown as ChatInputCommandInteraction;

  return { interaction, deferReply, editReply, reply };
}

/** Values the user can fill in the options of a command. */
type OptionValues = Record<string, string | number | null | undefined>;

/**
 * Builds a slash-command interaction whose options have the given values
 * (`null` or missing means the user left the option empty).
 *
 * @param values - Value of each option, by name.
 * @returns The interaction and its `editReply`.
 */
export function fakeOptionsInteraction(values: OptionValues = {}) {
  const read = (name: string) => values[name] ?? null;
  const editReply = vi.fn(() => Promise.resolve());

  const interaction = {
    options: {
      getString: vi.fn((name: string) => read(name)),
      getNumber: vi.fn((name: string) => read(name)),
    },
    editReply,
  } as unknown as ChatInputCommandInteraction;

  return { interaction, editReply };
}
