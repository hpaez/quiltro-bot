import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApi } from '../../../api/server';
import { MANAGER_ID, fakeDeps, loginAs } from '../../support/api';
import type { FakeClientOptions, TestApi } from '../../support/api';

const open: { app: FastifyInstance; deps: TestApi }[] = [];

afterEach(async () => {
  const finished = open.splice(0);
  await Promise.all(finished.map(({ app }) => app.close()));
  for (const { deps } of finished) deps.db.close();
});

/** @returns The API over a bot that reports what the options say. */
async function apiWith(options?: FakeClientOptions) {
  const deps = fakeDeps(undefined, options);
  const app = await buildApi(deps);
  open.push({ app, deps });
  return { app, deps };
}

describe('GET /health', () => {
  it('[ERROR] says the bot is not connected to Discord while it is not', async () => {
    const { app } = await apiWith({ ready: false });

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', discord: false });
  });

  it('[SUCCESS] answers without a login', async () => {
    const { app } = await apiWith();

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.json()).toEqual({ status: 'ok', discord: true });
  });
});

describe('GET /status', () => {
  it('[ERROR] asks for a login', async () => {
    const { app } = await apiWith();

    expect(
      (await app.inject({ method: 'GET', url: '/status' })).statusCode,
    ).toBe(401);
  });

  it('[SUCCESS] says how the bot is doing', async () => {
    const { app, deps } = await apiWith();

    const response = await app.inject({
      method: 'GET',
      url: '/status',
      headers: { cookie: loginAs(deps, MANAGER_ID) },
    });

    expect(response.json()).toMatchObject({
      tag: 'Jarvis#0001',
      pingMs: 42,
      guildCount: 2,
    });
    expect(
      response.json<{ uptimeSeconds: number }>().uptimeSeconds,
    ).toBeGreaterThanOrEqual(0);
  });

  it('[SUCCESS] says the name and the ping are not known while the bot is not connected', async () => {
    const { app, deps } = await apiWith({ tag: null, ping: -1 });

    const response = await app.inject({
      method: 'GET',
      url: '/status',
      headers: { cookie: loginAs(deps, MANAGER_ID) },
    });

    expect(response.json()).toMatchObject({ tag: null, pingMs: null });
  });
});
