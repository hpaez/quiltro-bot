import { PermissionFlagsBits } from 'discord.js';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApi } from '../../../api/server';
import {
  GUILD_ID,
  MANAGER_ID,
  MEMBER_ID,
  STRANGER_ID,
  fakeDeps,
  loginAs,
  usualGuilds,
} from '../../support/api';
import type { FakeGuild, TestApi } from '../../support/api';

let guilds: FakeGuild[];
let deps: TestApi;
let app: FastifyInstance;

beforeEach(async () => {
  guilds = usualGuilds();
  deps = fakeDeps(guilds);
  app = await buildApi(deps);
});

afterEach(async () => {
  await app.close();
  deps.db.close();
});

describe('GET /me', () => {
  it('[ERROR] asks for a login when there is no cookie', async () => {
    const response = await app.inject({ method: 'GET', url: '/me' });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('unauthorized');
  });

  it('[ERROR] asks for a login when the cookie is not a login of ours', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { cookie: 'jarvis_session=made-up' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('[SUCCESS] says who is logged in', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { cookie: loginAs(deps, MANAGER_ID) },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: MANAGER_ID,
      username: 'user-333',
      displayName: 'user-333',
      avatarUrl: null,
    });
  });

  it('[SUCCESS] gives the display name and the avatar when the person has them', async () => {
    const { token } = deps.sessions.start({
      id: MANAGER_ID,
      username: 'hugo',
      globalName: 'Hugo',
      avatar: 'abc123',
    });

    const response = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { cookie: `jarvis_session=${token}` },
    });

    expect(response.json()).toMatchObject({
      displayName: 'Hugo',
      avatarUrl: `https://cdn.discordapp.com/avatars/${MANAGER_ID}/abc123.png?size=128`,
    });
  });
});

describe('GET /guilds', () => {
  it('[ERROR] asks for a login', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/guilds' })).statusCode,
    ).toBe(401);
  });

  it.each([
    ['a member without permissions', MEMBER_ID],
    ['someone who is in no server', STRANGER_ID],
  ])('[SUCCESS] gives an empty list to %s', async (_, userId) => {
    const response = await app.inject({
      method: 'GET',
      url: '/guilds',
      headers: { cookie: loginAs(deps, userId) },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it('[SUCCESS] lists the servers the person manages', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/guilds',
      headers: { cookie: loginAs(deps, MANAGER_ID) },
    });

    expect(response.json()).toEqual([
      {
        id: GUILD_ID,
        name: 'Casa',
        iconUrl: `https://cdn.test/icons/${GUILD_ID}.png`,
        memberCount: 42,
        isOwner: true,
      },
    ]);
  });

  it('[SUCCESS] reads Discord each time, so a lost permission works at once', async () => {
    const cookie = loginAs(deps, MANAGER_ID);
    const list = () =>
      app.inject({ method: 'GET', url: '/guilds', headers: { cookie } });

    expect((await list()).json<unknown[]>()).toHaveLength(1);

    // The person loses the permission: from now on Discord says so.
    const [casa] = guilds;
    if (casa) {
      casa.members = {
        [MANAGER_ID]: { permissions: [PermissionFlagsBits.SendMessages] },
      };
    }

    expect((await list()).json<unknown[]>()).toEqual([]);
  });
});
