/** Data of the valorant embeds, ready to show. */

/** What the `/valorant` embed shows about a player. */
export interface ValorantPlayerEmbedData {
  /** Riot ID (`Name#Tag`). */
  title: string;
  /** Account level. */
  level: string;
  /** Region of the account with its emoji (`🌎 Latinoamérica`). */
  region: string;
  /** Current rank with its RR, or a note saying the player is unranked. */
  rank: string;
  /** Tier number of the current rank (3 is Iron 1, 27 is Radiant); 0 when unranked. */
  rankTier: number;
  /** Icon of the current rank (the unranked badge when there is none). */
  rankIcon: string;
  /** Color of the current rank, for the side bar of the embed. */
  color: number;
  /** Best rank ever reached with its season (`N/D` when unknown). */
  peak: string;
  /** Position on the regional leaderboard (`#123`), when the player is on it. */
  leaderboard?: string;
  /** One shield emoji per rank shield (`🛡️🛡️`), only when there is at least one. */
  shields?: string;
  /** Wins and losses over every season (`56% win rate (230 V · 182 D)`), when there is any game. */
  record?: string;
  /** Player card image URL. */
  card: string;
  /** Screenshot of a Valorant map as a light JPEG, the big image of the embed, when it could be prepared. */
  image?: Buffer;
  /** Link to the profile on tracker.gg. */
  website: string;
}
