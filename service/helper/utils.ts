import { Item } from '../integrations/justwatch.types';
import { formatPrice } from './price';

export const providers: Record<number, string> = {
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

export const getFilteredProviders = (
  movie: Item,
  providers: Record<number, string>,
) => {
  const offerIds = Array.from(
    new Set(movie.offers?.map(offer => offer.provider_id) || []),
  );

  const providersFiltered = offerIds
    .map(providerId => providers[providerId])
    .join(', ');

  return providersFiltered;
};

export const getPrice = (
  itsFree: boolean,
  initial: number,
  final: number,
  discount: number,
) => {
  if (itsFree) {
    return 'Free-To-Play';
  }

  if (final === 0) {
    return 'Gratis';
  }

  const formattedInitial = formatPrice(initial);
  const formattedFinal = formatPrice(final);

  if (discount) {
    return `~~${formattedInitial}~~ ${formattedFinal} (${discount}% Off)`;
  }

  return formattedFinal;
};
