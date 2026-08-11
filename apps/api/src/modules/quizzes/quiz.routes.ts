import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@aura/db';
import {
  adaptDifficultyFromScore,
  errorResponseSchema,
  generateQuizRequestSchema,
  generateQuizResponseSchema,
  quizAttemptResultSchema,
  quizAttemptStartResponseSchema,
  quizClientResponseSchema,
  quizSubmissionSchema,
  recommendNextAction,
  scoreMultipleChoiceQuiz,
  updateMastery,
} from '@aura/shared';
import type { ChoiceId } from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import type { GenerationQueue } from '../courses/course.routes.js';
import {
  defaultUsageLimits,
  enforceGenerationLimit,
  type UsageLimits,
} from '../../common/usage-limits.js';

interface QuizRoutesOptions {
  database: PrismaClient;
  generationQueue?: GenerationQueue;
  usageLimits?: UsageLimits;
}

const idParams = z.object({ id: z.uuid() });
const lessonParams = z.object({ lessonId: z.uuid() });

const jobPayload = (job: {
  attempts: number;
  completedAt: Date | null;
  createdAt: Date;
  error: string | null;
  id: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  type:
    | 'COURSE_GENERATE'
    | 'LESSON_GENERATE'
    | 'QUIZ_GENERATE'
    | 'EMBEDDING_CREATE'
    | 'AI_VALIDATION_REPAIR'
    | 'ANALYTICS_ROLLUP';
}) => ({
  attempts: job.attempts,
  completedAt: job.completedAt?.toISOString() ?? null,
  createdAt: job.createdAt.toISOString(),
  error: job.error,
  id: job.id,
  status: job.status,
  type: job.type,
});

const answerKeySchema = z.object({ correctChoiceId: z.enum(['A', 'B', 'C', 'D']) });
const choicesSchema = z.array(z.object({ id: z.enum(['A', 'B', 'C', 'D']), text: z.string() }));
const scorePercent = (score: number | null, maxScore: number | null) =>
  maxScore ? ((score ?? 0) / maxScore) * 100 : 0;

export async function registerQuizRoutes(
  app: FastifyInstance,
  { database, generationQueue, usageLimits = defaultUsageLimits }: QuizRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/lessons/:lessonId/quizzes/generate',
    {
      schema: {
        body: generateQuizRequestSchema,
        params: lessonParams,
        response: {
          202: generateQuizResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          503: errorResponseSchema,
        },
        tags: ['Quizzes'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      if (
        !(await enforceGenerationLimit(
          database,
          reply,
          auth.sub,
          ['LESSON_GENERATE', 'QUIZ_GENERATE'],
          usageLimits.contentGenerationsPerDay,
        ))
      )
        return;
      if (!generationQueue) {
        return reply.code(503).send({
          error: {
            code: 'GENERATION_QUEUE_UNAVAILABLE',
            details: {},
            message: 'Quiz generation is temporarily unavailable',
          },
        });
      }
      const lesson = await database.lesson.findFirst({
        include: { module: { include: { courseVersion: { include: { course: true } } } } },
        where: { id: request.params.lessonId },
      });
      if (!lesson || lesson.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'LESSON_NOT_FOUND', details: {}, message: 'Lesson was not found' },
        });
      }
      if (request.body.retake) {
        const previousQuiz = await database.quiz.findFirst({
          where: { id: request.body.retake.previousQuizId, lessonId: lesson.id },
        });
        if (!previousQuiz) {
          return reply.code(404).send({
            error: {
              code: 'QUIZ_NOT_FOUND',
              details: {},
              message: 'Previous quiz was not found for this lesson',
            },
          });
        }
      }
      const latestCourseAttempt = await database.quizAttempt.findFirst({
        include: { quiz: true },
        orderBy: { submittedAt: 'desc' },
        where: {
          learnerId: auth.sub,
          submittedAt: { not: null },
          quiz: {
            lesson: {
              module: { courseVersion: { courseId: lesson.module.courseVersion.course.id } },
            },
          },
        },
      });
      const difficulty = latestCourseAttempt
        ? adaptDifficultyFromScore({
            currentDifficulty: latestCourseAttempt.quiz.difficulty,
            scorePercent: scorePercent(latestCourseAttempt.score, latestCourseAttempt.maxScore),
          })
        : request.body.difficulty;
      const job = await database.aIGenerationJob.create({
        data: {
          courseId: lesson.module.courseVersion.course.id,
          idempotencyKey: `quiz:${lesson.id}:${randomUUID()}`,
          inputJson: { ...request.body, difficulty },
          lessonId: lesson.id,
          type: 'QUIZ_GENERATE',
          userId: auth.sub,
        },
      });
      await generationQueue.add('quiz.generate', { jobId: job.id });
      return reply.code(202).send({ job: jobPayload(job) });
    },
  );

  routes.get(
    '/quizzes/:id',
    {
      schema: {
        params: idParams,
        response: {
          200: quizClientResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Quizzes'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const quiz = await database.quiz.findFirst({
        include: {
          lesson: {
            include: { module: { include: { courseVersion: { include: { course: true } } } } },
          },
          questions: { orderBy: { orderIndex: 'asc' } },
        },
        where: { id: request.params.id },
      });
      if (!quiz || quiz.lesson?.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'QUIZ_NOT_FOUND', details: {}, message: 'Quiz was not found' },
        });
      }
      return reply.send({
        quiz: {
          courseId: quiz.lesson?.module.courseVersion.course.id ?? null,
          courseTitle: quiz.lesson?.module.courseVersion.course.title ?? null,
          difficulty: quiz.difficulty,
          id: quiz.id,
          lessonId: quiz.lessonId,
          questions: quiz.questions.map((question) => ({
            choices: choicesSchema.parse(question.choicesJson),
            difficulty: question.difficulty,
            id: question.id,
            orderIndex: question.orderIndex,
            prompt: question.prompt,
            type: 'mcq' as const,
          })),
          title: quiz.title,
        },
      });
    },
  );

  routes.post(
    '/quizzes/:id/attempts',
    {
      schema: {
        params: idParams,
        response: {
          201: quizAttemptStartResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Quizzes'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const quiz = await database.quiz.findFirst({
        include: {
          lesson: {
            include: { module: { include: { courseVersion: { include: { course: true } } } } },
          },
        },
        where: { id: request.params.id },
      });
      if (!quiz || quiz.lesson?.module.courseVersion.course.ownerUserId !== auth.sub) {
        return reply.code(404).send({
          error: { code: 'QUIZ_NOT_FOUND', details: {}, message: 'Quiz was not found' },
        });
      }
      const attempt = await database.quizAttempt.create({
        data: { learnerId: auth.sub, quizId: quiz.id },
      });
      return reply.code(201).send({
        attempt: {
          id: attempt.id,
          quizId: attempt.quizId,
          startedAt: attempt.startedAt.toISOString(),
        },
      });
    },
  );

  routes.post(
    '/quiz-attempts/:id/submit',
    {
      schema: {
        body: quizSubmissionSchema,
        params: idParams,
        response: {
          200: quizAttemptResultSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
        },
        tags: ['Quizzes'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const attempt = await database.quizAttempt.findFirst({
        include: { quiz: { include: { questions: true } } },
        where: { id: request.params.id, learnerId: auth.sub },
      });
      if (!attempt) {
        return reply.code(404).send({
          error: { code: 'ATTEMPT_NOT_FOUND', details: {}, message: 'Quiz attempt was not found' },
        });
      }
      if (attempt.submittedAt) {
        return reply.code(409).send({
          error: {
            code: 'ATTEMPT_SUBMITTED',
            details: {},
            message: 'This quiz was already submitted',
          },
        });
      }

      let scored: ReturnType<typeof scoreMultipleChoiceQuiz>;
      try {
        scored = scoreMultipleChoiceQuiz(
          attempt.quiz.questions.map((question) => ({
            answer: answerKeySchema.parse(question.answerKeyJson).correctChoiceId,
            explanation: question.explanation,
            questionId: question.id,
          })),
          request.body.answers,
        );
      } catch (error) {
        return reply.code(400).send({
          error: {
            code: 'INVALID_QUIZ_SUBMISSION',
            details: {},
            message: error instanceof Error ? error.message : 'Quiz submission is invalid',
          },
        });
      }

      const submittedAt = new Date();
      let recommendation: ReturnType<typeof recommendNextAction> | null = null;
      await database.$transaction(async (transaction) => {
        await transaction.quizAttempt.update({
          data: {
            durationSeconds: request.body.durationSeconds,
            maxScore: scored.maxScore,
            score: scored.score,
            submittedAt,
          },
          where: { id: attempt.id },
        });
        await transaction.quizAnswer.createMany({
          data: scored.answers.map((answer) => ({
            answerJson: { choiceId: answer.answer },
            attemptId: attempt.id,
            feedback: answer.feedback,
            isCorrect: answer.isCorrect,
            pointsAwarded: answer.pointsAwarded,
            questionId: answer.questionId,
          })),
        });

        if (attempt.quiz.topicId) {
          const previous = await transaction.masteryScore.findUnique({
            where: {
              learnerId_topicId: { learnerId: auth.sub, topicId: attempt.quiz.topicId },
            },
          });
          const next = updateMastery({
            correctnessRatio: scored.score / scored.maxScore,
            difficulty: attempt.quiz.difficulty as 1 | 2 | 3 | 4 | 5,
            previous: previous ?? { confidence: 0, evidenceCount: 0, score: null },
          });
          await transaction.masteryScore.upsert({
            create: { ...next, learnerId: auth.sub, topicId: attempt.quiz.topicId },
            update: next,
            where: {
              learnerId_topicId: { learnerId: auth.sub, topicId: attempt.quiz.topicId },
            },
          });
          recommendation = recommendNextAction(next);
        }
        await transaction.learningEvent.create({
          data: {
            entityId: attempt.id,
            entityType: 'quiz_attempt',
            eventType: 'quiz_submitted',
            learnerId: auth.sub,
            metadataJson: { maxScore: scored.maxScore, score: scored.score },
          },
        });
      });

      const correctByQuestion = new Map(
        attempt.quiz.questions.map((question) => [
          question.id,
          answerKeySchema.parse(question.answerKeyJson).correctChoiceId,
        ]),
      );
      return reply.send({
        attempt: {
          answers: scored.answers.map((answer) => ({
            ...answer,
            correctChoiceId: correctByQuestion.get(answer.questionId) as ChoiceId,
          })),
          id: attempt.id,
          maxScore: scored.maxScore,
          score: scored.score,
          submittedAt: submittedAt.toISOString(),
        },
        recommendation,
      });
    },
  );
}
