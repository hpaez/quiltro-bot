/** What is under a point of the map. */
export type Place =
  { kind: 'land'; region?: string; country: string } | { kind: 'sea' };
