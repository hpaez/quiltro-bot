import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import type { Client } from 'discord.js';
import Fastify from 'fastify';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import {
  getGuildConfig,
  getModerationStore,
  getSessionStore,
} from '../service/database';
import { config } from '../service/helper/config';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../service/helper/errors';
import { logger } from '../service/helper/logger';
import { ApiError } from './helper/http-error';
import { authRoutes } from './routes/auth';
import { guildRoutes } from './routes/guilds';
import { meRoutes } from './routes/me';
import { statusRoutes } from './routes/status';
import { createSessionService } from './business-logic/sessions';
import type { ApiDeps, ApiSettings } from './types/api.types';

/** Methods that only read: everything else must come from the website. */
const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Requests each address can make per minute. */
const RATE_LIMIT_PER_MINUTE = 120;

/**
 * Cloudflare puts the address of the visitor in `CF-Connecting-IP` and overwrites whatever the
 * visitor sent. The API is only reachable through the Cloudflare tunnel, so it can be trusted.
 *
 * @param request - The request.
 * @returns The address of whoever made it.
 */
export const clientIp = (request: FastifyRequest): string => {
  const forwarded = request.headers['cf-connecting-ip'];
  return typeof forwarded === 'string' ? forwarded : request.ip;
};

/**
 * @returns The settings of the API, or `undefined` when the owner did not set them
 *   (the configuration already guarantees that they come all together).
 */
export function apiSettings(): ApiSettings | undefined {
  const { DISCORD_CLIENT_SECRET, API_PUBLIC_URL, WEB_ORIGIN } = config;
  if (!DISCORD_CLIENT_SECRET || !API_PUBLIC_URL || !WEB_ORIGIN)
    return undefined;

  return {
    oauth: {
      clientId: config.DISCORD_CLIENT_ID,
      clientSecret: DISCORD_CLIENT_SECRET,
      redirectUri: `${API_PUBLIC_URL}/auth/callback`,
    },
    publicUrl: API_PUBLIC_URL,
    webOrigin: WEB_ORIGIN,
  };
}

/**
 * Builds the web API (it does not listen yet).
 *
 * @param deps - What the routes need.
 * @returns The server.
 */
export async function buildApi(deps: ApiDeps): Promise<FastifyInstance> {
  const { settings } = deps;
  const app = Fastify({ logger: false });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Jarvis API',
        description:
          'The API of the Jarvis Discord bot. The website logs people in with Discord (`/auth/login`) and then calls it with the cookie that comes back.',
        version: '1.0.0',
      },
      servers: [{ url: settings.publicUrl }],
      components: {
        securitySchemes: {
          session: { type: 'apiKey', in: 'cookie', name: 'jarvis_session' },
        },
      },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(helmet, {
    // The website and the API are of the same site and the website reads the answers.
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
  await app.register(cors, {
    origin: [settings.webOrigin],
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    max: RATE_LIMIT_PER_MINUTE,
    timeWindow: '1 minute',
    keyGenerator: clientIp,
  });

  // Filled in by `sessionGuard` in the routes that need a login.
  app.decorateRequest('session');

  // Anything that changes something must come from the website (the cookie alone is not proof).
  app.addHook('onRequest', (request, _reply, done) => {
    if (
      !SAFE_METHODS.has(request.method) &&
      request.headers.origin !== settings.webOrigin
    ) {
      done(new ApiError(403, 'bad_origin', 'Origen no permitido.'));
      return;
    }
    done();
  });

  app.addHook('onSend', (_request, reply, payload, done) => {
    void reply.header('cache-control', 'no-store');
    done(null, payload);
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: 'not_found', message: 'No existe.' }),
  );

  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ApiError) {
      return reply
        .status(error.status)
        .send({ error: error.code, message: error.message });
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.status(400).send({
        error: 'bad_request',
        message: 'Los datos enviados no son válidos.',
      });
    }
    if (error instanceof UserError) {
      const status =
        error instanceof NotFoundError
          ? 404
          : error instanceof UpstreamError
            ? 502
            : 400;
      return reply
        .status(status)
        .send({ error: 'failed', message: error.message });
    }

    // Errors of Fastify itself (too many requests, broken JSON...) carry their own 4xx status.
    const status =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number(error.statusCode)
        : 500;
    if (status >= 400 && status < 500) {
      return reply.status(status).send({
        error: status === 429 ? 'rate_limited' : 'bad_request',
        message:
          status === 429
            ? 'Demasiadas solicitudes. Espera un momento.'
            : 'La solicitud no es válida.',
      });
    }

    logger.error('API request failed', error);
    return reply
      .status(500)
      .send({ error: 'internal', message: 'Algo salió mal de mi lado.' });
  });

  await app.register(statusRoutes, deps);
  await app.register(authRoutes, deps);
  await app.register(meRoutes, deps);
  await app.register(guildRoutes, deps);

  app.get('/openapi.json', { schema: { hide: true } }, () => app.swagger());

  return app;
}

/**
 * Starts the web API, if the owner set `DISCORD_CLIENT_SECRET`, `API_PUBLIC_URL` and `WEB_ORIGIN`.
 * It never throws: the bot works the same without the API.
 *
 * @param client - The Discord client.
 * @returns The server once it listens, or `undefined` when it is off or could not start.
 */
export async function startApi(
  client: Client,
): Promise<FastifyInstance | undefined> {
  const settings = apiSettings();
  if (!settings) return undefined;

  try {
    const app = await buildApi({
      client,
      settings,
      sessions: createSessionService(getSessionStore()),
      guildConfig: getGuildConfig(),
      moderation: getModerationStore(),
    });
    await app.listen({ host: config.API_HOST, port: config.API_PORT });

    logger.info(
      `API on http://${config.API_HOST}:${config.API_PORT} (${settings.publicUrl})`,
    );
    return app;
  } catch (error) {
    logger.error('The API could not start', error);
    return undefined;
  }
}
