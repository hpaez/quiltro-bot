import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { errorSchema, healthSchema, statusSchema } from './schemas';
import { sessionGuard } from './shared/session-guard';
import type { ApiDeps } from '../types/api.types';

/** `/health` (for whoever watches the API) and `/status` (for people who are logged in). */
export const statusRoutes: FastifyPluginCallbackZod<ApiDeps> = (
  app,
  deps,
  done,
) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['status'],
        summary: 'Whether the API is alive',
        response: { 200: healthSchema },
      },
    },
    () => ({ status: 'ok' as const, discord: deps.client.isReady() }),
  );

  app.get(
    '/status',
    {
      preHandler: sessionGuard(deps.sessions),
      schema: {
        tags: ['status'],
        summary: 'How the bot is doing',
        security: [{ session: [] }],
        response: { 200: statusSchema, 401: errorSchema },
      },
    },
    () => {
      const { client } = deps;
      const ping = client.ws.ping;

      return {
        tag: client.user?.tag ?? null,
        uptimeSeconds: Math.round(process.uptime()),
        pingMs: ping >= 0 ? Math.round(ping) : null,
        guildCount: client.guilds.cache.size,
      };
    },
  );

  done();
};
