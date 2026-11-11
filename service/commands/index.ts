import { commandModules } from './commands.generated';
import type { Command } from './types/command.types';

export const commandList: Command[] = commandModules;

export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
