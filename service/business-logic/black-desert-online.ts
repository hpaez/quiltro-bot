import { searchPlayer } from '../integrations/black-desert-online';
import { EmbedPlayerBDO } from './type';
import { SearchParam } from '../integrations/black-desert-online.types';

/**
 * Retrieves a Black Desert Online player and shapes it for the embed.
 * Throws a NotFoundError / UpstreamError when the player cannot be fetched.
 *
 * @param {object} args
 * @param {string} args.playerName - Family or character name to search.
 * @param {MethodSearch} args.methodSearch - Whether the name is a family or a character name.
 * @return {Promise<EmbedPlayerBDO>} The data needed by the embed.
 */
export default async function playerBDO({
  playerName,
  methodSearch,
}: SearchParam): Promise<EmbedPlayerBDO> {
  const {
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    website,
  } = await searchPlayer({ playerName, methodSearch });

  return {
    description: 'Su personaje principal es:',
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    website,
  };
}
