import { Events } from 'discord.js';
import { handleInteraction } from '../handle-interaction';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.InteractionCreate,
  execute: handleInteraction,
});
