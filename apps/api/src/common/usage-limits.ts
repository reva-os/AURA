import type { PrismaClient } from '@aura/db';
import type { FastifyReply } from 'fastify';

export interface UsageLimits {
  contentGenerationsPerDay: number;
  courseGenerationsPerDay: number;
  tutorMessagesPerHour: number;
}

export const defaultUsageLimits: UsageLimits = {
  contentGenerationsPerDay: 60,
  courseGenerationsPerDay: 10,
  tutorMessagesPerHour: 60,
};

export async function enforceGenerationLimit(
  database: PrismaClient,
  reply: FastifyReply,
  userId: string,
  types: ('COURSE_GENERATE' | 'LESSON_GENERATE' | 'QUIZ_GENERATE')[],
  maximum: number,
) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1_000);
  const used = await database.aIGenerationJob.count({
    where: { createdAt: { gte: since }, type: { in: types }, userId },
  });
  if (used < maximum) return true;
  await reply.code(429).send({
    error: {
      code: 'USAGE_LIMIT_REACHED',
      details: { maximum, window: '24 hours' },
      message: 'You have reached this generation limit. Try again after the limit window resets.',
    },
  });
  return false;
}

export async function enforceTutorLimit(
  database: PrismaClient,
  reply: FastifyReply,
  userId: string,
  maximum: number,
) {
  const used = await database.tutorMessage.count({
    where: {
      createdAt: { gte: new Date(Date.now() - 60 * 60 * 1_000) },
      role: 'USER',
      session: { learnerId: userId },
    },
  });
  if (used < maximum) return true;
  await reply.code(429).send({
    error: {
      code: 'USAGE_LIMIT_REACHED',
      details: { maximum, window: '1 hour' },
      message: 'You have reached the tutor-message limit. Try again after the limit window resets.',
    },
  });
  return false;
}
