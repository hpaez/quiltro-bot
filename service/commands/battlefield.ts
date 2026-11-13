import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getBattlefieldBan,
  getBattlefieldGameStatus,
  getBattlefieldOverview,
  getBattlefieldPlatoon,
  getBattlefieldPlayer,
  getBattlefieldServers,
} from '../business-logic/battlefield';
import {
  buildBanEmbed,
  buildPlatoonEmbed,
  buildServersEmbed,
  buildStatusEmbed,
} from './embeds/battlefield';
import { buildBattlefieldMessage } from './shared/battlefield-message';
import { UserError } from '../helper/errors';
import { SEARCH_OPTION } from './shared/options';
import type { BattlefieldGameChoice } from './types/battlefield.types';
import { BattlefieldGame } from '../integrations/types/gametools.types';
import { BattlefieldView } from '../business-logic/types/battlefield.types';

const GAME_OPTION = 'game';
const TYPE_OPTION = 'type';

const TYPES = {
  stats: 'stats',
  servers: 'servers',
  status: 'status',
  platoon: 'platoon',
  ban: 'ban',
} as const;

const DEFAULT_GAME = 'bf1';

const GAMES: BattlefieldGameChoice[] = [
  { name: 'Battlefield 6', value: BattlefieldGame.Bf6 },
  { name: 'Battlefield V', value: BattlefieldGame.BfV },
  { name: 'Battlefield 1', value: BattlefieldGame.Bf1 },
  { name: 'Battlefield 4', value: BattlefieldGame.Bf4 },
  { name: 'Battlefield 3', value: BattlefieldGame.Bf3 },
];

export const data = new SlashCommandBuilder()
  .setName('battlefield')
  .setDescription(
    'Battlefield stats, servers, players online, platoons and BFBan (gametools.network)',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription(
        'Name to search: a player, a server or a platoon (leave empty to see the players online)',
      ),
  )
  .addStringOption(option =>
    option
      .setName(TYPE_OPTION)
      .setDescription('What to show (the stats of a player by default)')
      .addChoices(
        { name: 'Player stats', value: TYPES.stats },
        { name: 'Servers by name', value: TYPES.servers },
        { name: 'Platoon and its members', value: TYPES.platoon },
        { name: 'BFBan check of a player', value: TYPES.ban },
        { name: 'Players online right now', value: TYPES.status },
      ),
  )
  .addStringOption(option =>
    option
      .setName(GAME_OPTION)
      .setDescription(
        'Game (Battlefield 1 by default; every game for the players online)',
      )
      .addChoices(...GAMES),
  );

/**
 * Reads the name the user typed, which every type but the players online needs.
 *
 * @param interaction - The interaction triggering the command.
 * @returns The name to search.
 * @throws {UserError} When the user left it empty.
 */
function requireSearch(interaction: ChatInputCommandInteraction): string {
  const search = interaction.options.getString(SEARCH_OPTION);
  if (!search) {
    throw new UserError(
      '✍️ Escribe en `search` el nombre que quieres buscar (un jugador, un servidor o un pelotón).',
      'typing keyboard',
    );
  }

  return search;
}

/**
 * Reads the game the user chose.
 *
 * @param interaction - The interaction triggering the command.
 * @returns The game, Battlefield 1 when none was chosen.
 */
const getGame = (interaction: ChatInputCommandInteraction): BattlefieldGame =>
  (interaction.options.getString(GAME_OPTION) ??
    DEFAULT_GAME) as BattlefieldGame;

/**
 * Shows the PC stats of a player, with buttons to see the weapons, vehicles and classes.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
async function runStats(interaction: ChatInputCommandInteraction) {
  const player = await getBattlefieldPlayer(
    requireSearch(interaction),
    getGame(interaction),
  );

  return interaction.editReply(
    await buildBattlefieldMessage(
      interaction.client,
      player,
      BattlefieldView.Summary,
    ),
  );
}

/**
 * Shows the players online of the chosen game, or of every game.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
async function runStatus(interaction: ChatInputCommandInteraction) {
  const game = interaction.options.getString(GAME_OPTION);
  const status = game
    ? await getBattlefieldGameStatus(game as BattlefieldGame)
    : await getBattlefieldOverview();

  return interaction.editReply({ embeds: [buildStatusEmbed(status)] });
}

/**
 * Answers what the user chose in `type` with its own embed. Without a type it
 * shows the stats of the player typed, or the players online when nothing was typed.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const type =
    interaction.options.getString(TYPE_OPTION) ??
    (interaction.options.getString(SEARCH_OPTION) ? TYPES.stats : TYPES.status);

  switch (type) {
    case TYPES.servers: {
      const servers = await getBattlefieldServers(
        getGame(interaction),
        requireSearch(interaction),
      );
      return interaction.editReply({ embeds: [buildServersEmbed(servers)] });
    }
    case TYPES.status:
      return runStatus(interaction);
    case TYPES.platoon:
      return interaction.editReply({
        embeds: [
          buildPlatoonEmbed(
            await getBattlefieldPlatoon(requireSearch(interaction)),
          ),
        ],
      });
    case TYPES.ban:
      return interaction.editReply({
        embeds: [
          buildBanEmbed(await getBattlefieldBan(requireSearch(interaction))),
        ],
      });
    default:
      return runStats(interaction);
  }
}
