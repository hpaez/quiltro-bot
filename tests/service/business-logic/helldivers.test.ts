import { describe, expect, it, vi } from 'vitest';
import {
  getHelldiversFronts,
  getHelldiversStation,
  getHelldiversStatus,
} from '../../../service/business-logic/helldivers';
import { getSteamBanner } from '../../../service/business-logic/steam-banner';
import { UpstreamError } from '../../../service/helper/errors';
import {
  getFronts,
  getGalacticWar,
  getSpaceStation,
} from '../../../service/integrations/helldivers';
import type {
  Front,
  GalacticWar,
  MajorOrder,
  SpaceStation,
  WarPlanet,
} from '../../../service/integrations/types/helldivers.types';
import {
  StationActionState,
  FrontKind,
} from '../../../service/integrations/types/helldivers.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/helldivers', () => ({
  getGalacticWar: vi.fn(),
  getFronts: vi.fn(),
  getSpaceStation: vi.fn(),
}));
vi.mock('../../../service/business-logic/steam-banner', () => ({
  getSteamBanner: vi.fn(() => Promise.resolve('https://banner.test/hd2.jpg')),
}));

const EXPIRES = 1794150000000;
const EXPIRES_STAMP = '<t:1794150000:R>';

const planet = (overrides: Partial<WarPlanet> = {}): WarPlanet => ({
  name: 'FORI PRIME',
  sector: 'Tau',
  owner: 'Terminids',
  liberated: 40,
  ...overrides,
});

const order = (overrides: Partial<MajorOrder> = {}): MajorOrder => ({
  title: 'ORDEN SUPREMA',
  briefing: 'Defiende la democracia',
  tasks: [],
  expiresAt: EXPIRES,
  ...overrides,
});

const war = (orders: MajorOrder[], planets: [number, WarPlanet][] = []) =>
  vi.mocked(getGalacticWar).mockResolvedValue({
    orders,
    planets: new Map(planets),
    playerCount: 123456,
  } satisfies GalacticWar);

useLanguage(Language.SpanishLatam);

describe('getHelldiversStatus', () => {
  it('[ERROR] lets a failure of the API reach the user', async () => {
    vi.mocked(getGalacticWar).mockRejectedValue(new UpstreamError('down'));

    await expect(getHelldiversStatus()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says there are no objectives for an order without tasks', async () => {
    war([order()]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe('Sin objetivos');
    expect(orders[0]?.isComplete).toBe(false);
  });

  it('[ERROR] describes an objective it does not know as special', async () => {
    war([
      order({
        tasks: [{ type: 99, values: [0], valueTypes: [3], progress: 5 }],
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe('⬜ Objetivo especial (5 / 0)');
  });

  it('[ERROR] describes a planet objective without the planet as special', async () => {
    war([
      order({
        tasks: [
          { type: 13, values: [1, 99], valueTypes: [3, 12], progress: 0 },
        ],
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toContain('Objetivo especial');
  });

  it('[ERROR] says "enemigos" when the faction is not known', async () => {
    war([
      order({
        tasks: [{ type: 3, values: [9, 100], valueTypes: [1, 3], progress: 1 }],
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe('⬜ Eliminar 100 enemigos (1 / 100)');
  });

  it('[ERROR] still describes an eradication that says neither the goal nor the faction', async () => {
    war([
      order({
        tasks: [{ type: 3, values: [], valueTypes: [], progress: 1 }],
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe('⬜ Eliminar 0 enemigos (1 / 0)');
  });

  it('[SUCCESS] shows the players, the banner and the end of each order', async () => {
    war([order()]);

    const status = await getHelldiversStatus();

    expect(status.players).toBe('123.456');
    expect(status.image).toBe('https://banner.test/hd2.jpg');
    expect(getSteamBanner).toHaveBeenCalledWith('553850');
    expect(status.orders[0]).toMatchObject({
      title: 'ORDEN SUPREMA',
      briefing: 'Defiende la democracia',
      expires: EXPIRES_STAMP,
    });
  });

  it('[SUCCESS] shows the progress of an eradication and marks it done at the goal', async () => {
    war([
      order({
        tasks: [
          { type: 3, values: [2, 1000], valueTypes: [1, 3], progress: 250 },
          { type: 3, values: [3, 1000], valueTypes: [1, 3], progress: 1000 },
        ],
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe(
      '⬜ Eliminar 1.000 terminidos (250 / 1.000)\n✅ Eliminar 1.000 autómatas',
    );
    expect(orders[0]?.isComplete).toBe(false);
  });

  it('[SUCCESS] shows how far a planet held by the enemy is from liberation', async () => {
    war(
      [
        order({
          tasks: [
            { type: 11, values: [1, 7], valueTypes: [3, 12], progress: 0 },
          ],
        }),
      ],
      [[7, planet()]],
    );

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe(
      '⬜ Liberar FORI PRIME (Tau) (40% liberado)',
    );
  });

  it.each([
    [11, 'Liberar'],
    [12, 'Defender'],
    [13, 'Controlar'],
  ])('[SUCCESS] writes the verb of objective type %s', async (type, verb) => {
    war(
      [
        order({
          tasks: [{ type, values: [1, 7], valueTypes: [3, 12], progress: 1 }],
        }),
      ],
      [[7, planet({ owner: 'Humans' })]],
    );

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.objectives).toBe(`✅ ${verb} FORI PRIME (Tau)`);
    expect(orders[0]?.isComplete).toBe(true);
  });

  it('[SUCCESS] writes the reward in medals or as a special reward', async () => {
    war([
      order({ rewardType: 1, rewardAmount: 1500 }),
      order({ rewardType: 7, rewardAmount: 3 }),
      order(),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders.map(item => item.reward)).toEqual([
      '1.500 medallas',
      '3 (recompensa especial)',
      undefined,
    ]);
  });

  it('[SUCCESS] cuts a long briefing and keeps the objectives within a field', async () => {
    war([
      order({
        briefing: 'x'.repeat(600),
        tasks: Array.from({ length: 60 }, () => ({
          type: 99,
          values: [0],
          valueTypes: [3],
          progress: 1,
        })),
      }),
    ]);

    const { orders } = await getHelldiversStatus();

    expect(orders[0]?.briefing).toHaveLength(400);
    expect(orders[0]?.briefing.endsWith('…')).toBe(true);
    expect(orders[0]?.objectives.length).toBeLessThanOrEqual(1024);
  });

  it('[SUCCESS] still answers without a banner', async () => {
    war([order()]);
    vi.mocked(getSteamBanner).mockResolvedValueOnce(undefined);

    expect((await getHelldiversStatus()).image).toBeUndefined();
  });
});

describe('getHelldiversFronts', () => {
  const front = (overrides: Partial<Front> = {}): Front => ({
    name: 'Fori',
    sector: 'Tau',
    enemy: 'Terminids',
    kind: FrontKind.Liberation,
    liberated: 30,
    players: 100,
    ...overrides,
  });

  it('[ERROR] lets a failure of the API reach the user', async () => {
    vi.mocked(getFronts).mockRejectedValue(new UpstreamError('down'));
    war([]);

    await expect(getHelldiversFronts()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] lists the five busiest fronts first', async () => {
    war([]);
    vi.mocked(getFronts).mockResolvedValue(
      Array.from({ length: 7 }, (_, index) =>
        front({ name: `P${index}`, players: index * 10 }),
      ),
    );

    const { fronts, players } = await getHelldiversFronts();

    expect(fronts.map(item => item.name)).toEqual([
      'P6',
      'P5',
      'P4',
      'P3',
      'P2',
    ]);
    expect(players).toBe('123.456');
  });

  it('[SUCCESS] draws the progress bar of a liberation', async () => {
    war([]);
    vi.mocked(getFronts).mockResolvedValue([front({ liberated: 30 })]);

    const { fronts } = await getHelldiversFronts();

    expect(fronts[0]).toMatchObject({
      enemy: '🐛 Terminidos',
      progress: '🟦🟦🟦⬛⬛⬛⬛⬛⬛⬛ **30%**',
      players: '100',
    });
  });

  it('[SUCCESS] says when a defense ends instead of drawing a bar', async () => {
    war([]);
    vi.mocked(getFronts).mockResolvedValue([
      front({
        kind: FrontKind.Defense,
        defenseEndsAt: EXPIRES,
        enemy: 'Automaton',
      }),
    ]);

    const { fronts } = await getHelldiversFronts();

    expect(fronts[0]?.progress).toBe(`🛡️ Defensa · termina ${EXPIRES_STAMP}`);
    expect(fronts[0]?.enemy).toBe('🤖 Autómatas');
  });

  it('[SUCCESS] writes an unknown faction as the API sends it', async () => {
    war([]);
    vi.mocked(getFronts).mockResolvedValue([front({ enemy: 'Newcomers' })]);

    expect((await getHelldiversFronts()).fronts[0]?.enemy).toBe('Newcomers');
  });
});

describe('getHelldiversStation', () => {
  it('[ERROR] lets a failure of the API reach the user', async () => {
    vi.mocked(getSpaceStation).mockRejectedValue(new UpstreamError('down'));

    await expect(getHelldiversStation()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] answers with no actions when there is no station', async () => {
    vi.mocked(getSpaceStation).mockResolvedValue(undefined);

    const station = await getHelldiversStation();

    expect(station).toEqual({
      planet: undefined,
      electionEnds: undefined,
      actions: [],
      image: 'https://banner.test/hd2.jpg',
    });
  });

  it('[SUCCESS] describes the planet, the election and the actions', async () => {
    vi.mocked(getSpaceStation).mockResolvedValue({
      planet: { name: 'Super Tierra', sector: 'Sol' },
      electionEndsAt: EXPIRES,
      actions: [
        {
          name: 'Escudo',
          description: 'x'.repeat(400),
          state: StationActionState.Active,
          endsAt: EXPIRES,
        },
        {
          name: 'Misil',
          description: 'Boom',
          state: StationActionState.Preparing,
        },
      ],
    } satisfies SpaceStation);

    const station = await getHelldiversStation();

    expect(station.planet).toBe('Super Tierra (Sol)');
    expect(station.electionEnds).toBe(EXPIRES_STAMP);
    expect(station.actions[0]).toMatchObject({
      name: 'Escudo',
      state: 'active',
      endsAt: EXPIRES_STAMP,
    });
    expect(station.actions[0]?.description).toHaveLength(300);
    expect(station.actions[1]?.endsAt).toBeUndefined();
  });
});
