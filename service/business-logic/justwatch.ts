import { NotFoundError } from '../helper/errors';
import { formatNumber } from '../helper/price';
import { shorten } from '../helper/string';
import { searchTitles } from '../integrations/justwatch';
import type {
  JustWatchItem,
  JustWatchOffer,
} from '../integrations/types/justwatch.types';
import type { MovieEmbedData, OfferGroup } from './types/justwatch.types';
import type { MarketEmbedField } from './types/market.types';
import { TitleKind } from '../integrations/types/justwatch.types';
import { currentIntlLocale, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/types/i18n.types';

const SITE_URL = 'https://www.justwatch.com';
const MAX_PLOT_LENGTH = 400;
const MAX_OFFER_FIELD_LENGTH = 700;
const MAX_DIRECTORS = 3;
const MINUTES_PER_HOUR = 60;
const PERCENT = 100;
const KIND_LABELS: Record<JustWatchItem['kind'], MessageKey> = {
  movie: 'justWatch.kinds.movie',
  series: 'justWatch.kinds.series',
};
const OFFER_GROUPS: OfferGroup[] = [
  { name: 'justWatch.offers.subscription', types: ['FLATRATE'], priced: false },
  { name: 'justWatch.offers.free', types: ['FREE', 'ADS'], priced: false },
  { name: 'justWatch.offers.rent', types: ['RENT'], priced: true },
  { name: 'justWatch.offers.buy', types: ['BUY'], priced: true },
  { name: 'justWatch.offers.cinema', types: ['CINEMA'], priced: false },
];

/**
 * Writes a length the way people say it.
 *
 * @param minutes - Length in minutes.
 * @returns For example `2 h 28 min`, or `45 min`.
 */
function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Joins lines without going too long, so the whole embed stays under Discord's limit.
 *
 * @param lines - The lines, the most important first.
 * @returns The lines that fit, one per row.
 */
function joinWithin(lines: string[]): string {
  const kept: string[] = [];
  let length = 0;
  for (const line of lines) {
    const added = line.length + (kept.length > 0 ? 1 : 0);
    if (length + added > MAX_OFFER_FIELD_LENGTH) {
      break;
    }
    kept.push(line);
    length += added;
  }

  return kept.join('\n');
}

/**
 * Keeps one offer per platform: the cheapest one when they have prices.
 *
 * @param offers - Offers of one group.
 * @returns One offer per platform, the cheapest first.
 */
function cheapestPerPlatform(offers: JustWatchOffer[]): JustWatchOffer[] {
  const best = new Map<string, JustWatchOffer>();
  for (const offer of offers) {
    const current = best.get(offer.platform);
    if (
      !current ||
      (offer.priceValue ?? Infinity) < (current.priceValue ?? Infinity)
    ) {
      best.set(offer.platform, offer);
    }
  }

  return [...best.values()].sort(
    (a, b) => (a.priceValue ?? 0) - (b.priceValue ?? 0),
  );
}

/**
 * Builds one field per kind of offer (subscription, rent, buy…), each platform
 * a link to the title there.
 *
 * @param offers - Where the title can be watched.
 * @returns The fields, or one that says it is nowhere.
 */
function buildOfferFields(offers: JustWatchOffer[]): MarketEmbedField[] {
  const fields = OFFER_GROUPS.flatMap(group => {
    const platforms = cheapestPerPlatform(
      offers.filter(offer => group.types.includes(offer.type)),
    );
    if (platforms.length === 0) {
      return [];
    }

    const lines = platforms.map(offer =>
      group.priced && offer.price
        ? `[${offer.platform}](${offer.url}) · ${offer.price}`
        : `[${offer.platform}](${offer.url})`,
    );
    return [
      { name: t({ id: group.name }), value: joinWithin(lines), inline: false },
    ];
  });

  return fields.length > 0
    ? fields
    : [
        {
          name: t({ id: 'justWatch.whereToWatch' }),
          value: t({ id: 'justWatch.noOffers' }),
          inline: false,
        },
      ];
}

/**
 * Builds the fields with what JustWatch knows about the title, leaving out what is not known.
 *
 * @param movie - The title found on JustWatch.
 * @returns The fields in the order the embed shows them.
 */
function buildDetailFields(movie: JustWatchItem): MarketEmbedField[] {
  const kind =
    movie.kind === TitleKind.Series && movie.seasons
      ? `${t({ id: KIND_LABELS.series })} · ${t({ id: 'justWatch.seasons', params: { count: movie.seasons } })}`
      : t({ id: KIND_LABELS[movie.kind] });
  const runtime = movie.runtimeMinutes
    ? `${formatRuntime(movie.runtimeMinutes)}${movie.kind === TitleKind.Series ? ` ${t({ id: 'justWatch.perEpisode' })}` : ''}`
    : undefined;
  const jwRating =
    movie.jwRating === undefined
      ? undefined
      : `👍 **${formatNumber(movie.jwRating * PERCENT, 0)}%**`;
  const tomatoes =
    movie.tomatoMeter === undefined
      ? undefined
      : `🍅 **${movie.tomatoMeter}%**${movie.certifiedFresh ? ' · Certified Fresh' : ''}`;
  const original =
    movie.originalTitle && movie.originalTitle !== movie.title
      ? movie.originalTitle
      : undefined;
  const countryNames = new Intl.DisplayNames([currentIntlLocale()], {
    type: 'region',
  });
  const countries = movie.countries
    .map(code => countryNames.of(code) ?? code)
    .join(', ');

  const candidates: [string, string | undefined, boolean][] = [
    [t({ id: 'justWatch.fields.type' }), kind, true],
    [t({ id: 'justWatch.fields.runtime' }), runtime, true],
    [t({ id: 'justWatch.fields.rating' }), movie.ageCertification, true],
    [t({ id: 'justWatch.fields.jwScore' }), jwRating, true],
    ['Rotten Tomatoes', tomatoes, true],
    [t({ id: 'justWatch.fields.originalTitle' }), original, true],
    [
      t({ id: 'justWatch.fields.genres' }),
      movie.genres.join(', ') || undefined,
      false,
    ],
    [t({ id: 'justWatch.fields.country' }), countries || undefined, false],
    [
      t({ id: 'justWatch.fields.directors' }),
      movie.directors.slice(0, MAX_DIRECTORS).join(', ') || undefined,
      false,
    ],
    [
      t({ id: 'justWatch.fields.cast' }),
      movie.cast.join(', ') || undefined,
      false,
    ],
  ];

  return candidates.flatMap(([name, value, inline]) =>
    value ? [{ name, value, inline }] : [],
  );
}

/**
 * Finds a movie or series and gathers what JustWatch knows about it and where
 * it can be watched in Chile.
 *
 * @param query - Name of the movie or series.
 * @returns What the embed shows.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When JustWatch fails.
 */
export async function getMovieStreaming(
  query: string,
): Promise<MovieEmbedData> {
  const [movie] = await searchTitles({ count: 1, query });

  if (!movie) {
    throw new NotFoundError(
      t({ id: 'justWatch.notFound', params: { name: query } }),
      'movie popcorn confused',
    );
  }

  return {
    title: movie.releaseYear
      ? `${movie.title} (${movie.releaseYear})`
      : movie.title,
    url: `${SITE_URL}${movie.fullPath}`,
    description: movie.description
      ? shorten(movie.description, MAX_PLOT_LENGTH)
      : undefined,
    poster: movie.posterUrl,
    backdrop: movie.backdropUrl,
    fields: [...buildDetailFields(movie), ...buildOfferFields(movie.offers)],
  };
}
