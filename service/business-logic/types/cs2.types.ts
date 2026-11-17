import type { FaceitPlayer } from '../../integrations/types/faceit.types';
import type { SteamProfile } from '../../integrations/types/steamcommunity.types';

/** Where `/cs2` reads the player from. */
export enum Cs2Source {
  Premier = 'premier',
  Faceit = 'faceit',
}

/** Website a button of `/cs2` opens; its icon goes on the button. */
export enum Cs2Site {
  Faceit = 'faceit',
  Leetify = 'leetify',
}

/** A field of the `/cs2` embed. */
export interface Cs2Field {
  /** Title of the field. */
  name: string;
  /** Text of the field. */
  value: string;
  /** Whether it goes next to the others. */
  inline: boolean;
}

/** A button that opens a profile of the player. */
export interface Cs2Link {
  /** Text of the button. */
  label: string;
  /** Page the button opens. */
  url: string;
  /** Website the page belongs to, whose icon is shown before the text. */
  site: Cs2Site;
  /** Emoji shown instead when the icon of the site cannot be used. */
  emoji: string;
}

/** What the `/cs2` embed shows, every value already written as text. */
export interface Cs2EmbedData {
  /** Game and source, for the author line (`Counter-Strike 2 · FACEIT`). */
  game: string;
  /** Name of the player. */
  title: string;
  /** Profile of the player in the source. */
  url: string;
  /** Color of the rating or level. */
  color: number;
  /** Rating or level, and warnings such as bans. */
  description: string;
  /** Avatar of the player. */
  thumbnail?: string;
  /** Matches, win rate, aim, maps, latest results... */
  fields: Cs2Field[];
  /** Where the data comes from. */
  source: string;
  /** Buttons to the profiles of the player. */
  links: Cs2Link[];
}

/** A FACEIT player found from what the user wrote. */
export interface Cs2FaceitLookup {
  /** The player. */
  player: FaceitPlayer;
  /** Its Steam profile, when the search went through Steam. */
  steam?: SteamProfile;
}
