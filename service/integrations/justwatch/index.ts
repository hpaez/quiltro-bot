import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  JustWatchGraphqlNode,
  JustWatchGraphqlResponse,
  JustWatchItem,
  JustWatchSearchOptions,
} from './types';

const GRAPHQL_URL = 'https://apis.justwatch.com/graphql';
const IMAGES_URL = 'https://images.justwatch.com';
const COUNTRY = 'CL';
const LANGUAGE = 'es';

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
  const body = await callUpstream(
    'JustWatch search',
    'No pude consultar JustWatch en este momento. Intenta de nuevo en unos minutos :c',
    async () => {
      const { data } = await http.post<JustWatchGraphqlResponse>(GRAPHQL_URL, {
        operationName: 'SearchTitles',
        query: SEARCH_QUERY,
        variables: {
          filter: { searchQuery: query },
          country: COUNTRY,
          language: LANGUAGE,
          first: count,
        },
      });

      // GraphQL answers 200 even when the query is rejected; surface it in the log.
      if (data.errors?.length) {
        throw new Error(`GraphQL: ${data.errors[0]?.message ?? 'unknown'}`);
      }
      return data;
    },
  );

  return (body.data?.popularTitles?.edges ?? []).map(({ node }) =>
    toJustWatchItem(node),
  );
}
