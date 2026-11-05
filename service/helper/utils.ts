import { MovieData } from '../integrations/justwatch.types';
import { PriceDetail } from '../integrations/steam.type';
import HelpersPriceModule from './price';

const providers: Record<number, string> = {
  2: 'Apple TV',
  3: 'Google Play Movies',
  8: 'Netflix',
  11: 'MUBI',
  119: 'Amazon Prime Video',
  167: 'Claro video',
  190: 'Curiosity Stream',
  269: 'Funimation Now',
  274: 'QubitTV',
  283: 'Crunchyroll',
  300: 'Pluto TV',
  309: 'Sun Nxt',
  315: 'Hoichoi',
  337: 'Disney Plus',
  339: 'Movistar Play',
  350: 'Apple TV Plus',
  384: 'HBO Max',
  444: 'Dekkoo',
  445: 'Classix',
  457: 'VIX',
  464: 'Kocowa',
  467: 'DIRECTV GO',
  475: 'DOCSVILLE',
  521: 'Spamflix',
  546: 'WOW Presents Plus',
  551: 'Magellan TV',
  554: 'BroadwayHD',
  559: 'Filmzie',
  531: 'Paramount Plus',
  567: 'True Story',
  569: 'DocAlliance Films',
  575: 'KoreaOnDemand',
  616: 'HBO Max Free',
  619: 'Star Plus',
  677: 'Eventive',
  692: 'Cultpix',
  701: 'FilmBox+',
  1771: 'Takflix',
  1790: 'Lionsgate Plus',
  1853: 'Paramount Plus Apple TV Channel',
  1875: 'Runtime',
};

/**
 * Filters and joins the provider names for a given movie.
 *
 * @param {object} args
 * @param {Item} args.movie - The movie data containing offers.
 * @param {Record<number, string>} args.providers - The mapping of provider IDs to names.
 * @return {string} The filtered and joined provider names.
 */
const getFilteredProviders = ({
  movie,
  providers,
}: MovieData) => {
  const offerIds = Array.from(
    new Set(movie.offers?.map(offer => offer.provider_id) || []),
  );

  const providersFiltered = offerIds
    .map(providerId => providers[providerId])
    .filter(Boolean)
    .join(', ');

  return providersFiltered;
};

/**
 * Calculates the final price based on initial price, discount, and if it's free-to-play.
 *
 * @param {object} args
 * @param {boolean} args.itsFree - Whether the game is free-to-play.
 * @param {number} args.initial - The initial price.
 * @param {number} args.final - The final price.
 * @param {number} args.discount - The discount percentage.
 * @return {string} The calculated final price.
 */
const getPrice = ({
  itsFree,
  initial,
  final,
  discount,
}: PriceDetail) => {
  if (itsFree) {
    return 'Free-To-Play';
  }

  if (final === 0) {
    return 'Gratis';
  }

  const formattedInitial = HelpersPriceModule.formatPrice(initial);
  const formattedFinal = HelpersPriceModule.formatPrice(final);

  if (discount) {
    return `~~${formattedInitial}~~ ${formattedFinal} (${discount}% Off)`;
  }

  return formattedFinal;
};

export default {
  getFilteredProviders,
  getPrice,
  providers,
};
