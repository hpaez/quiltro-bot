import { cached } from '../../helper/cache';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  GalacticWar,
  HelldiversAssignment,
  HelldiversPlanet,
  HelldiversWar,
  MajorOrder,
  WarPlanet,
} from './types';

const BASE_URL = 'https://api.helldivers2.dev/api/v1';
/** The community API only allows a few requests every 10 seconds. */
const CACHE_TTL_MS = 60_000;
/** The API refuses requests that do not say who sends them. */
const HEADERS = {
  'x-super-client': 'jarvis-discord-bot',
  'x-super-contact': 'github.com/hpaez/jarvis',
  // The API translates the texts of the Major Orders.
  'accept-language': 'es-ES',
};

/**
 * Reads one endpoint of the community API.
 *
 * @param path - Endpoint after `/api/v1`.
 * @returns The parsed answer.
 * @throws {UpstreamError} When the request fails.
 */
const get = <T>(path: string): Promise<T> =>
  callUpstream(
    `Helldivers ${path}`,
    'No pude consultar la guerra galáctica: la API comunitaria de Helldivers no responde. Intenta de nuevo en unos minutos :c',
    async () =>
      (await http.get<T>(`${BASE_URL}/${path}`, { headers: HEADERS })).data,
    'space explosion',
  );

/**
 * Gets the Major Orders, the planets and the player count. The answer is kept
 * for a minute, so many users asking at once cost a single round of requests.
 *
 * @returns The current state of the galactic war.
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getGalacticWar = (): Promise<GalacticWar> =>
  cached('helldivers', CACHE_TTL_MS, loadGalacticWar);

/**
 * Asks the API for everything the command shows.
 *
 * @returns The current state of the galactic war.
 * @throws {UpstreamError} When any request fails.
 */
async function loadGalacticWar(): Promise<GalacticWar> {
  const [assignments, planets, war] = await Promise.all([
    get<HelldiversAssignment[]>('assignments'),
    get<HelldiversPlanet[]>('planets'),
    get<HelldiversWar>('war'),
  ]);

  return {
    orders: assignments.map(toMajorOrder),
    planets: new Map(
      planets.map(planet => [planet.index, toWarPlanet(planet)]),
    ),
    playerCount: war.statistics.playerCount,
  };
}

/**
 * Pairs every objective with its progress and fills the texts that may be missing.
 *
 * @param assignment - The Major Order as the API describes it.
 * @returns The same order in our own shape.
 */
function toMajorOrder(assignment: HelldiversAssignment): MajorOrder {
  return {
    title: assignment.title ?? 'Orden Mayor',
    briefing: assignment.briefing ?? '',
    tasks: assignment.tasks.map((task, index) => ({
      ...task,
      progress: assignment.progress[index] ?? 0,
    })),
    rewardType: assignment.reward?.type,
    rewardAmount: assignment.reward?.amount,
    expiresAt: Date.parse(assignment.expiration),
  };
}

/**
 * Keeps the data of a planet that the command needs.
 *
 * @param planet - The planet as the API describes it.
 * @returns The same planet in our own shape.
 */
function toWarPlanet(planet: HelldiversPlanet): WarPlanet {
  const remaining = planet.maxHealth > 0 ? planet.health / planet.maxHealth : 0;

  return {
    name: planet.name,
    sector: planet.sector,
    owner: planet.currentOwner,
    liberated: Math.round((1 - remaining) * 100),
  };
}
