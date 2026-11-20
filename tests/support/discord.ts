import type { ChatInputCommandInteraction } from 'discord.js';
import { vi } from 'vitest';

/** Options of {@link fakeCommandInteraction}. */
interface FakeInteractionOptions {
  commandName?: string;
  /** What the user typed in the `search` option. */
  search?: string;
  /** Discord id of the user who used the command. */
  userId?: string;
  /** The server where it was used; leave it out for a private chat. */
  guildId?: string;
  /** Language of the user's Discord (`es-419`); leave it out for English. */
  locale?: string;
}

/**
 * Builds a slash-command interaction that only remembers how it was answered,
 * so the tests do not need Discord. `deferred` and `replied` change like the real ones.
 *
 * @param options - Command name, search text, user and where it was used.
 * @returns The interaction and the functions that record its answers.
 */
export function fakeCommandInteraction({
  commandName = 'ping',
  search = 'something',
  userId = 'user-1',
  guildId,
  locale,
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
    guildId,
    locale,
    user: { id: userId },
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

/** What a test says about a command used in a server. */
interface FakeSlashOptions {
  subcommand?: string;
  strings?: Record<string, string | null>;
  integers?: Record<string, number | null>;
  booleans?: Record<string, boolean | null>;
  users?: Record<string, unknown>;
  roles?: Record<string, unknown>;
  channels?: Record<string, unknown>;
  userId?: string;
  /** `null` means the command was used in a private chat. */
  guildId?: string | null;
  channelId?: string;
  /** Permissions of who uses it. */
  permissions?: bigint[];
  /** What the server is like; leave it out for a simple one. */
  guild?: Record<string, unknown>;
  client?: Record<string, unknown>;
  /** Who uses it, as a member of the server. */
  member?: Record<string, unknown>;
  /** The channel where it is used. */
  channel?: Record<string, unknown>;
}

/**
 * Builds a slash command used in a server, that only remembers how it was answered.
 * `editReply` answers with a message whose id is `reply-1`.
 *
 * @param options - Who uses it, from where, and the values of the options.
 * @returns The interaction and its answers.
 */
export function fakeSlash({
  subcommand = '',
  strings = {},
  integers = {},
  booleans = {},
  users = {},
  roles = {},
  channels = {},
  userId = 'user-1',
  guildId = 'guild-1',
  channelId = 'chan-1',
  permissions = [],
  guild = {},
  client = {},
  member = { roles: { highest: { position: 5 } } },
  channel = undefined,
}: FakeSlashOptions = {}) {
  const editReply = vi.fn<(reply?: unknown) => Promise<{ id: string }>>(() =>
    Promise.resolve({ id: 'reply-1' }),
  );
  const followUp = vi.fn<(reply?: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const displayAvatarURL = vi.fn(() => 'https://cdn.test/ana.png');

  const interaction = {
    guildId,
    channelId,
    guild:
      guildId === null
        ? null
        : {
            id: guildId,
            name: 'Casa',
            roles: { cache: new Map() },
            members: {
              me: { roles: { highest: { position: 10 } } },
              cache: new Map(),
            },
            ...guild,
          },
    client,
    member,
    channel,
    user: {
      id: userId,
      username: 'ana',
      displayName: 'Ana',
      bot: false,
      createdTimestamp: 1_000_000,
      displayAvatarURL,
    },
    memberPermissions: {
      has: (permission: bigint) => permissions.includes(permission),
    },
    options: {
      getSubcommand: vi.fn(() => subcommand),
      getString: vi.fn((name: string) => strings[name] ?? null),
      getInteger: vi.fn((name: string) => integers[name] ?? null),
      getBoolean: vi.fn((name: string) => booleans[name] ?? null),
      getUser: vi.fn((name: string) => users[name] ?? null),
      getRole: vi.fn((name: string) => roles[name] ?? null),
      getChannel: vi.fn((name: string) => channels[name] ?? null),
    },
    editReply,
    followUp,
  };

  return {
    interaction: interaction as unknown as ChatInputCommandInteraction,
    editReply,
    followUp,
    displayAvatarURL,
  };
}

/**
 * @param editReply - The `editReply` of a fake interaction.
 * @returns What the command answered the first time.
 */
export const firstReply = (editReply: ReturnType<typeof vi.fn>): unknown =>
  (editReply.mock.calls as unknown as [unknown][])[0]?.[0];
