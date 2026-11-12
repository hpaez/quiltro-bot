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
  /** The answer. */
  answer: string;
  /** Questions the person has asked today, this one included. */
  used: number;
  /** Questions a person can ask per day. */
  limit: number;
}
