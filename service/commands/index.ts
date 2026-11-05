import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';
import * as ping from './ping';
import * as justWatch from './justwatch';
import * as steam from './steam';
import * as accuweather from './accuweather';
import * as valorant from './valorant';
import * as helldivers from './helldivers';
import * as searchFamilyNameBDO from './bdo/search-family-name';
import * as searchCharacterNameBDO from './bdo/search-character-name';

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

/** Every command available to the bot. */
export const commandList: Command[] = [
  ping,
  justWatch,
  steam,
  accuweather,
  valorant,
  helldivers,
  searchFamilyNameBDO,
  searchCharacterNameBDO,
];

/** Commands indexed by the name Discord sends us (`data.name`). */
export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
