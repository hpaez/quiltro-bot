import type { DatabaseSync } from 'node:sqlite';
import {
  Collection,
  DiscordAPIError,
  PermissionFlagsBits,
  PermissionsBitField,
} from 'discord.js';
import type { Client } from 'discord.js';
import { vi } from 'vitest';
import { createSessionService } from '../../api/business-logic/sessions';
import type { ApiDeps, ApiSettings } from '../../api/types/api.types';
import { IN_MEMORY, openDatabase } from '../../service/database/connection';
import { createGuildConfigStore } from '../../service/database/guild-config';
import { createModerationStore } from '../../service/database/moderation-store';
import { createSessionStore } from '../../service/database/session-store';

/** Id of a server that looks like a real one. */
export const GUILD_ID = '111111111111111111';
/** Another one. */
export const OTHER_GUILD_ID = '222222222222222222';
/** A person who manages `GUILD_ID`. */
export const MANAGER_ID = '333333333333333333';
/** A person who is a member but manages nothing. */
export const MEMBER_ID = '444444444444444444';
/** A person who is in no server of the bot. */
export const STRANGER_ID = '555555555555555555';

/** The settings the tests give to the API. */
export const SETTINGS: ApiSettings = {
  oauth: {
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUri: 'https://api.test/auth/callback',
  },
  publicUrl: 'https://api.test',
  webOrigin: 'https://web.test',
};

/** A member of a fake server. */
export interface FakeMember {
  /** Permissions of the member; `'owner'` stands for the owner of the server (everything). */
  permissions?: bigint[] | 'owner';
  /** Roles the member has (besides `@everyone`). */
  roles?: { id: string; name: string; hexColor: string }[];
}

/** A fake server of the bot. */
export interface FakeGuild {
  id: string;
  name?: string;
  ownerId?: string;
  /** Who is in it, by Discord id. */
  members?: Record<string, FakeMember>;
  /** Makes asking for a member fail with this instead of answering. */
  fetchError?: Error;
}

/** @returns The error Discord gives when the person is not in the server. */
export const unknownMember = (): DiscordAPIError =>
  new DiscordAPIError(
    { message: 'Unknown Member', code: 10007 },
    10007,
    404,
    'GET',
    'https://discord.test',
    {},
  );

const permissionsOf = (member: FakeMember): PermissionsBitField =>
  member.permissions === 'owner'
    ? new PermissionsBitField(PermissionsBitField.All)
    : new PermissionsBitField(member.permissions ?? []);

const buildGuild = (spec: FakeGuild) => {
  const guild = {
    id: spec.id,
    name: spec.name ?? `Server ${spec.id.slice(0, 3)}`,
    ownerId: spec.ownerId ?? MANAGER_ID,
    memberCount: 42,
    createdAt: new Date('2020-01-02T03:04:05.000Z'),
    iconURL: () => `https://cdn.test/icons/${spec.id}.png`,
    channels: { cache: { size: 7 } },
    roles: { cache: { size: 3 } },
    members: {
      fetch: vi.fn(({ user }: { user: string }) => {
        if (spec.fetchError) return Promise.reject(spec.fetchError);

        const member = spec.members?.[user];
        if (!member) return Promise.reject(unknownMember());

        const roles = new Collection<
          string,
          { id: string; name: string; hexColor: string }
        >([
          [spec.id, { id: spec.id, name: '@everyone', hexColor: '#000000' }],
          ...(member.roles ?? []).map(
            role => [role.id, role] as [string, typeof role],
          ),
        ]);
        return Promise.resolve({
          id: user,
          guild: { id: spec.id },
          roles: { cache: roles },
          permissions: permissionsOf(member),
        });
      }),
    },
  };
  return guild;
};

/** What the fake client reports about the bot. */
export interface FakeClientOptions {
  /** Name of the bot; `null` stands for a bot that is not connected. */
  tag?: string | null;
  /** Latency with Discord (`-1` while it is not known). */
  ping?: number;
  /** Whether the bot is connected. */
  ready?: boolean;
}

/**
 * @param guilds - The servers the bot is in.
 * @param options - What the bot reports about itself.
 * @returns A Discord client with just what the API reads.
 */
export const fakeClient = (
  guilds: FakeGuild[],
  { tag = 'Jarvis#0001', ping = 42, ready = true }: FakeClientOptions = {},
): Client =>
  ({
    user: tag === null ? null : { tag },
    ws: { ping },
    isReady: () => ready,
    guilds: {
      cache: new Map(guilds.map(spec => [spec.id, buildGuild(spec)])),
    },
  }) as unknown as Client;

/** The usual servers: one where `MANAGER_ID` manages and `MEMBER_ID` is just a member. */
export const usualGuilds = (): FakeGuild[] => [
  {
    id: GUILD_ID,
    name: 'Casa',
    members: {
      [MANAGER_ID]: {
        permissions: [PermissionFlagsBits.ManageGuild],
        roles: [{ id: '900', name: 'Staff', hexColor: '#ff0000' }],
      },
      [MEMBER_ID]: { permissions: [PermissionFlagsBits.SendMessages] },
    },
  },
  { id: OTHER_GUILD_ID, name: 'Otro', members: {} },
];

/** What the tests of the routes get: the dependencies of the API, with real stores in memory. */
export interface TestApi extends ApiDeps {
  /** The database behind the stores (to read what the routes saved). */
  db: DatabaseSync;
}

/**
 * @param guilds - The servers the bot is in.
 * @param options - What the bot reports about itself.
 * @returns The dependencies of the API, ready to build it.
 */
export function fakeDeps(
  guilds: FakeGuild[] = usualGuilds(),
  options?: FakeClientOptions,
): TestApi {
  const db = openDatabase(IN_MEMORY);
  return {
    db,
    client: fakeClient(guilds, options),
    settings: SETTINGS,
    sessions: createSessionService(createSessionStore(db)),
    guildConfig: createGuildConfigStore(db),
    moderation: createModerationStore(db),
  };
}

/**
 * Logs a person in without going through Discord.
 *
 * @param deps - The dependencies of the API.
 * @param userId - Discord id of the person.
 * @returns The `Cookie` header that proves it.
 */
export const loginAs = (deps: ApiDeps, userId: string): string => {
  const { token } = deps.sessions.start({
    id: userId,
    username: `user-${userId.slice(0, 3)}`,
    globalName: undefined,
    avatar: undefined,
  });
  return `jarvis_session=${token}`;
};
