import { getNowPlaying } from '../business-logic/music';
import { buildPlayerMessage } from './embeds/music';
import { defineMusicCommand } from './shared/music-command';

/** The `/nowplaying` slash command: the song that plays, with the buttons of the player. */
export const { data, execute } = defineMusicCommand({
  name: 'nowplaying',
  description: 'Show the song that is playing now',
  run: context =>
    Promise.resolve(buildPlayerMessage(getNowPlaying(context.guildId))),
});
