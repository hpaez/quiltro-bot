const TITLE_FIELDS = /* GraphQL */ `
  fragment TitleFields on MovieOrShowContent {
    title
    originalTitle
    fullPath
    originalReleaseYear
    posterUrl(profile: S592, format: JPG)
    backdrops(profile: S1440, format: JPG) {
      backdropUrl
    }
    shortDescription
    runtime
    ageCertification
    productionCountries
    genres {
      translation(language: $language)
    }
    scoring {
      jwRating
      tomatoMeter
      certifiedFresh
    }
    credits {
      role
      name
    }
  }
`;

const OFFER_FIELDS = /* GraphQL */ `
  fragment OfferFields on Offer {
    monetizationType
    standardWebURL
    retailPrice(language: $language)
    retailPriceValue
    package {
      clearName
    }
  }
`;

export const SEARCH_TITLES_QUERY = /* GraphQL */ `
  query SearchTitles(
    $filter: TitleFilter!
    $country: Country!
    $language: Language!
    $first: Int!
  ) {
    popularTitles(country: $country, filter: $filter, first: $first) {
      edges {
        node {
          __typename
          ... on Show {
            totalSeasonCount
          }
          content(country: $country, language: $language) {
            ...TitleFields
          }
          offers(country: $country, platform: WEB, filter: { bestOnly: true }) {
            ...OfferFields
          }
        }
      }
    }
  }
  ${TITLE_FIELDS}
  ${OFFER_FIELDS}
`;
