import { z } from 'zod';
import { generationJobSchema } from './course.js';

export const generateQuizRequestSchema = z.object({
  difficulty: z.number().int().min(1).max(5).default(2),
  retake: z
    .object({
      previousQuizId: z.uuid(),
      style: z.enum(['different_questions', 'reframed_questions']).default('different_questions'),
    })
    .optional(),
});

export const generateQuizResponseSchema = z.object({ job: generationJobSchema });

const choiceSchema = z.object({ id: z.enum(['A', 'B', 'C', 'D']), text: z.string() });

export const quizClientResponseSchema = z.object({
  quiz: z.object({
    courseId: z.uuid().nullable(),
    courseTitle: z.string().nullable(),
    difficulty: z.number().int().min(1).max(5),
    id: z.uuid(),
    lessonId: z.uuid().nullable(),
    questions: z.array(
      z.object({
        choices: z.array(choiceSchema).length(4),
        difficulty: z.number().int().min(1).max(5),
        id: z.uuid(),
        orderIndex: z.number().int().positive(),
        prompt: z.string(),
        type: z.literal('mcq'),
      }),
    ),
    title: z.string(),
  }),
});

export const quizAttemptStartResponseSchema = z.object({
  attempt: z.object({ id: z.uuid(), quizId: z.uuid(), startedAt: z.iso.datetime() }),
});

export const quizSubmissionSchema = z.object({
  answers: z
    .array(
      z.object({
        answer: z.enum(['A', 'B', 'C', 'D']),
        questionId: z.uuid(),
      }),
    )
    .min(1),
  durationSeconds: z.number().int().min(0).max(86_400).optional(),
});

export const quizAttemptResultSchema = z.object({
  attempt: z.object({
    answers: z.array(
      z.object({
        answer: z.enum(['A', 'B', 'C', 'D']),
        correctChoiceId: z.enum(['A', 'B', 'C', 'D']),
        feedback: z.string(),
        isCorrect: z.boolean(),
        pointsAwarded: z.number(),
        questionId: z.uuid(),
      }),
    ),
    id: z.uuid(),
    maxScore: z.number(),
    score: z.number(),
    submittedAt: z.iso.datetime(),
  }),
  recommendation: z.object({ action: z.string(), reason: z.string() }).nullable(),
});
