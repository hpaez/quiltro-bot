/** A game that Epic gives away for a while. */
export interface EpicGame {
  /** Epic's id of the offer. */
  id: string;
  /** Name of the game. */
  title: string;
  /** Who publishes it, when Epic says. */
  seller: string | undefined;
  /** What the game is about, as the store tells it, when Epic says. */
  description?: string;
  /** Studio that made it, when Epic says. */
  developer?: string;
  /** Company that publishes it, when Epic says. */
  publisher?: string;
  /** Page of the game in the store. */
  url: string | undefined;
  /** A wide picture of the game. */
  imageUrl: string | undefined;
  /** When it starts to be free, in milliseconds since the epoch. */
  startsAt: number;
  /** When it stops being free, in milliseconds since the epoch. */
  endsAt: number;
  /** What it costs when it is not free, written as the store writes it. */
  normalPrice: string | undefined;
}

/** What Epic gives away now and soon. */
export interface EpicFreeGames {
  /** Free right now, the ones that end first first. */
  now: EpicGame[];
  /** Free soon, the ones that start first first. */
  upcoming: EpicGame[];
}
