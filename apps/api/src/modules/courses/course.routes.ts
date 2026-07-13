import { randomUUID } from 'node:crypto';
import { classifyInputPolicy, courseOutlineSchema } from '@aura/ai';
import type { AIGenerationJob, Course, PrismaClient } from '@aura/db';
import {
  courseDetailResponseSchema,
  courseListResponseSchema,
  courseVersionListResponseSchema,
  errorResponseSchema,
  generateCourseRequestSchema,
  generateCourseResponseSchema,
  generationStatusResponseSchema,
  messageResponseSchema,
} from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import {
  defaultUsageLimits,
  enforceGenerationLimit,
  type UsageLimits,
} from '../../common/usage-limits.js';

export interface GenerationQueue {
  add(name: string, data: { jobId: string }): Promise<unknown>;
}

interface CourseRoutesOptions {
  database: PrismaClient;
  generationQueue: GenerationQueue;
  usageLimits?: UsageLimits;
}

const courseSummary = (course: Course) => ({
  createdAt: course.createdAt.toISOString(),
  description: course.description,
  id: course.id,
  level: course.level,
  status: course.status,
  subject: course.subject,
  title: course.title,
  updatedAt: course.updatedAt.toISOString(),
});

const generationJob = (job: AIGenerationJob) => ({
  attempts: job.attempts,
  completedAt: job.completedAt?.toISOString() ?? null,
  createdAt: job.createdAt.toISOString(),
  error: job.error,
  id: job.id,
  status: job.status,
  type: job.type,
});

export async function registerCourseRoutes(
  app: FastifyInstance,
  { database, generationQueue, usageLimits = defaultUsageLimits }: CourseRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/generate',
    {
      schema: {
        body: generateCourseRequestSchema,
        response: {
          202: generateCourseResponseSchema,
          401: errorResponseSchema,
          422: errorResponseSchema,
          503: errorResponseSchema,
        },
        tags: ['Courses'],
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
          ['COURSE_GENERATE'],
          usageLimits.courseGenerationsPerDay,
        ))
      )
        return;
      const profile = await database.learnerProfile.findUnique({ where: { userId: auth.sub } });
      if (!profile?.onboardingComplete) {
        return reply.code(422).send({
          error: {
            code: 'ONBOARDING_REQUIRED',
            details: {},
            message: 'Complete your learner profile before generating a course',
          },
        });
      }

      const policy = classifyInputPolicy(request.body.goal);
      if (!policy.allowed) {
        return reply.code(422).send({
          error: {
            code: 'CONTENT_POLICY_BLOCKED',
            details: { category: policy.category },
            message: policy.learnerMessage,
          },
        });
      }

      const idempotencyKey = `course:${auth.sub}:${randomUUID()}`;
      const result = await database.$transaction(async (transaction) => {
        const course = await transaction.course.create({
          data: {
            description: policy.notice
              ? `${policy.notice} A learning path for: ${request.body.goal}`
              : `A personalized learning path for: ${request.body.goal}`,
            level: request.body.targetLevel,
            ownerUserId: auth.sub,
            subject: request.body.goal.slice(0, 120),
            title: request.body.goal.slice(0, 200),
          },
        });
        const job = await transaction.aIGenerationJob.create({
          data: {
            courseId: course.id,
            idempotencyKey,
            inputJson: request.body,
            type: 'COURSE_GENERATE',
            userId: auth.sub,
          },
        });
        return { course, job };
      });

      try {
        await generationQueue.add('course.generate', { jobId: result.job.id });
      } catch (error) {
        await database.$transaction([
          database.course.update({ data: { status: 'FAILED' }, where: { id: result.course.id } }),
          database.aIGenerationJob.update({
            data: {
              completedAt: new Date(),
              error: error instanceof Error ? error.message : 'Queue unavailable',
              status: 'FAILED',
            },
            where: { id: result.job.id },
          }),
        ]);
        return reply.code(503).send({
          error: {
            code: 'GENERATION_QUEUE_UNAVAILABLE',
            details: {},
            message: 'Course generation is temporarily unavailable. Try again shortly.',
          },
        });
      }

      return reply.code(202).send({
        course: courseSummary(result.course),
        job: generationJob(result.job),
      });
    },
  );

  routes.get(
    '/',
    {
      schema: {
        response: { 200: courseListResponseSchema, 401: errorResponseSchema },
        tags: ['Courses'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const courses = await database.course.findMany({
        orderBy: { updatedAt: 'desc' },
        where: { deletedAt: null, ownerUserId: auth.sub },
      });
      return reply.send({ courses: courses.map(courseSummary) });
    },
  );

  routes.get(
    '/:courseId',
    {
      schema: {
        params: generateCourseRequestSchema
          .pick({})
          .extend({ courseId: generateCourseResponseSchema.shape.course.shape.id }),
        response: {
          200: courseDetailResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Courses'],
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
                include: { lessons: { orderBy: { orderIndex: 'asc' } } },
                orderBy: { orderIndex: 'asc' },
              },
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
      return reply.send({
        course: {
          ...courseSummary(course),
          activeVersion: course.activeVersion
            ? {
                id: course.activeVersion.id,
                modules: course.activeVersion.modules.map((module) => ({
                  id: module.id,
                  lessons: module.lessons.map((lesson) => ({
                    difficulty: lesson.difficulty,
                    estimatedMinutes: lesson.estimatedMinutes,
                    id: lesson.id,
                    orderIndex: lesson.orderIndex,
                    status: lesson.status,
                    summary: lesson.summary,
                    title: lesson.title,
                  })),
                  orderIndex: module.orderIndex,
                  summary: module.summary,
                  title: module.title,
                })),
                version: course.activeVersion.version,
              }
            : null,
        },
      });
    },
  );

  routes.get(
    '/:courseId/status',
    {
      schema: {
        params: generateCourseRequestSchema
          .pick({})
          .extend({ courseId: generateCourseResponseSchema.shape.course.shape.id }),
        response: {
          200: generationStatusResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Courses'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const job = await database.aIGenerationJob.findFirst({
        orderBy: { createdAt: 'desc' },
        where: { courseId: request.params.courseId, userId: auth.sub },
      });
      if (!job) {
        return reply.code(404).send({
          error: { code: 'JOB_NOT_FOUND', details: {}, message: 'Generation job was not found' },
        });
      }
      return reply.send({ job: generationJob(job) });
    },
  );

  routes.post(
    '/:courseId/regenerate',
    {
      schema: {
        body: generateCourseRequestSchema,
        params: z.object({ courseId: z.uuid() }),
        response: {
          202: generationStatusResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          422: errorResponseSchema,
        },
        tags: ['Courses'],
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
          ['COURSE_GENERATE'],
          usageLimits.courseGenerationsPerDay,
        ))
      )
        return;
      const course = await database.course.findFirst({
        where: {
          activeVersionId: { not: null },
          deletedAt: null,
          id: request.params.courseId,
          ownerUserId: auth.sub,
        },
      });
      if (!course) {
        return reply.code(404).send({
          error: { code: 'COURSE_NOT_FOUND', details: {}, message: 'Course was not found' },
        });
      }
      const policy = classifyInputPolicy(request.body.goal);
      if (!policy.allowed) {
        return reply.code(422).send({
          error: {
            code: 'CONTENT_POLICY_BLOCKED',
            details: { category: policy.category },
            message: policy.learnerMessage,
          },
        });
      }
      const job = await database.aIGenerationJob.create({
        data: {
          courseId: course.id,
          idempotencyKey: `course-version:${course.id}:${randomUUID()}`,
          inputJson: request.body,
          type: 'COURSE_GENERATE',
          userId: auth.sub,
        },
      });
      await generationQueue.add('course.generate', { jobId: job.id });
      return reply.code(202).send({ job: generationJob(job) });
    },
  );

  routes.get(
    '/:courseId/versions',
    {
      schema: {
        params: z.object({ courseId: z.uuid() }),
        response: {
          200: courseVersionListResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Courses'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const course = await database.course.findFirst({
        include: {
          versions: {
            include: {
              modules: {
                include: { lessons: { orderBy: { orderIndex: 'asc' } } },
                orderBy: { orderIndex: 'asc' },
              },
            },
            orderBy: { version: 'desc' },
          },
        },
        where: { deletedAt: null, id: request.params.courseId, ownerUserId: auth.sub },
      });
      if (!course)
        return reply.code(404).send({
          error: { code: 'COURSE_NOT_FOUND', details: {}, message: 'Course was not found' },
        });
      return reply.send({
        activeVersionId: course.activeVersionId,
        versions: course.versions.map((version) => ({
          createdAt: version.createdAt.toISOString(),
          id: version.id,
          modules: version.modules.map((module) => ({
            id: module.id,
            lessons: module.lessons.map((lesson) => ({
              difficulty: lesson.difficulty,
              estimatedMinutes: lesson.estimatedMinutes,
              id: lesson.id,
              orderIndex: lesson.orderIndex,
              status: lesson.status,
              summary: lesson.summary,
              title: lesson.title,
            })),
            orderIndex: module.orderIndex,
            summary: module.summary,
            title: module.title,
          })),
          status: version.status,
          version: version.version,
        })),
      });
    },
  );

  routes.post(
    '/:courseId/versions/:versionId/activate',
    {
      schema: {
        params: z.object({ courseId: z.uuid(), versionId: z.uuid() }),
        response: {
          200: messageResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Courses'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const version = await database.courseVersion.findFirst({
        include: {
          course: true,
          modules: {
            include: { lessons: { orderBy: { orderIndex: 'asc' } } },
            orderBy: { orderIndex: 'asc' },
          },
        },
        where: { courseId: request.params.courseId, id: request.params.versionId, status: 'DRAFT' },
      });
      if (!version || version.course.ownerUserId !== auth.sub || version.course.deletedAt) {
        return reply.code(404).send({
          error: {
            code: 'COURSE_VERSION_NOT_FOUND',
            details: {},
            message: 'Draft course version was not found',
          },
        });
      }
      const outline = courseOutlineSchema.parse(version.outlineJson);
      const firstLesson = version.modules[0]?.lessons[0];
      if (!firstLesson) throw new Error('Draft course version has no lessons');
      const lessonJob = await database.$transaction(async (transaction) => {
        await transaction.courseVersion.updateMany({
          data: { status: 'ARCHIVED' },
          where: { courseId: version.courseId, status: 'ACTIVE' },
        });
        await transaction.courseVersion.update({
          data: { status: 'ACTIVE' },
          where: { id: version.id },
        });
        await transaction.course.update({
          data: {
            activeVersionId: version.id,
            description: outline.description,
            level: outline.targetLevel,
            status: 'ACTIVE',
            subject: outline.subject,
            title: outline.title,
          },
          where: { id: version.courseId },
        });
        await transaction.lesson.update({
          data: { status: 'GENERATING' },
          where: { id: firstLesson.id },
        });
        return transaction.aIGenerationJob.create({
          data: {
            courseId: version.courseId,
            idempotencyKey: `lesson:${firstLesson.id}:activation:${randomUUID()}`,
            inputJson: { reason: 'version_activation' },
            lessonId: firstLesson.id,
            type: 'LESSON_GENERATE',
            userId: auth.sub,
          },
        });
      });
      await generationQueue.add('lesson.generate', { jobId: lessonJob.id });
      return reply.send({ message: `Course version ${version.version} is now active` });
    },
  );

  routes.delete(
    '/:courseId',
    {
      schema: {
        params: generateCourseRequestSchema
          .pick({})
          .extend({ courseId: generateCourseResponseSchema.shape.course.shape.id }),
        response: {
          200: messageResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Courses'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const updated = await database.course.updateMany({
        data: { deletedAt: new Date(), status: 'ARCHIVED' },
        where: { deletedAt: null, id: request.params.courseId, ownerUserId: auth.sub },
      });
      if (!updated.count) {
        return reply.code(404).send({
          error: { code: 'COURSE_NOT_FOUND', details: {}, message: 'Course was not found' },
        });
      }
      return reply.send({ message: 'Course archived' });
    },
  );
}
