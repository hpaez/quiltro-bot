import type {
  WowRegion,
  WowVersion,
} from '../../integrations/types/battlenet.types';

/** What the user asked `/wow` for. */
export interface WowSearch {
  /** Retail or Forever. */
  version: WowVersion;
  /** Region; US when the user does not choose one. */
  region: WowRegion;
  /** Name of the character; in Forever, name and surname. */
  character: string;
  /** Realm (name or slug); only retail uses it. */
  realm?: string;
}

/** A button that opens a page about the character. */
export interface WowLink {
  /** Text of the button. */
  label: string;
  /** Page the button opens. */
  url: string;
  /** Emoji shown before the text. */
  emoji: string;
}

/** A field of the `/wow` embed. */
export interface WowField {
  /** Title of the field. */
  name: string;
  /** Text of the field. */
  value: string;
  /** Whether it goes next to the others. */
  inline: boolean;
}

/** What the `/wow` embed shows, every value already written as text. */
export interface WowEmbedData {
  /** Game shown in the author line (`World of Warcraft`, `World of Warcraft: Forever`). */
  game: string;
  /** Name of the character, with its realm in retail. */
  title: string;
  /** Page of the character, when there is one. */
  url?: string;
  /** Color of the class of the character. */
  color: number;
  /** Level, race, class, faction and guild. */
  description: string;
  /** Avatar of the character. */
  thumbnail?: string;
  /** Wide picture of the character. */
  image?: string;
  /** Item level, achievements, last login, Mythic+ and raids. */
  fields: WowField[];
  /** Where the data comes from. */
  source: string;
  /** Buttons to the Armory, Raider.IO and Warcraft Logs. */
  links: WowLink[];
}
