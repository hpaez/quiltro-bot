import { ChatInputCommandInteraction } from 'discord.js';
import * as ping from './ping';
import * as justWatch from './justwatch';
import * as steam from './steam';
import * as accuweather from './accuweather';
import * as searchFamilyNameBDO from './bdo/search-family-name';
import * as searchCharacterNameBDO from './bdo/search-character-name';

/**
 * The type representing a command available to the bot.
 */
export type Command = {
  data: {
    name: string;
    toJSON(): unknown;
  };
  /**
   * The reply is already deferred by the dispatcher (see index.ts), so
   * commands must answer with `interaction.editReply(...)`.
   */
  execute(interaction: ChatInputCommandInteraction): Promise<unknown>;
};

/**
 * The list of all commands available to the bot.
 */
export const commandList: Command[] = [
  ping,
  justWatch,
  steam,
  accuweather,
  searchFamilyNameBDO,
  searchCharacterNameBDO,
];

/**
 * Commands indexed by the name Discord sends us (`data.name`).
 */
export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
