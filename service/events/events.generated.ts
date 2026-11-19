import type { AnyBotEvent } from './types/event.types';
import * as eventGuildDelete from './guild-delete';
import * as eventInteractionCreate from './interaction-create';
import * as eventReady from './ready';
import * as eventVoiceStateUpdate from './voice-state-update';

export const eventModules = [
  eventGuildDelete.event,
  eventInteractionCreate.event,
  eventReady.event,
  eventVoiceStateUpdate.event,
] satisfies AnyBotEvent[];
