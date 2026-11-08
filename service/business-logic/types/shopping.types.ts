/** Data of the shopping embeds, ready to show. */

import type { MarketEmbedField } from './market.types';

/** What the `/solotodo` and `/knasta` embeds show: a short list of offers. */
export interface ShoppingEmbedData {
  /** What was searched. */
  title: string;
  /** Page with the full search on the shopping site. */
  url?: string;
  /** How many results there are and how they were picked. */
  description: string;
  color: number;
  /** One field per offer. */
  fields: MarketEmbedField[];
  /** Where the data comes from, and its limits. */
  source: string;
}
