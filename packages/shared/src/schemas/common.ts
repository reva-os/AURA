import { z } from 'zod';

export const idSchema = z.uuid();

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).default({}),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
