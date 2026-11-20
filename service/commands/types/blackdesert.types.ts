import type { Client } from 'discord.js';

/** A territory a guild can occupy through siege war. */
export interface Territory {
  /** Short name used for the emblem file and the emoji (`valencia` → `valencia.jpg`). */
  slug: string;
  /** Texts that identify it in the site's occupation field (lowercase, no accents or symbols). */
  keywords: readonly string[];
  /** Where the emblem can be downloaded from; `undefined` when no source is known yet. */
  emblemUrl?: string;
}

/** The emoji of a Black Desert Online class, to find or make. */
export interface ClassEmojiRequest {
  /** The logged-in Discord client, owner of the emojis. */
  client: Client<true>;
  /** Emoji name (`bdo_class_5`). */
  name: string;
  /** Where the site serves the class icon. */
  svgUrl: string;
}
