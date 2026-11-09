import { PermissionFlagsBits } from 'discord.js';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApi } from '../../../api/server';
import {
  GUILD_ID,
  MANAGER_ID,
  MEMBER_ID,
  OTHER_GUILD_ID,
  STRANGER_ID,
  fakeDeps,
  loginAs,
} from '../../support/api';
import type { TestApi } from '../../support/api';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

let deps: TestApi;
let app: FastifyInstance;

beforeEach(async () => {
  deps = fakeDeps();
  app = await buildApi(deps);
});

afterEach(async () => {
  await app.close();
  deps.db.close();
});

const get = (url: string, userId?: string) =>
  app.inject({
    method: 'GET',
    url,
    headers: userId ? { cookie: loginAs(deps, userId) } : {},
  });

describe.each([`/guilds/${GUILD_ID}`, `/guilds/${GUILD_ID}/cases`])(
  'GET %s: errors',
  url => {
    it('[ERROR] asks for a login', async () => {
      expect((await get(url)).statusCode).toBe(401);
    });

    it('[ERROR] forbids a member who does not manage the server', async () => {
      const response = await get(url, MEMBER_ID);

      expect(response.statusCode).toBe(403);
      expect(response.json<{ error: string }>().error).toBe('forbidden');
    });

    it('[ERROR] does not say whether the server exists to someone who is not in it', async () => {
      const response = await get(url, STRANGER_ID);

      expect(response.statusCode).toBe(404);
      expect(response.json<{ error: string }>().error).toBe('guild_not_found');
    });

    it('[ERROR] says it does not know a server the bot is not in', async () => {
      const response = await get(
        url.replace(GUILD_ID, '999999999999999999'),
        MANAGER_ID,
      );

      expect(response.statusCode).toBe(404);
    });

    it('[ERROR] refuses an id that is not a server id', async () => {
      const response = await get(url.replace(GUILD_ID, 'abc'), MANAGER_ID);

      expect(response.statusCode).toBe(400);
      expect(response.json<{ error: string }>().error).toBe('bad_request');
    });
  },
);

describe('GET /guilds/:guildId', () => {
  it('[SUCCESS] shows the server with what the person is in it and its settings', async () => {
    deps.guildConfig.set(GUILD_ID, 'mod.log_channel', '777');

    const response = await get(`/guilds/${GUILD_ID}`, MANAGER_ID);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: GUILD_ID,
      name: 'Casa',
      iconUrl: `https://cdn.test/icons/${GUILD_ID}.png`,
      memberCount: 42,
      isOwner: true,
      ownerId: MANAGER_ID,
      createdAt: '2020-01-02T03:04:05.000Z',
      channelCount: 7,
      roleCount: 3,
      you: {
        roles: [{ id: '900', name: 'Staff', color: '#ff0000' }],
        permissions: ['ManageGuild'],
      },
      settings: { 'mod.log_channel': '777' },
    });
  });

  it('[SUCCESS] does not show the settings of another server', async () => {
    deps.guildConfig.set(OTHER_GUILD_ID, 'mod.log_channel', '888');

    const response = await get(`/guilds/${GUILD_ID}`, MANAGER_ID);

    expect(response.json<{ settings: object }>().settings).toEqual({});
  });
});

describe('GET /guilds/:guildId/cases', () => {
  const addCase = (guildId: string, action: string, reason?: string) =>
    deps.moderation.addCase({
      guildId,
      userId: MEMBER_ID,
      moderatorId: MANAGER_ID,
      action,
      reason,
    });

  it.each([['0'], ['101'], ['many']])(
    '[ERROR] refuses limit=%s',
    async limit => {
      const response = await get(
        `/guilds/${GUILD_ID}/cases?limit=${limit}`,
        MANAGER_ID,
      );

      expect(response.statusCode).toBe(400);
    },
  );

  it('[SUCCESS] gives nothing when there are no cases', async () => {
    expect((await get(`/guilds/${GUILD_ID}/cases`, MANAGER_ID)).json()).toEqual(
      [],
    );
  });

  it('[SUCCESS] lists the cases of the server, newest first, and only of that server', async () => {
    addCase(GUILD_ID, 'warn', 'spam');
    addCase(OTHER_GUILD_ID, 'ban');
    addCase(GUILD_ID, 'kick');

    const cases = (await get(`/guilds/${GUILD_ID}/cases`, MANAGER_ID)).json<
      { action: string; reason: string | null }[]
    >();

    expect(cases.map(entry => entry.action)).toEqual(['kick', 'warn']);
    expect(cases[1]?.reason).toBe('spam');
    expect(cases[0]?.reason).toBeNull();
  });

  it('[SUCCESS] respects the limit', async () => {
    addCase(GUILD_ID, 'warn');
    addCase(GUILD_ID, 'timeout');
    addCase(GUILD_ID, 'kick');

    const cases = (
      await get(`/guilds/${GUILD_ID}/cases?limit=2`, MANAGER_ID)
    ).json<unknown[]>();

    expect(cases).toHaveLength(2);
  });

  it('[SUCCESS] works for an administrator who has no other permission', async () => {
    const admin = fakeDeps([
      {
        id: GUILD_ID,
        members: {
          [MEMBER_ID]: { permissions: [PermissionFlagsBits.Administrator] },
        },
      },
    ]);
    const adminApp = await buildApi(admin);

    const response = await adminApp.inject({
      method: 'GET',
      url: `/guilds/${GUILD_ID}/cases`,
      headers: { cookie: loginAs(admin, MEMBER_ID) },
    });

    expect(response.statusCode).toBe(200);
    await adminApp.close();
    admin.db.close();
  });
});
