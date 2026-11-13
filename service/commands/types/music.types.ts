import type {
  ChatInputCommandInteraction,
  InteractionEditReplyOptions,
  SlashCommandSubcommandBuilder,
} from 'discord.js';
import type { MusicContext } from '../../business-logic/types/music.types';

export const MUSIC_BUTTON_PREFIX = 'music:';

/** What each button of the music player does. */
export enum MusicButtonAction {
  Pause = 'pause',
  Skip = 'skip',
  Stop = 'stop',
  Loop = 'loop',
}

/** One action of `/music` (`/music play`, `/music pause`...). */
export interface MusicSubcommand {
  /** Name of the subcommand, in English. */
  name: string;
  /** What the action does, as Discord shows it. */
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
