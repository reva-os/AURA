import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  lessonProgressResponseSchema,
  lessonResponseSchema,
  progressDashboardResponseSchema,
  quizAttemptResultSchema,
  quizClientResponseSchema,
} from '@aura/shared';
import { db } from '@aura/db';
import argon2 from 'argon2';
import { createApp } from '../../app.js';

const auth = {
  accessSecret: 'test-access-secret-with-at-least-32-characters',
  accessTtlSeconds: 900,
  refreshCookieName: 'aura_refresh',
  refreshSecret: 'test-refresh-secret-with-at-least-32-characters',
  refreshTtlDays: 30,
  secureCookies: false,
};

class RecordingQueue {
  jobs: Array<{ data: { jobId: string }; name: string }> = [];

  async add(name: string, data: { jobId: string }) {
    this.jobs.push({ data, name });
  }
}

describe('quiz-taking HTTP contract', () => {
  const queue = new RecordingQueue();
  const app = createApp({ auth, database: db, generationQueue: queue, logger: false });

  beforeEach(async () => {
    queue.jobs = [];
    await db.user.deleteMany({ where: { email: 'quiz.learner@aura.local' } });
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('hides answer keys until submission, then updates mastery', async () => {
    const user = await db.user.create({
      data: {
        email: 'quiz.learner@aura.local',
        name: 'Quiz Learner',
        passwordHash: await argon2.hash('SecurePass123!'),
      },
    });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: user.email, password: 'SecurePass123!' },
    });
    const accessToken = login.json<{ accessToken: string }>().accessToken;
    const headers = { authorization: `Bearer ${accessToken}` };
    const course = await db.course.create({
      data: {
        description: 'Python course',
        level: 'beginner',
        ownerUserId: user.id,
        status: 'ACTIVE',
        subject: 'Python',
        title: 'Python basics',
      },
    });
    const version = await db.courseVersion.create({
      data: { courseId: course.id, outlineJson: {}, status: 'ACTIVE', version: 1 },
    });
    await db.course.update({ data: { activeVersionId: version.id }, where: { id: course.id } });
    await db.course.create({
      data: {
        description: 'A failed shell should not count as progress',
        level: 'beginner',
        ownerUserId: user.id,
        status: 'FAILED',
        subject: 'Failed',
        title: 'Failed generation',
      },
    });
    const topic = await db.topic.create({
      data: {
        courseVersionId: version.id,
        description: 'Variables',
        difficulty: 1,
        name: 'Variables',
        tags: [],
      },
    });
    const courseModule = await db.module.create({
      data: {
        courseVersionId: version.id,
        orderIndex: 1,
        summary: 'Foundations module',
        title: 'Foundations',
      },
    });
    const lesson = await db.lesson.create({
      data: {
        difficulty: 1,
        estimatedMinutes: 20,
        moduleId: courseModule.id,
        orderIndex: 1,
        status: 'READY',
        summary: 'Variables lesson',
        title: 'Values and variables',
      },
    });
    const lessonRead = await app.inject({
      method: 'GET',
      url: `/api/v1/lessons/${lesson.id}`,
      headers,
    });
    expect(lessonRead.statusCode).toBe(200);
    expect(lessonResponseSchema.parse(lessonRead.json()).lesson.title).toBe('Values and variables');
    const progress = await app.inject({
      method: 'PATCH',
      url: `/api/v1/lessons/${lesson.id}/progress`,
      headers,
      payload: { status: 'COMPLETED', timeSpentSeconds: 900 },
    });
    expect(lessonProgressResponseSchema.parse(progress.json()).progress).toMatchObject({
      status: 'COMPLETED',
      timeSpentSeconds: 900,
    });
    const quiz = await db.quiz.create({
      data: {
        difficulty: 1,
        lessonId: lesson.id,
        title: 'Variables checkpoint',
        topicId: topic.id,
        questions: {
          create: [1, 2, 3].map((orderIndex) => ({
            answerKeyJson: { correctChoiceId: 'B' },
            choicesJson: [
              { id: 'A', text: 'First' },
              { id: 'B', text: 'Second' },
              { id: 'C', text: 'Third' },
              { id: 'D', text: 'Fourth' },
            ],
            difficulty: 1,
            explanation: 'B is the correct choice.',
            orderIndex,
            prompt: `Question ${orderIndex}`,
            topicTags: ['Variables'],
          })),
        },
      },
      include: { questions: true },
    });

    const read = await app.inject({ method: 'GET', url: `/api/v1/quizzes/${quiz.id}`, headers });
    expect(read.statusCode).toBe(200);
    expect(quizClientResponseSchema.parse(read.json()).quiz.lessonId).toBe(lesson.id);
    expect(read.body).not.toContain('correctChoiceId');
    expect(read.body).not.toContain('explanation');

    const start = await app.inject({
      method: 'POST',
      url: `/api/v1/quizzes/${quiz.id}/attempts`,
      headers,
    });
    const attemptId = start.json<{ attempt: { id: string } }>().attempt.id;
    const submit = await app.inject({
      method: 'POST',
      url: `/api/v1/quiz-attempts/${attemptId}/submit`,
      headers,
      payload: {
        answers: quiz.questions.map((question, index) => ({
          answer: index === 2 ? 'A' : 'B',
          questionId: question.id,
        })),
      },
    });

    expect(submit.statusCode).toBe(200);
    expect(quizAttemptResultSchema.parse(submit.json()).attempt.score).toBe(2);
    expect(
      (
        await db.masteryScore.findUnique({
          where: { learnerId_topicId: { learnerId: user.id, topicId: topic.id } },
        })
      )?.score,
    ).not.toBeNull();
    const dashboard = await app.inject({
      method: 'GET',
      url: '/api/v1/progress/dashboard',
      headers,
    });
    expect(dashboard.statusCode).toBe(200);
    const progressDashboard = progressDashboardResponseSchema.parse(dashboard.json());
    expect(progressDashboard.totals.courses).toBe(1);
    expect(progressDashboard.courseProgress).toEqual([
      expect.objectContaining({
        completedLessons: 1,
        completedModules: 1,
        courseId: course.id,
        modules: [
          expect.objectContaining({
            completedLessons: 1,
            moduleId: courseModule.id,
            percentComplete: 100,
            totalLessons: 1,
          }),
        ],
        totalLessons: 1,
        totalModules: 1,
      }),
    ]);
    expect(progressDashboard.adaptiveHistory).toEqual([
      expect.objectContaining({
        courseId: course.id,
        difficulty: 1,
        lessonId: lesson.id,
        maxScore: 3,
        moduleId: courseModule.id,
        moduleTitle: 'Foundations',
        quizId: quiz.id,
        score: 2,
        scorePercent: 66.7,
      }),
    ]);
    expect(progressDashboard.weakTopics).toEqual([
      expect.objectContaining({ topicId: topic.id, topicName: 'Variables' }),
    ]);

    const retake = await app.inject({
      method: 'POST',
      url: `/api/v1/lessons/${lesson.id}/quizzes/generate`,
      headers,
      payload: {
        difficulty: 1,
        retake: { previousQuizId: quiz.id, style: 'reframed_questions' },
      },
    });
    expect(retake.statusCode).toBe(202);
    expect(queue.jobs).toEqual([
      {
        data: { jobId: retake.json<{ job: { id: string } }>().job.id },
        name: 'quiz.generate',
      },
    ]);
    expect(
      (
        await db.aIGenerationJob.findUniqueOrThrow({
          where: { id: retake.json<{ job: { id: string } }>().job.id },
        })
      ).inputJson,
    ).toEqual({
      difficulty: 2,
      retake: { previousQuizId: quiz.id, style: 'reframed_questions' },
    });

    const difficultQuiz = await db.quiz.create({
      data: { difficulty: 3, lessonId: lesson.id, title: 'Advanced checkpoint' },
    });
    await db.quizAttempt.create({
      data: {
        learnerId: user.id,
        maxScore: 5,
        quizId: difficultQuiz.id,
        score: 0,
        submittedAt: new Date(Date.now() + 1_000),
      },
    });
    const easierQuiz = await app.inject({
      method: 'POST',
      url: `/api/v1/lessons/${lesson.id}/quizzes/generate`,
      headers,
      payload: { difficulty: 4 },
    });
    expect(easierQuiz.statusCode).toBe(202);
    expect(
      (
        await db.aIGenerationJob.findUniqueOrThrow({
          where: { id: easierQuiz.json<{ job: { id: string } }>().job.id },
        })
      ).inputJson,
    ).toEqual({ difficulty: 2 });
  });
});
