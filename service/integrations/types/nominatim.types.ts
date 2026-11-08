/** What is under a point of the map. */
export type Place =
  | { kind: 'land'; region?: string; country: string }
  /** Nothing there: the open sea. */
  | { kind: 'sea' };
