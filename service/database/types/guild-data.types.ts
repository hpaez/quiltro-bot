/** How many rows were deleted from each table when a server was forgotten. */
export interface GuildPurge {
  /** Settings of `guild_config`. */
  settings: number;
  /** Songs of `play_history`. */
  history: number;
  /** Subscriptions of `feeds`, with what each one already announced. */
  feeds: number;
}

/** Everything the bot keeps about a server, to delete it in one go. */
export interface GuildDataStore {
  /** Deletes everything a server left behind, in a single transaction. @returns How many rows were deleted. */
  purgeGuild(guildId: string): GuildPurge;
  /** @returns Every server that has something stored. */
  storedGuildIds(): string[];
}

/** A server id, as SQLite returns it. */
export interface GuildIdDbRow {
  /** Discord id of the server. */
  guild_id: string;
}
