import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { accessOf } from '../business-logic/dashboard-access';
import type { GuildAccess } from '../business-logic/types/dashboard-access.types';
import { ApiError } from '../helper/http-error';
import { presentCase, presentGuildDetail } from './presenters';
import {
  errorSchema,
  guildDetailSchema,
  guildIdSchema,
  modCaseSchema,
} from './schemas';
import { sessionGuard } from './shared/session-guard';
import type { ApiDeps } from '../types/api.types';

const DEFAULT_CASES = 25;
const MAX_CASES = 100;

/** The pages of one server. */
export const guildRoutes: FastifyPluginCallbackZod<ApiDeps> = (
  app,
  deps,
  done,
) => {
  const protect = sessionGuard(deps.sessions);

  /**
   * Checks, with Discord, that the person manages the server.
   *
   * @param userId - Discord id of the person.
   * @param guildId - Id of the server.
   * @returns The server and the person's place in it.
   * @throws {ApiError} 404 when the bot is not in the server or the person is not a member,
   *   and 403 when they are a member but do not manage it.
   */
  const requireManager = async (
    userId: string,
    guildId: string,
  ): Promise<GuildAccess> => {
    const access = await accessOf(deps.client, guildId, userId);

    if (!access) {
      throw new ApiError(404, 'guild_not_found', 'No encuentro ese servidor.');
    }
    if (!access.canManage) {
      throw new ApiError(
        403,
        'forbidden',
        'Necesitas el permiso «Administrar servidor» para ver esto.',
      );
    }
    return access;
  };

  app.get(
    '/guilds/:guildId',
    {
      preHandler: protect,
      schema: {
        tags: ['guilds'],
        summary: 'A server of the bot, with its settings',
        security: [{ session: [] }],
        params: z.object({ guildId: guildIdSchema }),
        response: {
          200: guildDetailSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async request => {
      const access = await requireManager(
        request.session.userId,
        request.params.guildId,
      );
      return presentGuildDetail(access, deps.guildConfig.all(access.guild.id));
    },
  );

  app.get(
    '/guilds/:guildId/cases',
    {
      preHandler: protect,
      schema: {
        tags: ['guilds'],
        summary: 'The latest moderation cases of a server, newest first',
        security: [{ session: [] }],
        params: z.object({ guildId: guildIdSchema }),
        querystring: z.object({
          limit: z.coerce
            .number()
            .int()
            .min(1)
            .max(MAX_CASES)
            .default(DEFAULT_CASES),
        }),
        response: {
          200: z.array(modCaseSchema),
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async request => {
      const { guildId } = request.params;
      await requireManager(request.session.userId, guildId);
      return deps.moderation
        .recentCases(guildId, request.query.limit)
        .map(presentCase);
    },
  );

  done();
};
