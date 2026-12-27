import { commandModules } from './commands.generated';
import { isFeatureEnabled } from '../helper/feature-flags';
import type { Command } from './types/command.types';

/**
 * @param command - A command of the bot.
 * @returns Whether it is finished, or its feature flag is on.
 */
export function isAvailable({ flag }: Command): boolean {
  return flag === undefined || isFeatureEnabled(flag);
}

const modules: Command[] = commandModules;

export const commandList = modules.filter(isAvailable);

export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
