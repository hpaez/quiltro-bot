/** The total raised and when Teletón last updated it. */
export interface TeletonTotal {
  /** Amount in pesos. */
  amount: number;
  /** When Teletón saved the figure (milliseconds); missing if the server does not say. */
  updatedAt?: number;
}
