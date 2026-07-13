import { z } from 'zod';

export const learnerProfileInputSchema = z.object({
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  goals: z.array(z.string().trim().min(2).max(160)).min(1).max(8),
  pace: z.enum(['relaxed', 'steady', 'intensive']),
  interests: z.array(z.string().trim().min(2).max(80)).max(12).default([]),
  baselineNotes: z.string().trim().max(1_500).optional(),
});

export const learnerProfileSchema = learnerProfileInputSchema.extend({
  id: z.uuid(),
  userId: z.uuid(),
  onboardingComplete: z.boolean(),
});

export const learnerProfileResponseSchema = z.object({ profile: learnerProfileSchema.nullable() });

export type LearnerProfileInput = z.infer<typeof learnerProfileInputSchema>;
