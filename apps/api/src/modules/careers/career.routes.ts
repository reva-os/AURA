import type { PrismaClient } from '@aura/db';
import { courseCareerRecommendationsResponseSchema, errorResponseSchema } from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import { buildCareerRecommendations } from './career-catalog.js';

interface CareerRoutesOptions {
  database: PrismaClient;
}

export async function registerCareerRoutes(
  app: FastifyInstance,
  { database }: CareerRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/:courseId/career-recommendations',
    {
      schema: {
        params: z.object({ courseId: z.uuid() }),
        response: {
          200: courseCareerRecommendationsResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Careers'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;

      const course = await database.course.findFirst({
        include: {
          activeVersion: {
            include: {
              modules: {
                include: { lessons: true },
                orderBy: { orderIndex: 'asc' },
              },
              topics: { orderBy: { name: 'asc' } },
            },
          },
        },
        where: { deletedAt: null, id: request.params.courseId, ownerUserId: auth.sub },
      });

      if (!course) {
        return reply.code(404).send({
          error: { code: 'COURSE_NOT_FOUND', details: {}, message: 'Course was not found' },
        });
      }

      const activeVersion = course.activeVersion;
      return reply.send(
        buildCareerRecommendations({
          description: course.description,
          id: course.id,
          lessons:
            activeVersion?.modules.flatMap((module) =>
              module.lessons.map((lesson) => ({
                summary: lesson.summary,
                title: lesson.title,
              })),
            ) ?? [],
          level: course.level,
          modules:
            activeVersion?.modules.map((module) => ({
              summary: module.summary,
              title: module.title,
            })) ?? [],
          subject: course.subject,
          title: course.title,
          topics: activeVersion?.topics.map((topic) => topic.name) ?? [],
        }),
      );
    },
  );
}
