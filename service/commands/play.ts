import type { AutocompleteInteraction } from 'discord.js';
import { playMusic, searchSuggestions } from '../business-logic/music';
import { UserError } from '../helper/errors';
import { buildAddedEmbed } from './embeds/music';
import { defineMusicCommand } from './shared/music-command';

const QUERY_OPTION = 'query';

/** The `/play` slash command: plays a song or a playlist, from a link or a name. */
export const { data, execute } = defineMusicCommand({
  name: 'play',
  description:
    'Play a song or playlist from YouTube, Spotify or SoundCloud, or search one by name',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(QUERY_OPTION)
        .setDescription('Name of the song, or a link to a song or playlist')
        .setRequired(true)
        .setAutocomplete(true),
    ),
  run: async (context, interaction) => {
    const channel = context.voiceChannelId
      ? interaction.guild?.channels.cache.get(context.voiceChannelId)
      : undefined;
    // Stage channels have no `speakable`: for them being able to join is all that is checked.
    if (
      channel?.isVoiceBased() &&
      (!channel.joinable || ('speakable' in channel && !channel.speakable))
    ) {
      throw new UserError(
        '🚫 No tengo permisos para entrar y hablar en ese canal de voz.',
      );
    }

    const result = await playMusic(
      context,
      interaction.options.getString(QUERY_OPTION, true),
    );
    return { embeds: [buildAddedEmbed(result)] };
  },
});

/**
 * Suggests songs while the user types.
 *
 * @param interaction - The autocomplete request.
 */
export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  await interaction.respond(
    await searchSuggestions(
      interaction.options.getFocused(),
      interaction.user.id,
    ),
  );
}
