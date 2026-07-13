import type { PrismaClient } from '@aura/db';
import { errorResponseSchema, generationStatusResponseSchema } from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';

export async function registerJobRoutes(
  app: FastifyInstance,
  { database }: { database: PrismaClient },
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();
  routes.get(
    '/:jobId',
    {
      schema: {
        params: z.object({ jobId: z.uuid() }),
        response: {
          200: generationStatusResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Jobs'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const job = await database.aIGenerationJob.findFirst({
        where: { id: request.params.jobId, userId: auth.sub },
      });
      if (!job)
        return reply.code(404).send({
          error: { code: 'JOB_NOT_FOUND', details: {}, message: 'Generation job was not found' },
        });
      return reply.send({
        job: {
          attempts: job.attempts,
          completedAt: job.completedAt?.toISOString() ?? null,
          createdAt: job.createdAt.toISOString(),
          error: job.error,
          id: job.id,
          outputRefId: job.outputRefId,
          status: job.status,
          type: job.type,
        },
      });
    },
  );
}
