import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getGame, searchGame } from '../../../service/integrations/steam';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const app = (overrides: Record<string, unknown> = {}) => ({
  name: 'Hades',
  steam_appid: 1145360,
  is_free: false,
  short_description: 'Escapa del inframundo',
  header_image: 'https://cdn/header.jpg',
  developers: ['Supergiant'],
  publishers: ['Supergiant'],
  genres: [{ description: 'Acción' }, { description: 'Indie' }],
  price_overview: { initial: 2499000, final: 1249500, discount_percent: 50 },
  ...overrides,
});

/** Answers the search with `search` and the app details with `details`. */
const serve = (search: unknown, details?: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(url => {
    const body = url.includes('storesearch') ? search : details;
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
  vi.restoreAllMocks();
});

useLanguage(Language.SpanishLatam);

describe('searchGame', () => {
  it('[ERROR] turns a failure of the search into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchGame('hades')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says nothing was found when there are no results', async () => {
    serve({});

    await expect(searchGame('zzz')).rejects.toBeInstanceOf(NotFoundError);
    await expect(searchGame('zzz')).rejects.toThrow('**zzz**');
  });

  it('[ERROR] ignores the store packages, which have no details', async () => {
    serve({ items: [{ type: 'sub', id: 1 }] });

    await expect(searchGame('bundle')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] says there are no public details when Steam has none', async () => {
    serve({ items: [{ type: 'app', id: 7 }] }, { '7': { success: false } });

    await expect(searchGame('hidden')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] finds the first app and reads its details', async () => {
    serve(
      {
        items: [
          { type: 'sub', id: 1 },
          { type: 'app', id: 1145360 },
        ],
      },
      { '1145360': { success: true, data: app() } },
    );

    await expect(searchGame('hades')).resolves.toEqual({
      appId: 1145360,
      name: 'Hades',
      description: 'Escapa del inframundo',
      headerImage: 'https://cdn/header.jpg',
      isFree: false,
      genres: ['Acción', 'Indie'],
      developers: ['Supergiant'],
      publishers: ['Supergiant'],
      initial: 2499000,
      final: 1249500,
      discount: 50,
    });
  });
});

describe('getGame', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(undefined, new HttpError(500));

    await expect(getGame('1')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says there are no details when the id is missing from the answer', async () => {
    serve(undefined, {});

    await expect(getGame('1')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] fills what software and free games leave out', async () => {
    serve(undefined, {
      '2': {
        success: true,
        data: { name: 'Tool', steam_appid: 2, is_free: true },
      },
    });

    await expect(getGame('2')).resolves.toEqual({
      appId: 2,
      name: 'Tool',
      description: '',
      headerImage: undefined,
      isFree: true,
      genres: [],
      developers: [],
      publishers: [],
      initial: 0,
      final: 0,
      discount: 0,
    });
  });

  it('[SUCCESS] asks for the prices of Chile, in Latin American Spanish', async () => {
    serve(undefined, { '3': { success: true, data: app() } });

    await getGame('3');

    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      appids: '3',
      cc: 'CL',
      l: 'latam',
    });
  });
});
