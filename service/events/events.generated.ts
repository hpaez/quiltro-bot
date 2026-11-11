import type { AnyBotEvent } from './types/event.types';
import * as eventGuildMemberAdd from './guild-member-add';
import * as eventInteractionCreate from './interaction-create';
import * as eventMessageCreate from './message-create';
import * as eventReady from './ready';
import * as eventVoiceStateUpdate from './voice-state-update';

export const eventModules = [
  eventGuildMemberAdd.event,
  eventInteractionCreate.event,
  eventMessageCreate.event,
  eventReady.event,
  eventVoiceStateUpdate.event,
] satisfies AnyBotEvent[];
