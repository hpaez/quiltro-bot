/** One product offered by one store, in our own shape. */
export interface Offer {
  /** Name the store gives the product. */
  name: string;
  /** SoloTodo id of the store. */
  storeId: number;
  /** Price in pesos with the cheapest payment method. */
  offerPrice: number;
  /** Price in pesos with any payment method. */
  normalPrice: number;
  /** Page of the product in the store. */
  url: string;
}
