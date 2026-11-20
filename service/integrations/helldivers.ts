import { cached } from '../helper/cache';
import { HttpError, http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type {
  Front,
  GalacticWar,
  HelldiversAssignment,
  HelldiversCampaign,
  HelldiversPlanet,
  HelldiversSpaceStation,
  HelldiversWar,
  MajorOrder,
  SpaceStation,
  WarPlanet,
} from './types/helldivers.types';
import { FrontKind, StationActionState } from './types/helldivers.types';
import { currentApiLanguage, t } from '../i18n/i18n';

const BASE_URL = 'https://api.helldivers2.dev/api';
const CACHE_TTL_MS = 60_000;
const HEADERS = {
  'x-super-client': 'quiltro-bot',
  'x-super-contact': 'github.com/hpaez/quiltro-bot',
};

/**
 * @returns The headers of every request: who asks, and the language of the texts wanted back.
 */
const headers = (): Record<string, string> => ({
  ...HEADERS,
  'accept-language': currentApiLanguage().regional,
});

/**
 * Reads one endpoint of the community API.
 *
 * @param path - Endpoint after `/api` (`v1/war`).
 * @returns The parsed answer.
 * @throws {UpstreamError} When the request fails.
 */
const get = <T>(path: string): Promise<T> =>
  callUpstream(
    `Helldivers ${path}`,
    'errors.helldivers.unavailable',
    async () =>
      (await http.get<T>(`${BASE_URL}/${path}`, { headers: headers() })).data,
    'space explosion',
  );

/**
 * Reads an endpoint of the community API that may simply not have data (it
 * answers 404): that is not a failure, there is just nothing to show.
 *
 * @param path - Endpoint after `/api` (`v1/war`).
 * @returns The parsed answer, or `undefined` when the API has nothing there.
 * @throws {UpstreamError} When the request fails for any other reason.
 */
const getIfExists = <T>(path: string): Promise<T | undefined> =>
  callUpstream(
    `Helldivers ${path}`,
    'errors.helldivers.unavailable',
    async () => {
      try {
        return (
          await http.get<T>(`${BASE_URL}/${path}`, { headers: headers() })
        ).data;
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          return undefined;
        }
        throw error;
      }
    },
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
  cached(
    `helldivers:${currentApiLanguage().regional}`,
    CACHE_TTL_MS,
    loadGalacticWar,
  );

/**
 * Asks the API for everything the command shows.
 *
 * @returns The current state of the galactic war.
 * @throws {UpstreamError} When any request fails.
 */
async function loadGalacticWar(): Promise<GalacticWar> {
  const [assignments, planets, war] = await Promise.all([
    get<HelldiversAssignment[]>('v1/assignments'),
    get<HelldiversPlanet[]>('v1/planets'),
    get<HelldiversWar>('v1/war'),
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
    title: assignment.title ?? t({ id: 'helldivers.majorOrder' }),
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
  cached(
    `helldivers:fronts:${currentApiLanguage().regional}`,
    CACHE_TTL_MS,
    async () => (await get<HelldiversCampaign[]>('v1/campaigns')).map(toFront),
  );

/**
 * Gets what the Democracy Space Station is doing, kept for a minute.
 *
 * @returns The station, or `undefined` when the API has none (the API answers 404 then).
 * @throws {UpstreamError} When the API fails and nothing was kept from before.
 */
export const getSpaceStation = (): Promise<SpaceStation | undefined> =>
  cached(
    `helldivers:station:${currentApiLanguage().regional}`,
    CACHE_TTL_MS,
    async () => {
      const stations =
        await getIfExists<HelldiversSpaceStation[]>('v2/space-stations');
      const [station] = Array.isArray(stations) ? stations : [];
      return station ? toSpaceStation(station) : undefined;
    },
  );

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
    kind: defense ? FrontKind.Defense : FrontKind.Liberation,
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
 * Parses an optional date of the API.
 *
 * @param date - ISO date, or nothing.
 * @returns Milliseconds since epoch, or `undefined` when there is no valid date.
 */
function toTime(date: string | null | undefined): number | undefined {
  const time = date ? Date.parse(date) : NaN;
  return Number.isNaN(time) ? undefined : time;
}

const ACTION_STATES: Record<number, StationActionState> = {
  1: StationActionState.Preparing,
  2: StationActionState.Active,
  3: StationActionState.Cooldown,
};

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
      name: action.name ?? t({ id: 'helldivers.tacticalAction' }),
      description: stripMarkup(
        action.strategicDescription ?? action.description ?? '',
      ),
      state: ACTION_STATES[action.status ?? 0] ?? StationActionState.Preparing,
      endsAt: toTime(action.statusExpire),
    })),
  };
}
