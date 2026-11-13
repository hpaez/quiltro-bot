import type {
  AutocompleteInteraction,
  InteractionEditReplyOptions,
} from 'discord.js';

/** What makes one search command different from the others. */
export interface SearchCommandSpec {
  /** Name of the slash command. */
  name: string;
  /** What the command does, as Discord shows it in the list of commands. */
  description: string;
  /** Help text of the `search` option, with an example. */
  hint: string;
  /** Looks the text up and builds the reply (embeds and, if any, buttons). */
  reply: (term: string) => Promise<InteractionEditReplyOptions>;
  /** Suggests values while the user types the `search` option; without it there are no suggestions. */
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<unknown>;
}
