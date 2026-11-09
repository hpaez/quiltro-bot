import { getGuildConfig } from '../database';
import { UserError } from '../helper/errors';
import type { WelcomePlan, WelcomeSettings } from './types/community.types';

const CHANNEL_KEY = 'welcome.channel';
const MESSAGE_KEY = 'welcome.message';
const ROLE_KEY = 'welcome.role';

/** What is said to new members when the server wrote nothing else. */
export const DEFAULT_WELCOME_MESSAGE =
  '👋 ¡Bienvenido/a {user} a **{server}**! Ya somos {count} miembros.';
/** Longest welcome message a server can set. */
export const MAX_WELCOME_LENGTH = 500;

/**
 * @param guildId - The server.
 * @returns How it welcomes new members.
 */
export function getWelcomeSettings(guildId: string): WelcomeSettings {
  const saved = getGuildConfig().all(guildId);

  return {
    channelId: saved[CHANNEL_KEY],
    message: saved[MESSAGE_KEY] ?? DEFAULT_WELCOME_MESSAGE,
    roleId: saved[ROLE_KEY],
  };
}

/**
 * Changes how a server welcomes new members.
 *
 * @param guildId - The server.
 * @param changes - What to change; `null` goes back to nothing (or to the default message).
 * @returns The settings after the change.
 * @throws {UserError} When the message is too long.
 */
export function updateWelcomeSettings(
  guildId: string,
  changes: {
    channelId?: string | null;
    message?: string | null;
    roleId?: string | null;
  },
): WelcomeSettings {
  const message = changes.message?.trim();
  if (message && message.length > MAX_WELCOME_LENGTH) {
    throw new UserError(
      `✏️ El mensaje es muy largo: máximo ${MAX_WELCOME_LENGTH} caracteres.`,
    );
  }

  const store = getGuildConfig();
  const apply = (key: string, value: string | null | undefined): void => {
    if (value === null) store.remove(guildId, key);
    else if (value) store.set(guildId, key, value);
  };
  apply(CHANNEL_KEY, changes.channelId);
  apply(ROLE_KEY, changes.roleId);
  apply(MESSAGE_KEY, changes.message === null ? null : message);

  return getWelcomeSettings(guildId);
}

/**
 * Forgets everything about the welcome of a server.
 *
 * @param guildId - The server.
 */
export function clearWelcome(guildId: string): void {
  const store = getGuildConfig();
  for (const key of [CHANNEL_KEY, MESSAGE_KEY, ROLE_KEY]) {
    store.remove(guildId, key);
  }
}

/**
 * Fills the values of a welcome message.
 *
 * @param template - The text, with `{user}`, `{server}` and `{count}`.
 * @param values - What goes in each place.
 * @returns The message, ready to send.
 */
export const renderWelcome = (
  template: string,
  values: { user: string; server: string; count: number },
): string =>
  template
    .replaceAll('{user}', values.user)
    .replaceAll('{server}', values.server)
    .replaceAll('{count}', String(values.count));

/**
 * Decides what to do with a new member.
 *
 * @param guildId - The server they joined.
 * @param member - Who joined and how big the server is now.
 * @returns The message and the role to give, or `undefined` when the server wants neither.
 */
export function planWelcome(
  guildId: string,
  member: { userId: string; serverName: string; memberCount: number },
): WelcomePlan | undefined {
  const settings = getWelcomeSettings(guildId);
  if (!settings.channelId && !settings.roleId) return undefined;

  return {
    channelId: settings.channelId,
    roleId: settings.roleId,
    text: settings.channelId
      ? renderWelcome(settings.message, {
          user: `<@${member.userId}>`,
          server: member.serverName,
          count: member.memberCount,
        })
      : undefined,
  };
}
