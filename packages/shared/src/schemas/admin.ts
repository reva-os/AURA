import { z } from 'zod';
import { generationJobSchema } from './course.js';

export const adminOverviewResponseSchema = z.object({
  ai: z.object({
    averageLatencyMs: z.number().nonnegative(),
    calls: z.number().int().nonnegative(),
    estimatedCost: z.number().nonnegative(),
    failedJobs: z.number().int().nonnegative(),
    generationSuccessRate: z.number().min(0).max(100),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
  }),
  content: z.object({
    courses: z.number().int().nonnegative(),
    lessons: z.number().int().nonnegative(),
    quizAttempts: z.number().int().nonnegative(),
  }),
  users: z.number().int().nonnegative(),
});

export const adminJobsResponseSchema = z.object({ jobs: z.array(generationJobSchema) });

export const adminTelemetryResponseSchema = z.object({
  calls: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      estimatedCost: z.number().nullable(),
      feature: z.string(),
      id: z.uuid(),
      inputTokens: z.number().int().nullable(),
      latencyMs: z.number().int(),
      model: z.string(),
      outputTokens: z.number().int().nullable(),
      provider: z.string(),
      status: z.string(),
    }),
  ),
});

export const adminPromptListResponseSchema = z.object({
  prompts: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      id: z.uuid(),
      isActive: z.boolean(),
      key: z.string(),
      outputSchemaKey: z.string(),
      version: z.number().int().positive(),
    }),
  ),
});

export const adminContentResponseSchema = z.object({
  courses: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      id: z.uuid(),
      ownerEmail: z.email(),
      status: z.string(),
      title: z.string(),
    }),
  ),
  users: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      email: z.email(),
      id: z.uuid(),
      role: z.enum(['LEARNER', 'ADMIN', 'OPERATOR']),
    }),
  ),
});
