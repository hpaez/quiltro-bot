import { resumeMusic } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';

/** The `/resume` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'resume',
  description: 'Resume the music after a pause',
  run: async context => {
    await resumeMusic(context);
    return '▶️ Seguimos con la música.';
  },
});
