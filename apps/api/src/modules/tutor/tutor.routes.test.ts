import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  courseOutlineFixture,
  lessonContentFixture,
  safeClassificationFixture,
  SequenceProvider,
  tutorResponseFixture,
} from '@aura/ai/testing';
import { db } from '@aura/db';
import { tutorSessionResponseSchema } from '@aura/shared';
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

describe('contextual tutor HTTP contract', () => {
  beforeEach(async () => {
    await db.user.deleteMany({ where: { email: 'tutor.learner@aura.local' } });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('grounds a streamed answer in internal lesson chunks and persists the conversation', async () => {
    const provider = new SequenceProvider([
      JSON.stringify(safeClassificationFixture),
      JSON.stringify(tutorResponseFixture),
      JSON.stringify(safeClassificationFixture),
      JSON.stringify(tutorResponseFixture),
    ]);
    const app = createApp({
      ai: {
        embeddingModel: 'embedding-model',
        provider,
        safetyModel: 'safety-model',
        tutorModel: 'tutor-model',
      },
      auth,
      database: db,
      logger: false,
      webOrigin: 'http://127.0.0.1:3000',
    });
    const user = await db.user.create({
      data: {
        email: 'tutor.learner@aura.local',
        name: 'Tutor Learner',
        passwordHash: await argon2.hash('SecurePass123!'),
      },
    });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: user.email, password: 'SecurePass123!' },
    });
    const headers = {
      authorization: `Bearer ${login.json<{ accessToken: string }>().accessToken}`,
    };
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
      data: {
        courseId: course.id,
        outlineJson: courseOutlineFixture,
        status: 'ACTIVE',
        version: 1,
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
    const content = await db.lessonContent.create({
      data: {
        contentJson: lessonContentFixture,
        lessonId: lesson.id,
        plainText: lessonContentFixture.summary,
        validationStatus: 'VALID',
        version: 1,
      },
    });
    const chunk = await db.embedding.create({
      data: {
        chunkText: 'A variable gives a value a memorable name so it can be used later.',
        courseId: course.id,
        lessonId: lesson.id,
        metadataJson: {},
        ownerId: content.id,
        ownerType: 'lesson_content',
        sectionTitle: 'Names for useful values',
      },
    });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tutor/sessions',
      headers,
      payload: { courseId: course.id, lessonId: lesson.id },
    });
    expect(created.statusCode).toBe(201);
    const session = tutorSessionResponseSchema.parse(created.json()).session;
    const answer = await app.inject({
      method: 'POST',
      url: `/api/v1/tutor/sessions/${session.id}/messages`,
      headers: { ...headers, origin: 'http://127.0.0.1:3000' },
      payload: { content: 'Can you explain variables with a simple example?' },
    });

    expect(answer.statusCode).toBe(200);
    expect(answer.headers['access-control-allow-credentials']).toBe('true');
    expect(answer.headers['access-control-allow-origin']).toBe('http://127.0.0.1:3000');
    expect(answer.headers['content-type']).toContain('text/event-stream');
    expect(answer.body).toContain(tutorResponseFixture.answer);
    expect(answer.body).toContain(tutorResponseFixture.example);
    expect(answer.body).toContain(chunk.id);
    expect(await db.tutorMessage.count({ where: { sessionId: session.id } })).toBe(2);
    const followUp = await app.inject({
      method: 'POST',
      url: `/api/v1/tutor/sessions/${session.id}/messages`,
      headers: { ...headers, origin: 'http://127.0.0.1:3000' },
      payload: { content: 'Can you give another example from that answer?' },
    });
    expect(followUp.statusCode).toBe(200);
    const tutorPromptPayload = provider.requests[3]?.messages.find(
      (message) => message.role === 'user',
    )?.content;
    expect(tutorPromptPayload).toContain('priorConversation');
    expect(tutorPromptPayload).toContain(tutorResponseFixture.answer);
    expect(tutorPromptPayload).toContain('Use the example field');
    await app.close();
  });
});
