import type { Guild, GuildMember } from 'discord.js';

/** What a person is in a server where the bot is. */
export interface GuildAccess {
  /** The server. */
  guild: Guild;
  /** The person, as a member of that server (with their roles as they are now). */
  member: GuildMember;
  /** Whether they can manage the server: they own it, are administrators or have `Manage Server`. */
  canManage: boolean;
}
