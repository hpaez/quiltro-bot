/** Data of the battlefield embeds, ready to show. */

/** What the `/battlefield stats` reply can show about a player. */
export enum BattlefieldView {
  Summary = 'summary',
  Weapons = 'weapons',
  Vehicles = 'vehicles',
  Classes = 'classes',
}

/** What Quiltro knows about a Battlefield game to present it. */
export interface BattlefieldGameInfo {
  /** Full name of the game (`Battlefield 1`). */
  name: string;
  /** Color of the game, for the side bar of the embeds. */
  color: number;
  /** Id of the game on Steam, where its banner comes from. */
  steamAppId: string;
  /** Hash of the small icon of the game on Steam. */
  steamIcon: string;
}

/** A known rank inside a platoon: its role and its emoji (its name comes from the catalog). */
export interface BattlefieldPlatoonRole {
  /** Role as the API sends it, in lowercase (`colonel`). */
  role: string;
  /** Emoji shown before the name. */
  emoji: string;
}

/** A rank inside a platoon, and how it is shown. */
export interface BattlefieldPlatoonRank extends BattlefieldPlatoonRole {
  /** Name of the rank in the current language (`Coronel`). */
  title: string;
}

/** A small field of an embed. */
export interface BattlefieldField {
  /** Name of the field, with its emoji (`🎯 K/D`). */
  name: string;
  /** Value already formatted (`1,31`). */
  value: string;
}

/** What every Battlefield embed shares. */
export interface BattlefieldEmbedBase {
  /** Name of the game, for the author line (`Battlefield 1`). */
  game: string;
  /** Small icon of the game, shown next to its name, when it is about one game. */
  gameIcon?: string;
  /** Title of the embed. */
  title: string;
  /** Color of the game, for the side bar of the embed. */
  color: number;
  /** Small picture of the embed, when there is one. */
  thumbnail?: string;
  /** Link of the title, when there is one. */
  website?: string;
}

/** What the `/battlefield stats` embeds show about a player. */
export interface BattlefieldPlayerEmbedData extends BattlefieldEmbedBase {
  /** Code of the game (`bf1`), so the buttons can ask for the same player again. */
  gameCode: string;
  /** Banner of the game from Steam, the big image of the embed, when it could be fetched. */
  banner?: string;
  /** Rank as text (`Rango 118`), when the game has ranks. */
  rank?: string;
  /** Icon of the rank (PNG or SVG), to turn into an emoji, when there is one. */
  rankIcon?: string;
  /** Name of the emoji of the rank, after its icon file (`bf1_rank_12`), when there is an icon. */
  rankEmojiName?: string;
  /** Platoon the player shows (`[SG] Suicide Guys`), when there is one. */
  platoon?: string;
  /** Small fields of the summary: K/D, KPM, win rate, time played... */
  stats: BattlefieldField[];
  /** Completion of weapons, codex, medals..., one per line, when the game sends it. */
  progress?: string;
  /** Weapons with the most kills, one per line (a note when there are none). */
  weapons: string;
  /** Picture of the weapon with the most kills, when there is one. */
  weaponImage?: string;
  /** Vehicles with the most kills, one per line (a note when there are none). */
  vehicles: string;
  /** Picture of the vehicle with the most kills, when there is one. */
  vehicleImage?: string;
  /** Classes the player used, one per line (a note when there are none). */
  classes: string;
  /** Icon of the most played class, when there is one. */
  classImage?: string;
}

/** What the `/battlefield servers` embed shows. */
export interface BattlefieldServersEmbedData extends BattlefieldEmbedBase {
  /** One block per server (name, players, map and mode), or a note when none matched. */
  description: string;
  /** Picture of the map of the busiest server, when there is one. */
  image?: string;
}

/** What the `/battlefield status` embeds show. */
export interface BattlefieldStatusEmbedData extends BattlefieldEmbedBase {
  /** Banner of the game from Steam, when it is about one game and it could be fetched. */
  banner?: string;
  /** Totals (players, servers, queue) or, for every game, one line each. */
  description: string;
  /** Regions and busiest maps, when the game sends them. */
  fields: BattlefieldField[];
}

/** What the `/battlefield platoon` embed shows. */
export interface BattlefieldPlatoonEmbedData extends BattlefieldEmbedBase {
  /** Description of the platoon as a quote, with its size. */
  description: string;
  /** Members and other matches. */
  fields: BattlefieldField[];
}

/** What the `/battlefield ban` embed shows. */
export interface BattlefieldBanEmbedData extends BattlefieldEmbedBase {
  /** Verdict of BFBan. */
  description: string;
}
