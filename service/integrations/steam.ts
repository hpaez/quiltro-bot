import axios from 'axios';
import * as cheerio from 'cheerio';
import { Game, GameDetail } from './steam.type';

const DOMAIN = 'store.steampowered.com';
const BASE_URL = `https://${DOMAIN}`;

export async function search(name: string): Promise<GameDetail> {
  try {
    const endpoint = `${BASE_URL}/search?term=${encodeURIComponent(name)}`;

    const { data } = await axios.get(endpoint);
    const $ = cheerio.load(data);

    const appId = $('.search_result_row:first').attr('data-ds-appid');

    if (appId) {
      return await gameDetail(appId);
    }

    throw new Error('No se encontró el juego en Steam :c');
  } catch (error) {
    throw new Error(`Hubo un error al buscar ${name} en Steam :c`);
  }
}

async function gameDetail(appId: string): Promise<GameDetail> {
  try {
    const options = {
      headers: {
        cookie:
          'steamCountry=CL%7Cb8a8a3da46a6c324d177af2855ca3d9b;timezoneOffset=-10800,0;',
      },
    };

    const endpoint = `${BASE_URL}/api/appdetails/?appids=${appId}&cc=CL`;

    const response = await axios.get(endpoint, options);

    const gameData: Game = response.data[appId]?.success
      ? response.data[appId].data
      : null;

    if (gameData) {
      return sanitizeGame(gameData);
    }

    throw new Error(
      'No se encontraron detalles del juego con el appId proporcionado.',
    );
  } catch (error) {
    throw new Error(
      `Hubo un error al buscar el juego con id ${appId} en Steam :c`,
    );
  }
}

function sanitizeGame(gameData: Game): GameDetail {
  const appId = gameData.steam_appid;
  const { name } = gameData;
  const description = gameData.short_description;
  const metacritic = gameData.metacritic?.score ?? 0;
  const genres = gameData.genres.map(genre => genre.description).join(', ');
  const developers = gameData.developers.join(', ');
  const publishers = gameData.publishers.join(', ');
  const itsFree = gameData.is_free;
  const initial = gameData.price_overview?.initial ?? 0;
  const final = gameData.price_overview?.final ?? 0;
  const discount = gameData.price_overview?.discount_percent ?? 0;

  return {
    appId,
    name,
    description,
    metacritic,
    genres,
    developers,
    publishers,
    itsFree,
    initial,
    final,
    discount,
  };
}
