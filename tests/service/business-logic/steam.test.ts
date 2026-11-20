import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../../service/helper/errors';
import { getSteamGame } from '../../../service/business-logic/steam';
import { searchGame } from '../../../service/integrations/steam';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/steam');

const game = (overrides: Record<string, unknown> = {}) => ({
  appId: 1145360,
  name: 'Hades',
  description: 'Escapa del inframundo',
  headerImage: 'https://cdn/header.jpg',
  isFree: false,
  genres: ['Acción', 'Indie'],
  developers: ['Supergiant'],
  publishers: ['Supergiant Games'],
  initial: 2499000,
  final: 1249500,
  discount: 50,
  ...overrides,
});

beforeEach(() => {
  vi.mocked(searchGame).mockResolvedValue(game());
});

useLanguage(Language.SpanishLatam);

describe('getSteamGame', () => {
  it('[ERROR] lets the not found error go through', async () => {
    vi.mocked(searchGame).mockRejectedValue(new NotFoundError('none'));

    await expect(getSteamGame('zzz')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] describes the game with its link and its crossed-out price', async () => {
    const result = await getSteamGame('hades');

    expect(result).toMatchObject({
      title: 'Hades',
      description: 'Escapa del inframundo',
      genres: 'Acción, Indie',
      developers: 'Supergiant',
      publishers: 'Supergiant Games',
      poster: 'https://cdn/header.jpg',
      website: 'https://store.steampowered.com/app/1145360',
    });
    expect(result.price).toContain('50% Off');
    expect(result.price).toContain('~~');
  });

  it('[SUCCESS] converts the cents of Steam into pesos', async () => {
    vi.mocked(searchGame).mockResolvedValue(
      game({ initial: 1000000, final: 1000000, discount: 0 }),
    );

    expect((await getSteamGame('x')).price).toContain('10.000');
  });

  it('[SUCCESS] says a free to play game is free to play', async () => {
    vi.mocked(searchGame).mockResolvedValue(
      game({ isFree: true, initial: 0, final: 0 }),
    );

    expect((await getSteamGame('x')).price).toBe('Free-To-Play');
  });

  it('[SUCCESS] says a game with no price is free', async () => {
    vi.mocked(searchGame).mockResolvedValue(
      game({ final: 0, initial: 0, discount: 0 }),
    );

    expect((await getSteamGame('x')).price).toBe('Gratis');
  });

  it('[SUCCESS] fills what the store leaves empty', async () => {
    vi.mocked(searchGame).mockResolvedValue(
      game({ description: '', genres: [], developers: [], publishers: [] }),
    );

    expect(await getSteamGame('x')).toMatchObject({
      description: 'Sin descripción',
      genres: 'N/D',
      developers: 'N/D',
      publishers: 'N/D',
    });
  });
});
