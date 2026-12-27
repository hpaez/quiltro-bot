import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

/** Definition of a slash command, as Discord registers it. */
export interface CommandData {
  /** Name of the command (`ping`). */
  readonly name: string;
  /** @returns The body Discord expects to register the command. */
  toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
}

/** A slash command available to the bot. */
export interface Command {
  /** Definition of the command that is registered in Discord. */
  data: CommandData;
  /**
   * The reply is already deferred by the dispatcher (see handle-interaction.ts),
   * so commands must answer with `interaction.editReply(...)`.
   */
  execute: (interaction: ChatInputCommandInteraction) => Promise<unknown>;
  /** Whether only the person who used the command sees the answer (personal data, like a card balance). */
  ephemeral?: boolean;
  /** Whether it stays out of the limit of commands per user of any kind (a music session uses many in a row); its own limit per command still applies. */
  skipsUserLimit?: boolean;
  /** Name of the feature flag of an unfinished command: it does not exist until `FEATURE_FLAGS` lists it. */
  flag?: string;
  /** Suggests values while the user types an option marked with `setAutocomplete(true)`. */
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<unknown>;
}
