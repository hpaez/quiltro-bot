import { commandModules } from './commands.generated';
import type { Command } from './types/command.types';

/** Every command available to the bot: each file of `commands/` that exports `data` and `execute` (embeds and helpers live in `embeds/` and `shared/`). */
export const commandList: Command[] = commandModules;

/** Commands indexed by the name Discord sends us (`data.name`). */
export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
