import { z } from 'zod';

/** Every answer that is not a success looks like this. */
export const errorSchema = z
  .object({
    error: z.string().describe('Short name of the failure'),
    message: z.string().describe('What the person can read'),
  })
  .meta({ id: 'Error' });

/** The person who is logged in. */
export const userSchema = z
  .object({
    id: z.string().describe('Discord id'),
    username: z.string(),
    displayName: z.string().describe('Display name, or the username'),
    avatarUrl: z.string().nullable(),
  })
  .meta({ id: 'User' });

/** A server of the bot that the person manages. */
export const guildSummarySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    iconUrl: z.string().nullable(),
    memberCount: z.number().int(),
    isOwner: z.boolean(),
  })
  .meta({ id: 'GuildSummary' });

/** A role of a server. */
export const roleSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    color: z.string().describe('Hex color, `#000000` when the role has none'),
  })
  .meta({ id: 'Role' });

/** A server of the bot, with what the dashboard shows of it. */
export const guildDetailSchema = guildSummarySchema
  .extend({
    ownerId: z.string(),
    createdAt: z.iso.datetime(),
    channelCount: z.number().int(),
    roleCount: z.number().int(),
    you: z.object({
      roles: z.array(roleSchema),
      permissions: z
        .array(z.string())
        .describe('Names of Discord permissions, such as `ManageGuild`'),
    }),
    settings: z
      .record(z.string(), z.string())
      .describe('The settings the bot keeps for this server'),
  })
  .meta({ id: 'GuildDetail' });

/** An action of the moderators. */
export const modCaseSchema = z
  .object({
    id: z.number().int(),
    userId: z.string(),
    moderatorId: z.string(),
    action: z.string().describe('`warn`, `timeout`, `kick`, `ban`...'),
    reason: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'ModCase' });

/** How the bot is doing. */
export const statusSchema = z
  .object({
    tag: z
      .string()
      .nullable()
      .describe('Name of the bot, `null` while it is not connected'),
    uptimeSeconds: z.number().int(),
    pingMs: z
      .number()
      .int()
      .nullable()
      .describe('Latency with Discord, `null` while not known'),
    guildCount: z.number().int(),
  })
  .meta({ id: 'Status' });

/** Whether the API is alive. */
export const healthSchema = z
  .object({
    status: z.literal('ok'),
    discord: z.boolean().describe('Whether the bot is connected to Discord'),
  })
  .meta({ id: 'Health' });

/** What the id of a server looks like. */
export const guildIdSchema = z.string().regex(/^\d{15,25}$/);
