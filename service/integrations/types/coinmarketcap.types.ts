/** A cryptocurrency with its latest quote in US dollars, in our own shape. */
export interface Coin {
  /** Name of the coin (`Bitcoin`). */
  name: string;
  /** Ticker of the coin (`BTC`). */
  symbol: string;
  /** Name in the CoinMarketCap address (`bitcoin`). */
  slug: string;
  /** Position by market capitalization (1 is the biggest). */
  rank: number;
  /** Price in US dollars. */
  price: number;
  /** Changes in percent; missing when CoinMarketCap does not send them. */
  change1h?: number;
  /** Change in the last 24 hours, in percent. */
  change24h?: number;
  /** Change in the last 7 days, in percent. */
  change7d?: number;
  /** Change in the last 30 days, in percent. */
  change30d?: number;
  /** Market capitalization in US dollars. */
  marketCap?: number;
  /** Volume traded in the last 24 hours, in US dollars. */
  volume24h?: number;
  /** ISO date of the quote. */
  updatedAt: string;
}
