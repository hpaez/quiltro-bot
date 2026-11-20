import { UserError } from '../helper/errors';
import { formatNumber } from '../helper/money';
import { shorten } from '../helper/string';
import {
  getBattlefieldPlatoon as fetchPlatoon,
  getBattlefieldServers as fetchServers,
  getBattlefieldStatus as fetchStatus,
  getBattlefieldStats,
  isBannedOnBfban,
} from '../integrations/gametools';
import type {
  BattlefieldClass,
  BattlefieldGear,
  BattlefieldPlatoon,
  BattlefieldPlayer,
  BattlefieldServer,
  BattlefieldStatus,
  GametoolsProgress,
} from '../integrations/types/gametools.types';
import type {
  BattlefieldBanEmbedData,
  BattlefieldField,
  BattlefieldGameInfo,
  BattlefieldPlatoonEmbedData,
  BattlefieldPlatoonRank,
  BattlefieldPlayerEmbedData,
  BattlefieldServersEmbedData,
  BattlefieldStatusEmbedData,
} from './types/battlefield.types';
import { getSteamBanner } from './steam-banner';
import { BattlefieldGame } from '../integrations/types/gametools.types';

const PROFILE_URL = 'https://gametools.network/stats';
const SECONDS_PER_HOUR = 3600;
const MAX_NAME_LENGTH = 64;
const MAX_SERVER_NAME = 70;
const MAX_DESCRIPTION = 300;
const MAX_MEMBERS = 15;
const MAX_RANK_ID_LENGTH = 16;
const NONE = '_Sin datos todavía._';
const SVG = /\.svg(?:\?|$)/i;
const DEFAULT_COLOR = 0x2b2d31;

const STEAM_ICON_URL =
  'https://shared.akamai.steamstatic.com/community_assets/images/apps';

const GAMES: Readonly<Record<BattlefieldGame, BattlefieldGameInfo>> = {
  bf3: {
    name: 'Battlefield 3',
    color: 0xd9822b,
    steamAppId: '1238820',
    steamIcon: '48ec8b0881aeb00c57bad1af9f60a2c384ce1aed',
  },
  bf4: {
    name: 'Battlefield 4',
    color: 0xf08a24,
    steamAppId: '1238860',
    steamIcon: 'fe0bd4bd2adde978ca411a4b2725c1b6d72717ef',
  },
  bf1: {
    name: 'Battlefield 1',
    color: 0xc8a24a,
    steamAppId: '1238840',
    steamIcon: '325c78f6940b57a43b65468d2dc10e22601b0ec5',
  },
  bfv: {
    name: 'Battlefield V',
    color: 0x2f6db5,
    steamAppId: '1238810',
    steamIcon: '23ded6a957b5ec7525679c2e7bdac90c0653dbc8',
  },
  bf6: {
    name: 'Battlefield 6',
    color: 0xff5a1f,
    steamAppId: '2807960',
    steamIcon: '3059e94fb89816fe1929a238ac2b55e8be348408',
  },
};

/**
 * Builds the address of the small icon of a game, the one Steam shows next to its name.
 *
 * @param game - Code of the game.
 * @returns The icon URL.
 */
const getGameIcon = (game: BattlefieldGame): string =>
  `${STEAM_ICON_URL}/${GAMES[game].steamAppId}/${GAMES[game].steamIcon}.jpg`;

const STATUS_GAMES = Object.keys(GAMES) as BattlefieldGame[];

const PC_ONLY_STATUS: ReadonlySet<BattlefieldGame> = new Set<BattlefieldGame>([
  BattlefieldGame.Bf1,
  BattlefieldGame.BfV,
  BattlefieldGame.Bf4,
]);

const CLASS_NAMES: Readonly<Record<string, string>> = {
  assault: 'Asalto',
  medic: 'Médico',
  support: 'Apoyo',
  scout: 'Explorador',
  recon: 'Reconocimiento',
  engineer: 'Ingeniero',
  tanker: 'Tanquista',
  cavalry: 'Caballería',
  pilot: 'Piloto',
  elite: 'Élite',
  commander: 'Comandante',
  operator: 'Operador',
  mechanic: 'Mecánico',
  enforcer: 'Ejecutor',
  professional: 'Profesional',
  hacker: 'Hacker',
};

const PROGRESS_NAMES: Readonly<Record<string, string>> = {
  'weapons': 'Armas',
  'vehicles': 'Vehículos',
  'codex': 'Códice',
  'dog tags': 'Placas',
  'medals': 'Medallas',
  'ribbons': 'Cintas',
  'assignments': 'Misiones',
};

const REGION_NAMES: Readonly<Record<string, string>> = {
  eu: '🇪🇺 Europa',
  asia: '🌏 Asia',
  nam: '🇺🇸 Norteamérica',
  sam: '🌎 Sudamérica',
  au: '🇦🇺 Australia',
  oc: '🌏 Oceanía',
  afr: '🌍 África',
  ac: '🧊 Antártica',
  europe: '🇪🇺 Europa',
  northamerica: '🇺🇸 Norteamérica',
  southamerica: '🌎 Sudamérica',
  australia: '🇦🇺 Australia',
  oceania: '🌏 Oceanía',
  africa: '🌍 África',
  antartica: '🧊 Antártica',
  middleeast: '🌍 Medio Oriente',
};

const MODE_NAMES: Readonly<Record<string, string>> = {
  conquest: 'Conquista',
  conquestlarge: 'Conquista grande',
  conquestsmall: 'Conquista',
  conquestassault: 'Conquista de asalto',
  conquestassaultlarge: 'Conquista de asalto grande',
  conquestassaultsmall: 'Conquista de asalto',
  squadconquest: 'Conquista por escuadras',
  rush: 'Asalto',
  rushlarge: 'Asalto',
  squadrush: 'Asalto por escuadras',
  breakthrough: 'Avance',
  breakthroughlarge: 'Avance grande',
  frontlines: 'Líneas del frente',
  operations: 'Operaciones',
  shockoperations: 'Operaciones relámpago',
  grandoperations: 'Grandes operaciones',
  domination: 'Dominación',
  teamdeathmatch: 'Duelo por equipos',
  teamdeathmatchclosequarters: 'Duelo por equipos',
  squaddeathmatch: 'Duelo por escuadras',
  warpigeons: 'Palomas de guerra',
  supplydrop: 'Suministros aéreos',
  airassault: 'Asalto aéreo',
  airsuperiority: 'Superioridad aérea',
  tanksuperiority: 'Superioridad de tanques',
  obliteration: 'Aniquilación',
  defuse: 'Desactivación',
  capturetheflag: 'Capturar la bandera',
  gunmaster: 'Maestro de armas',
  kingofthehill: 'Rey de la colina',
  escalation: 'Escalada',
  outpost: 'Puesto de avanzada',
  custom: 'Personalizado',
};

const PLATOON_ROLES: readonly BattlefieldPlatoonRank[] = [
  { role: 'general', title: 'General', emoji: '⭐' },
  { role: 'colonel', title: 'Coronel', emoji: '🎖️' },
  { role: 'lieutenant', title: 'Teniente', emoji: '🔰' },
  { role: 'private', title: 'Soldado', emoji: '🪖' },
];

/**
 * Checks a name the user typed (a player, a server or a platoon).
 *
 * @param query - What the user typed.
 * @returns The name without spaces around it.
 * @throws {UserError} When it is empty or too long.
 */
export function parseName(query: string): string {
  const name = query.trim();
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new UserError(
      '✍️ Escribe un nombre válido, tal como sale en el juego.',
      'typing keyboard',
    );
  }

  return name;
}

/**
 * Translates a class name to Spanish.
 *
 * @param name - Class name as the API sends it (`Medic`).
 * @returns The Spanish name, or the same name when it is not known.
 */
const translateClass = (name: string): string =>
  CLASS_NAMES[name.toLowerCase()] ?? name;

/**
 * Writes a whole number the Chilean way (`1.234`).
 *
 * @param value - The number.
 * @returns The text.
 */
const whole = (value: number): string => formatNumber(value, 0);

/**
 * Writes a percentage the Chilean way (`54,65%`).
 *
 * @param value - The percentage.
 * @returns The text.
 */
const percent = (value: number): string => `${formatNumber(value, 2)}%`;

/**
 * Writes seconds as whole hours (`115 h`).
 *
 * @param seconds - Seconds played.
 * @returns The hours, rounded.
 */
const hours = (seconds: number): string =>
  `${whole(seconds / SECONDS_PER_HOUR)} h`;

/**
 * Joins lines into a list, or says there is nothing.
 *
 * @param lines - The lines.
 * @returns The lines one under the other, or a note when there are none.
 */
const listOrNone = (lines: string[]): string =>
  lines.length > 0 ? lines.join('\n') : NONE;

/**
 * Lists the small fields of the summary, leaving out the ones the game does not send.
 *
 * @param player - The player, from the integration.
 * @returns The fields, in the order they are shown.
 */
function buildStats(player: BattlefieldPlayer): BattlefieldField[] {
  const stats: BattlefieldField[] = [
    { name: '🎯 K/D', value: formatNumber(player.killDeath, 2) },
    { name: '⚡ Kills/min', value: formatNumber(player.killsPerMinute, 2) },
  ];

  if (player.scorePerMinute !== undefined) {
    stats.push({ name: '📈 Puntaje/min', value: whole(player.scorePerMinute) });
  }
  if (player.damagePerMinute !== undefined) {
    stats.push({ name: '💥 Daño/min', value: whole(player.damagePerMinute) });
  }

  stats.push(
    {
      name: '💀 Kills / Muertes',
      value: `${whole(player.kills)} / ${whole(player.deaths)}`,
    },
    {
      name: '🏆 Victorias',
      value: `${percent(player.winPercent)} (${whole(player.wins)} V · ${whole(player.losses)} D)`,
    },
    { name: '⏱️ Tiempo jugado', value: hours(player.secondsPlayed) },
    { name: '🔫 Precisión', value: percent(player.accuracy) },
  );

  if (player.headshots !== undefined) {
    stats.push({ name: '🧠 Headshots', value: percent(player.headshots) });
  }
  if (player.matches) {
    stats.push({ name: '🎮 Partidas', value: whole(player.matches) });
  }
  if (player.bestClass) {
    stats.push({
      name: '🪖 Mejor clase',
      value: translateClass(player.bestClass),
    });
  }
  if (player.revives) {
    stats.push({ name: '💉 Reanimaciones', value: whole(player.revives) });
  }
  if (player.longestHeadShot) {
    stats.push({
      name: '🔭 Headshot más largo',
      value: `${whole(player.longestHeadShot)} m`,
    });
  }
  if (player.highestKillStreak) {
    stats.push({
      name: '🔥 Mejor racha',
      value: `${whole(player.highestKillStreak)} kills`,
    });
  }

  return stats;
}

/**
 * Writes one weapon or vehicle as a ranked block of two lines.
 *
 * @param item - The weapon or vehicle.
 * @param index - Its place in the list, from 0.
 * @returns The block (`**1. MP 18** (Smg)` and its numbers under it).
 */
function formatGear(item: BattlefieldGear, index: number): string {
  const details = [
    `${whole(item.kills)} kills`,
    `${formatNumber(item.killsPerMinute, 2)}/min`,
  ];

  if (item.accuracy !== undefined) {
    details.push(`${percent(item.accuracy)} precisión`);
  }
  if (item.headshots !== undefined) {
    details.push(`${percent(item.headshots)} HS`);
  }
  if (item.destroyed) {
    details.push(`${whole(item.destroyed)} destruidos`);
  }

  return `**${index + 1}. ${item.name}** (${item.type})\n${details.join(' · ')}`;
}

/**
 * Writes one class as a line, with what the game counts about it.
 *
 * @param item - The class.
 * @returns The line (`**Médico** — 45 h · 3.091 kills · 1,14/min · 980.000 pts`).
 */
function formatClass(item: BattlefieldClass): string {
  const details = [hours(item.secondsPlayed)];

  if (item.kills !== undefined) {
    details.push(`${whole(item.kills)} kills`);
  }
  if (item.killsPerMinute !== undefined) {
    details.push(`${formatNumber(item.killsPerMinute, 2)}/min`);
  }
  if (item.score !== undefined) {
    details.push(`${whole(item.score)} pts`);
  }

  return `**${translateClass(item.name)}** — ${details.join(' · ')}`;
}

/**
 * Writes one completion line (`Armas: 208/247 (84%)`).
 *
 * @param item - What is being completed.
 * @returns The line.
 */
function formatProgress(item: GametoolsProgress): string {
  const name =
    PROGRESS_NAMES[item.progressName.toLowerCase()] ?? item.progressName;
  const share =
    item.total > 0 ? Math.round((item.current / item.total) * 100) : 0;

  return `${name}: ${whole(item.current)}/${whole(item.total)} (${share}%)`;
}

/**
 * Names the emoji of a rank icon after its file, because many ranks share one
 * icon (`.../Rank_06-def4f241.svg` becomes `bfv_rank_06`).
 *
 * @param game - Code of the game.
 * @param iconUrl - Icon of the rank.
 * @returns The emoji name; the id is cut so it always fits the 32 characters of Discord.
 */
function toRankEmojiName(game: BattlefieldGame, iconUrl: string): string {
  const file = iconUrl.split('?')[0]?.split('/').pop() ?? '';
  const id = file
    .replace(/\.[a-z]+$/i, '')
    .replace(/-[0-9a-f]{6,}$/i, '')
    .toLowerCase()
    .replace(/^rank/, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, MAX_RANK_ID_LENGTH);

  return `${game}_rank_${id || 'icon'}`;
}

/**
 * Gets the PC stats of a player, as shown on gametools.network, with the
 * banner of the game and the pictures each view of the reply uses.
 * Throws a UserError / NotFoundError / UpstreamError when they cannot be fetched.
 *
 * @param query - EA account name typed by the user.
 * @param game - Game whose stats are wanted.
 * @returns The player, formatted for the embeds.
 */
export async function getBattlefieldPlayer(
  query: string,
  game: BattlefieldGame,
): Promise<BattlefieldPlayerEmbedData> {
  const name = parseName(query);
  const { name: gameName, color, steamAppId } = GAMES[game];
  const [player, banner] = await Promise.all([
    getBattlefieldStats({ name, game }),
    getSteamBanner(steamAppId),
  ]);
  const { rankIcon } = player;
  const rankPicture = rankIcon && !SVG.test(rankIcon) ? rankIcon : undefined;

  return {
    game: gameName,
    gameIcon: getGameIcon(game),
    gameCode: game,
    title: player.name,
    website: `${PROFILE_URL}/pc/name/${encodeURIComponent(player.name)}?game=${game}`,
    color,
    thumbnail: player.avatar ?? rankPicture,
    banner,
    rank: player.rank !== undefined ? `Rango ${player.rank}` : undefined,
    rankIcon,
    rankEmojiName: rankIcon ? toRankEmojiName(game, rankIcon) : undefined,
    platoon: player.platoon,
    stats: buildStats(player),
    progress:
      player.progress.length > 0
        ? player.progress.map(formatProgress).join('\n')
        : undefined,
    weapons: listOrNone(player.weapons.map(formatGear)),
    weaponImage: player.weapons[0]?.image,
    vehicles: listOrNone(player.vehicles.map(formatGear)),
    vehicleImage: player.vehicles[0]?.image,
    classes: listOrNone(player.classes.map(formatClass)),
    classImage: player.classes[0]?.image,
  };
}

/**
 * Turns a name into the key of a lookup table: lowercase, only letters and numbers.
 *
 * @param text - Name as the API sends it (`Conquest large`, `CONQUESTLARGE`, `SAm`).
 * @returns The key (`conquestlarge`, `sam`).
 */
const toKey = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Names a region in Spanish with its flag.
 *
 * @param code - Region as the API sends it (`EU`, `SAm`, `South America`...).
 * @param fallback - Name used when the region is not known.
 * @returns The region name.
 */
const formatRegion = (code: string, fallback: string): string =>
  REGION_NAMES[toKey(code)] ?? `🌐 ${fallback}`;

/**
 * Translates a game mode to Latin American Spanish.
 *
 * @param mode - Mode as the API sends it (`Conquest large`, `RUSH`...).
 * @returns The Spanish name, or the same text when the mode is not known.
 */
const translateMode = (mode: string): string => MODE_NAMES[toKey(mode)] ?? mode;

/**
 * Writes one server as a block: name, then players, map and mode.
 *
 * @param server - The server.
 * @returns The block as markdown.
 */
function formatServer(server: BattlefieldServer): string {
  const players = `👥 ${server.players}/${server.maxPlayers}${server.queue > 0 ? ` (+${server.queue} en cola)` : ''}`;
  const details = [
    players,
    `🗺️ ${server.map}`,
    `🎮 ${translateMode(server.mode)}`,
  ];
  if (server.region) {
    details.push(formatRegion(server.region, server.region));
  }

  return `**${shorten(server.name, MAX_SERVER_NAME)}**\n${details.join(' · ')}`;
}

/**
 * Searches the PC servers of a game by name.
 * Throws a UserError / UpstreamError when they cannot be fetched.
 *
 * @param game - Game whose servers are wanted.
 * @param query - Part of the server name typed by the user.
 * @returns The servers, formatted for the embed.
 */
export async function getBattlefieldServers(
  game: BattlefieldGame,
  query: string,
): Promise<BattlefieldServersEmbedData> {
  const name = parseName(query);
  const servers = await fetchServers(game, name);
  const { name: gameName, color } = GAMES[game];

  return {
    game: gameName,
    gameIcon: getGameIcon(game),
    title: `🖥️ Servidores con la palabra «${name}»`,
    color,
    description:
      servers.length > 0
        ? servers.map(formatServer).join('\n\n')
        : '_No encontré servidores de PC con ese nombre._',
    image: servers[0]?.image,
  };
}

/**
 * Writes the totals of a game (`👥 4.064 jugadores · 🖥️ 108 servidores`).
 *
 * @param status - The status of the game.
 * @returns The line.
 */
function formatTotals(status: BattlefieldStatus): string {
  const parts = [
    `👥 **${whole(status.players)}** jugadores`,
    `🖥️ **${whole(status.servers)}** servidores`,
  ];
  if (status.queue) {
    parts.push(`⏳ ${whole(status.queue)} en cola`);
  }
  return parts.join(' · ');
}

/**
 * Gets how many players and servers a game has online right now.
 * Throws an UpstreamError when it cannot be fetched.
 *
 * @param game - Game to count.
 * @returns The status, formatted for the embed.
 */
export async function getBattlefieldGameStatus(
  game: BattlefieldGame,
): Promise<BattlefieldStatusEmbedData> {
  const { name, color, steamAppId } = GAMES[game];
  const [status, banner] = await Promise.all([
    fetchStatus(game),
    getSteamBanner(steamAppId),
  ]);
  const fields: BattlefieldField[] = [];

  if (status.regions.length > 0) {
    fields.push({
      name: '📍 Por región',
      value: status.regions
        .map(
          region =>
            `${formatRegion(region.code, region.name)}: ${whole(region.players)} jugadores · ${whole(region.servers)} servidores`,
        )
        .join('\n'),
    });
  }
  if (status.maps.length > 0) {
    fields.push({
      name: '🗺️ Mapas más jugados',
      value: status.maps
        .map(map => `${map.name}: ${whole(map.players)}`)
        .join('\n'),
    });
  }

  return {
    game: name,
    gameIcon: getGameIcon(game),
    title: `📡 Estado de ${name}${PC_ONLY_STATUS.has(game) ? ' (PC)' : ''}`,
    color,
    banner,
    description: formatTotals(status),
    fields,
  };
}

/**
 * Gets how many players every game has online right now, busiest first.
 * A game that does not answer shows as unavailable instead of failing the rest.
 *
 * @returns The overview, formatted for the embed.
 */
export async function getBattlefieldOverview(): Promise<BattlefieldStatusEmbedData> {
  const results = await Promise.allSettled(STATUS_GAMES.map(fetchStatus));

  const lines = STATUS_GAMES.map((game, index) => {
    const result = results[index];
    const label = `${GAMES[game].name}${PC_ONLY_STATUS.has(game) ? ' (PC)' : ''}`;
    return result?.status === 'fulfilled'
      ? {
          players: result.value.players,
          text: `**${label}** — ${whole(result.value.players)} jugadores · ${whole(result.value.servers)} servidores`,
        }
      : { players: -1, text: `**${label}** — _sin datos_` };
  }).sort((a, b) => b.players - a.players);

  return {
    game: 'Battlefield',
    title: '📡 Jugadores online ahora',
    color: DEFAULT_COLOR,
    description: lines.map(line => line.text).join('\n'),
    fields: [],
  };
}

/**
 * Groups the members of a platoon by rank, highest first: one field per rank
 * with its emoji and how many there are. A rank that is not known goes last,
 * under the name the API gives it.
 *
 * @param members - The members with their role.
 * @returns One field per rank that has members.
 */
function buildRankFields(
  members: BattlefieldPlatoon['members'],
): BattlefieldField[] {
  const known = new Set(PLATOON_ROLES.map(rank => rank.role));
  const others = [
    ...new Set(
      members
        .map(member => member.role)
        .filter(role => !known.has(role.toLowerCase())),
    ),
  ].map(role => ({ role: role.toLowerCase(), title: role, emoji: '👤' }));

  return [...PLATOON_ROLES, ...others].flatMap(rank => {
    const names = members
      .filter(member => member.role.toLowerCase() === rank.role)
      .map(member => member.name);
    if (names.length === 0) {
      return [];
    }

    const shown = names.slice(0, MAX_MEMBERS).map(name => `• ${name}`);
    if (names.length > shown.length) {
      shown.push(`_…y ${names.length - shown.length} más_`);
    }
    return [
      {
        name: `${rank.emoji} ${rank.title} (${names.length})`,
        value: shown.join('\n'),
      },
    ];
  });
}

/**
 * Searches a platoon by name.
 * Throws a UserError / NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - Part of the platoon name typed by the user.
 * @returns The platoon, formatted for the embed.
 */
export async function getBattlefieldPlatoon(
  query: string,
): Promise<BattlefieldPlatoonEmbedData> {
  const platoon = await fetchPlatoon(parseName(query));
  const fields = buildRankFields(platoon.members);
  if (platoon.others.length > 0) {
    fields.push({
      name: '🔎 Otros pelotones parecidos',
      value: platoon.others
        .map(other => `[${other.tag}] ${other.name} (${whole(other.size)})`)
        .join('\n'),
    });
  }

  const lines = [`👥 **Miembros:** ${whole(platoon.size)}`];
  if (platoon.description.trim()) {
    lines.unshift(
      `📝 **Descripción:** ${shorten(platoon.description.trim(), MAX_DESCRIPTION)}`,
    );
  }

  return {
    game: 'Battlefield · Pelotón',
    title: `[${platoon.tag}] ${platoon.name}`,
    color: DEFAULT_COLOR,
    thumbnail: platoon.emblem,
    description: lines.join('\n'),
    fields,
  };
}

/**
 * Asks BFBan whether a player is a confirmed cheater.
 * Throws a UserError / UpstreamError when it cannot be checked.
 *
 * @param query - EA account name typed by the user.
 * @returns The verdict, formatted for the embed.
 */
export async function getBattlefieldBan(
  query: string,
): Promise<BattlefieldBanEmbedData> {
  const name = parseName(query);
  const banned = await isBannedOnBfban(name);

  return {
    game: 'Battlefield · BFBan',
    title: name,
    color: banned ? 0xed4245 : 0x57f287,
    description: banned
      ? '🚫 **Tramposo confirmado en BFBan.**'
      : '✅ BFBan no lo tiene marcado como tramposo.',
  };
}
