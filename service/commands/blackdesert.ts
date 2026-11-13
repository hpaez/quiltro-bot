import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getBlackDesertGuild,
  getBlackDesertPlayer,
} from '../business-logic/blackdesert';
import { orNothing } from '../helper/optional';
import { SearchMethod } from '../integrations/types/blackdesert.types';
import { getSearchTerm, SEARCH_OPTION } from './shared/options';
import { getClassEmoji } from './shared/blackdesert-class-emoji';
import {
  buildGuildEmbed,
  buildGuildRow,
  buildPlayerEmbed,
  buildProfileRow,
} from './embeds/blackdesert';
import { getTerritoryEmoji } from './shared/blackdesert-territory-emoji';

const TYPE_OPTION = 'type';

const SEARCH_TYPES = {
  family: 'family',
  character: 'character',
  guild: 'guild',
} as const;

const CLASS_EMOJI_TIMEOUT_MS = 8000;
const TERRITORY_EMOJI_TIMEOUT_MS = 8000;

export const data = new SlashCommandBuilder()
  .setName('blackdesert')
  .setDescription('Search Black Desert Online SA players and guilds')
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Name to search (guilds need the exact name)')
      .setRequired(true),
  )
  .addStringOption(option =>
    option
      .setName(TYPE_OPTION)
      .setDescription('What the name is (family name by default)')
      .addChoices(
        { name: 'Family name (the account name)', value: SEARCH_TYPES.family },
        { name: 'Character name', value: SEARCH_TYPES.character },
        { name: 'Guild name', value: SEARCH_TYPES.guild },
      ),
  );

/**
 * Searches a player and answers with their card.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @param name - Family or character name to search.
 * @param method - Whether `name` is a family or a character name.
 * @returns The edited reply with the player card.
 */
async function replyWithPlayer(
  interaction: ChatInputCommandInteraction,
  name: string,
  method: SearchMethod,
) {
  const player = await getBlackDesertPlayer(name, method);
  const classEmoji = player.classIcon
    ? await orNothing(
        getClassEmoji(interaction.client, player.classIcon),
        CLASS_EMOJI_TIMEOUT_MS,
      )
    : undefined;

  return interaction.editReply({
    embeds: [buildPlayerEmbed(player, classEmoji)],
    components: [buildProfileRow(player)],
  });
}

/**
 * Searches a guild by its exact name and answers with its card.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @param name - Exact name of the guild.
 * @returns The edited reply with the guild card.
 */
async function replyWithGuild(
  interaction: ChatInputCommandInteraction,
  name: string,
) {
  const guild = await getBlackDesertGuild(name);
  const territoryEmoji = guild.hasTerritory
    ? await orNothing(
        getTerritoryEmoji(interaction.client, guild.occupation),
        TERRITORY_EMOJI_TIMEOUT_MS,
      )
    : undefined;

  return interaction.editReply({
    embeds: [buildGuildEmbed(guild, territoryEmoji)],
    components: [buildGuildRow(guild)],
  });
}

/**
 * Searches what the user chose (a family by default) with its own card.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the card.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const search = getSearchTerm(interaction);

  switch (interaction.options.getString(TYPE_OPTION)) {
    case SEARCH_TYPES.character:
      return replyWithPlayer(interaction, search, SearchMethod.CharacterName);
    case SEARCH_TYPES.guild:
      return replyWithGuild(interaction, search);
    default:
      return replyWithPlayer(interaction, search, SearchMethod.FamilyName);
  }
}
