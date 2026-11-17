/** A question somebody asks the AI. */
export interface AiRequest {
  /** Who asks. */
  userId: string;
  /** What they ask. */
  question: string;
  /** The current moment, in milliseconds since the epoch. */
  now: number;
}

/** What the AI answered, and how much of the daily allowance is spent. */
export interface AiAnswer {
  /** The question, as it was sent. */
  question: string;
  /** The answer. */
  answer: string;
  /** Whether the answer is incomplete (the model or the bot had to cut it). */
  truncated: boolean;
  /** Questions the person has asked today, this one included. */
  used: number;
  /** Questions a person can ask per day. */
  limit: number;
}
