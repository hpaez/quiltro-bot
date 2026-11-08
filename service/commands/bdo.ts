import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  getBdoGuild,
  getBdoPlayer,
} from '../business-logic/black-desert-online';
import { orNothing } from '../helper/optional';
import { SearchMethod } from '../integrations/types/bdo.types';
import { getSearchTerm, SEARCH_OPTION } from './shared/options';
import { getClassEmoji } from './shared/bdo-class-emoji';
import {
  buildGuildEmbed,
  buildGuildRow,
  buildPlayerEmbed,
  buildProfileRow,
} from './embeds/bdo';
import { getTerritoryEmoji } from './shared/bdo-territory-emoji';

/** Name of the option that picks what to search. */
const TYPE_OPTION = 'type';

/** What the command can search; the value is what Discord sends us. */
const SEARCH_TYPES = {
  family: 'family',
  character: 'character',
  guild: 'guild',
} as const;

/** Longest we wait for the class emoji; the card goes without it after that. */
const CLASS_EMOJI_TIMEOUT_MS = 8000;
/** Longest we wait for the territory emoji; the card goes without it after that. */
const TERRITORY_EMOJI_TIMEOUT_MS = 8000;

/** Definition of the `/bdo` slash command. */
export const data = new SlashCommandBuilder()
  .setName('bdo')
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
  const player = await getBdoPlayer(name, method);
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
  const guild = await getBdoGuild(name);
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
