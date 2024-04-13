import { searchPlayer } from '../integrations/black-desert-online';
import { EmbedPlayerBDO } from './type';
import { SearchParam } from '../integrations/black-desert-online.types';

export default async function playerBDO({
  playerName,
  methodSearch,
}: SearchParam): Promise<EmbedPlayerBDO> {
  const player = await searchPlayer({ playerName, methodSearch });

  if (!player) {
    return {
      familyName: 'Error al buscar jugador',
      description: 'No existe ningún juego con este nombre.',
      characterName: '',
      className: '',
      characterLevel: '',
      guildName: '',
      poster: 'https://i.kym-cdn.com/photos/images/original/000/236/756/b33.jpg',
      website: 'https://www.sa.playblackdesert.com',
    };
  }

  const {
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    website,
  } = player;

  return {
    description: 'Su personaje principal es:',
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    poster: '',
    website,
  };
}
