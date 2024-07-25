import axios from 'axios';
import { SearchParam } from './valorant.types';

const DOMAIN = 'api.riotgames.com';
const REGION = 'latam';
const API_KEY = process.env.RIOT_API_KEY;
const BASE_URL = `https://${REGION}.${DOMAIN}/riot`;

export async function searchPlayer({
  nickname,
  tag,
}: SearchParam): Promise<void> {
  try {
    const endpoint = `${BASE_URL}/riot/account/v1/accounts/by-riot-id/${nickname}/${tag}`;

    const headers = {
      'content-type': 'text/json',
      'barer': API_KEY,
    };

    const { data } = await axios.get(endpoint, {
      headers,
    });

    return {
      key: data[0].Key,
      name: data[0].LocalizedName,
      country: data[0].Country.LocalizedName,
      region: data[0].AdministrativeArea.LocalizedName,
    };
  } catch (error) {
    throw new Error(`Hubo un error al buscar ${name} en Steam :c`);
  }
}
