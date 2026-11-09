import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyReply } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  buildAuthorizeUrl,
  exchangeCode,
  fetchIdentity,
  revokeToken,
} from '../integrations/discord-oauth';
import {
  OAUTH_COOKIE,
  OAUTH_COOKIE_MAX_AGE_S,
  OAUTH_COOKIE_PATH,
  SESSION_COOKIE,
  cookieOptions,
} from '../helper/cookies';
import { SESSION_TTL_MS } from '../business-logic/sessions';
import type { ApiDeps } from '../types/api.types';

/** Where someone lands after the login when nothing else was asked. */
export const DEFAULT_RETURN_PATH = '/dashboard';
const MAX_RETURN_PATH = 200;
const STATE_BYTES = 16;

/**
 * Decides where the website sends someone after the login. Only paths of the website are
 * accepted, so the login cannot be used to send people to another site.
 *
 * @param value - What the website asked for (`returnTo`).
 * @returns That path when it is safe, or {@link DEFAULT_RETURN_PATH}.
 */
export function safeReturnPath(value: string | undefined): string {
  if (
    !value ||
    value.length > MAX_RETURN_PATH ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return DEFAULT_RETURN_PATH;
  }

  // Control characters (a line break in a header, for instance) have no place in a path.
  // eslint-disable-next-line no-control-regex
  return /[\u0000-\u001f\u007f]/.test(value) ? DEFAULT_RETURN_PATH : value;
}

/**
 * Packs what the callback must remember into the value of the cookie.
 *
 * @param state - The random value sent to Discord.
 * @param returnPath - Where to send the person at the end.
 * @returns The value of the cookie.
 */
const packOauthCookie = (state: string, returnPath: string): string =>
  `${state}.${Buffer.from(returnPath).toString('base64url')}`;

/**
 * @param value - The value of the cookie, if it came.
 * @returns The state and the path, or `undefined` when the cookie is missing or broken.
 */
function unpackOauthCookie(
  value: string | undefined,
): { state: string; returnPath: string } | undefined {
  const [state, encoded, ...rest] = value?.split('.') ?? [];
  if (!state || !encoded || rest.length > 0) return undefined;

  return {
    state,
    returnPath: safeReturnPath(Buffer.from(encoded, 'base64url').toString()),
  };
}

/**
 * @param a - A text.
 * @param b - Another text.
 * @returns Whether they are the same, in a time that does not depend on how much they match.
 */
const sameText = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/** The login with Discord: `/auth/login`, `/auth/callback` and `/auth/logout`. */
export const authRoutes: FastifyPluginCallbackZod<ApiDeps> = (
  app,
  deps,
  done,
) => {
  const { settings, sessions } = deps;

  /**
   * Sends the person back to the website with the name of what went wrong.
   *
   * @param reply - The answer being built.
   * @param code - What went wrong (`access_denied`, `invalid_state`, `login_failed`).
   * @returns The redirect.
   */
  const fail = (reply: FastifyReply, code: string): FastifyReply => {
    void reply.clearCookie(OAUTH_COOKIE, { path: OAUTH_COOKIE_PATH });
    return reply.redirect(
      `${settings.webOrigin}${DEFAULT_RETURN_PATH}?error=${code}`,
    );
  };

  app.get(
    '/auth/login',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['auth'],
        summary: 'Start the login with Discord (redirects to Discord)',
        querystring: z.object({
          returnTo: z
            .string()
            .optional()
            .describe(
              'Path of the website to go back to, such as `/dashboard`',
            ),
        }),
      },
    },
    (request, reply) => {
      const state = randomBytes(STATE_BYTES).toString('base64url');
      const returnPath = safeReturnPath(request.query.returnTo);

      void reply.setCookie(
        OAUTH_COOKIE,
        packOauthCookie(state, returnPath),
        cookieOptions(settings, OAUTH_COOKIE_PATH, OAUTH_COOKIE_MAX_AGE_S),
      );
      return reply.redirect(buildAuthorizeUrl(settings.oauth, state));
    },
  );

  app.get(
    '/auth/callback',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['auth'],
        summary:
          'Where Discord sends people after the login (redirects to the website)',
        querystring: z.object({
          code: z.string().optional(),
          state: z.string().optional(),
          error: z.string().optional(),
        }),
      },
    },
    async (request, reply) => {
      const { code, state, error } = request.query;
      const remembered = unpackOauthCookie(request.cookies[OAUTH_COOKIE]);

      if (error) return fail(reply, 'access_denied');
      if (
        !code ||
        !state ||
        !remembered ||
        !sameText(state, remembered.state)
      ) {
        return fail(reply, 'invalid_state');
      }

      let accessToken: string;
      try {
        accessToken = await exchangeCode(settings.oauth, code);
      } catch {
        return fail(reply, 'login_failed');
      }

      try {
        const identity = await fetchIdentity(accessToken);
        const { token } = sessions.start(identity);

        void reply.clearCookie(OAUTH_COOKIE, { path: OAUTH_COOKIE_PATH });
        void reply.setCookie(
          SESSION_COOKIE,
          token,
          cookieOptions(settings, '/', SESSION_TTL_MS / 1000),
        );
        return reply.redirect(`${settings.webOrigin}${remembered.returnPath}`);
      } catch {
        return fail(reply, 'login_failed');
      } finally {
        // Nobody's token is kept: what the person can do is read through the bot.
        void revokeToken(settings.oauth, accessToken);
      }
    },
  );

  app.post(
    '/auth/logout',
    {
      schema: {
        tags: ['auth'],
        summary: 'Log out',
        response: { 204: z.null().describe('Logged out') },
      },
    },
    async (request, reply) => {
      const token = request.cookies[SESSION_COOKIE];
      if (token) sessions.end(token);

      void reply.clearCookie(SESSION_COOKIE, { path: '/' });
      return reply.status(204).send(null);
    },
  );

  done();
};
