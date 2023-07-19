import { search as searchJustwatch } from '../helper/justwatch';
import { formatStringToSlug } from '../helper/string';

type Providers = {
  [key: number]: string;
};

type JustWatch = {
  title: string;
  poster: string;
  description: string;
  website: string;
}

const providers: Providers = {
  2: 'Apple iTunes',
  3: 'Google Play Movies',
  8: 'Netflix',
  11: 'Mubi',
  31: 'HBO Go',
  43: 'Starz',
  67: 'Blim',
  119: 'Amazon Prime Video',
  167: 'Claro video',
  190: 'Curiosity Stream',
  269: 'Funimation Now',
  274: 'QubitTV',
  283: 'Crunchyroll',
  300: 'Pluto TV',
  315: 'Hoichoi',
  337: 'Disney Plus',
  339: 'Movistar Play',
  350: 'Apple TV Plus',
  384: 'HBO Max',
  444: 'Dekkoo',
  464: 'Kocowa',
  467: 'DIRECTV GO',
  475: 'DOCSVILLE',
  521: 'Spamflix',
  531: 'Paramount Plus',
  546: 'WOW Presents Plus',
  551: 'Magellan TV',
  554: 'BroadwayHD',
  559: 'Filmzie',
  567: 'True Story',
  569: 'DocAlliance Films',
  575: 'KoreaOnDemand',
  616: 'HBO Max Free',
  619: 'Star Plus',
  677: 'Eventive',
  692: 'Cultpix',
  701: 'FilmBox+',
  1771: 'Takflix'
};

export default async function justWatch(searchMovie: string): Promise<JustWatch> {
  const response: any = await searchJustwatch({ query: searchMovie });

  if (response.items && response.items.length) {
    const movie = response.items[0];
    const offerIds: number[] = Array.from(new Set((movie.offers && movie.offers.map((offer: { provider_id: number }) => offer.provider_id)) || []));
    const providersFiltered: string[] = offerIds.map((providerId: number) => providers[providerId]);
    console.log('offerIds: ', offerIds);
    console.log('providersFiltered: ', providersFiltered);
    console.log('offers: ', movie.offers);
    const description =
      providersFiltered.length > 0 ?
        `Puedes ver en ${movie.title} en: ${providersFiltered.join(', ')}.` :
        `No se encontró ninguna plataforma para ver ${movie.title}.`;
    const title = `Dónde ver ${movie.title}?`;
    const poster = `https://images.justwatch.com${movie.poster.replace('{profile}', 's592')}/${formatStringToSlug(movie.title)}`;
    const website = `https://www.justwatch.com${movie.full_path}`;

    return {
      title,
      poster,
      description,
      website,
    };
  }

  throw new Error('Hubo un error al buscar tu pelicula en justwatch :c');
}
