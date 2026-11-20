import type { Message } from 'discord.js';

/** The message of the player that is on screen in a server. */
export interface Panel {
  /** The message with the player and its buttons. */
  message: Message;
  /** Page of the song it shows. */
  uri?: string;
  /** Redraws the message while the song plays, so the bar moves. */
  timer: NodeJS.Timeout;
}

/** Work the music panel does in the background, for one server. */
export interface BackgroundTask {
  /** What is being done, for the log (`show the player`). */
  what: string;
  /** The server, whose language the messages use. */
  guildId: string;
  /** The work. */
  run: () => Promise<unknown>;
}
