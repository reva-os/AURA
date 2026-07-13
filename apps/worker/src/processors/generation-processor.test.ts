import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  courseOutlineFixture,
  lessonContentFixture,
  quizFixture,
  safeClassificationFixture,
  SequenceProvider,
} from '@aura/ai/testing';
import { db } from '@aura/db';
import { GenerationProcessor } from './generation-processor.js';

class RecordingQueue {
  readonly jobs: Array<{ data: { jobId: string }; name: string }> = [];
  async add(name: string, data: { jobId: string }) {
    this.jobs.push({ data, name });
  }
}

describe('course generation worker seam', () => {
  beforeEach(async () => {
    await db.user.deleteMany({ where: { email: 'worker.learner@aura.local' } });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('turns a queued request into an active version and queues its first lesson', async () => {
    const user = await db.user.create({
      data: {
        email: 'worker.learner@aura.local',
        name: 'Worker Learner',
        passwordHash: 'not-used-by-this-test',
        learnerProfile: {
          create: {
            goals: ['Learn Python'],
            interests: ['automation'],
            level: 'beginner',
            onboardingComplete: true,
            pace: 'steady',
          },
        },
      },
    });
    const course = await db.course.create({
      data: {
        description: 'Queued course',
        level: 'beginner',
        ownerUserId: user.id,
        subject: 'Python',
        title: 'Python basics',
      },
    });
    const job = await db.aIGenerationJob.create({
      data: {
        courseId: course.id,
        idempotencyKey: `test-course-${course.id}`,
        inputJson: {
          goal: 'Python basics for practical automation',
          lessonsPerModule: 2,
          moduleCount: 2,
          targetLevel: 'beginner',
        },
        type: 'COURSE_GENERATE',
        userId: user.id,
      },
    });
    const queue = new RecordingQueue();
    const provider = new SequenceProvider([
      JSON.stringify(safeClassificationFixture),
      JSON.stringify(courseOutlineFixture),
    ]);
    const processor = new GenerationProcessor({
      database: db,
      models: {
        course: 'course-model',
        embedding: 'embedding-model',
        lesson: 'lesson-model',
        quiz: 'quiz-model',
        safety: 'safety-model',
      },
      provider,
      queue,
    });

    await processor.process('course.generate', job.id);

    const generated = await db.course.findUniqueOrThrow({
      include: { activeVersion: { include: { modules: { include: { lessons: true } } } } },
      where: { id: course.id },
    });
    expect(generated.status).toBe('ACTIVE');
    expect(generated.activeVersion?.modules).toHaveLength(2);
    expect(generated.activeVersion?.modules.flatMap((module) => module.lessons)).toHaveLength(4);
    expect(queue.jobs).toEqual([
      expect.objectContaining({ name: 'lesson.generate', data: { jobId: expect.any(String) } }),
    ]);

    const originalActiveVersionId = generated.activeVersionId;
    const revisionJob = await db.aIGenerationJob.create({
      data: {
        courseId: course.id,
        idempotencyKey: `test-course-revision-${course.id}`,
        inputJson: {
          goal: 'Python automation with more practical exercises',
          lessonsPerModule: 2,
          moduleCount: 2,
          targetLevel: 'beginner',
        },
        type: 'COURSE_GENERATE',
        userId: user.id,
      },
    });
    const revisionQueue = new RecordingQueue();
    const revisionProcessor = new GenerationProcessor({
      database: db,
      models: {
        course: 'course-model',
        embedding: 'embedding-model',
        lesson: 'lesson-model',
        quiz: 'quiz-model',
        safety: 'safety-model',
      },
      provider: new SequenceProvider([
        JSON.stringify(safeClassificationFixture),
        JSON.stringify(courseOutlineFixture),
      ]),
      queue: revisionQueue,
    });

    await revisionProcessor.process('course.generate', revisionJob.id);

    const revised = await db.course.findUniqueOrThrow({
      include: { versions: { orderBy: { version: 'asc' } } },
      where: { id: course.id },
    });
    expect(revised.activeVersionId).toBe(originalActiveVersionId);
    expect(revised.versions.map(({ status }) => status)).toEqual(['ACTIVE', 'DRAFT']);
    expect(revisionQueue.jobs).toEqual([]);
  });

  it('stores a validated lesson and queues its retrieval embeddings', async () => {
    const user = await db.user.create({
      data: {
        email: 'worker.learner@aura.local',
        name: 'Worker Learner',
        passwordHash: 'not-used-by-this-test',
      },
    });
    const course = await db.course.create({
      data: {
        description: 'Python course',
        level: 'beginner',
        ownerUserId: user.id,
        status: 'ACTIVE',
        subject: 'Python',
        title: 'Python basics',
        versions: {
          create: {
            outlineJson: courseOutlineFixture,
            status: 'ACTIVE',
            version: 1,
            modules: {
              create: {
                orderIndex: 1,
                summary: 'Start here with the core Python building blocks.',
                title: 'Foundations',
                lessons: {
                  create: {
                    difficulty: 1,
                    estimatedMinutes: 20,
                    orderIndex: 1,
                    status: 'GENERATING',
                    summary: 'Learn how variables connect useful names to values.',
                    title: 'Values and variables',
                  },
                },
              },
            },
          },
        },
      },
      include: { versions: { include: { modules: { include: { lessons: true } } } } },
    });
    const lesson = course.versions[0]?.modules[0]?.lessons[0];
    if (!lesson) throw new Error('Test lesson was not created');
    const job = await db.aIGenerationJob.create({
      data: {
        courseId: course.id,
        idempotencyKey: `test-lesson-${lesson.id}`,
        inputJson: { reason: 'test' },
        lessonId: lesson.id,
        type: 'LESSON_GENERATE',
        userId: user.id,
      },
    });
    const queue = new RecordingQueue();
    const provider = new SequenceProvider([
      JSON.stringify(safeClassificationFixture),
      JSON.stringify(lessonContentFixture),
    ]);
    const processor = new GenerationProcessor({
      database: db,
      models: {
        course: 'course-model',
        embedding: 'embedding-model',
        lesson: 'lesson-model',
        quiz: 'quiz-model',
        safety: 'safety-model',
      },
      provider,
      queue,
    });

    await processor.process('lesson.generate', job.id);

    const generatedLesson = await db.lesson.findUniqueOrThrow({
      include: { contents: true },
      where: { id: lesson.id },
    });
    expect(generatedLesson.status).toBe('READY');
    expect(generatedLesson.contents[0]?.validationStatus).toBe('VALID');
    expect(queue.jobs).toEqual([
      expect.objectContaining({ name: 'embedding.create', data: { jobId: expect.any(String) } }),
    ]);
  });

  it('stores lexical retrieval chunks when embedding dimensions are incompatible', async () => {
    const user = await db.user.create({
      data: {
        email: 'worker.learner@aura.local',
        name: 'Worker Learner',
        passwordHash: 'not-used-by-this-test',
      },
    });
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
        summary: 'Python foundations for a new learner.',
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
        summary: 'Learn values and variables.',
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
    const job = await db.aIGenerationJob.create({
      data: {
        courseId: course.id,
        idempotencyKey: `test-embedding-${content.id}`,
        inputJson: { lessonContentId: content.id },
        lessonId: lesson.id,
        type: 'EMBEDDING_CREATE',
        userId: user.id,
      },
    });
    const processor = new GenerationProcessor({
      database: db,
      models: {
        course: 'course-model',
        embedding: 'embedding-model',
        lesson: 'lesson-model',
        quiz: 'quiz-model',
        safety: 'safety-model',
      },
      provider: new SequenceProvider([]),
      queue: new RecordingQueue(),
    });

    await processor.process('embedding.create', job.id);

    const chunks = await db.embedding.findMany({ where: { lessonId: lesson.id } });
    expect(chunks).toHaveLength(2);
    expect(chunks.map((chunk) => chunk.sectionTitle)).toEqual([
      'Names for useful values',
      'Assign and update',
    ]);
    expect((await db.aIGenerationJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'SUCCEEDED',
    );
  });

  it('stores answer keys server-side for a validated generated quiz', async () => {
    const user = await db.user.create({
      data: {
        email: 'worker.learner@aura.local',
        name: 'Worker Learner',
        passwordHash: 'not-used-by-this-test',
      },
    });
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
        summary: 'Python foundations for a new learner.',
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
        summary: 'Learn values and variables.',
        title: 'Values and variables',
        contents: {
          create: {
            contentJson: lessonContentFixture,
            plainText: lessonContentFixture.summary,
            validationStatus: 'VALID',
            version: 1,
          },
        },
      },
    });
    const job = await db.aIGenerationJob.create({
      data: {
        courseId: course.id,
        idempotencyKey: `test-quiz-${lesson.id}`,
        inputJson: { difficulty: 1 },
        lessonId: lesson.id,
        type: 'QUIZ_GENERATE',
        userId: user.id,
      },
    });
    const provider = new SequenceProvider([
      JSON.stringify(safeClassificationFixture),
      JSON.stringify(quizFixture),
    ]);
    const processor = new GenerationProcessor({
      database: db,
      models: {
        course: 'course-model',
        embedding: 'embedding-model',
        lesson: 'lesson-model',
        quiz: 'quiz-model',
        safety: 'safety-model',
      },
      provider,
      queue: new RecordingQueue(),
    });

    await processor.process('quiz.generate', job.id);

    const quiz = await db.quiz.findFirstOrThrow({
      include: { questions: true },
      where: { lessonId: lesson.id },
    });
    expect(quiz.questions).toHaveLength(3);
    expect(quiz.questions[0]?.answerKeyJson).toEqual({ correctChoiceId: 'B' });
  });
});
