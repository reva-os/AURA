import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@aura/db';
import {
  errorResponseSchema,
  generationStatusResponseSchema,
  lessonProgressInputSchema,
  lessonProgressResponseSchema,
  lessonResponseSchema,
} from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import type { GenerationQueue } from '../courses/course.routes.js';
import {
  defaultUsageLimits,
  enforceGenerationLimit,
  type UsageLimits,
} from '../../common/usage-limits.js';

interface LessonRoutesOptions {
  database: PrismaClient;
  generationQueue?: GenerationQueue;
  usageLimits?: UsageLimits;
}

const paramsSchema = z.object({ lessonId: z.uuid() });

const progressPayload = (progress: {
  completedAt: Date | null;
  lessonId: string;
  startedAt: Date | null;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  timeSpentSeconds: number;
}) => ({
  progress: {
    completedAt: progress.completedAt?.toISOString() ?? null,
    lessonId: progress.lessonId,
    startedAt: progress.startedAt?.toISOString() ?? null,
    status: progress.status,
    timeSpentSeconds: progress.timeSpentSeconds,
  },
});

export async function registerLessonRoutes(
  app: FastifyInstance,
  { database, generationQueue, usageLimits = defaultUsageLimits }: LessonRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/:lessonId',
    {
      schema: {
        params: paramsSchema,
        response: { 200: lessonResponseSchema, 401: errorResponseSchema, 404: errorResponseSchema },
        tags: ['Lessons'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const lesson = await database.lesson.findFirst({
        include: {
          contents: { orderBy: { version: 'desc' }, take: 1 },
          module: { include: { courseVersion: { include: { course: true } } } },
          progress: { where: { learnerId: auth.sub } },
        },
        where: { id: request.params.lessonId },
      });
      if (!lesson || lesson.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'LESSON_NOT_FOUND', details: {}, message: 'Lesson was not found' },
        });
      }
      const content = lesson.contents[0];
      const progress = lesson.progress[0];
      return reply.send({
        lesson: {
          courseId: lesson.module.courseVersion.course.id,
          content: content
            ? { content: content.contentJson, id: content.id, version: content.version }
            : null,
          difficulty: lesson.difficulty,
          estimatedMinutes: lesson.estimatedMinutes,
          id: lesson.id,
          progress: progress
            ? {
                completedAt: progress.completedAt?.toISOString() ?? null,
                startedAt: progress.startedAt?.toISOString() ?? null,
                status: progress.status,
                timeSpentSeconds: progress.timeSpentSeconds,
              }
            : null,
          status: lesson.status,
          summary: lesson.summary,
          title: lesson.title,
        },
      });
    },
  );

  routes.post(
    '/:lessonId/generate',
    {
      schema: {
        params: paramsSchema,
        response: {
          202: generationStatusResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          503: errorResponseSchema,
        },
        tags: ['Lessons'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      if (
        !(await enforceGenerationLimit(
          database,
          reply,
          auth.sub,
          ['LESSON_GENERATE', 'QUIZ_GENERATE'],
          usageLimits.contentGenerationsPerDay,
        ))
      )
        return;
      if (!generationQueue) {
        return reply.code(503).send({
          error: {
            code: 'GENERATION_QUEUE_UNAVAILABLE',
            details: {},
            message: 'Lesson generation is temporarily unavailable',
          },
        });
      }
      const lesson = await database.lesson.findFirst({
        include: { module: { include: { courseVersion: { include: { course: true } } } } },
        where: { id: request.params.lessonId },
      });
      if (!lesson || lesson.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'LESSON_NOT_FOUND', details: {}, message: 'Lesson was not found' },
        });
      }
      const job = await database.aIGenerationJob.create({
        data: {
          courseId: lesson.module.courseVersion.course.id,
          idempotencyKey: `lesson:${lesson.id}:${randomUUID()}`,
          inputJson: { reason: 'learner_request' },
          lessonId: lesson.id,
          type: 'LESSON_GENERATE',
          userId: auth.sub,
        },
      });
      await database.lesson.update({ data: { status: 'GENERATING' }, where: { id: lesson.id } });
      await generationQueue.add('lesson.generate', { jobId: job.id });
      return reply.code(202).send({
        job: {
          attempts: job.attempts,
          completedAt: null,
          createdAt: job.createdAt.toISOString(),
          error: null,
          id: job.id,
          status: job.status,
          type: job.type,
        },
      });
    },
  );

  routes.patch(
    '/:lessonId/progress',
    {
      schema: {
        body: lessonProgressInputSchema,
        params: paramsSchema,
        response: {
          200: lessonProgressResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Lessons'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const lesson = await database.lesson.findFirst({
        include: { module: { include: { courseVersion: { include: { course: true } } } } },
        where: { id: request.params.lessonId },
      });
      if (!lesson || lesson.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'LESSON_NOT_FOUND', details: {}, message: 'Lesson was not found' },
        });
      }
      const now = new Date();
      const progress = await database.lessonProgress.upsert({
        create: {
          completedAt: request.body.status === 'COMPLETED' ? now : undefined,
          learnerId: auth.sub,
          lessonId: lesson.id,
          startedAt: request.body.status === 'NOT_STARTED' ? undefined : now,
          status: request.body.status,
          timeSpentSeconds: request.body.timeSpentSeconds ?? 0,
        },
        update: {
          completedAt: request.body.status === 'COMPLETED' ? now : undefined,
          startedAt: request.body.status === 'NOT_STARTED' ? undefined : now,
          status: request.body.status,
          timeSpentSeconds: request.body.timeSpentSeconds,
        },
        where: { learnerId_lessonId: { learnerId: auth.sub, lessonId: lesson.id } },
      });
      await database.learningEvent.create({
        data: {
          entityId: lesson.id,
          entityType: 'lesson',
          eventType: `lesson_${request.body.status.toLowerCase()}`,
          learnerId: auth.sub,
          metadataJson: { timeSpentSeconds: progress.timeSpentSeconds },
        },
      });
      return reply.send(progressPayload(progress));
    },
  );
}
