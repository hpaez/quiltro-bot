import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { manageableGuilds } from '../business-logic/dashboard-access';
import { presentGuild, presentUser } from './presenters';
import { errorSchema, guildSummarySchema, userSchema } from './schemas';
import { sessionGuard } from './shared/session-guard';
import type { ApiDeps } from '../types/api.types';

/** Who is logged in and which servers they can manage. */
export const meRoutes: FastifyPluginCallbackZod<ApiDeps> = (
  app,
  deps,
  done,
) => {
  const protect = sessionGuard(deps.sessions);

  app.get(
    '/me',
    {
      preHandler: protect,
      schema: {
        tags: ['me'],
        summary: 'The person who is logged in',
        security: [{ session: [] }],
        response: { 200: userSchema, 401: errorSchema },
      },
    },
    request => presentUser(request.session),
  );

  app.get(
    '/guilds',
    {
      preHandler: protect,
      schema: {
        tags: ['me'],
        summary: 'The servers of the bot that the person can manage',
        description:
          'Read from Discord each time, so a role that was just taken away stops working at once.',
        security: [{ session: [] }],
        response: { 200: z.array(guildSummarySchema), 401: errorSchema },
      },
    },
    async request => {
      const access = await manageableGuilds(
        deps.client,
        request.session.userId,
      );
      return access.map(presentGuild);
    },
  );

  done();
};
