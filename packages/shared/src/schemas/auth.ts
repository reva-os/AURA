import { z } from 'zod';

const emailSchema = z
  .email()
  .max(320)
  .transform((email) => email.trim().toLowerCase());
const passwordSchema = z
  .string()
  .min(12, 'Password must contain at least 12 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const registerRequestSchema = z.object({
  ageConfirmed: z.literal(true, { error: 'Confirm that you are at least 16 years old' }),
  email: emailSchema,
  name: z.string().trim().min(2).max(120),
  password: passwordSchema,
});

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: z.enum(['LEARNER', 'ADMIN', 'OPERATOR']),
});

export const authResponseSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  user: authUserSchema,
});

export const meResponseSchema = z.object({ user: authUserSchema });
export const messageResponseSchema = z.object({ message: z.string() });

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
