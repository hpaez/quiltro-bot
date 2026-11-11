/** Data of the market embeds, ready to show. */

/** A field of a market embed. */
export interface MarketEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

/** What the `/stock` and `/crypto` embeds show about an asset. */
export interface MarketEmbedData {
  /** Name of the asset with its ticker. */
  title: string;
  /** Page of the asset (Yahoo Finance, CoinMarketCap). */
  url: string;
  /** Price, change and when it was taken. */
  description: string;
  /** Green when it goes up, red when it goes down. */
  color: number;
  fields: MarketEmbedField[];
  /** Where the data comes from, and its limits. */
  source: string;
}

/** How a change is shown: arrow and embed color. */
export interface Trend {
  /** Emoji of the arrow (📈, 📉 or ➖). */
  icon: string;
  /** Color of the embed. */
  color: number;
}
