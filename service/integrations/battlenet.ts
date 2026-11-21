import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type {
  BattlenetCredentials,
  WowCharacter,
  WowCharacterMedia,
  WowCharacterRef,
  WowRealm,
  WowRegion,
} from './types/battlenet.types';
import { WowFaction, WowVersion } from './types/battlenet.types';
import type { MessageKey } from '../i18n/types/i18n.types';
import { currentApiLanguage, t } from '../i18n/i18n';

const TOKEN_URL = 'https://oauth.battle.net/token';
const TOKEN_TTL_MS = 60 * 60_000;
const CHARACTER_TTL_MS = 10 * 60_000;
const REALMS_TTL_MS = 24 * 60 * 60_000;
const NOT_CONFIGURED: MessageKey = 'errors.battlenet.notConfigured';
const UNAVAILABLE: MessageKey = 'errors.battlenet.unavailable';
const FACTIONS: readonly string[] = Object.values(WowFaction);

/**
 * Reads the Battle.net app of the bot from the settings.
 *
 * @returns Client ID and secret.
 * @throws {UserError} When they are not configured.
 */
function requireCredentials(): BattlenetCredentials {
  const id = config.BATTLENET_CLIENT_ID;
  const secret = config.BATTLENET_CLIENT_SECRET;
  if (!id || !secret) {
    throw new UserError(t({ id: NOT_CONFIGURED }));
  }

  return { id, secret };
}

/**
 * Tells whether the Battle.net app of the bot is configured.
 *
 * @returns `true` when the client ID and secret are set.
 */
export const isBattlenetConfigured = (): boolean =>
  Boolean(config.BATTLENET_CLIENT_ID && config.BATTLENET_CLIENT_SECRET);

/**
 * Gets an access token of the bot (client credentials). Blizzard gives it for a
 * day; it is kept for an hour so a revoked one does not last long.
 *
 * @param credentials - Client ID and secret.
 * @returns The token.
 * @throws {UpstreamError} When Blizzard does not give one.
 */
const getToken = ({ id, secret }: BattlenetCredentials): Promise<string> =>
  cachedUpstream(
    'battlenet:token',
    TOKEN_TTL_MS,
    'Battle.net token',
    UNAVAILABLE,
    async () => {
      const { data } = await http.postForm<unknown>(
        TOKEN_URL,
        // eslint-disable-next-line camelcase
        { grant_type: 'client_credentials' },
        {
          headers: {
            authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
          },
        },
      );
      const token = stringOf(dig(data, 'access_token'));
      if (!token) {
        throw new Error('no access token');
      }

      return token;
    },
  );

/**
 * Asks the Battle.net API for something.
 *
 * @param region - Region whose host answers.
 * @param path - Path of the resource.
 * @param namespace - Namespace of the data (`profile-us`, `profile-forever-us`...).
 * @returns The answer, or `undefined` when Blizzard says it does not exist (404).
 * @throws {Error} When the request fails for another reason.
 */
async function apiGet(
  region: WowRegion,
  path: string,
  namespace: string,
): Promise<unknown> {
  const token = await getToken(requireCredentials());
  try {
    const { data } = await http.get<unknown>(
      `https://${region}.api.blizzard.com${path}`,
      {
        params: { namespace, locale: currentApiLanguage().underscore },
        headers: { authorization: `Bearer ${token}` },
      },
    );

    return data;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      return undefined;
    }

    throw error;
  }
}

/**
 * @param ref - The character.
 * @returns Namespace of the profiles of its version and region.
 */
const profileNamespace = ({ version, region }: WowCharacterRef): string =>
  version === WowVersion.Forever
    ? `profile-forever-${region}`
    : `profile-${region}`;

/**
 * Builds the path of a character. Forever has no realms, so its characters go by
 * `name-surname`.
 *
 * @param ref - The character.
 * @returns For example `/profile/wow/character/area-52/thrall`.
 */
function characterPath({ version, name, realm }: WowCharacterRef): string {
  const encodedName = encodeURIComponent(name.toLowerCase());
  return version === WowVersion.Forever || !realm
    ? `/profile/wow/character/${encodedName}`
    : `/profile/wow/character/${encodeURIComponent(realm)}/${encodedName}`;
}

/**
 * Reads the realm of a retail character, or the ruleset that Forever sends instead.
 *
 * @param raw - The profile as Blizzard sends it.
 * @returns The name of the realm or ruleset, when there is one.
 */
const readRealm = (raw: unknown): string | undefined =>
  stringOf(dig(raw, 'realm', 'name')) ??
  stringOf(dig(raw, 'ruleset', 'name')) ??
  stringOf(dig(raw, 'ruleset'));

/**
 * Turns the profile of a character into ours.
 *
 * @param raw - The profile as Blizzard sends it.
 * @param fallbackName - Name to use when the profile has none.
 * @returns The character.
 */
export function parseCharacter(
  raw: unknown,
  fallbackName: string,
): WowCharacter {
  const name = stringOf(dig(raw, 'name')) ?? fallbackName;
  const surname = stringOf(dig(raw, 'surname'));
  const faction = stringOf(dig(raw, 'faction', 'type'));

  return {
    name: surname ? `${name} ${surname}` : name,
    level: numberOf(dig(raw, 'level')),
    race: stringOf(dig(raw, 'race', 'name')),
    className: stringOf(dig(raw, 'character_class', 'name')),
    classId: numberOf(dig(raw, 'character_class', 'id')),
    spec: stringOf(dig(raw, 'active_spec', 'name')),
    faction:
      faction && FACTIONS.includes(faction)
        ? (faction as WowFaction)
        : undefined,
    factionName: stringOf(dig(raw, 'faction', 'name')),
    guild: stringOf(dig(raw, 'guild', 'name')),
    realm: readRealm(raw),
    itemLevel:
      numberOf(dig(raw, 'equipped_item_level')) ??
      numberOf(dig(raw, 'average_item_level')),
    achievementPoints: numberOf(dig(raw, 'achievement_points')),
    lastLogin: numberOf(dig(raw, 'last_login_timestamp')),
  };
}

/**
 * Finds a character of World of Warcraft, retail or Forever.
 *
 * @param ref - Version, region, name and (in retail) realm.
 * @returns The character, or `undefined` when Blizzard does not know it.
 * @throws {UserError} When the Battle.net app is not configured.
 * @throws {UpstreamError} When Blizzard fails.
 */
export function getWowCharacter(
  ref: WowCharacterRef,
): Promise<WowCharacter | undefined> {
  requireCredentials();

  return cachedUpstream(
    `battlenet:character:${currentApiLanguage().underscore}:${ref.version}:${ref.region}:${ref.realm ?? ''}:${ref.name.toLowerCase()}`,
    CHARACTER_TTL_MS,
    'Battle.net character',
    UNAVAILABLE,
    async () => {
      const raw = await apiGet(
        ref.region,
        characterPath(ref),
        profileNamespace(ref),
      );
      return isRecord(raw) ? parseCharacter(raw, ref.name) : undefined;
    },
  );
}

/**
 * Gets the pictures of a character.
 *
 * @param ref - The character.
 * @returns Its avatar and wide picture; empty when Blizzard has none.
 * @throws {UserError} When the Battle.net app is not configured.
 * @throws {UpstreamError} When Blizzard fails.
 */
export function getWowCharacterMedia(
  ref: WowCharacterRef,
): Promise<WowCharacterMedia> {
  requireCredentials();
  return cachedUpstream(
    `battlenet:media:${ref.version}:${ref.region}:${ref.realm ?? ''}:${ref.name.toLowerCase()}`,
    CHARACTER_TTL_MS,
    'Battle.net character media',
    UNAVAILABLE,
    async () => {
      const raw = await apiGet(
        ref.region,
        `${characterPath(ref)}/character-media`,
        profileNamespace(ref),
      );
      const assets = dig(raw, 'assets');
      const list = Array.isArray(assets) ? (assets as unknown[]) : [];
      const asset = (key: string): string | undefined =>
        stringOf(
          dig(
            list.find(item => dig(item, 'key') === key),
            'value',
          ),
        );

      return { avatar: asset('avatar'), inset: asset('inset') };
    },
  );
}

/**
 * Lists the retail realms of a region.
 *
 * @param region - The region.
 * @returns The realms, in alphabetical order.
 * @throws {UserError} When the Battle.net app is not configured.
 * @throws {UpstreamError} When Blizzard fails.
 */
export function getWowRealms(region: WowRegion): Promise<WowRealm[]> {
  requireCredentials();
  return cachedUpstream(
    `battlenet:realms:${currentApiLanguage().underscore}:${region}`,
    REALMS_TTL_MS,
    'Battle.net realms',
    UNAVAILABLE,
    async () => {
      const raw = dig(
        await apiGet(region, '/data/wow/realm/index', `dynamic-${region}`),
        'realms',
      );
      if (!Array.isArray(raw)) {
        throw new Error('unexpected realm index');
      }

      return (raw as unknown[])
        .flatMap(realm => {
          const name = stringOf(dig(realm, 'name'));
          const slug = stringOf(dig(realm, 'slug'));
          return name && slug ? [{ name, slug }] : [];
        })
        .sort((first, second) => first.name.localeCompare(second.name));
    },
  );
}
