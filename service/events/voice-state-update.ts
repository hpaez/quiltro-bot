import { Events } from 'discord.js';
import { watchVoiceChannel } from '../business-logic/music';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.VoiceStateUpdate,
  execute: (oldState, newState) => {
    // Somebody left the channel they were in, or joined another one: both channels changed.
    for (const channelId of new Set([oldState.channelId, newState.channelId])) {
      const channel = channelId
        ? newState.guild.channels.cache.get(channelId)
        : undefined;
      if (!channelId || !channel?.isVoiceBased()) continue;

      watchVoiceChannel(
        newState.guild.id,
        channelId,
        channel.members.filter(member => !member.user.bot).size,
      );
    }
  },
});
