import type {
  ChatInputCommandInteraction,
  InteractionEditReplyOptions,
  SlashCommandSubcommandBuilder,
} from 'discord.js';
import type { MusicContext } from '../../business-logic/types/music.types';

/** Start of the `customId` of every button of the player. */
export const MUSIC_BUTTON_PREFIX = 'music:';

/** What the buttons under the player do. */
export const MUSIC_BUTTON_ACTIONS = ['pause', 'skip', 'stop', 'loop'] as const;

export type MusicButtonAction = (typeof MUSIC_BUTTON_ACTIONS)[number];

/** One action of `/music` (`/music play`, `/music pause`...). */
export interface MusicSubcommand {
  /** Name of the subcommand, in English. */
  name: string;
  description: string;
  /** Adds the options of the subcommand, if it has any. */
  options?: (
    builder: SlashCommandSubcommandBuilder,
  ) => SlashCommandSubcommandBuilder;
  /** Does the work and says what to answer. */
  run: (
    context: MusicContext,
    interaction: ChatInputCommandInteraction,
  ) => Promise<InteractionEditReplyOptions | string>;
}
