import { cached } from '../../helper/cache';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  Dispatch,
  Front,
  GalacticWar,
  HelldiversAssignment,
  HelldiversCampaign,
  HelldiversDispatch,
  HelldiversPlanet,
  HelldiversSpaceStation,
  HelldiversWar,
  MajorOrder,
  SpaceStation,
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
    '🛠️ La guerra galáctica no responde: la API de la comunidad está caída. Prueba de nuevo en unos minutos.',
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

/**
 * Gets the fronts of the war (the planets being fought for), kept for a minute.
 *
 * @returns One front per planet, in the order the API sends them.
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getFronts = (): Promise<Front[]> =>
  cached('helldivers:fronts', CACHE_TTL_MS, async () =>
    (await get<HelldiversCampaign[]>('campaigns')).map(toFront),
  );

/**
 * Gets the latest messages of High Command, newest first, kept for a minute.
 *
 * @returns The messages, without the game's markup.
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getDispatches = (): Promise<Dispatch[]> =>
  cached('helldivers:dispatches', CACHE_TTL_MS, async () =>
    (await get<HelldiversDispatch[]>('dispatches'))
      .toSorted((a, b) => b.id - a.id)
      .map(toDispatch)
      .filter(dispatch => dispatch.message !== ''),
  );

/**
 * Gets what the Democracy Space Station is doing, kept for a minute.
 *
 * @returns The station, or `undefined` when the API reports none.
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getSpaceStation = (): Promise<SpaceStation | undefined> =>
  cached('helldivers:station', CACHE_TTL_MS, async () => {
    const [station] = await get<HelldiversSpaceStation[]>('space-stations');
    return station ? toSpaceStation(station) : undefined;
  });

/**
 * Turns the planet of a campaign into a front.
 *
 * @param campaign - The campaign as the API describes it.
 * @returns The front in our own shape.
 */
function toFront({ planet }: HelldiversCampaign): Front {
  const defense = planet.event ?? undefined;

  return {
    name: planet.name,
    sector: planet.sector,
    enemy: defense?.faction ?? planet.currentOwner,
    kind: defense ? 'defense' : 'liberation',
    liberated: toWarPlanet(planet).liberated,
    defenseEndsAt: defense ? Date.parse(defense.endTime) : undefined,
    players: planet.statistics?.playerCount ?? 0,
  };
}

/**
 * Removes the markup of the game from a message (`<i=3>text</i>` becomes `text`).
 *
 * @param message - The text as the API sends it.
 * @returns The plain text.
 */
function stripMarkup(message: string): string {
  return message.replace(/<\/?[a-z][^>]*>/gi, '').trim();
}

/**
 * Turns a message of the API into a dispatch.
 *
 * @param dispatch - The message as the API describes it.
 * @returns The dispatch in our own shape.
 */
function toDispatch(dispatch: HelldiversDispatch): Dispatch {
  return {
    message: stripMarkup(dispatch.message ?? ''),
    publishedAt: Date.parse(dispatch.published),
  };
}

/**
 * Parses an optional date of the API.
 *
 * @param date - ISO date, or nothing.
 * @returns Milliseconds since epoch, or `undefined` when there is no valid date.
 */
function toTime(date: string | null | undefined): number | undefined {
  const time = date ? Date.parse(date) : NaN;
  return Number.isNaN(time) ? undefined : time;
}

/**
 * Keeps what the command shows about the space station.
 *
 * @param station - The station as the API describes it.
 * @returns The station in our own shape.
 */
function toSpaceStation(station: HelldiversSpaceStation): SpaceStation {
  return {
    planet: station.planet
      ? { name: station.planet.name, sector: station.planet.sector }
      : undefined,
    electionEndsAt: toTime(station.electionEnd),
    actions: (station.tacticalActions ?? []).map(action => ({
      name: action.name ?? 'Acción táctica',
      description: stripMarkup(
        action.strategicDescription ?? action.description ?? '',
      ),
      endsAt: toTime(action.statusExpire),
    })),
  };
}
