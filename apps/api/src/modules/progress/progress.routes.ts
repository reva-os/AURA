import type { PrismaClient } from '@aura/db';
import {
  errorResponseSchema,
  progressDashboardResponseSchema,
  recommendNextAction,
} from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { requireAccessToken } from '../../common/authentication.js';

interface ProgressRoutesOptions {
  database: PrismaClient;
}

export async function registerProgressRoutes(
  app: FastifyInstance,
  { database }: ProgressRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/dashboard',
    {
      schema: {
        response: { 200: progressDashboardResponseSchema, 401: errorResponseSchema },
        tags: ['Progress'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;

      const [courses, mastery, quizAttempts] = await Promise.all([
        database.course.findMany({
          include: {
            activeVersion: {
              include: {
                modules: {
                  include: {
                    lessons: { include: { progress: { where: { learnerId: auth.sub } } } },
                  },
                },
              },
            },
          },
          where: {
            activeVersionId: { not: null },
            deletedAt: null,
            ownerUserId: auth.sub,
            status: 'ACTIVE',
          },
        }),
        database.masteryScore.findMany({
          include: { topic: true },
          orderBy: [{ score: 'asc' }, { updatedAt: 'desc' }],
          where: { learnerId: auth.sub },
        }),
        database.quizAttempt.count({
          where: { learnerId: auth.sub, submittedAt: { not: null } },
        }),
      ]);

      const courseProgress = courses.map((course) => {
        const lessons = course.activeVersion?.modules.flatMap((module) => module.lessons) ?? [];
        const completedLessons = lessons.filter(
          (lesson) => lesson.progress[0]?.status === 'COMPLETED',
        ).length;
        return {
          completedLessons,
          courseId: course.id,
          percentComplete: lessons.length
            ? Math.round((completedLessons / lessons.length) * 1_000) / 10
            : 0,
          title: course.title,
          totalLessons: lessons.length,
        };
      });
      const masteryPayload = mastery.map((item) => ({
        confidence: item.confidence,
        evidenceCount: item.evidenceCount,
        score: item.score,
        topicId: item.topicId,
        topicName: item.topic.name,
      }));
      const weakTopics = masteryPayload
        .filter(
          (item): item is typeof item & { score: number } =>
            item.score !== null && item.score < 0.6,
        )
        .map((item) => ({ score: item.score, topicId: item.topicId, topicName: item.topicName }));
      const recommendationSource = mastery[0];
      const nextRecommendation = recommendationSource
        ? {
            ...recommendNextAction({
              confidence: recommendationSource.confidence,
              evidenceCount: recommendationSource.evidenceCount,
              score: recommendationSource.score,
            }),
            topicId: recommendationSource.topicId,
          }
        : null;

      return reply.send({
        courseProgress,
        mastery: masteryPayload,
        nextRecommendation,
        totals: {
          completedLessons: courseProgress.reduce(
            (total, course) => total + course.completedLessons,
            0,
          ),
          courses: courses.length,
          quizAttempts,
        },
        weakTopics,
      });
    },
  );
}
