/** Data of the teleton embeds, ready to show. */

/** Progress of the Teletón towards its goal. */
export interface TeletonGoalData {
  /** The goal, already formatted (`$44.253.268.546`). */
  text: string;
  /** Percentage of the goal reached, rounded down (can pass 100). */
  percent: number;
  /** Progress bar made of blocks. */
  bar: string;
  /** What is still missing, formatted; missing once the goal is passed. */
  remaining?: string;
}

/** What the `/teleton` embed shows. */
export interface TeletonEmbedData {
  /** Total raised so far, already formatted (`$21.493.010.747`). */
  amount: string;
  /** How close the total is to the goal; missing when the goal is unknown. */
  goal?: TeletonGoalData;
  /** When Teletón updated the figure, as a Discord timestamp (or when it was read, if unknown). */
  updatedAt: string;
  /** The same moment as a relative Discord timestamp (`hace 5 minutos`); missing if the official time is unknown. */
  updatedAgo?: string;
}
