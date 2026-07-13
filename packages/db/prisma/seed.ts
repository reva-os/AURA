import {
  courseOutlineFixture,
  lessonContentFixture,
  quizFixture,
  tutorResponseFixture,
} from '@aura/ai/testing';
import { promptTemplates } from '@aura/ai';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const db = new PrismaClient();
const demoPassword = process.env.DEMO_PASSWORD ?? 'AuraDemo!2026';

if (process.env.NODE_ENV === 'production' && demoPassword === 'AuraDemo!2026') {
  throw new Error('Refusing to seed the documented development password in production');
}

async function main() {
  const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id });
  const learner = await db.user.upsert({
    create: {
      email: 'learner@aura.local',
      name: 'Maya Learner',
      passwordHash,
      role: 'LEARNER',
    },
    update: { name: 'Maya Learner', passwordHash, role: 'LEARNER' },
    where: { email: 'learner@aura.local' },
  });
  await db.user.upsert({
    create: {
      email: 'admin@aura.local',
      name: 'AURA Admin',
      passwordHash,
      role: 'ADMIN',
    },
    update: { name: 'AURA Admin', passwordHash, role: 'ADMIN' },
    where: { email: 'admin@aura.local' },
  });
  await db.learnerProfile.upsert({
    create: {
      baselineNotes: 'Comfortable with everyday computer tasks and basic algebra.',
      goals: ['Use Python to automate repetitive work'],
      interests: ['automation', 'data', 'creative tools'],
      level: 'beginner',
      onboardingComplete: true,
      pace: 'steady',
      userId: learner.id,
    },
    update: {
      baselineNotes: 'Comfortable with everyday computer tasks and basic algebra.',
      goals: ['Use Python to automate repetitive work'],
      interests: ['automation', 'data', 'creative tools'],
      level: 'beginner',
      onboardingComplete: true,
      pace: 'steady',
    },
    where: { userId: learner.id },
  });

  for (const prompt of promptTemplates) {
    await db.promptTemplate.upsert({
      create: {
        isActive: true,
        key: prompt.key,
        outputSchemaKey: prompt.outputSchemaKey,
        template: prompt.template,
        version: prompt.version,
      },
      update: {
        isActive: true,
        outputSchemaKey: prompt.outputSchemaKey,
        template: prompt.template,
      },
      where: { key_version: { key: prompt.key, version: prompt.version } },
    });
  }

  await db.course.deleteMany({
    where: { ownerUserId: learner.id, title: courseOutlineFixture.title },
  });
  const course = await db.course.create({
    data: {
      description: courseOutlineFixture.description,
      level: courseOutlineFixture.targetLevel,
      ownerUserId: learner.id,
      status: 'ACTIVE',
      subject: courseOutlineFixture.subject,
      title: courseOutlineFixture.title,
    },
  });
  const version = await db.courseVersion.create({
    data: {
      courseId: course.id,
      outlineJson: courseOutlineFixture,
      sourcePromptVersion: 'course_outline.generate.v1:1',
      status: 'ACTIVE',
      version: 1,
    },
  });
  await db.course.update({ data: { activeVersionId: version.id }, where: { id: course.id } });

  const topics = new Map<string, string>();
  for (const node of courseOutlineFixture.topicGraph) {
    const topic = await db.topic.create({
      data: {
        courseVersionId: version.id,
        description: `${node.topic} in practical beginner Python programs.`,
        difficulty: node.difficulty,
        name: node.topic,
        tags: ['python', 'beginner'],
      },
    });
    topics.set(node.topic, topic.id);
  }
  for (const node of courseOutlineFixture.topicGraph) {
    for (const prerequisite of node.prerequisites) {
      const fromTopicId = topics.get(prerequisite);
      const toTopicId = topics.get(node.topic);
      if (fromTopicId && toTopicId) {
        await db.topicEdge.create({
          data: { fromTopicId, relationType: 'prerequisite', toTopicId },
        });
      }
    }
  }

  let firstLessonId = '';
  for (const moduleFixture of courseOutlineFixture.modules) {
    const courseModule = await db.module.create({
      data: {
        courseVersionId: version.id,
        orderIndex: moduleFixture.orderIndex,
        summary: moduleFixture.summary,
        title: moduleFixture.title,
      },
    });
    for (const [index, lessonFixture] of moduleFixture.lessons.entries()) {
      const lesson = await db.lesson.create({
        data: {
          difficulty: lessonFixture.difficulty,
          estimatedMinutes: lessonFixture.estimatedMinutes,
          moduleId: courseModule.id,
          orderIndex: index + 1,
          status: firstLessonId ? 'SHELL' : 'READY',
          summary: lessonFixture.summary,
          title: lessonFixture.title,
        },
      });
      if (!firstLessonId) firstLessonId = lesson.id;
      for (const topicName of lessonFixture.topics) {
        const topicId = topics.get(topicName);
        if (topicId) {
          await db.lessonTopic.create({ data: { lessonId: lesson.id, topicId } });
        }
      }
    }
  }

  const lessonContent = await db.lessonContent.create({
    data: {
      contentJson: lessonContentFixture,
      lessonId: firstLessonId,
      plainText: lessonContentFixture.sections
        .flatMap((section) => [section.heading, section.body])
        .join('\n\n'),
      validationStatus: 'VALID',
      version: 1,
    },
  });
  for (const [index, section] of lessonContentFixture.sections.entries()) {
    await db.embedding.create({
      data: {
        chunkText: [section.body, ...section.examples].join('\n\n'),
        courseId: course.id,
        lessonId: firstLessonId,
        metadataJson: { chunkIndex: index, seeded: true },
        ownerId: lessonContent.id,
        ownerType: 'lesson_content',
        sectionTitle: section.heading,
      },
    });
  }
  await db.lessonProgress.create({
    data: {
      completedAt: new Date(),
      learnerId: learner.id,
      lessonId: firstLessonId,
      startedAt: new Date(Date.now() - 20 * 60 * 1_000),
      status: 'COMPLETED',
      timeSpentSeconds: 1_080,
    },
  });

  const variablesTopicId = topics.get('Variables');
  const quiz = await db.quiz.create({
    data: {
      difficulty: quizFixture.difficulty,
      lessonId: firstLessonId,
      title: quizFixture.title,
      topicId: variablesTopicId,
      questions: {
        create: quizFixture.questions.map((question, index) => ({
          answerKeyJson: { correctChoiceId: question.correctChoiceId },
          choicesJson: question.choices,
          difficulty: question.difficulty,
          explanation: question.explanation,
          orderIndex: index + 1,
          prompt: question.prompt,
          topicTags: question.topicTags,
          type: question.type,
        })),
      },
    },
    include: { questions: true },
  });
  const attempt = await db.quizAttempt.create({
    data: {
      durationSeconds: 185,
      learnerId: learner.id,
      maxScore: 3,
      quizId: quiz.id,
      score: 2,
      submittedAt: new Date(),
    },
  });
  for (const [index, question] of quiz.questions.entries()) {
    const isCorrect = index !== 2;
    await db.quizAnswer.create({
      data: {
        answerJson: { choiceId: isCorrect ? 'B' : 'A' },
        attemptId: attempt.id,
        feedback: question.explanation,
        isCorrect,
        pointsAwarded: isCorrect ? 1 : 0,
        questionId: question.id,
      },
    });
  }
  if (variablesTopicId) {
    await db.masteryScore.create({
      data: {
        confidence: 0.36,
        evidenceCount: 3,
        learnerId: learner.id,
        score: 0.57,
        topicId: variablesTopicId,
      },
    });
  }

  const tutorSession = await db.tutorSession.create({
    data: {
      courseId: course.id,
      learnerId: learner.id,
      lessonId: firstLessonId,
      title: 'Variables, explained simply',
    },
  });
  await db.tutorMessage.createMany({
    data: [
      {
        citationsJson: [],
        content: 'Can you explain variables with a simple example?',
        role: 'USER',
        safetyStatus: 'SAFE',
        sessionId: tutorSession.id,
      },
      {
        citationsJson: [],
        content: tutorResponseFixture.answer,
        role: 'ASSISTANT',
        safetyStatus: 'SAFE',
        sessionId: tutorSession.id,
      },
    ],
  });

  const generationJob = await db.aIGenerationJob.create({
    data: {
      attempts: 1,
      completedAt: new Date(),
      courseId: course.id,
      idempotencyKey: `seed:${course.id}`,
      inputJson: { goal: 'Python basics for practical automation', seeded: true },
      outputRefId: version.id,
      status: 'SUCCEEDED',
      type: 'COURSE_GENERATE',
      userId: learner.id,
    },
  });
  await db.lLMCall.createMany({
    data: [
      {
        feature: 'course',
        inputSummary: { seeded: true },
        inputTokens: 820,
        jobId: generationJob.id,
        latencyMs: 2_840,
        model: 'demo-model',
        outputTokens: 1_150,
        provider: 'openai-compatible',
        status: 'SUCCEEDED',
      },
      {
        feature: 'tutor',
        inputSummary: { seeded: true },
        inputTokens: 530,
        latencyMs: 1_260,
        model: 'demo-model',
        outputTokens: 180,
        provider: 'openai-compatible',
        status: 'SUCCEEDED',
      },
    ],
  });
  await db.aIValidationEvent.create({
    data: {
      errorJson: {},
      jobId: generationJob.id,
      safetyValid: true,
      schemaValid: true,
    },
  });
  await db.learningEvent.createMany({
    data: [
      {
        entityId: firstLessonId,
        entityType: 'lesson',
        eventType: 'lesson_completed',
        learnerId: learner.id,
        metadataJson: { seeded: true },
      },
      {
        entityId: attempt.id,
        entityType: 'quiz_attempt',
        eventType: 'quiz_submitted',
        learnerId: learner.id,
        metadataJson: { maxScore: 3, score: 2, seeded: true },
      },
    ],
  });

  process.stdout.write(
    'Seeded learner@aura.local and admin@aura.local with a complete demo journey.\n',
  );
}

try {
  await main();
} finally {
  await db.$disconnect();
}
