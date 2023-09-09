import { search as searchSteam } from '../integrations/steam';
import { getPrice } from '../helper/utils';
import { EmbedAlternative } from './type';

export default async function steam(searchGame: string): Promise<EmbedAlternative> {
  const game = await searchSteam(searchGame);

  if (game) {
    const { appId, name, description, itsFree, genres, developers, publishers, initial, final, discount } = game;
    const poster = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/hero_capsule.jpg`;
    const website = `https://store.steampowered.com/app/${appId}`;
    const price = getPrice(itsFree, initial, final, discount);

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
