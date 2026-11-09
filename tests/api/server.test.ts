import type { FastifyInstance, FastifyRequest } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiSettings, buildApi, clientIp, startApi } from '../../api/server';
import { config } from '../../service/helper/config';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../service/helper/errors';
import { logger } from '../../service/helper/logger';
import {
  GUILD_ID,
  MANAGER_ID,
  SETTINGS,
  fakeClient,
  fakeDeps,
  loginAs,
  usualGuilds,
} from '../support/api';
import type { TestApi } from '../support/api';
import { closeMemoryStores, useMemoryStores } from '../support/database';

vi.mock('../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../service/database', () =>
  import('../support/database.js').then(module => module.databaseMock()),
);

const WEB = SETTINGS.webOrigin;

let deps: TestApi;
let app: FastifyInstance;

/** Builds the API over a server where asking for a member fails with `error`. */
async function apiFailingWith(error: Error) {
  const failing = fakeDeps([{ id: GUILD_ID, fetchError: error }]);
  const failingApp = await buildApi(failing);
  const response = await failingApp.inject({
    method: 'GET',
    url: `/guilds/${GUILD_ID}`,
    headers: { cookie: loginAs(failing, MANAGER_ID) },
  });
  await failingApp.close();
  failing.db.close();
  return response;
}

beforeEach(async () => {
  deps = fakeDeps();
  app = await buildApi(deps);
});

afterEach(async () => {
  await app.close();
  deps.db.close();
});

describe('the Origin check', () => {
  it('[ERROR] refuses to change anything when the request does not come from the website', async () => {
    const response = await app.inject({ method: 'POST', url: '/auth/logout' });

    expect(response.statusCode).toBe(403);
    expect(response.json<{ error: string }>().error).toBe('bad_origin');
  });

  it('[ERROR] refuses to change anything from another website', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { origin: 'https://evil.test' },
    });

    expect(response.statusCode).toBe(403);
  });

  it('[SUCCESS] lets the website change things', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { origin: WEB },
    });

    expect(response.statusCode).toBe(204);
  });

  it('[SUCCESS] does not ask for it when only reading', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/health' })).statusCode,
    ).toBe(200);
  });
});

describe('errors', () => {
  it('[ERROR] answers JSON when the path does not exist', async () => {
    const response = await app.inject({ method: 'GET', url: '/nothing' });

    expect(response.statusCode).toBe(404);
    expect(response.json<{ error: string }>().error).toBe('not_found');
  });

  it('[ERROR] answers 400 when the body is not valid JSON', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { 'origin': WEB, 'content-type': 'application/json' },
      payload: '{broken',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('bad_request');
  });

  it('[ERROR] hides the details of a bug and logs them', async () => {
    const response = await apiFailingWith(new Error('secret detail'));

    expect(response.statusCode).toBe(500);
    expect(response.json<{ error: string }>().error).toBe('internal');
    expect(response.body).not.toContain('secret detail');
    expect(logger.error).toHaveBeenCalledWith(
      'API request failed',
      expect.any(Error) as Error,
    );
  });

  it.each([
    ['not found', new NotFoundError('no está'), 404],
    ['an upstream failure', new UpstreamError('Discord falló'), 502],
    ['another user error', new UserError('no se puede'), 400],
  ])(
    '[ERROR] turns %s into a status the website understands',
    async (_, error, status) => {
      const response = await apiFailingWith(error);

      expect(response.statusCode).toBe(status);
      expect(response.json<{ message: string }>().message).toBe(error.message);
    },
  );

  it('[ERROR] answers 429 after too many requests from the same address', async () => {
    const headers = { 'cf-connecting-ip': '203.0.113.7' };
    let last = await app.inject({ method: 'GET', url: '/health', headers });
    for (let i = 0; i < 120; i++) {
      // eslint-disable-next-line no-await-in-loop -- the limit counts requests one after another
      last = await app.inject({ method: 'GET', url: '/health', headers });
    }

    expect(last.statusCode).toBe(429);
    expect(last.json<{ error: string }>().error).toBe('rate_limited');
  });

  it('[SUCCESS] counts each address on its own', async () => {
    for (let i = 0; i < 121; i++) {
      // eslint-disable-next-line no-await-in-loop -- the limit counts requests one after another
      await app.inject({
        method: 'GET',
        url: '/health',
        headers: { 'cf-connecting-ip': '203.0.113.7' },
      });
    }

    const other = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'cf-connecting-ip': '203.0.113.8' },
    });

    expect(other.statusCode).toBe(200);
  });
});

describe('headers', () => {
  it('[SUCCESS] lets only the website read the answers, with its cookie', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/me',
      headers: {
        'origin': WEB,
        'access-control-request-method': 'GET',
      },
    });

    expect(response.headers['access-control-allow-origin']).toBe(WEB);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('[SUCCESS] gives no permission to another website', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.test' },
    });

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('[SUCCESS] never lets the answers be cached and adds the security headers', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('GET /openapi.json', () => {
  it('[SUCCESS] describes the API for the website to build its client', async () => {
    const response = await app.inject({ method: 'GET', url: '/openapi.json' });
    const spec = response.json<{
      info: { title: string };
      servers: { url: string }[];
      paths: Record<string, unknown>;
      components: { securitySchemes: Record<string, unknown> };
    }>();

    expect(response.statusCode).toBe(200);
    expect(spec.info.title).toBe('Jarvis API');
    expect(spec.servers[0]?.url).toBe(SETTINGS.publicUrl);
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/health',
        '/status',
        '/me',
        '/guilds',
        '/guilds/{guildId}',
        '/guilds/{guildId}/cases',
        '/auth/login',
        '/auth/callback',
        '/auth/logout',
      ]) as string[],
    );
    expect(Object.keys(spec.paths)).not.toContain('/openapi.json');
    expect(spec.components.securitySchemes).toHaveProperty('session');
  });
});

describe('clientIp', () => {
  it('[SUCCESS] trusts the address that Cloudflare puts in the header', () => {
    const request = {
      headers: { 'cf-connecting-ip': '203.0.113.7' },
      ip: '10.0.0.2',
    } as unknown as FastifyRequest;

    expect(clientIp(request)).toBe('203.0.113.7');
  });

  it('[SUCCESS] uses the address of the connection when there is no header', () => {
    const request = {
      headers: {},
      ip: '10.0.0.2',
    } as unknown as FastifyRequest;

    expect(clientIp(request)).toBe('10.0.0.2');
  });
});

describe('apiSettings and startApi', () => {
  const original = {
    secret: config.DISCORD_CLIENT_SECRET,
    api: config.API_PUBLIC_URL,
    web: config.WEB_ORIGIN,
    host: config.API_HOST,
    port: config.API_PORT,
  };

  beforeEach(() => {
    useMemoryStores();
  });

  afterEach(() => {
    closeMemoryStores();
    config.DISCORD_CLIENT_SECRET = original.secret;
    config.API_PUBLIC_URL = original.api;
    config.WEB_ORIGIN = original.web;
    config.API_HOST = original.host;
    config.API_PORT = original.port;
  });

  const configure = () => {
    config.DISCORD_CLIENT_SECRET = 'the-secret';
    config.API_PUBLIC_URL = 'https://api.test';
    config.WEB_ORIGIN = 'https://web.test';
    config.API_HOST = '127.0.0.1';
    config.API_PORT = 0;
  };

  it('[ERROR] is off while the settings are not there', async () => {
    config.DISCORD_CLIENT_SECRET = undefined;
    config.API_PUBLIC_URL = undefined;
    config.WEB_ORIGIN = undefined;

    expect(apiSettings()).toBeUndefined();
    expect(await startApi(fakeClient(usualGuilds()))).toBeUndefined();
  });

  it('[ERROR] does not stop the bot when the port is taken', async () => {
    configure();
    const first = await startApi(fakeClient(usualGuilds()));
    expect(first).toBeDefined();
    const address = first?.server.address();
    config.API_PORT = typeof address === 'object' && address ? address.port : 0;

    const second = await startApi(fakeClient(usualGuilds()));

    expect(second).toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      'The API could not start',
      expect.any(Error) as Error,
    );
    await first?.close();
  });

  it('[SUCCESS] builds the settings with the redirect that Discord must know', () => {
    configure();

    expect(apiSettings()).toEqual({
      oauth: {
        clientId: config.DISCORD_CLIENT_ID,
        clientSecret: 'the-secret',
        redirectUri: 'https://api.test/auth/callback',
      },
      publicUrl: 'https://api.test',
      webOrigin: 'https://web.test',
    });
  });

  it('[SUCCESS] listens and answers when it is set up', async () => {
    configure();

    const server = await startApi(fakeClient(usualGuilds()));
    const address = server?.server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const response = await fetch(`http://127.0.0.1:${port}/health`);

    expect(response.status).toBe(200);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('API on http://127.0.0.1') as string,
    );
    await server?.close();
  });
});
