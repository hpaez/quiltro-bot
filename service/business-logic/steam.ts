import { searchGame as searchSteam } from '../integrations/steam';
import { Embed } from './type';

export default async function steam(searchMovie: string): Promise<Embed> {
  const items = await searchSteam({
    query: searchMovie
  });

  if (items && items.length) {
    const description = '';
    const title = '';
    const poster = '';
    const website = '';

    return {
      title,
      poster,
      description,
      website,
    };
  }

  return {
    title: 'Error al buscarla',
    poster: 'https://i.kym-cdn.com/photos/images/original/000/236/756/b33.jpg',
    description: 'No existe ningun juego con este nombre.',
    website: 'https://www.steampowered.com',
  };
}
