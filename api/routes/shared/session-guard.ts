import type { WebSession } from '../../../service/database/types/session-store.types';
import type { preHandlerHookHandler } from 'fastify';
import { ApiError } from '../../helper/http-error';
import { SESSION_COOKIE } from '../../helper/cookies';
import type { SessionService } from '../../business-logic/sessions';

declare module 'fastify' {
  interface FastifyRequest {
    /** Who is logged in. It is only there in the routes that use {@link sessionGuard}. */
    session: WebSession;
  }
}

/**
 * Builds the check that routes use to ask for a login.
 *
 * @param sessions - The logins of the website.
 * @returns A hook that leaves who is logged in at `request.session`, or fails with a 401
 *   (`ApiError`) when nobody is logged in.
 */
export const sessionGuard =
  (sessions: SessionService): preHandlerHookHandler =>
  (request, _reply, done) => {
    const token = request.cookies[SESSION_COOKIE];
    const session = token ? sessions.resolve(token) : undefined;

    if (!session) {
      done(
        new ApiError(
          401,
          'unauthorized',
          'Inicia sesión con Discord para continuar.',
        ),
      );
      return;
    }
    request.session = session;
    done();
  };
