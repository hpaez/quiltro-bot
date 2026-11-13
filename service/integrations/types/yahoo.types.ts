/** A ticker that matches the search, as Yahoo returns it. */
export interface SearchQuote {
  /** Ticker symbol (`AAPL`). */
  symbol?: string;
  /** Short name of the company or asset. */
  shortname?: string;
  /** Full name of the company or asset. */
  longname?: string;
  /** `EQUITY`, `ETF`, `INDEX`, `CRYPTOCURRENCY`... */
  quoteType?: string;
  /** Exchange as a person reads it (`Bolsa de Santiago`). */
  exchDisp?: string;
}

/** `GET query1.finance.yahoo.com/v1/finance/search` */
export interface SearchResponse {
  /** Tickers that match the search. */
  quotes?: SearchQuote[];
}

/** Data of a ticker in the chart answer. */
export interface ChartMeta {
  /** ISO code of the currency of the prices. */
  currency?: string;
  /** Ticker symbol (`AAPL`). */
  symbol?: string;
  /** `EQUITY`, `ETF`, `INDEX`, `CRYPTOCURRENCY`... */
  instrumentType?: string;
  /** Exchange as a person reads it. */
  fullExchangeName?: string;
  /** Full name of the company or asset. */
  longName?: string;
  /** Short name of the company or asset. */
  shortName?: string;
  /** Seconds since the epoch of the last price. */
  regularMarketTime?: number;
  /** Latest price. */
  regularMarketPrice?: number;
  /** Highest price of the day. */
  regularMarketDayHigh?: number;
  /** Lowest price of the day. */
  regularMarketDayLow?: number;
  /** Shares or units traded today. */
  regularMarketVolume?: number;
  /** Highest price of the last 52 weeks. */
  fiftyTwoWeekHigh?: number;
  /** Lowest price of the last 52 weeks. */
  fiftyTwoWeekLow?: number;
  /** With `range=1d` this is the close of the previous session. */
  chartPreviousClose?: number;
}

/** One result of the chart answer. */
export interface ChartResult {
  /** Data of the ticker. */
  meta?: ChartMeta;
}

/** Prices of a ticker. */
export interface Chart {
  /** The results; `null` when the ticker does not exist. */
  result?: ChartResult[] | null;
}

/** `GET query1.finance.yahoo.com/v8/finance/chart/{symbol}` asking for one day. */
export interface ChartResponse {
  /** Prices of the ticker. */
  chart?: Chart;
}

/** A ticker found by the search. */
export interface Ticker {
  /** Ticker symbol (`AAPL`). */
  symbol: string;
  /** Name of the company or asset. */
  name: string;
  /** `EQUITY`, `ETF`, `INDEX`, `MUTUALFUND` or `CRYPTOCURRENCY`. */
  kind: string;
  /** Exchange where it trades, as a person reads it. */
  exchange: string;
}

/** Latest price of a ticker, in our own shape. */
export interface Quote {
  /** Ticker symbol (`AAPL`). */
  symbol: string;
  /** Name of the company or asset. */
  name: string;
  /** `EQUITY`, `ETF`, `INDEX`, `MUTUALFUND` or `CRYPTOCURRENCY`. */
  kind: string;
  /** Exchange where it trades, as a person reads it. */
  exchange: string;
  /** ISO code, or what Yahoo sends when it is not one (`GBp`). */
  currency: string;
  /** Latest price, in `currency`. */
  price: number;
  /** Close of the previous session, when known. */
  previousClose?: number;
  /** Highest price of the day. */
  dayHigh?: number;
  /** Lowest price of the day. */
  dayLow?: number;
  /** Highest price of the last 52 weeks. */
  weekHigh52?: number;
  /** Lowest price of the last 52 weeks. */
  weekLow52?: number;
  /** Shares or units traded today. */
  volume?: number;
  /** ISO date of the last price. */
  priceTime: string;
}
