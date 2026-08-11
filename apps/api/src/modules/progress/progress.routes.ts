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
                  orderBy: { orderIndex: 'asc' },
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
          include: { topic: { include: { courseVersion: { include: { course: true } } } } },
          orderBy: [{ score: 'asc' }, { updatedAt: 'desc' }],
          where: { learnerId: auth.sub },
        }),
        database.quizAttempt.findMany({
          include: {
            quiz: {
              include: {
                lesson: {
                  include: {
                    module: {
                      include: { courseVersion: { include: { course: true } } },
                    },
                  },
                },
              },
            },
          },
          orderBy: { submittedAt: 'asc' },
          where: { learnerId: auth.sub, submittedAt: { not: null } },
        }),
      ]);

      const courseProgress = courses.map((course) => {
        const modules = course.activeVersion?.modules ?? [];
        const lessons = modules.flatMap((module) => module.lessons);
        const completedLessons = lessons.filter(
          (lesson) => lesson.progress[0]?.status === 'COMPLETED',
        ).length;
        const completedModules = modules.filter(
          (module) =>
            module.lessons.length > 0 &&
            module.lessons.every((lesson) => lesson.progress[0]?.status === 'COMPLETED'),
        ).length;
        const moduleProgress = modules.map((module) => {
          const moduleCompletedLessons = module.lessons.filter(
            (lesson) => lesson.progress[0]?.status === 'COMPLETED',
          ).length;
          return {
            completedLessons: moduleCompletedLessons,
            moduleId: module.id,
            percentComplete: module.lessons.length
              ? Math.round((moduleCompletedLessons / module.lessons.length) * 1_000) / 10
              : 0,
            title: module.title,
            totalLessons: module.lessons.length,
          };
        });
        return {
          completedLessons,
          completedModules,
          courseId: course.id,
          modules: moduleProgress,
          percentComplete: lessons.length
            ? Math.round((completedLessons / lessons.length) * 1_000) / 10
            : 0,
          title: course.title,
          totalLessons: lessons.length,
          totalModules: modules.length,
        };
      });
      const adaptiveHistory = quizAttempts.map((attempt) => {
        const score = attempt.score ?? 0;
        const maxScore = attempt.maxScore ?? 0;
        const lesson = attempt.quiz.lesson;
        const module = lesson?.module ?? null;
        const course = module?.courseVersion.course ?? null;
        return {
          attemptId: attempt.id,
          courseId: course?.id ?? null,
          courseTitle: course?.title ?? null,
          difficulty: attempt.quiz.difficulty,
          lessonId: lesson?.id ?? null,
          lessonTitle: lesson?.title ?? null,
          maxScore,
          moduleId: module?.id ?? null,
          moduleTitle: module?.title ?? null,
          quizId: attempt.quizId,
          quizTitle: attempt.quiz.title,
          score,
          scorePercent: maxScore ? Math.round((score / maxScore) * 1_000) / 10 : 0,
          submittedAt: attempt.submittedAt?.toISOString() ?? attempt.startedAt.toISOString(),
        };
      });
      const masteryPayload = mastery.map((item) => ({
        confidence: item.confidence,
        courseId: item.topic.courseVersion.course.id,
        courseTitle: item.topic.courseVersion.course.title,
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
        .map((item) => ({
          courseId: item.courseId,
          courseTitle: item.courseTitle,
          score: item.score,
          topicId: item.topicId,
          topicName: item.topicName,
        }));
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
        adaptiveHistory,
        courseProgress,
        mastery: masteryPayload,
        nextRecommendation,
        totals: {
          completedLessons: courseProgress.reduce(
            (total, course) => total + course.completedLessons,
            0,
          ),
          courses: courses.length,
          quizAttempts: quizAttempts.length,
        },
        weakTopics,
      });
    },
  );
}
