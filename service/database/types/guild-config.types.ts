/** Settings of each server (guild), stored as text under a key. */
export interface GuildConfigStore {
  /** @returns The value of a setting, or `undefined` when it was never set. */
  get(guildId: string, key: string): string | undefined;
  /** Creates the setting or overwrites it. */
  set(guildId: string, key: string, value: string): void;
  /** @returns Whether the setting existed. */
  remove(guildId: string, key: string): boolean;
  /** @returns Every setting of a server. */
  all(guildId: string): Record<string, string>;
  /** Deletes every setting of a server (for example when the bot leaves it). @returns How many were deleted. */
  removeGuild(guildId: string): number;
}

/** The value of one setting, as SQLite returns it. */
export interface ConfigValueRow {
  /** The value, as text. */
  value: string;
}

/** One setting of `guild_config`, as SQLite returns it. */
export interface ConfigDbRow {
  /** Name of the setting. */
  key: string;
  /** The value, as text. */
  value: string;
}
