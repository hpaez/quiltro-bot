import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

/** A slash command available to the bot. */
export interface Command {
  data: {
    readonly name: string;
    toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
  };
  /**
   * The reply is already deferred by the dispatcher (see handle-interaction.ts),
   * so commands must answer with `interaction.editReply(...)`.
   */
  execute: (interaction: ChatInputCommandInteraction) => Promise<unknown>;
  /** Suggests values while the user types an option marked with `setAutocomplete(true)`. */
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<unknown>;
}
