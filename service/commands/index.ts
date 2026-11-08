import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';
import { commandModules } from './commands.generated';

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
}

/** Every command available to the bot: each file of `commands/` that exports `data` and `execute` (embeds and helpers live in `embeds/` and `shared/`). */
export const commandList: Command[] = commandModules;

/** Commands indexed by the name Discord sends us (`data.name`). */
export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
