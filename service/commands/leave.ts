import { leaveVoice } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';

/** The `/leave` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'leave',
  description: 'Leave the voice channel and forget the queue',
  run: async context => {
    await leaveVoice(context);
    return '👋 Me salí del canal de voz.';
  },
});
