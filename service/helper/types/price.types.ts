/** Price data needed to write a price label. */
export interface PriceLabelInput {
  /** Whether the product is free to play. */
  isFree: boolean;
  /** Price before the discount, in pesos. */
  initial: number;
  /** Price to pay, in pesos. */
  final: number;
  /** Discount, in percent (0 when there is none). */
  discountPercent: number;
}
