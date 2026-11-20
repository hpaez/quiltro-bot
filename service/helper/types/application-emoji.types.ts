import type { Client } from 'discord.js';
import type { UrlRules } from './url.types';

/** An emoji of the bot made from an image on the web. */
export interface ApplicationEmojiRequest extends UrlRules {
  /** The logged-in Discord client, owner of the emojis. */
  client: Client<true>;
  /** Emoji name, unique per image (`valorant_rank_27`): 2-32 letters, numbers or underscores. */
  name: string;
  /** Image the emoji is made from (PNG, JPG or GIF under 256 KB, or an SVG); only `https` on a public host. */
  imageUrl: string;
}

/** What a module of emojis remembers between calls, so each emoji is made only once. */
export interface EmojiCache {
  /** Emoji of each name, done or still being made; a failed one is forgotten. */
  byName: Map<string, Promise<string>>;
  /** Load of the bot's emojis from Discord, done once and forgotten after a failure. */
  owned?: Promise<unknown>;
}
