import { discordTimestamp, formatDuration } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { orNothing } from '../helper/optional';
import { formatNumber } from '../helper/price';
import { normalizeText } from '../helper/string';
import {
  getWowCharacter,
  getWowCharacterMedia,
  getWowRealms,
  isBattlenetConfigured,
} from '../integrations/battlenet';
import { getRaidInfo, getRaiderIoProfile } from '../integrations/raiderio';
import type {
  WowCharacter,
  WowCharacterMedia,
  WowCharacterRef,
  WowRealm,
  WowRegion,
} from '../integrations/types/battlenet.types';
import { WowFaction, WowVersion } from '../integrations/types/battlenet.types';
import type {
  RaiderIoProfile,
  RaiderIoRaid,
} from '../integrations/types/raiderio.types';
import type {
  WowEmbedData,
  WowField,
  WowLink,
  WowSearch,
} from './types/wow.types';

const OPTIONAL_TIMEOUT_MS = 5_000;
const BEST_RUNS = 3;
const RAIDS = 3;
const SUGGESTIONS = 25;
const DEFAULT_COLOR = 0x148eff;
const NOT_AVAILABLE = 'N/D';

const CLASS_COLORS: Readonly<Record<number, number>> = {
  1: 0xc69b6d,
  2: 0xf48cba,
  3: 0xaad372,
  4: 0xfff468,
  5: 0xffffff,
  6: 0xc41e3a,
  7: 0x0070dd,
  8: 0x3fc7eb,
  9: 0x8788ee,
  10: 0x00ff98,
  11: 0xff7c0a,
  12: 0xa330c9,
  13: 0x33937f,
};

const FACTION_EMOJI: Record<WowFaction, string> = {
  [WowFaction.Alliance]: '🔵',
  [WowFaction.Horde]: '🔴',
};

const GAME_NAMES: Record<WowVersion, string> = {
  [WowVersion.Retail]: 'World of Warcraft',
  [WowVersion.Forever]: 'World of Warcraft: Forever',
};

/**
 * Turns a realm name into the slug Blizzard uses, for realms that are not in the list.
 *
 * @param realm - Name or slug written by the user (`Quel'Thalas`, `Area 52`).
 * @returns For example `quelthalas` or `area-52`.
 */
export const slugifyRealm = (realm: string): string =>
  normalizeText(realm)
    .replace(/['’()]/g, '')
    .trim()
    .replace(/\s+/g, '-');

/**
 * Finds the slug of the realm the user wrote or picked.
 *
 * @param region - Region of the realm.
 * @param realm - Name or slug of the realm.
 * @returns The slug from the realm list, or one built from the text when the list
 *   does not have it or cannot be read.
 */
async function resolveRealm(region: WowRegion, realm: string): Promise<string> {
  const slug = slugifyRealm(realm);
  const realms = await orNothing(getWowRealms(region), OPTIONAL_TIMEOUT_MS);
  const found = realms?.find(
    item => item.slug === slug || slugifyRealm(item.name) === slug,
  );
  return found?.slug ?? slug;
}

/**
 * Works out where the character is from what the user wrote.
 *
 * @param search - What the user asked for.
 * @returns The reference for the Battle.net API.
 * @throws {UserError} When a retail character comes without realm, or a Forever one without surname.
 */
async function buildRef({
  version,
  region,
  character,
  realm,
}: WowSearch): Promise<WowCharacterRef> {
  const words = character
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);

  if (version === WowVersion.Forever) {
    if (words.length < 2) {
      throw new UserError(
        '🪪 En WoW Forever los personajes tienen nombre y apellido. Escríbelos los dos (por ejemplo, `Erlyn Farthing`).',
      );
    }
    return { version, region, name: words.join('-').toLowerCase() };
  }

  if (!realm?.trim()) {
    throw new UserError(
      '🗺️ Para un personaje de retail indica también el reino (opción `realm`).',
    );
  }
  return {
    version,
    region,
    name: (words[0] ?? character).toLowerCase(),
    realm: await resolveRealm(region, realm),
  };
}

/**
 * Writes the line with level, race, class and specialization.
 *
 * @param character - The character.
 * @returns For example `Nivel 80 · Orco Chamán (Mejora)`.
 */
function describeClass(character: WowCharacter): string {
  const parts = [
    character.level === undefined ? undefined : `Nivel ${character.level}`,
    [character.race, character.className].filter(Boolean).join(' ') ||
      undefined,
  ].filter(Boolean);
  const spec = character.spec ? ` (${character.spec})` : '';
  return parts.length > 0 ? `${parts.join(' · ')}${spec}` : NOT_AVAILABLE;
}

/**
 * Writes the line with faction, guild and (in Forever) ruleset.
 *
 * @param character - The character.
 * @param version - Retail or Forever.
 * @returns For example `🔴 Horda · <Los Pericos>`, or `undefined` when there is nothing to say.
 */
function describeAllegiance(
  character: WowCharacter,
  version: WowVersion,
): string | undefined {
  const faction = character.faction
    ? `${FACTION_EMOJI[character.faction]} ${character.factionName ?? character.faction}`
    : undefined;
  const parts = [
    faction,
    character.guild ? `<${character.guild}>` : undefined,
    version === WowVersion.Forever && character.realm
      ? `🌐 ${character.realm}`
      : undefined,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/**
 * Writes one of the best Mythic+ runs.
 *
 * @param run - The run.
 * @returns For example `+24 Den of Nalorakk ⭐ · 30:26`.
 */
function describeRun(run: RaiderIoProfile['bestRuns'][number]): string {
  const stars = run.upgrades > 0 ? '⭐'.repeat(run.upgrades) : '❌';
  const time =
    run.clearTimeMs === undefined
      ? ''
      : ` · ${formatDuration(run.clearTimeMs)}`;
  return `**+${run.level}** ${run.dungeon} ${stars}${time}`;
}

/**
 * Picks the raids of the current tier. Raider.IO lists every raid of the
 * expansion; the current ones are those that have not ended yet.
 *
 * @param raids - Progress of the character in every raid.
 * @returns Lines such as `The Venomous Abyss: 8/8 M`, the biggest raids first.
 */
async function describeRaids(raids: RaiderIoRaid[]): Promise<string[]> {
  const expansion = Math.max(...raids.map(raid => raid.expansionId ?? 0));
  const info =
    expansion > 0
      ? await orNothing(getRaidInfo(expansion), OPTIONAL_TIMEOUT_MS)
      : undefined;
  const now = new Date().toISOString();

  return raids
    .filter(
      raid => raid.expansionId === undefined || raid.expansionId === expansion,
    )
    .filter(raid => {
      const endsAt = info?.get(raid.slug)?.endsAt;
      return !endsAt || endsAt > now;
    })
    .sort((first, second) => second.totalBosses - first.totalBosses)
    .slice(0, RAIDS)
    .map(
      raid => `${info?.get(raid.slug)?.name ?? raid.slug}: **${raid.summary}**`,
    );
}

/**
 * Builds the fields of Mythic+ and raids from Raider.IO.
 *
 * @param profile - What Raider.IO knows, when it knows the character.
 * @returns The fields; none when there is no data.
 */
async function describeRaiderIo(
  profile: RaiderIoProfile | undefined,
): Promise<WowField[]> {
  if (!profile) {
    return [];
  }

  const fields: WowField[] = [];
  if (profile.score !== undefined && profile.score > 0) {
    fields.push({
      name: '🗝️ Míticas+ (temporada actual)',
      value: [
        `Puntaje **${formatNumber(profile.score, 1)}**`,
        ...profile.bestRuns.slice(0, BEST_RUNS).map(describeRun),
      ].join('\n'),
      inline: false,
    });
  }

  const raids = await describeRaids(profile.raids);
  if (raids.length > 0) {
    fields.push({ name: '⚔️ Raids', value: raids.join('\n'), inline: false });
  }
  return fields;
}

/**
 * Builds the small fields of the character.
 *
 * @param character - The character.
 * @returns Item level, achievement points and last login, when known.
 */
function describeStats(character: WowCharacter): WowField[] {
  const fields: WowField[] = [];
  if (character.itemLevel !== undefined) {
    fields.push({
      name: '🛡️ Nivel de objeto',
      value: String(character.itemLevel),
      inline: true,
    });
  }
  if (character.achievementPoints !== undefined) {
    fields.push({
      name: '🏆 Logros',
      value: formatNumber(character.achievementPoints, 0),
      inline: true,
    });
  }
  if (character.lastLogin !== undefined) {
    fields.push({
      name: '🕒 Última conexión',
      value: discordTimestamp(character.lastLogin),
      inline: true,
    });
  }
  return fields;
}

/**
 * Builds the buttons of a retail character.
 *
 * @param ref - The character.
 * @param profileUrl - Its page in Raider.IO, when Raider.IO knows it.
 * @returns Armory, Raider.IO and Warcraft Logs; none in Forever.
 */
function buildLinks(ref: WowCharacterRef, profileUrl?: string): WowLink[] {
  if (ref.version === WowVersion.Forever || !ref.realm) {
    return [];
  }
  const path = `${ref.region}/${ref.realm}/${encodeURIComponent(ref.name)}`;
  return [
    {
      emoji: '🛡️',
      label: 'Armería',
      url: `https://worldofwarcraft.blizzard.com/es-mx/character/${path}`,
    },
    {
      emoji: '🗝️',
      label: 'Raider.IO',
      url: profileUrl ?? `https://raider.io/characters/${path}`,
    },
    {
      emoji: '📜',
      label: 'Warcraft Logs',
      url: `https://www.warcraftlogs.com/character/${path}`,
    },
  ];
}

/**
 * Explains why a character was not found.
 *
 * @param search - What the user asked for.
 * @returns The message for the user.
 */
function notFoundMessage({ version, character, realm }: WowSearch): string {
  return version === WowVersion.Forever
    ? `🔍 No encontré a **${character}** en WoW Forever. Blizzard solo muestra personajes desde nivel 10 y después de que se desconectan una vez.`
    : `🔍 No encontré a **${character}** en **${realm ?? ''}**. Revisa el nombre y el reino; si no se ha conectado desde el último parche grande, Blizzard tampoco lo muestra.`;
}

/**
 * Finds a character of World of Warcraft (retail or Forever) and gathers what the
 * embed shows: Blizzard for the character, and Raider.IO for Mythic+ and raids in retail.
 *
 * @param search - Version, region, character and (in retail) realm.
 * @returns What the embed shows.
 * @throws {UserError} When something is missing or the command is not configured.
 * @throws {NotFoundError} When Blizzard does not know the character.
 * @throws {UpstreamError} When Blizzard fails.
 */
export async function getWowProfile(search: WowSearch): Promise<WowEmbedData> {
  const ref = await buildRef(search);
  const character = await getWowCharacter(ref);
  if (!character) {
    throw new NotFoundError(notFoundMessage(search), 'lost confused');
  }

  const isRetail = ref.version === WowVersion.Retail && ref.realm !== undefined;
  const [media, raiderIo] = await Promise.all([
    orNothing(getWowCharacterMedia(ref), OPTIONAL_TIMEOUT_MS),
    isRetail && ref.realm
      ? orNothing(
          getRaiderIoProfile(ref.region, ref.realm, ref.name),
          OPTIONAL_TIMEOUT_MS,
        )
      : Promise.resolve(undefined),
  ]);
  const pictures: WowCharacterMedia = media ?? {};
  const allegiance = describeAllegiance(character, ref.version);

  return {
    game: GAME_NAMES[ref.version],
    title:
      isRetail && character.realm
        ? `${character.name} · ${character.realm}`
        : character.name,
    url: buildLinks(ref)[0]?.url,
    color:
      (character.classId === undefined
        ? undefined
        : CLASS_COLORS[character.classId]) ?? DEFAULT_COLOR,
    description: [describeClass(character), allegiance]
      .filter(Boolean)
      .join('\n'),
    thumbnail: pictures.avatar,
    image: pictures.inset,
    fields: [
      ...describeStats(character),
      ...(await describeRaiderIo(raiderIo)),
    ],
    source: raiderIo ? 'Datos de Blizzard y Raider.IO' : 'Datos de Blizzard',
    links: buildLinks(ref, raiderIo?.profileUrl),
  };
}

/**
 * Suggests the realms of a region while the user types one.
 *
 * @param region - Region of the realms.
 * @param typed - What the user has typed so far.
 * @returns The realms that contain the text, at most 25; none when the command is not configured.
 */
export async function suggestWowRealms(
  region: WowRegion,
  typed: string,
): Promise<WowRealm[]> {
  if (!isBattlenetConfigured()) {
    return [];
  }
  const search = normalizeText(typed.trim());
  const realms = await getWowRealms(region);
  return realms
    .filter(realm => normalizeText(realm.name).includes(search))
    .slice(0, SUGGESTIONS);
}
