import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import { UpstreamError } from '../../../service/helper/errors';
import {
  getFronts,
  getGalacticWar,
  getSpaceStation,
} from '../../../service/integrations/helldivers';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const planetOf = (overrides: Record<string, unknown> = {}) => ({
  index: 7,
  name: 'FORI PRIME',
  sector: 'Tau',
  currentOwner: 'Terminids',
  health: 750,
  maxHealth: 1000,
  ...overrides,
});

/** Answers each endpoint of the API with the given body. */
const serve = (routes: Record<string, unknown>): void => {
  vi.spyOn(http, 'get').mockImplementation((url: string) => {
    const path = Object.keys(routes).find(route => url.endsWith(route));
    if (path === undefined) {
      return Promise.reject(new Error(`no ${url}`));
    }
    const body = routes[path];
    return body instanceof Error
      ? Promise.reject(body)
      : Promise.resolve({
          data: body,
          status: 200,
          headers: new Headers(),
        } as never);
  });
};

beforeEach(() => {
  clearCache();
});

useLanguage(Language.SpanishLatam);

describe('getGalacticWar', () => {
  const war = {
    'v1/assignments': [
      {
        id: 1,
        title: null,
        briefing: null,
        progress: [5],
        tasks: [{ type: 3, values: [2, 10], valueTypes: [1, 3] }],
        reward: { type: 1, amount: 50 },
        expiration: '2026-11-08T15:00:00Z',
      },
      {
        id: 2,
        title: 'Otra',
        briefing: 'Texto',
        progress: [],
        tasks: [{ type: 3, values: [2, 10], valueTypes: [1, 3] }],
        reward: null,
        expiration: '2026-11-09T15:00:00Z',
      },
    ],
    'v1/planets': [planetOf(), planetOf({ index: 8, maxHealth: 0 })],
    'v1/war': { statistics: { playerCount: 999 } },
  };

  it('[ERROR] turns a failure of any endpoint into an UpstreamError', async () => {
    serve({ ...war, 'v1/war': new HttpError(503) });

    await expect(getGalacticWar()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] fills in the texts the API leaves empty', async () => {
    serve(war);

    const { orders } = await getGalacticWar();

    expect(orders[0]).toMatchObject({
      title: 'Orden Mayor',
      briefing: '',
      rewardType: 1,
      rewardAmount: 50,
      expiresAt: Date.parse('2026-11-08T15:00:00Z'),
    });
    expect(orders[1]).toMatchObject({ title: 'Otra', rewardAmount: undefined });
  });

  it('[SUCCESS] pairs each objective with its progress, zero when missing', async () => {
    serve(war);

    const { orders } = await getGalacticWar();

    expect(orders[0]?.tasks[0]?.progress).toBe(5);
    expect(orders[1]?.tasks[0]?.progress).toBe(0);
  });

  it('[SUCCESS] indexes the planets and computes how much is liberated', async () => {
    serve(war);

    const { planets, playerCount } = await getGalacticWar();

    expect(planets.get(7)).toEqual({
      name: 'FORI PRIME',
      sector: 'Tau',
      owner: 'Terminids',
      liberated: 25,
    });
    expect(planets.get(8)?.liberated).toBe(100);
    expect(playerCount).toBe(999);
  });

  it('[SUCCESS] says who sends the request, and asks for Latin American Spanish', async () => {
    serve(war);

    await getGalacticWar();

    const options = vi.mocked(http.get).mock.calls[0]?.[1];
    expect(options?.headers).toMatchObject({
      'x-super-client': 'quiltro-bot',
      'accept-language': 'es-MX',
    });
  });

  it('[SUCCESS] keeps the answer for a minute', async () => {
    serve(war);

    await getGalacticWar();
    await getGalacticWar();

    expect(http.get).toHaveBeenCalledTimes(3);
  });
});

describe('getFronts', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve({ 'v1/campaigns': new HttpError(500) });

    await expect(getFronts()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] tells a liberation from a defense', async () => {
    serve({
      'v1/campaigns': [
        { planet: planetOf({ statistics: { playerCount: 40 } }) },
        {
          planet: planetOf({
            name: 'Defendida',
            event: { faction: 'Automaton', endTime: '2026-11-08T15:00:00Z' },
          }),
        },
      ],
    });

    const [liberation, defense] = await getFronts();

    expect(liberation).toMatchObject({
      kind: 'liberation',
      enemy: 'Terminids',
      liberated: 25,
      players: 40,
      defenseEndsAt: undefined,
    });
    expect(defense).toMatchObject({
      kind: 'defense',
      enemy: 'Automaton',
      defenseEndsAt: Date.parse('2026-11-08T15:00:00Z'),
      players: 0,
    });
  });
});

describe('getSpaceStation', () => {
  it('[ERROR] is not a failure when the API has no station (404)', async () => {
    serve({ 'v2/space-stations': new HttpError(404) });

    await expect(getSpaceStation()).resolves.toBeUndefined();
  });

  it('[ERROR] is a failure for any other error', async () => {
    serve({ 'v2/space-stations': new HttpError(500) });

    await expect(getSpaceStation()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] has no station when the list is empty or not a list', async () => {
    serve({ 'v2/space-stations': [] });
    await expect(getSpaceStation()).resolves.toBeUndefined();

    clearCache();
    serve({ 'v2/space-stations': { unexpected: true } });
    await expect(getSpaceStation()).resolves.toBeUndefined();
  });

  it('[SUCCESS] reads the planet, the election and the actions without the game markup', async () => {
    serve({
      'v2/space-stations': [
        {
          planet: planetOf({ name: 'Super Tierra', sector: 'Sol' }),
          electionEnd: '2026-11-08T15:00:00Z',
          tacticalActions: [
            {
              name: 'Escudo',
              strategicDescription: '<i=3>Protege</i> a <b>todos</b>',
              status: 2,
              statusExpire: '2026-11-08T16:00:00Z',
            },
            { description: 'Solo descripción', status: 3 },
            { status: 99, statusExpire: 'not a date' },
            {},
          ],
        },
      ],
    });

    const station = await getSpaceStation();

    expect(station?.planet).toEqual({ name: 'Super Tierra', sector: 'Sol' });
    expect(station?.electionEndsAt).toBe(Date.parse('2026-11-08T15:00:00Z'));
    expect(station?.actions[0]).toEqual({
      name: 'Escudo',
      description: 'Protege a todos',
      state: 'active',
      endsAt: Date.parse('2026-11-08T16:00:00Z'),
    });
    expect(station?.actions[1]).toMatchObject({
      name: 'Acción táctica',
      description: 'Solo descripción',
      state: 'cooldown',
    });
    expect(station?.actions[2]).toMatchObject({
      state: 'preparing',
      endsAt: undefined,
    });
    expect(station?.actions[3]).toMatchObject({
      name: 'Acción táctica',
      description: '',
    });
  });

  it('[SUCCESS] accepts a station without planet, election or actions', async () => {
    serve({ 'v2/space-stations': [{}] });

    await expect(getSpaceStation()).resolves.toEqual({
      planet: undefined,
      electionEndsAt: undefined,
      actions: [],
    });
  });
});
