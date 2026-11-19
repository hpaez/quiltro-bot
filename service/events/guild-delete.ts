import { Events } from 'discord.js';
import { forgetGuild } from '../business-logic/guild-data';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.GuildDelete,
  execute: guild => {
    forgetGuild(guild.id);
  },
});
