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
import type { BattlefieldGame } from '../integrations/types/gametools.types';
import {
  buildBanEmbed,
  buildPlatoonEmbed,
  buildServersEmbed,
  buildStatusEmbed,
} from './embeds/battlefield';
import { buildBattlefieldMessage } from './shared/battlefield-message';
import { getSearchTerm, SEARCH_OPTION } from './shared/options';

const GAME_OPTION = 'game';

const SUBCOMMANDS = {
  stats: 'stats',
  servers: 'servers',
  status: 'status',
  platoon: 'platoon',
  ban: 'ban',
} as const;

const DEFAULT_GAME = 'bf1';

const GAMES: { name: string; value: BattlefieldGame }[] = [
  { name: 'Battlefield 6', value: 'bf6' },
  { name: 'Battlefield V', value: 'bfv' },
  { name: 'Battlefield 1', value: 'bf1' },
  { name: 'Battlefield 4', value: 'bf4' },
  { name: 'Battlefield 3', value: 'bf3' },
];

export const data = new SlashCommandBuilder()
  .setName('battlefield')
  .setDescription(
    'Battlefield stats, servers, players online, platoons and BFBan (gametools.network)',
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(SUBCOMMANDS.stats)
      .setDescription('Show the PC stats of a player')
      .addStringOption(option =>
        option
          .setName(SEARCH_OPTION)
          .setDescription('EA account name of the player')
          .setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(GAME_OPTION)
          .setDescription('Game (Battlefield 1 by default)')
          .addChoices(...GAMES),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(SUBCOMMANDS.servers)
      .setDescription('Search PC servers by name')
      .addStringOption(option =>
        option
          .setName(SEARCH_OPTION)
          .setDescription('Part of the server name')
          .setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(GAME_OPTION)
          .setDescription('Game (Battlefield 1 by default)')
          .addChoices(...GAMES),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(SUBCOMMANDS.status)
      .setDescription('Show the players and servers online right now')
      .addStringOption(option =>
        option
          .setName(GAME_OPTION)
          .setDescription('Game (every game by default)')
          .addChoices(...GAMES),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(SUBCOMMANDS.platoon)
      .setDescription('Search a platoon and show its members')
      .addStringOption(option =>
        option
          .setName(SEARCH_OPTION)
          .setDescription('Name of the platoon')
          .setRequired(true),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName(SUBCOMMANDS.ban)
      .setDescription('Check whether BFBan marked a player as a cheater')
      .addStringOption(option =>
        option
          .setName(SEARCH_OPTION)
          .setDescription('EA account name of the player')
          .setRequired(true),
      ),
  );

/**
 * Shows the PC stats of a player, with buttons to see the weapons, vehicles and classes.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
async function runStats(interaction: ChatInputCommandInteraction) {
  const player = await getBattlefieldPlayer(
    getSearchTerm(interaction),
    (interaction.options.getString(GAME_OPTION) ??
      DEFAULT_GAME) as BattlefieldGame,
  );

  return interaction.editReply(
    await buildBattlefieldMessage(interaction.client, player, 'summary'),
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
 * Answers the subcommand the user chose with its own embed.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  switch (interaction.options.getSubcommand()) {
    case SUBCOMMANDS.servers: {
      const servers = await getBattlefieldServers(
        (interaction.options.getString(GAME_OPTION) ??
          DEFAULT_GAME) as BattlefieldGame,
        getSearchTerm(interaction),
      );
      return interaction.editReply({ embeds: [buildServersEmbed(servers)] });
    }
    case SUBCOMMANDS.status:
      return runStatus(interaction);
    case SUBCOMMANDS.platoon:
      return interaction.editReply({
        embeds: [
          buildPlatoonEmbed(
            await getBattlefieldPlatoon(getSearchTerm(interaction)),
          ),
        ],
      });
    case SUBCOMMANDS.ban:
      return interaction.editReply({
        embeds: [
          buildBanEmbed(await getBattlefieldBan(getSearchTerm(interaction))),
        ],
      });
    default:
      return runStats(interaction);
  }
}
