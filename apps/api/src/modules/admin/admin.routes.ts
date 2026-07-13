import { randomUUID } from 'node:crypto';
import { Prisma } from '@aura/db';
import type { PrismaClient } from '@aura/db';
import {
  adminJobsResponseSchema,
  adminContentResponseSchema,
  adminOverviewResponseSchema,
  adminPromptListResponseSchema,
  adminTelemetryResponseSchema,
  errorResponseSchema,
  generationStatusResponseSchema,
  messageResponseSchema,
} from '@aura/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import type { GenerationQueue } from '../courses/course.routes.js';

interface AdminRoutesOptions {
  database: PrismaClient;
  generationQueue?: GenerationQueue;
}

async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const auth = await requireAccessToken(request, reply);
  if (!auth) return null;
  if (auth.role !== 'ADMIN') {
    await reply.code(403).send({
      error: { code: 'FORBIDDEN', details: {}, message: 'Administrator access is required' },
    });
    return null;
  }
  return auth;
}

const jobPayload = (job: {
  attempts: number;
  completedAt: Date | null;
  createdAt: Date;
  error: string | null;
  id: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  type:
    | 'COURSE_GENERATE'
    | 'LESSON_GENERATE'
    | 'QUIZ_GENERATE'
    | 'EMBEDDING_CREATE'
    | 'AI_VALIDATION_REPAIR'
    | 'ANALYTICS_ROLLUP';
}) => ({
  attempts: job.attempts,
  completedAt: job.completedAt?.toISOString() ?? null,
  createdAt: job.createdAt.toISOString(),
  error: job.error,
  id: job.id,
  status: job.status,
  type: job.type,
});

export async function registerAdminRoutes(
  app: FastifyInstance,
  { database, generationQueue }: AdminRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/analytics/overview',
    {
      schema: {
        response: {
          200: adminOverviewResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const [users, courses, lessons, quizAttempts, calls, failedJobs, completedJobs] =
        await Promise.all([
          database.user.count(),
          database.course.count({ where: { deletedAt: null } }),
          database.lesson.count(),
          database.quizAttempt.count({ where: { submittedAt: { not: null } } }),
          database.lLMCall.aggregate({
            _avg: { latencyMs: true },
            _count: { id: true },
            _sum: { inputTokens: true, outputTokens: true },
          }),
          database.aIGenerationJob.count({ where: { status: 'FAILED' } }),
          database.aIGenerationJob.count({ where: { status: 'SUCCEEDED' } }),
        ]);
      const decidedJobs = failedJobs + completedJobs;
      return reply.send({
        ai: {
          averageLatencyMs: Math.round(calls._avg.latencyMs ?? 0),
          calls: calls._count.id,
          estimatedCost: Number(
            (await database.lLMCall.aggregate({ _sum: { costEstimate: true } }))._sum
              .costEstimate ?? 0,
          ),
          failedJobs,
          generationSuccessRate: decidedJobs
            ? Math.round((completedJobs / decidedJobs) * 10_000) / 100
            : 0,
          inputTokens: calls._sum.inputTokens ?? 0,
          outputTokens: calls._sum.outputTokens ?? 0,
        },
        content: { courses, lessons, quizAttempts },
        users,
      });
    },
  );

  routes.get(
    '/ai/jobs',
    {
      schema: {
        response: {
          200: adminJobsResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const jobs = await database.aIGenerationJob.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return reply.send({ jobs: jobs.map(jobPayload) });
    },
  );

  routes.get(
    '/ai/telemetry',
    {
      schema: {
        querystring: z.object({
          feature: z.string().max(80).optional(),
          provider: z.string().max(80).optional(),
        }),
        response: {
          200: adminTelemetryResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const calls = await database.lLMCall.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        where: { feature: request.query.feature, provider: request.query.provider },
      });
      return reply.send({
        calls: calls.map((call) => ({
          createdAt: call.createdAt.toISOString(),
          estimatedCost: call.costEstimate === null ? null : Number(call.costEstimate),
          feature: call.feature,
          id: call.id,
          inputTokens: call.inputTokens,
          latencyMs: call.latencyMs,
          model: call.model,
          outputTokens: call.outputTokens,
          provider: call.provider,
          status: call.status,
        })),
      });
    },
  );

  routes.get(
    '/content',
    {
      schema: {
        response: {
          200: adminContentResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const [users, courses] = await Promise.all([
        database.user.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        database.course.findMany({
          include: { owner: { select: { email: true } } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
      ]);
      return reply.send({
        courses: courses.map((course) => ({
          createdAt: course.createdAt.toISOString(),
          id: course.id,
          ownerEmail: course.owner.email,
          status: course.status,
          title: course.title,
        })),
        users: users.map((user) => ({
          createdAt: user.createdAt.toISOString(),
          email: user.email,
          id: user.id,
          role: user.role,
        })),
      });
    },
  );

  routes.get(
    '/prompts',
    {
      schema: {
        response: {
          200: adminPromptListResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const prompts = await database.promptTemplate.findMany({
        orderBy: [{ key: 'asc' }, { version: 'desc' }],
      });
      return reply.send({
        prompts: prompts.map((prompt) => ({
          createdAt: prompt.createdAt.toISOString(),
          id: prompt.id,
          isActive: prompt.isActive,
          key: prompt.key,
          outputSchemaKey: prompt.outputSchemaKey,
          version: prompt.version,
        })),
      });
    },
  );

  routes.post(
    '/ai/jobs/:jobId/retry',
    {
      schema: {
        params: z.object({ jobId: z.uuid() }),
        response: {
          202: generationStatusResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
          503: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      if (!generationQueue) {
        return reply.code(503).send({
          error: {
            code: 'GENERATION_QUEUE_UNAVAILABLE',
            details: {},
            message: 'Generation queue is unavailable',
          },
        });
      }
      const previous = await database.aIGenerationJob.findFirst({
        where: { id: request.params.jobId, status: 'FAILED' },
      });
      if (!previous) {
        return reply.code(404).send({
          error: { code: 'FAILED_JOB_NOT_FOUND', details: {}, message: 'Failed job was not found' },
        });
      }
      const retry = await database.aIGenerationJob.create({
        data: {
          courseId: previous.courseId,
          idempotencyKey: `retry:${previous.id}:${randomUUID()}`,
          inputJson:
            previous.inputJson === null
              ? Prisma.JsonNull
              : (previous.inputJson as Prisma.InputJsonValue),
          lessonId: previous.lessonId,
          type: previous.type,
          userId: previous.userId,
        },
      });
      const queueNames = {
        COURSE_GENERATE: 'course.generate',
        LESSON_GENERATE: 'lesson.generate',
        QUIZ_GENERATE: 'quiz.generate',
        EMBEDDING_CREATE: 'embedding.create',
        AI_VALIDATION_REPAIR: 'ai.validation.repair',
        ANALYTICS_ROLLUP: 'analytics.rollup',
      } as const;
      await generationQueue.add(queueNames[retry.type], { jobId: retry.id });
      return reply.code(202).send({ job: jobPayload(retry) });
    },
  );

  routes.post(
    '/prompts/:promptId/activate',
    {
      schema: {
        params: z.object({ promptId: z.uuid() }),
        response: {
          200: messageResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Admin'],
      },
    },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;
      const prompt = await database.promptTemplate.findUnique({
        where: { id: request.params.promptId },
      });
      if (!prompt) {
        return reply.code(404).send({
          error: {
            code: 'PROMPT_NOT_FOUND',
            details: {},
            message: 'Prompt template was not found',
          },
        });
      }
      await database.$transaction([
        database.promptTemplate.updateMany({
          data: { isActive: false },
          where: { key: prompt.key },
        }),
        database.promptTemplate.update({ data: { isActive: true }, where: { id: prompt.id } }),
      ]);
      return reply.send({ message: `Activated ${prompt.key} version ${prompt.version}` });
    },
  );
}
