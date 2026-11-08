/*
 * Yahoo Finance payloads (unofficial public endpoints, no key). Only the fields
 * Jarvis reads are typed, with the names Yahoo uses. `Symbol` and `Quote` are our own shapes.
 */

/** `GET query1.finance.yahoo.com/v1/finance/search` */
export interface SearchResponse {
  quotes?: {
    symbol?: string;
    shortname?: string;
    longname?: string;
    /** `EQUITY`, `ETF`, `INDEX`, `CRYPTOCURRENCY`... */
    quoteType?: string;
    /** Exchange as a person reads it (`Bolsa de Santiago`). */
    exchDisp?: string;
  }[];
}

/** `GET query1.finance.yahoo.com/v8/finance/chart/{symbol}` asking for one day. */
export interface ChartResponse {
  chart?: {
    result?:
      | {
          meta?: {
            currency?: string;
            symbol?: string;
            instrumentType?: string;
            fullExchangeName?: string;
            longName?: string;
            shortName?: string;
            /** Seconds since the epoch of the last price. */
            regularMarketTime?: number;
            regularMarketPrice?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            regularMarketVolume?: number;
            fiftyTwoWeekHigh?: number;
            fiftyTwoWeekLow?: number;
            /** With `range=1d` this is the close of the previous session. */
            chartPreviousClose?: number;
          };
        }[]
      | null;
  };
}

/** A ticker found by the search. */
export interface Ticker {
  symbol: string;
  name: string;
  /** `EQUITY`, `ETF`, `INDEX`, `MUTUALFUND` or `CRYPTOCURRENCY`. */
  kind: string;
  exchange: string;
}

/** Latest price of a ticker, in our own shape. */
export interface Quote {
  symbol: string;
  name: string;
  kind: string;
  exchange: string;
  /** ISO code, or what Yahoo sends when it is not one (`GBp`). */
  currency: string;
  price: number;
  /** Close of the previous session, when known. */
  previousClose?: number;
  dayHigh?: number;
  dayLow?: number;
  weekHigh52?: number;
  weekLow52?: number;
  volume?: number;
  /** ISO date of the last price. */
  priceTime: string;
}
