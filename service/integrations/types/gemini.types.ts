/** How much the model may think before it answers, in models that choose a level (Gemini 3 and later). */
export enum GeminiThinkingLevel {
  Low = 'low',
}

/** How much the model thinks before it answers. */
export interface GeminiThinkingConfig {
  /** Thinking tokens allowed, for Gemini 2.5 models (`0` turns thinking off). */
  thinkingBudget?: number;
  /** Thinking level, for Gemini 3 and later models. */
  thinkingLevel?: GeminiThinkingLevel;
}

/** What Gemini answered. */
export interface GeminiAnswer {
  /** The answer, as text. */
  text: string;
  /** Whether the model stopped because it reached the token limit, so the text is incomplete. */
  truncated: boolean;
}
