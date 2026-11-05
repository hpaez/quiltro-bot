import { search as searchSteam } from '../integrations/steam';
import HelpersPrice from '../helper/utils';
import { EmbedSteamGame } from './type';
import { SearchParam } from '../integrations/steam.type';

/**
 * Retrieves game information from Steam based on the provided name.
 * Throws a NotFoundError / UpstreamError when the game cannot be fetched.
 *
 * @param {object} args
 * @param {string} args.name - The name of the game to search for on Steam.
 * @return {Promise<EmbedSteamGame>} The game information including title, description, price, genres, developers, publishers, poster, and website.
 */
export default async function steam({
  name,
}: SearchParam): Promise<EmbedSteamGame> {
  const {
    appId,
    name: title,
    description,
    itsFree,
    genres,
    developers,
    publishers,
    initial,
    final,
    discount,
  } = await searchSteam({ name });

  const poster = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/hero_capsule.jpg`;
  const website = `https://store.steampowered.com/app/${appId}`;
  const price = HelpersPrice.getPrice({
    itsFree,
    initial: initial / 100,
    final: final / 100,
    discount,
  });

  return {
    title,
    description,
    price,
    genres,
    developers,
    publishers,
    poster,
    website,
  };
}
