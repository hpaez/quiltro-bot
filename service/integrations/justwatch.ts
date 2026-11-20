import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import { SEARCH_TITLES_QUERY } from './queries/justwatch.queries';
import type {
  JustWatchGraphqlNode,
  JustWatchGraphqlResponse,
  JustWatchItem,
  JustWatchOffer,
  JustWatchSearchOptions,
} from './types/justwatch.types';
import { TitleKind } from './types/justwatch.types';
import type { MessageKey } from '../i18n/types/i18n.types';
import { currentApiLanguage } from '../i18n/i18n';

const GRAPHQL_URL = 'https://apis.justwatch.com/graphql';
const IMAGES_URL = 'https://images.justwatch.com';
const COUNTRY = 'CL';
const MAX_CAST = 5;
const UPSTREAM_MESSAGE: MessageKey = 'errors.justWatch.unavailable';

/**
 * Runs a query on the JustWatch GraphQL API.
 *
 * @param operationName - Name of the operation in the query.
 * @param query - The GraphQL query.
 * @param variables - Values for the query variables.
 * @returns The answer, with its `data`.
 * @throws {Error} When the request fails or the query is rejected.
 */
async function runQuery(
  operationName: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<JustWatchGraphqlResponse> {
  const { data } = await http.post<JustWatchGraphqlResponse>(GRAPHQL_URL, {
    operationName,
    query,
    variables,
  });

  if (data.errors?.length) {
    throw new Error(`GraphQL: ${data.errors[0]?.message ?? 'unknown'}`);
  }
  return data;
}

/**
 * @param path - A path of the JustWatch images server, or nothing.
 * @returns The absolute URL, or `undefined` when there is no path.
 */
const imageUrl = (path: string | null | undefined): string | undefined =>
  path ? `${IMAGES_URL}${path}` : undefined;

/**
 * @param credits - People who made the title, with their role.
 * @param role - The role to keep (`ACTOR`, `DIRECTOR`).
 * @returns The names with that role, without repeats, in JustWatch's order.
 */
const namesWithRole = (
  credits: JustWatchGraphqlNode['content']['credits'],
  role: string,
): string[] => [
  ...new Set(
    (credits ?? []).flatMap(credit =>
      credit.role === role && credit.name ? [credit.name] : [],
    ),
  ),
];

/**
 * Converts the offers of a title, leaving out the ones without a type or a link.
 *
 * @param offers - The offers as JustWatch describes them.
 * @returns The offers in our own shape.
 */
const toOffers = (offers: JustWatchGraphqlNode['offers']): JustWatchOffer[] =>
  (offers ?? []).flatMap(offer =>
    offer.monetizationType && offer.standardWebURL
      ? [
          {
            type: offer.monetizationType,
            platform: offer.package.clearName,
            url: offer.standardWebURL,
            price: offer.retailPrice ?? undefined,
            priceValue: offer.retailPriceValue ?? undefined,
          },
        ]
      : [],
  );

/**
 * Converts a GraphQL node into our own shape.
 *
 * @param node - The title as JustWatch describes it.
 * @returns The same title, with absolute image URLs and without the empty (`null`) values.
 */
const toJustWatchItem = ({
  __typename: typename,
  totalSeasonCount,
  content,
  offers,
}: JustWatchGraphqlNode): JustWatchItem => ({
  kind: typename === 'Show' ? TitleKind.Series : TitleKind.Movie,
  title: content.title,
  originalTitle: content.originalTitle ?? undefined,
  fullPath: content.fullPath,
  posterUrl: imageUrl(content.posterUrl),
  backdropUrl: imageUrl(content.backdrops?.[0]?.backdropUrl),
  releaseYear: content.originalReleaseYear ?? undefined,
  description: content.shortDescription ?? undefined,
  runtimeMinutes: content.runtime ?? undefined,
  seasons: totalSeasonCount ?? undefined,
  ageCertification: content.ageCertification ?? undefined,
  countries: content.productionCountries ?? [],
  genres: (content.genres ?? []).flatMap(genre => genre.translation ?? []),
  jwRating: content.scoring?.jwRating ?? undefined,
  tomatoMeter: content.scoring?.tomatoMeter ?? undefined,
  certifiedFresh: content.scoring?.certifiedFresh ?? false,
  directors: namesWithRole(content.credits, 'DIRECTOR'),
  cast: namesWithRole(content.credits, 'ACTOR').slice(0, MAX_CAST),
  offers: toOffers(offers),
});

/**
 * Searches titles (movies and series) on JustWatch, using its (unofficial)
 * GraphQL API, with everything it knows about them in Chile.
 *
 * @param options - Text to search and how many results to ask for.
 * @returns The titles found (possibly none).
 * @throws {UpstreamError} When the request fails or the query is rejected.
 */
export async function searchTitles({
  count,
  query,
}: JustWatchSearchOptions): Promise<JustWatchItem[]> {
  const body = await callUpstream('JustWatch search', UPSTREAM_MESSAGE, () =>
    runQuery('SearchTitles', SEARCH_TITLES_QUERY, {
      filter: { searchQuery: query },
      country: COUNTRY,
      language: currentApiLanguage().short,
      first: count,
    }),
  );

  return (body.data?.popularTitles?.edges ?? []).map(({ node }) =>
    toJustWatchItem(node),
  );
}
