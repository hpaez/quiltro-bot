import { Events } from 'discord.js';
import { awardXp } from '../business-logic/levels';
import { logger } from '../helper/logger';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.MessageCreate,
  execute: async message => {
    // Only people talking in a server give XP. The bot never reads what they write.
    if (message.author.bot || !message.guildId) return;

    const result = awardXp(message.guildId, message.author.id, Date.now());
    if (!result?.leveledUp || !message.channel.isSendable()) return;

    await message.channel
      .send({
        content: `🎉 <@${message.author.id}> subió al **nivel ${result.level}**.`,
        allowedMentions: { users: [message.author.id] },
      })
      .catch((error: unknown) => {
        logger.warn('Could not announce a new level', error);
      });
  },
});
