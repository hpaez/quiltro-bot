import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';
import * as ping from './ping';
import * as justWatch from './justwatch';
import * as steam from './steam';
import * as weather from './weather';
import * as valorant from './valorant';
import * as helldivers from './helldivers';
import * as rates from './rates';
import * as status from './status';
import * as domain from './domain';
import * as earthquake from './earthquake';
import * as tracking from './tracking';
import * as airquality from './airquality';
import * as stock from './stock';
import * as crypto from './crypto';
import * as teleton from './teleton';
import * as solotodo from './solotodo';
import * as knasta from './knasta';
import * as imdb from './imdb';
import * as bdo from './bdo';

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
  weather,
  valorant,
  helldivers,
  rates,
  status,
  domain,
  earthquake,
  tracking,
  airquality,
  stock,
  crypto,
  teleton,
  solotodo,
  knasta,
  imdb,
  bdo,
];

/** Commands indexed by the name Discord sends us (`data.name`). */
export const commands = new Map<string, Command>(
  commandList.map(command => [command.data.name, command]),
);
