import { z } from 'zod';

export const generateCourseRequestSchema = z.object({
  goal: z.string().trim().min(5).max(500),
  lessonsPerModule: z.number().int().min(2).max(4).default(3),
  moduleCount: z.number().int().min(2).max(4).default(3),
  targetLevel: z.enum(['beginner', 'intermediate', 'advanced']),
});

export const generationJobSchema = z.object({
  attempts: z.number().int().nonnegative(),
  completedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  error: z.string().nullable(),
  id: z.uuid(),
  outputRefId: z.uuid().nullable().optional(),
  status: z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED']),
  type: z.enum([
    'COURSE_GENERATE',
    'LESSON_GENERATE',
    'QUIZ_GENERATE',
    'EMBEDDING_CREATE',
    'AI_VALIDATION_REPAIR',
    'ANALYTICS_ROLLUP',
  ]),
});

export const courseSummarySchema = z.object({
  createdAt: z.iso.datetime(),
  description: z.string(),
  id: z.uuid(),
  level: z.string(),
  status: z.enum(['GENERATING', 'ACTIVE', 'FAILED', 'ARCHIVED']),
  subject: z.string(),
  title: z.string(),
  updatedAt: z.iso.datetime(),
});

export const generateCourseResponseSchema = z.object({
  course: courseSummarySchema,
  job: generationJobSchema,
});

export const courseListResponseSchema = z.object({ courses: z.array(courseSummarySchema) });

const lessonShellSchema = z.object({
  difficulty: z.number().int().min(1).max(5),
  estimatedMinutes: z.number().int().positive(),
  id: z.uuid(),
  orderIndex: z.number().int().positive(),
  status: z.enum(['SHELL', 'GENERATING', 'READY', 'FAILED']),
  summary: z.string(),
  title: z.string(),
});

const moduleSchema = z.object({
  id: z.uuid(),
  lessons: z.array(lessonShellSchema),
  orderIndex: z.number().int().positive(),
  summary: z.string(),
  title: z.string(),
});

export const courseDetailResponseSchema = z.object({
  course: courseSummarySchema.extend({
    activeVersion: z
      .object({
        id: z.uuid(),
        modules: z.array(moduleSchema),
        version: z.number().int().positive(),
      })
      .nullable(),
  }),
});

export const generationStatusResponseSchema = z.object({ job: generationJobSchema });

export const courseVersionListResponseSchema = z.object({
  activeVersionId: z.uuid().nullable(),
  versions: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      id: z.uuid(),
      modules: z.array(moduleSchema),
      status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
      version: z.number().int().positive(),
    }),
  ),
});

export type GenerateCourseRequest = z.infer<typeof generateCourseRequestSchema>;
export type GenerateCourseResponse = z.infer<typeof generateCourseResponseSchema>;
