import { z } from 'zod';

export const lessonProgressInputSchema = z.object({
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
  timeSpentSeconds: z.number().int().min(0).max(86_400).optional(),
});

const lessonContentSchema = z.object({
  content: z.unknown(),
  id: z.uuid(),
  version: z.number().int().positive(),
});

export const lessonResponseSchema = z.object({
  lesson: z.object({
    courseId: z.uuid(),
    content: lessonContentSchema.nullable(),
    difficulty: z.number().int().min(1).max(5),
    estimatedMinutes: z.number().int().positive(),
    id: z.uuid(),
    progress: z
      .object({
        completedAt: z.iso.datetime().nullable(),
        startedAt: z.iso.datetime().nullable(),
        status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
        timeSpentSeconds: z.number().int().nonnegative(),
      })
      .nullable(),
    status: z.enum(['SHELL', 'GENERATING', 'READY', 'FAILED']),
    summary: z.string(),
    title: z.string(),
  }),
});

export const lessonProgressResponseSchema = z.object({
  progress: z.object({
    completedAt: z.iso.datetime().nullable(),
    lessonId: z.uuid(),
    startedAt: z.iso.datetime().nullable(),
    status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
    timeSpentSeconds: z.number().int().nonnegative(),
  }),
});
