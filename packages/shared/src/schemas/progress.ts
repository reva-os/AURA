import { z } from 'zod';

export const progressDashboardResponseSchema = z.object({
  courseProgress: z.array(
    z.object({
      completedLessons: z.number().int().nonnegative(),
      courseId: z.uuid(),
      percentComplete: z.number().min(0).max(100),
      title: z.string(),
      totalLessons: z.number().int().nonnegative(),
    }),
  ),
  mastery: z.array(
    z.object({
      confidence: z.number().min(0).max(1),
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
    z.object({ score: z.number().min(0).max(1), topicId: z.uuid(), topicName: z.string() }),
  ),
});
