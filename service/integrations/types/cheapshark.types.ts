/** A game on sale in Steam. */
export interface SteamDeal {
  /** Name of the game. */
  title: string;
  /** Price with the discount, in US dollars. */
  salePrice: number;
  /** Price without the discount, in US dollars. */
  normalPrice: number;
  /** Discount, from 0 to 100. */
  savings: number;
  /** Steam app id, when CheapShark knows it. */
  steamAppId: string | undefined;
  /** Page of the game in Steam (or the link of CheapShark when the id is not known). */
  url: string;
  /** A small picture of the game. */
  thumbnailUrl: string | undefined;
  /** Score of the critics, when there is one. */
  metacriticScore: number | undefined;
  /** What the Steam reviews say (`Very Positive`). */
  ratingText: string | undefined;
  /** Share of positive Steam reviews, from 0 to 100. */
  ratingPercent: number | undefined;
  /** How many Steam reviews there are. */
  ratingCount: number | undefined;
}

/** Which Steam deals to bring. */
export interface SteamDealsOptions {
  /** The most a game can cost, in US dollars. */
  maxPrice: number;
  /** How many deals to bring. */
  limit: number;
}
