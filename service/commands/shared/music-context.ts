import type { BaseInteraction } from 'discord.js';
import type { MusicContext } from '../../business-logic/types/music.types';
import { UserError } from '../../helper/errors';

/**
 * Reads who asks for music and from where.
 *
 * @param interaction - A command or a button.
 * @returns The server, the voice channel of the user (if any) and the text channel.
 * @throws {UserError} When it was not used inside a server.
 */
export function buildMusicContext(
  interaction: Pick<
    BaseInteraction,
    'guildId' | 'channelId' | 'guild' | 'user'
  >,
): MusicContext {
  const { guildId, channelId, guild, user } = interaction;

  if (!guildId || !guild || !channelId) {
    throw new UserError('🎵 La música solo funciona dentro de un servidor.');
  }

  return {
    guildId,
    textChannelId: channelId,
    userId: user.id,
    voiceChannelId: guild.voiceStates.cache.get(user.id)?.channelId ?? null,
  };
}
