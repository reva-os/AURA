import { z } from 'zod';

export const createTutorSessionSchema = z.object({
  courseId: z.uuid(),
  lessonId: z.uuid().optional(),
  title: z.string().trim().min(2).max(200).optional(),
});

export const tutorSessionSchema = z.object({
  courseId: z.uuid(),
  createdAt: z.iso.datetime(),
  id: z.uuid(),
  lessonId: z.uuid().nullable(),
  title: z.string(),
});

export const tutorSessionResponseSchema = z.object({ session: tutorSessionSchema });
export const tutorSessionListResponseSchema = z.object({ sessions: z.array(tutorSessionSchema) });

export const tutorMessageRequestSchema = z.object({
  content: z.string().trim().min(2).max(4_000),
});

export const tutorMessageSchema = z.object({
  citations: z.array(
    z.object({
      chunkId: z.uuid(),
      lessonId: z.uuid(),
      sectionTitle: z.string(),
    }),
  ),
  content: z.string(),
  createdAt: z.iso.datetime(),
  id: z.uuid(),
  role: z.enum(['USER', 'ASSISTANT', 'SYSTEM']),
  safetyStatus: z.enum(['PENDING', 'SAFE', 'FLAGGED', 'BLOCKED']),
});

export const tutorConversationResponseSchema = z.object({
  messages: z.array(tutorMessageSchema),
  session: tutorSessionSchema,
});
