/**
 * Error whose message is safe to show to the Discord user as-is.
 * Anything that is NOT a UserError is treated as a bug: it is logged and the
 * user only sees a generic message.
 */
export class UserError extends Error {
  /** What to search on Giphy for this error; without it the gif is about the command. */
  readonly gifTag: string | undefined;

  constructor(message: string, gifTag?: string) {
    super(message);
    this.name = 'UserError';
    this.gifTag = gifTag;
  }
}

/** The thing the user searched for does not exist (game, movie, player, city...). */
export class NotFoundError extends UserError {
  constructor(message: string, gifTag?: string) {
    super(message, gifTag);
    this.name = 'NotFoundError';
  }
}

/** An external API / website failed (timeout, 5xx, changed format...). */
export class UpstreamError extends UserError {
  constructor(message: string, gifTag?: string) {
    super(message, gifTag);
    this.name = 'UpstreamError';
  }
}
