/** One product of a Knasta search, in our own shape. */
export interface KnastaProduct {
  title: string;
  /** Brand written the way Knasta shows it (can be empty). */
  brand: string;
  /** Store that sells it (`Falabella`). */
  store: string;
  /** Page of the product in the store. */
  url: string;
  /** Current price in pesos. */
  price: number;
  /** Price before the last change, in pesos; missing when it never changed. */
  previousPrice?: number;
  /** Change in percent compared with the previous price (negative when it dropped). */
  percent?: number;
}
