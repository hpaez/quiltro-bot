/** Battlefield games Quiltro reads from gametools.network: stats, servers and players online. */
export enum BattlefieldGame {
  Bf3 = 'bf3',
  Bf4 = 'bf4',
  Bf1 = 'bf1',
  BfV = 'bfv',
  Bf6 = 'bf6',
}

/** Who to look up, and in which game (always on PC). */
export interface BattlefieldLookup {
  /** EA account name of the player. */
  name: string;
  /** Game whose stats are wanted. */
  game: BattlefieldGame;
}

/** A weapon of the player stats (only what Quiltro reads). */
export interface GametoolsWeapon {
  /** Name of the weapon (`SMG 08/18 Factory`). */
  weaponName?: string;
  /** Name of the weapon, in the games that send it here instead. */
  name?: string;
  /** Family of the weapon (`Smg`, `Machine Guns`...). */
  type: string;
  /** Picture of the weapon. */
  image?: string;
  /** Kills with it. */
  kills: number;
  /** Kills per minute with it. */
  killsPerMinute: number;
  /** Percentage of shots that hit. */
  accuracy?: number;
  /** Percentage of kills that were headshots. */
  headshots?: number;
}

/** A vehicle of the player stats (only what Quiltro reads). */
export interface GametoolsVehicle {
  /** Name of the vehicle (`A7v heavy tank`). */
  vehicleName?: string;
  /** Name of the vehicle, in the games that send it here instead. */
  name?: string;
  /** Family of the vehicle (`Heavy tank`, `Air Combat`...). */
  type: string;
  /** Picture of the vehicle. */
  image?: string;
  /** Kills with it. */
  kills: number;
  /** Kills per minute with it. */
  killsPerMinute: number;
  /** Enemy vehicles destroyed with it. */
  destroyed?: number;
}

/** A class of the player stats (only what Quiltro reads). */
export interface GametoolsClass {
  /** Name of the class (`Assault`, `Medic`...; `All` adds up every class in BF6). */
  className: string;
  /** White icon of the class (empty for `All`). */
  image?: string;
  /** Score earned with it. */
  score?: number;
  /** Kills with it; BF4 does not send it. */
  kills?: number;
  /** Kills per minute with it; BF4 does not send it. */
  kpm?: number;
  /** Seconds played with it. */
  secondsPlayed: number;
}

/** A completion line of the player stats (`Weapons 208/247`). */
export interface GametoolsProgress {
  /** What is being completed (`Weapons`, `Codex`, `Medals`...). */
  progressName: string;
  /** How many are done. */
  current: number;
  /** How many there are. */
  total: number;
}

/** The platoon a player shows, in BF1 and BFV. */
export interface GametoolsPlatoonTag {
  /** Short tag (`SG`); `null` when the player shows no platoon. */
  tag: string | null;
  /** Full name (`Suicide Guys`); `null` when the player shows no platoon. */
  name: string | null;
}

/** `GET /{game}/all/` or `GET /{game}/stats/` (only what Quiltro reads). */
export interface GametoolsStats {
  /** EA account name, with the casing the player uses. */
  userName: string;
  /** Avatar of the EA account (empty in some games). */
  avatar?: string;
  /** Rank number, in the games with ranks. */
  rank?: number;
  /** Icon of the rank, in the games with ranks. */
  rankImg?: string;
  /** Kills. */
  kills: number;
  /** Deaths. */
  deaths: number;
  /** Kills divided by deaths. */
  killDeath: number;
  /** Kills per minute. */
  killsPerMinute: number;
  /** Score per minute, in the older games. */
  scorePerMinute?: number;
  /** Damage per minute, in BF6. */
  damagePerMinute?: number;
  /** Rounds won. */
  wins: number;
  /** Rounds lost (the API spells it `loses`). */
  loses: number;
  /** Percentage of rounds won. */
  winPercent: number;
  /** Percentage of shots that hit. */
  accuracy: number;
  /** Percentage of kills that were headshots. */
  headshots?: number;
  /** Seconds played. */
  secondsPlayed: number;
  /** Matches played, in BF6. */
  matchesPlayed?: number;
  /** Class with the best score (`All` in BF6 when it cannot tell; sometimes a number instead of a name). */
  bestClass?: string | number;
  /** Teammates revived. */
  revives?: number;
  /** Longest headshot, in meters. */
  longestHeadShot?: number;
  /** Longest kill streak. */
  highestKillStreak?: number;
  /** Every weapon of the game. */
  weapons?: GametoolsWeapon[];
  /** Every vehicle of the game. */
  vehicles?: GametoolsVehicle[];
  /** Every class of the game. */
  classes?: GametoolsClass[];
  /** Completion of weapons, codex, medals... (BF1 and BF4). */
  progress?: GametoolsProgress[];
  /** Platoon the player shows (BF1 and BFV). */
  activePlatoon?: GametoolsPlatoonTag | null;
}

/** A server of `GET /{game}/servers/` (only what Quiltro reads). */
export interface GametoolsServer {
  /** Name of the server. */
  prefix?: string;
  /** Name of the server, in BF3. */
  server?: string;
  /** Players inside. */
  playerAmount: number;
  /** Slots of the server. */
  maxPlayers: number;
  /** Players waiting to get in; `null` when the game does not say. */
  inQue?: number | null;
  /** Players waiting to get in, in BF3. */
  inQueue?: number;
  /** Map being played. */
  currentMap?: string;
  /** Map being played, in BF3. */
  map?: string;
  /** Game mode (`Conquest large`). */
  mode: string;
  /** Region (`EU`, `South America`...). */
  region?: string;
  /** Picture of the map. */
  url?: string;
}

/** `GET /{game}/servers/` */
export interface GametoolsServers {
  /** Servers whose name matches, busiest first. */
  servers: GametoolsServer[];
}

/** How many servers, players and queued players a region has. */
export interface GametoolsRegionAmounts {
  /** Servers online. */
  serverAmount: number;
  /** Players online. */
  soldierAmount: number;
  /** Players waiting to get into a server. */
  queueAmount?: number;
}

/** One region of `GET /{game}/status/`. */
export interface GametoolsRegion {
  /** Region code (`ALL`, `EU`, `Afr`...). */
  region: string;
  /** Region name in English (`Total`, `Europe`...). */
  regionName: string;
  /** How many servers, players and queued players there are. */
  amounts: GametoolsRegionAmounts;
  /** Players on each map. */
  mapPlayers?: Record<string, number>;
}

/** `GET /{game}/status/` */
export interface GametoolsStatus {
  /** Every region with its numbers, by region code. */
  regions: Record<string, GametoolsRegion>;
}

/** A platoon of `GET /bfglobal/platoons/`. */
export interface GametoolsPlatoonResult {
  /** Id of the platoon. */
  id: string;
  /** Short tag (`SG`). */
  tag: string;
  /** Full name. */
  name: string;
  /** Members. */
  currentSize: number;
}

/** `GET /bfglobal/platoons/` */
export interface GametoolsPlatoonSearch {
  /** Platoons whose name matches. */
  platoons: GametoolsPlatoonResult[];
}

/** A member of a platoon, as `GET /bfglobal/detailedplatoon/` describes it. */
export interface GametoolsPlatoonMember {
  /** EA account name. */
  name: string;
  /** Role in the platoon (`General`, `Colonel`, `Private`). */
  role: string;
}

/** `GET /bfglobal/detailedplatoon/` (only what Quiltro reads). */
export interface GametoolsPlatoonDetail {
  /** Short tag (`SG`). */
  tag: string;
  /** Full name. */
  name: string;
  /** Text the platoon wrote about itself. */
  description: string;
  /** Members. */
  currentSize: number;
  /** Emblem of the platoon. */
  emblem: string | null;
  /** Members with their role. */
  members: GametoolsPlatoonMember[];
}

/** What BFBan says about one player. */
export interface GametoolsBanEntry {
  /** Whether BFBan confirmed the player cheats. */
  hacker: boolean;
}

/** `GET /bfban/checkban/` */
export interface GametoolsBanCheck {
  /** Result by name, in lowercase. */
  names: Record<string, GametoolsBanEntry>;
}

/** A weapon or vehicle of the player, in our own shape. */
export interface BattlefieldGear {
  /** Name of the weapon or vehicle. */
  name: string;
  /** Its family (`Smg`, `Heavy tank`...). */
  type: string;
  /** Its picture, when the API sends one. */
  image?: string;
  /** Kills with it. */
  kills: number;
  /** Kills per minute with it. */
  killsPerMinute: number;
  /** Percentage of shots that hit (weapons only). */
  accuracy?: number;
  /** Percentage of kills that were headshots (weapons only). */
  headshots?: number;
  /** Enemy vehicles destroyed with it (vehicles only). */
  destroyed?: number;
}

/** A class the player used, in our own shape. */
export interface BattlefieldClass {
  /** Name of the class, as the API sends it (`Medic`). */
  name: string;
  /** Icon of the class, when the API sends one. */
  image?: string;
  /** Score earned with it, when the game counts it. */
  score?: number;
  /** Kills with it, when the game counts them. */
  kills?: number;
  /** Kills per minute with it, when the game counts them. */
  killsPerMinute?: number;
  /** Seconds played with it. */
  secondsPlayed: number;
}

/** A Battlefield player, in our own shape. */
export interface BattlefieldPlayer {
  /** EA account name. */
  name: string;
  /** Avatar of the EA account, when there is one. */
  avatar?: string;
  /** Rank number, when the game has ranks. */
  rank?: number;
  /** Icon of the rank, when the game has ranks. */
  rankIcon?: string;
  /** Kills. */
  kills: number;
  /** Deaths. */
  deaths: number;
  /** Kills divided by deaths. */
  killDeath: number;
  /** Kills per minute. */
  killsPerMinute: number;
  /** Score per minute, when the game sends it. */
  scorePerMinute?: number;
  /** Damage per minute, when the game sends it. */
  damagePerMinute?: number;
  /** Rounds won. */
  wins: number;
  /** Rounds lost. */
  losses: number;
  /** Percentage of rounds won. */
  winPercent: number;
  /** Percentage of shots that hit. */
  accuracy: number;
  /** Percentage of kills that were headshots, when the game sends it. */
  headshots?: number;
  /** Seconds played. */
  secondsPlayed: number;
  /** Matches played, when the game sends it. */
  matches?: number;
  /** Class with the best score, as the API sends it. */
  bestClass?: string;
  /** Teammates revived, when the game counts them. */
  revives?: number;
  /** Longest headshot in meters, when the game counts it. */
  longestHeadShot?: number;
  /** Longest kill streak, when the game counts it. */
  highestKillStreak?: number;
  /** Platoon the player shows (`[SG] Suicide Guys`), when there is one. */
  platoon?: string;
  /** Tag of that platoon (`SG`), when there is one. */
  platoonTag?: string;
  /** Weapons with the most kills, best first. */
  weapons: BattlefieldGear[];
  /** Vehicles with the most kills, best first. */
  vehicles: BattlefieldGear[];
  /** Classes the player used, most played first. */
  classes: BattlefieldClass[];
  /** Completion of weapons, codex, medals... (empty when the game does not send it). */
  progress: GametoolsProgress[];
}

/** A server, in our own shape. */
export interface BattlefieldServer {
  /** Name of the server. */
  name: string;
  /** Players inside. */
  players: number;
  /** Slots of the server. */
  maxPlayers: number;
  /** Players waiting to get in. */
  queue: number;
  /** Map being played. */
  map: string;
  /** Game mode. */
  mode: string;
  /** Region, when the API sends it. */
  region?: string;
  /** Picture of the map, when the API sends it. */
  image?: string;
}

/** Online servers and players of one region. */
export interface BattlefieldRegionStatus {
  /** Region code as the API sends it (`EU`, `Afr`...). */
  code: string;
  /** Region name in English, as the API sends it. */
  name: string;
  /** Servers online. */
  servers: number;
  /** Players online. */
  players: number;
}

/** Online servers and players of a game, in our own shape. */
export interface BattlefieldStatus {
  /** Servers online in every region. */
  servers: number;
  /** Players online in every region. */
  players: number;
  /** Players waiting to get into a server, when the game counts them. */
  queue?: number;
  /** Each region with players or servers, busiest first. */
  regions: BattlefieldRegionStatus[];
  /** Maps with players, busiest first. */
  maps: BattlefieldMapStatus[];
}

/** A map with the players on it, in our own shape. */
export interface BattlefieldMapStatus {
  /** Name of the map. */
  name: string;
  /** Players on it right now. */
  players: number;
}

/** A member of a platoon, in our own shape. */
export interface BattlefieldPlatoonMember {
  /** EA account name. */
  name: string;
  /** Role in the platoon. */
  role: string;
}

/** Another platoon whose name matched the search. */
export interface BattlefieldPlatoonSummary {
  /** Short tag (`SG`). */
  tag: string;
  /** Full name. */
  name: string;
  /** Members. */
  size: number;
}

/** A platoon, in our own shape. */
export interface BattlefieldPlatoon {
  /** Short tag (`SG`). */
  tag: string;
  /** Full name. */
  name: string;
  /** Text the platoon wrote about itself. */
  description: string;
  /** Members. */
  size: number;
  /** Emblem, when it has one. */
  emblem?: string;
  /** Members with their role, in the order the API sends them (leaders first). */
  members: BattlefieldPlatoonMember[];
  /** Other platoons whose name also matched. */
  others: BattlefieldPlatoonSummary[];
}
