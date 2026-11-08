import { http } from '../helper/http';
import { cachedUpstream, callUpstream } from '../helper/upstream';
import type {
  JustWatchDetails,
  JustWatchGraphqlDetailsNode,
  JustWatchGraphqlNode,
  JustWatchGraphqlResponse,
  JustWatchItem,
  JustWatchSearchOptions,
} from './types/justwatch.types';

export type { JustWatchDetails, JustWatchItem } from './types/justwatch.types';

const GRAPHQL_URL = 'https://apis.justwatch.com/graphql';
const IMAGES_URL = 'https://images.justwatch.com';
const COUNTRY = 'CL';
const LANGUAGE = 'es';
const DETAILS_TTL_MS = 60 * 60_000;
const UPSTREAM_MESSAGE =
  '🛠️ JustWatch no me está respondiendo. Prueba de nuevo en unos minutos.';

/** Search query: titles with their poster and the platforms offering them. */
const SEARCH_QUERY = `
query SearchTitles(
  $filter: TitleFilter!
  $country: Country!
  $language: Language!
  $first: Int!
) {
  popularTitles(country: $country, filter: $filter, first: $first) {
    edges {
      node {
        content(country: $country, language: $language) {
          title
          fullPath
          originalReleaseYear
          posterUrl(profile: S592, format: JPG)
        }
        offers(country: $country, platform: WEB, filter: { bestOnly: true }) {
          package {
            clearName
          }
        }
      }
    }
  }
}`;

/** Details query: IMDb score, length, genres and plot of each title. */
const DETAILS_QUERY = `
query SearchDetails(
  $filter: TitleFilter!
  $country: Country!
  $language: Language!
  $first: Int!
) {
  popularTitles(country: $country, filter: $filter, first: $first) {
    edges {
      node {
        __typename
        content(country: $country, language: $language) {
          fullPath
          shortDescription
          runtime
          genres {
            translation(language: $language)
          }
          externalIds {
            imdbId
          }
          scoring {
            imdbScore
            imdbVotes
          }
        }
      }
    }
  }
}`;

/**
 * Runs a query on the JustWatch GraphQL API.
 *
 * @param operationName - Name of the operation in the query.
 * @param query - The GraphQL query.
 * @param variables - Values for the query variables.
 * @returns The answer, with its `data`.
 * @throws {Error} When the request fails or the query is rejected.
 */
async function runQuery<Node>(
  operationName: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<JustWatchGraphqlResponse<Node>> {
  const { data } = await http.post<JustWatchGraphqlResponse<Node>>(
    GRAPHQL_URL,
    { operationName, query, variables },
  );

  // GraphQL answers 200 even when the query is rejected; surface it in the log.
  if (data.errors?.length) {
    throw new Error(`GraphQL: ${data.errors[0]?.message ?? 'unknown'}`);
  }
  return data;
}

/**
 * Converts a GraphQL node into our own shape.
 *
 * @param node - The title as JustWatch describes it.
 * @returns The same title, with unique platform names and an absolute poster URL.
 */
const toJustWatchItem = ({
  content,
  offers,
}: JustWatchGraphqlNode): JustWatchItem => ({
  title: content.title,
  fullPath: content.fullPath,
  posterUrl: content.posterUrl
    ? `${IMAGES_URL}${content.posterUrl}`
    : undefined,
  releaseYear: content.originalReleaseYear ?? undefined,
  providers: [...new Set(offers?.map(offer => offer.package.clearName))],
});

/**
 * Converts a GraphQL details node into our own shape.
 *
 * @param node - The title as JustWatch describes it.
 * @returns The same title, without the empty (`null`) values.
 */
const toJustWatchDetails = ({
  __typename: kind,
  content,
}: JustWatchGraphqlDetailsNode): JustWatchDetails => ({
  imdbId: content.externalIds?.imdbId ?? undefined,
  kind: kind === 'Show' ? 'series' : 'movie',
  fullPath: content.fullPath,
  description: content.shortDescription ?? undefined,
  runtimeMinutes: content.runtime ?? undefined,
  genres: (content.genres ?? []).flatMap(genre => genre.translation ?? []),
  imdbScore: content.scoring?.imdbScore ?? undefined,
  imdbVotes: content.scoring?.imdbVotes ?? undefined,
});

/**
 * Searches titles (movies and series) on JustWatch, using its (unofficial)
 * GraphQL API.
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
    runQuery<JustWatchGraphqlNode>('SearchTitles', SEARCH_QUERY, {
      filter: { searchQuery: query },
      country: COUNTRY,
      language: LANGUAGE,
      first: count,
    }),
  );

  return (body.data?.popularTitles?.edges ?? []).map(({ node }) =>
    toJustWatchItem(node),
  );
}

/**
 * Searches titles on JustWatch and reads their IMDb score, length, genres and
 * plot (all in Spanish). It is how `/imdb` gets them, since IMDb's own API
 * blocks the IP of the VPS.
 *
 * @param options - Text to search and how many results to ask for.
 * @returns The titles found (possibly none), in JustWatch's order.
 * @throws {UpstreamError} When the request fails or the query is rejected.
 */
export const searchDetails = ({
  count,
  query,
}: JustWatchSearchOptions): Promise<JustWatchDetails[]> =>
  cachedUpstream(
    `justwatch:details:${count}:${query.trim().toLowerCase()}`,
    DETAILS_TTL_MS,
    'JustWatch details',
    UPSTREAM_MESSAGE,
    async () => {
      const body = await runQuery<JustWatchGraphqlDetailsNode>(
        'SearchDetails',
        DETAILS_QUERY,
        {
          filter: { searchQuery: query },
          country: COUNTRY,
          language: LANGUAGE,
          first: count,
        },
      );

      return (body.data?.popularTitles?.edges ?? []).map(({ node }) =>
        toJustWatchDetails(node),
      );
    },
  );
