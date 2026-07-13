import type { PrismaClient } from '@aura/db';
import {
  errorResponseSchema,
  learnerProfileInputSchema,
  learnerProfileResponseSchema,
} from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { requireAccessToken } from '../../common/authentication.js';

interface ProfileRoutesOptions {
  database: PrismaClient;
}

const profilePayload = (profile: {
  baselineNotes: string | null;
  goals: unknown;
  id: string;
  interests: unknown;
  level: string;
  onboardingComplete: boolean;
  pace: string;
  userId: string;
}) =>
  learnerProfileResponseSchema.parse({
    profile: {
      baselineNotes: profile.baselineNotes ?? undefined,
      goals: profile.goals,
      id: profile.id,
      interests: profile.interests,
      level: profile.level,
      onboardingComplete: profile.onboardingComplete,
      pace: profile.pace,
      userId: profile.userId,
    },
  });

export async function registerProfileRoutes(
  app: FastifyInstance,
  { database }: ProfileRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/',
    {
      schema: {
        response: { 200: learnerProfileResponseSchema, 401: errorResponseSchema },
        tags: ['Learner profile'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const profile = await database.learnerProfile.findUnique({ where: { userId: auth.sub } });
      return reply.send(profile ? profilePayload(profile) : { profile: null });
    },
  );

  routes.put(
    '/',
    {
      schema: {
        body: learnerProfileInputSchema,
        response: { 200: learnerProfileResponseSchema, 401: errorResponseSchema },
        tags: ['Learner profile'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const profile = await database.learnerProfile.upsert({
        create: { ...request.body, userId: auth.sub },
        update: request.body,
        where: { userId: auth.sub },
      });
      return reply.send(profilePayload(profile));
    },
  );

  routes.post(
    '/onboarding-complete',
    {
      schema: {
        response: {
          200: learnerProfileResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Learner profile'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const existing = await database.learnerProfile.findUnique({ where: { userId: auth.sub } });
      if (!existing) {
        return reply.code(404).send({
          error: {
            code: 'PROFILE_NOT_FOUND',
            details: {},
            message: 'Complete your learner profile before finishing onboarding',
          },
        });
      }
      const profile = await database.learnerProfile.update({
        data: { onboardingComplete: true },
        where: { userId: auth.sub },
      });
      return reply.send(profilePayload(profile));
    },
  );
}
