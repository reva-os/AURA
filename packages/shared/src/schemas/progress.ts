import { z } from 'zod';

export const progressDashboardResponseSchema = z.object({
  courseProgress: z.array(
    z.object({
      completedLessons: z.number().int().nonnegative(),
      completedModules: z.number().int().nonnegative(),
      courseId: z.uuid(),
      modules: z.array(
        z.object({
          completedLessons: z.number().int().nonnegative(),
          moduleId: z.uuid(),
          percentComplete: z.number().min(0).max(100),
          title: z.string(),
          totalLessons: z.number().int().nonnegative(),
        }),
      ),
      percentComplete: z.number().min(0).max(100),
      title: z.string(),
      totalLessons: z.number().int().nonnegative(),
      totalModules: z.number().int().nonnegative(),
    }),
  ),
  adaptiveHistory: z.array(
    z.object({
      attemptId: z.uuid(),
      courseId: z.uuid().nullable(),
      courseTitle: z.string().nullable(),
      difficulty: z.number().int().min(1).max(5),
      lessonId: z.uuid().nullable(),
      lessonTitle: z.string().nullable(),
      maxScore: z.number(),
      moduleId: z.uuid().nullable(),
      moduleTitle: z.string().nullable(),
      quizId: z.uuid(),
      quizTitle: z.string(),
      score: z.number(),
      scorePercent: z.number().min(0).max(100),
      submittedAt: z.iso.datetime(),
    }),
  ),
  mastery: z.array(
    z.object({
      confidence: z.number().min(0).max(1),
      courseId: z.uuid().nullable(),
      courseTitle: z.string().nullable(),
      evidenceCount: z.number().int().nonnegative(),
      score: z.number().min(0).max(1).nullable(),
      topicId: z.uuid(),
      topicName: z.string(),
    }),
  ),
  nextRecommendation: z
    .object({ action: z.string(), reason: z.string(), topicId: z.uuid().optional() })
    .nullable(),
  totals: z.object({
    completedLessons: z.number().int().nonnegative(),
    courses: z.number().int().nonnegative(),
    quizAttempts: z.number().int().nonnegative(),
  }),
  weakTopics: z.array(
    z.object({
      courseId: z.uuid().nullable(),
      courseTitle: z.string().nullable(),
      score: z.number().min(0).max(1),
      topicId: z.uuid(),
      topicName: z.string(),
    }),
  ),
});
