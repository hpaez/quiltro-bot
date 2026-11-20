import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getMovieStreaming } from '../../../service/business-logic/justwatch';
import { searchTitles } from '../../../service/integrations/justwatch';
import type {
  JustWatchItem,
  JustWatchOffer,
} from '../../../service/integrations/types/justwatch.types';
import { TitleKind } from '../../../service/integrations/types/justwatch.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/justwatch');

const offer = (overrides: Partial<JustWatchOffer> = {}): JustWatchOffer => ({
  type: 'FLATRATE',
  platform: 'Netflix',
  url: 'https://netflix.com/1',
  price: undefined,
  priceValue: undefined,
  ...overrides,
});

const movie = (overrides: Partial<JustWatchItem> = {}): JustWatchItem => ({
  kind: TitleKind.Movie,
  title: 'Origen',
  originalTitle: 'Inception',
  fullPath: '/cl/pelicula/origen',
  posterUrl: 'https://images.justwatch.com/poster.jpg',
  backdropUrl: 'https://images.justwatch.com/backdrop.jpg',
  releaseYear: 2010,
  description: 'Un ladrón de sueños.',
  runtimeMinutes: 148,
  seasons: undefined,
  ageCertification: '14',
  countries: ['GB', 'US'],
  genres: ['Misterio & Suspense', 'Ciencia ficción'],
  jwRating: 0.97,
  tomatoMeter: 86,
  certifiedFresh: true,
  directors: ['Christopher Nolan'],
  cast: ['Leonardo DiCaprio', 'Elliot Page'],
  offers: [offer()],
  ...overrides,
});

/** The value of a field of the embed, by its name. */
const field = (
  data: Awaited<ReturnType<typeof getMovieStreaming>>,
  name: string,
): string | undefined => data.fields.find(item => item.name === name)?.value;

beforeEach(() => {
  vi.mocked(searchTitles).mockResolvedValue([movie()]);
});

useLanguage(Language.SpanishLatam);

describe('getMovieStreaming', () => {
  it('[ERROR] says nothing was found, with a gif tag, when there is no title', async () => {
    vi.mocked(searchTitles).mockResolvedValue([]);

    const error = await getMovieStreaming('zzz').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(NotFoundError);
    expect((error as NotFoundError).message).toContain('**zzz**');
    expect((error as NotFoundError).gifTag).toBe('movie popcorn confused');
  });

  it('[ERROR] lets a failure of JustWatch go through', async () => {
    vi.mocked(searchTitles).mockRejectedValue(new UpstreamError('down'));

    await expect(getMovieStreaming('x')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] shows the details of a movie with its pictures and link', async () => {
    const data = await getMovieStreaming('inception');

    expect(searchTitles).toHaveBeenCalledWith({ count: 1, query: 'inception' });
    expect(data).toMatchObject({
      title: 'Origen (2010)',
      url: 'https://www.justwatch.com/cl/pelicula/origen',
      description: 'Un ladrón de sueños.',
      poster: 'https://images.justwatch.com/poster.jpg',
      backdrop: 'https://images.justwatch.com/backdrop.jpg',
    });
    expect(data.fields.map(item => item.name)).toEqual([
      'Tipo',
      'Duración',
      'Clasificación',
      'Puntaje JustWatch',
      'Rotten Tomatoes',
      'Título original',
      'Géneros',
      'País',
      'Dirección',
      'Reparto',
      '📺 Suscripción',
    ]);
    expect(field(data, 'Tipo')).toBe('🎬 Película');
    expect(field(data, 'Duración')).toBe('2 h 28 min');
    expect(field(data, 'Puntaje JustWatch')).toBe('👍 **97%**');
    expect(field(data, 'Rotten Tomatoes')).toBe('🍅 **86%** · Certified Fresh');
    expect(field(data, 'País')).toBe('Reino Unido, Estados Unidos');
    expect(field(data, '📺 Suscripción')).toBe(
      '[Netflix](https://netflix.com/1)',
    );
  });

  it('[SUCCESS] shows the seasons and the length of each episode of a series', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({ kind: TitleKind.Series, seasons: 1, runtimeMinutes: 45 }),
    ]);

    const data = await getMovieStreaming('x');

    expect(field(data, 'Tipo')).toBe('📺 Serie · 1 temporada');
    expect(field(data, 'Duración')).toBe('45 min por episodio');
  });

  it('[SUCCESS] groups the platforms and shows the cheapest price of each one', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({
        offers: [
          offer({ type: 'ADS', platform: 'Pluto TV', url: 'https://pluto' }),
          offer({
            type: 'RENT',
            platform: 'Amazon Video',
            url: 'https://a',
            price: '2.990 CLP',
            priceValue: 2990,
          }),
          offer({
            type: 'RENT',
            platform: 'Apple TV',
            url: 'https://b',
            price: '2.490 CLP',
            priceValue: 2490,
          }),
          offer({
            type: 'RENT',
            platform: 'Amazon Video',
            url: 'https://a2',
            price: '1.990 CLP',
            priceValue: 1990,
          }),
          offer({ type: 'UNKNOWN', platform: 'Other' }),
        ],
      }),
    ]);

    const data = await getMovieStreaming('x');

    expect(field(data, '🆓 Gratis')).toBe('[Pluto TV](https://pluto)');
    expect(field(data, '🎟️ Arriendo')).toBe(
      '[Amazon Video](https://a2) · 1.990 CLP\n[Apple TV](https://b) · 2.490 CLP',
    );
    expect(field(data, '📺 Suscripción')).toBeUndefined();
  });

  it('[SUCCESS] keeps a long list of platforms short enough for Discord', async () => {
    const url = `https://store.test/${'x'.repeat(200)}`;
    vi.mocked(searchTitles).mockResolvedValue([
      movie({
        offers: Array.from({ length: 10 }, (_, index) =>
          offer({ type: 'BUY', platform: `Store ${index}`, url }),
        ),
      }),
    ]);

    const value = field(await getMovieStreaming('x'), '🛒 Compra') ?? '';

    expect(value.length).toBeLessThanOrEqual(700);
    expect(value).toContain('Store 0');
  });

  it('[SUCCESS] leaves out what is unknown and says it is on no platform', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({
        originalTitle: 'Origen',
        releaseYear: undefined,
        description: undefined,
        posterUrl: undefined,
        backdropUrl: undefined,
        runtimeMinutes: undefined,
        ageCertification: undefined,
        countries: [],
        genres: [],
        jwRating: undefined,
        tomatoMeter: undefined,
        directors: [],
        cast: [],
        offers: [],
      }),
    ]);

    const data = await getMovieStreaming('x');

    expect(data).toMatchObject({
      title: 'Origen',
      description: undefined,
      poster: undefined,
      backdrop: undefined,
    });
    expect(data.fields).toEqual([
      { name: 'Tipo', value: '🎬 Película', inline: true },
      {
        name: '📺 Dónde verla',
        value: 'No está en ninguna plataforma de Chile por ahora.',
        inline: false,
      },
    ]);
  });

  it('[SUCCESS] writes several seasons in the plural and a runtime of whole hours', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({ kind: TitleKind.Series, seasons: 3, runtimeMinutes: 120 }),
    ]);

    const data = await getMovieStreaming('x');

    expect(field(data, 'Tipo')).toBe('📺 Serie · 3 temporadas');
    expect(field(data, 'Duración')).toBe('2 h por episodio');
  });

  it('[SUCCESS] shows the Rotten Tomatoes score without the seal when it is not Certified Fresh', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({ certifiedFresh: false }),
    ]);

    const data = await getMovieStreaming('x');

    expect(field(data, 'Rotten Tomatoes')).toBe('🍅 **86%**');
  });

  it('[SUCCESS] keeps the cheaper offer of a platform over a pricier one or ones without price', async () => {
    vi.mocked(searchTitles).mockResolvedValue([
      movie({
        offers: [
          offer({ type: 'RENT', platform: 'Amazon Video', url: 'https://a0' }),
          offer({
            type: 'RENT',
            platform: 'Amazon Video',
            url: 'https://a',
            price: '1.990 CLP',
            priceValue: 1990,
          }),
          offer({
            type: 'RENT',
            platform: 'Amazon Video',
            url: 'https://a2',
            price: '2.990 CLP',
            priceValue: 2990,
          }),
          offer({ type: 'RENT', platform: 'Amazon Video', url: 'https://a3' }),
        ],
      }),
    ]);

    const data = await getMovieStreaming('x');

    expect(field(data, '🎟️ Arriendo')).toBe(
      '[Amazon Video](https://a) · 1.990 CLP',
    );
  });
});
