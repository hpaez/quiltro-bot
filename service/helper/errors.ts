/**
 * Error whose message is safe to show to the Discord user as-is.
 * Anything that is NOT a UserError is treated as a bug: it is logged and the
 * user only sees a generic message.
 */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}

/** The thing the user searched for does not exist (game, movie, player, city...). */
export class NotFoundError extends UserError {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

/** An external API / website failed (timeout, 5xx, changed format...). */
export class UpstreamError extends UserError {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamError';
  }
}
