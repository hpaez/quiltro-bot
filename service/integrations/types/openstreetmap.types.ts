/** What is under a point of the map. */
export type Place =
  | {
      /** The point is on land. */
      kind: 'land';
      /** Region (state) of the point, when known. */
      region?: string;
      /** Country of the point. */
      country: string;
    }
  | {
      /** The point is in the sea. */
      kind: 'sea';
    };
