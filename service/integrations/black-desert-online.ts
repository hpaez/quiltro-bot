import axios from 'axios';
import * as cheerio from 'cheerio';
import {
  SearchParam,
  Player,
} from './black-desert-online.types';

const DOMAIN = 'playblackdesert.com';
const locale = 'es-MX';
const region = 'sa';
const BASE_URL = `https://www.${region}.${DOMAIN}/${locale}`;

export async function searchPlayer({
  methodSearch,
  playerName,
}: SearchParam): Promise<Player> {
  try {
    const endpoint = `${BASE_URL}/Adventure?searchType=${methodSearch}&searchKeyword=${playerName}`;

    const { data } = await axios.get(endpoint);
    const $ = cheerio.load(data);

    const familyName = $('.box_list_area:first > .adventure_list_table > li > .title > a').text();
    const characterName = $('.character_desc>.text_area>.text:first').text();
    const className = $('.character_class>.name:first').text();
    const characterLevel = $('.character_desc>.text_area>.level:first').text();
    const guildName = $('.box_list_area:first > .adventure_list_table > li > .state').text();
    const website = $('.box_list_area:first > .adventure_list_table > li > .title > a').attr('href');

    if (!familyName || !characterName || !className || !characterLevel || !guildName || !website) {
      throw new Error('No se encontró el jugador en Black Desert Online :c');
    }

    const player = {
      familyName,
      characterName,
      className,
      characterLevel,
      guildName,
      website,
    };

    return await player;
  } catch (error) {
    throw new Error(`Hubo un error al buscar ${playerName} en Black Desert Online :c`);
  }
}
