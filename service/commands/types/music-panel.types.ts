import type { Message } from 'discord.js';

/** The message of the player that is on screen in a server. */
export interface Panel {
  /** The message with the player and its buttons. */
  message: Message;
  /** Page of the song it shows. */
  uri: string | undefined;
  /** Redraws the message while the song plays, so the bar moves. */
  timer: NodeJS.Timeout;
}
