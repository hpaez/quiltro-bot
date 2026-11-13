/** The daily use of the AI command. */
export interface AiUsageStore {
  /** Counts one more use of the AI command today. @returns How many uses that user has today. */
  addAiUse(userId: string, day: string): number;
  /** @returns How many times the user asked the AI that day. */
  aiUsesOf(userId: string, day: string): number;
}

/** How many times somebody asked the AI in a day, as SQLite returns it. */
export interface UseCountDbRow {
  /** Questions asked that day. */
  count: number;
}
