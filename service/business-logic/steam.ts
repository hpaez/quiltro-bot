import { search as searchSteam } from '../integrations/steam';
import HelpersPrice from '../helper/utils';
import { EmbedSteamGame } from './type';
import { SearchParam } from '../integrations/steam.type';

/**
 * Retrieves game information from Steam based on the provided name.
 *
 * @param {object} args
 * @param {string} args.name - The name of the game to search for on Steam.
 * @return {Promise<EmbedSteamGame>} The game information including title, description, price, genres, developers, publishers, poster, and website.
 */
export default async function steam({
  name,
}: SearchParam): Promise<EmbedSteamGame> {
  const game = await searchSteam({ name });

  if (game) {
    const {
      appId,
      name,
      description,
      itsFree,
      genres,
      developers,
      publishers,
      initial,
      final,
      discount,
    } = game;
    const poster = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/hero_capsule.jpg`;
    const website = `https://store.steampowered.com/app/${appId}`;
    const priceInitial = initial / 100;
    const priceFinal = final / 100;
    const price = HelpersPrice.getPrice({
      itsFree,
      initial: priceInitial,
      final: priceFinal,
      discount,
    });

    return {
      title: name,
      description,
      price,
      genres,
      developers,
      publishers,
      poster,
      website,
    };
  }

  return {
    title: 'Error al buscarla',
    description: 'No existe ningún juego con este nombre.',
    price: '',
    genres: '',
    developers: '',
    publishers: '',
    poster: 'https://i.kym-cdn.com/photos/images/original/000/236/756/b33.jpg',
    website: 'https://www.steampowered.com',
  };
}
