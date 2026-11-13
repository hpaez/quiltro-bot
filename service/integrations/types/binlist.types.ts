/** What binlist.net knows about the first digits of a card. */
export interface BinInfo {
  /** Card network (`visa`, `mastercard`, `amex`). */
  scheme?: string;
  /** `credit` or `debit`. */
  type?: string;
  /** Product of the card (`Visa Classic`). */
  brand?: string;
  /** Whether it is a prepaid card. */
  prepaid?: boolean;
  /** Country of the bank. */
  country?: string;
  /** Flag of that country. */
  countryEmoji?: string;
  /** Bank that issues the card. */
  bank?: string;
  /** Website of the bank. */
  bankUrl?: string;
}
