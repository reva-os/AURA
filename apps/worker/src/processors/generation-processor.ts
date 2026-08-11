import { randomInt } from 'node:crypto';
import {
  classifyInputPolicy,
  courseOutlineSchema,
  generateStructured,
  lessonContentSchema,
  promptTemplates,
  quizSchema,
  safetyClassificationSchema,
} from '@aura/ai';
import type { AIProvider, GenerationResult } from '@aura/ai';
import { Prisma } from '@aura/db';
import type { AIGenerationJob, PrismaClient } from '@aura/db';
import {
  adaptDifficultyFromScore,
  generateCourseRequestSchema,
  generateQuizRequestSchema,
} from '@aura/shared';
import { z } from 'zod';

interface ProcessorQueue {
  add(name: string, data: { jobId: string }): Promise<unknown>;
}

interface GenerationModels {
  course: string;
  embedding: string;
  lesson: string;
  quiz: string;
  safety: string;
}

interface GenerationProcessorOptions {
  database: PrismaClient;
  models: GenerationModels;
  provider: AIProvider;
  queue: ProcessorQueue;
}

type QuizQuestion = z.infer<typeof quizSchema>['questions'][number];

const template = (key: string) => {
  const found = promptTemplates.find((item) => item.key === key);
  if (!found) throw new Error(`Prompt template ${key} is not registered`);
  return found;
};

const scorePercent = (score: number | null, maxScore: number | null) =>
  maxScore ? ((score ?? 0) / maxScore) * 100 : 0;
const choiceIds = ['A', 'B', 'C', 'D'] as const;

function shuffle<T>(items: T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex] as T, shuffled[index] as T];
  }
  return shuffled;
}

function randomizeQuestionChoices(question: QuizQuestion) {
  const shuffledChoices = shuffle(question.choices);
  const correctIndex = shuffledChoices.findIndex(
    (choice) => choice.id === question.correctChoiceId,
  );
  const originalIndex = choiceIds.indexOf(question.correctChoiceId);
  if (correctIndex === originalIndex && correctIndex >= 0) {
    const swapIndex = (correctIndex + 1) % shuffledChoices.length;
    [shuffledChoices[correctIndex], shuffledChoices[swapIndex]] = [
      shuffledChoices[swapIndex] as QuizQuestion['choices'][number],
      shuffledChoices[correctIndex] as QuizQuestion['choices'][number],
    ];
  }
  const shuffled = shuffledChoices.map((choice, index) => {
    const id = choiceIds[index];
    if (!id) throw new Error('Quiz questions must have exactly four choices');
    return {
      originalId: choice.id,
      randomized: { id, text: choice.text },
    };
  });
  const correctChoiceId =
    shuffled.find((choice) => choice.originalId === question.correctChoiceId)?.randomized.id ??
    question.correctChoiceId;
  return {
    choices: shuffled.map((choice) => choice.randomized),
    correctChoiceId,
  };
}

export class GenerationProcessor {
  constructor(private readonly options: GenerationProcessorOptions) {}

  async process(name: string, jobId: string) {
    const job = await this.options.database.aIGenerationJob.update({
      data: {
        attempts: { increment: 1 },
        completedAt: null,
        error: null,
        startedAt: new Date(),
        status: 'RUNNING',
      },
      where: { id: jobId },
    });

    try {
      if (name === 'course.generate') {
        await this.generateCourse(job);
        return;
      }
      if (name === 'lesson.generate') {
        await this.generateLesson(job);
        return;
      }
      if (name === 'embedding.create') {
        await this.createEmbeddings(job);
        return;
      }
      if (name === 'quiz.generate') {
        await this.generateQuiz(job);
        return;
      }
      throw new Error(`Unsupported generation job: ${name}`);
    } catch (error) {
      await this.options.database.$transaction([
        this.options.database.aIGenerationJob.update({
          data: {
            completedAt: new Date(),
            error: error instanceof Error ? error.message : 'Unknown generation error',
            status: 'FAILED',
          },
          where: { id: job.id },
        }),
        ...(job.type === 'COURSE_GENERATE' && job.courseId
          ? [
              this.options.database.course.updateMany({
                data: { status: 'FAILED' as const },
                where: { activeVersionId: null, id: job.courseId },
              }),
            ]
          : []),
        ...(job.type === 'LESSON_GENERATE' && job.lessonId
          ? [
              this.options.database.lesson.update({
                data: { status: 'FAILED' as const },
                where: { id: job.lessonId },
              }),
            ]
          : []),
      ]);
      throw error;
    }
  }

  private async recordCalls(
    jobId: string,
    feature: string,
    model: string,
    calls: GenerationResult[],
    promptKey: string,
  ) {
    const prompt = await this.options.database.promptTemplate.findFirst({
      where: { isActive: true, key: promptKey },
    });
    await this.options.database.lLMCall.createMany({
      data: calls.map((call, retryCount) => ({
        feature,
        inputSummary: { jobId, outputSchema: promptKey },
        inputTokens: call.usage.inputTokens,
        jobId,
        latencyMs: call.latencyMs,
        model: call.model || model,
        outputTokens: call.usage.outputTokens,
        promptTemplateId: prompt?.id,
        provider: this.options.provider.name,
        retryCount,
        status: 'SUCCEEDED',
      })),
    });
  }

  private async generateCourse(job: AIGenerationJob) {
    if (!job.courseId) throw new Error('Course generation job is missing courseId');
    const input = generateCourseRequestSchema.parse(job.inputJson);
    const policy = classifyInputPolicy(input.goal);
    const context = await this.options.database.course.findFirstOrThrow({
      include: { owner: { include: { learnerProfile: true } } },
      where: { id: job.courseId, ownerUserId: job.userId },
    });

    const safetyPrompt = template('safety.classify.v1');
    const safety = await generateStructured({
      maxRetries: 1,
      messages: [
        { content: safetyPrompt.template, role: 'system' },
        { content: input.goal, role: 'user' },
      ],
      model: this.options.models.safety,
      outputSchema: safetyClassificationSchema,
      outputSchemaName: 'safety_classification.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'safety',
      this.options.models.safety,
      safety.calls,
      safetyPrompt.key,
    );

    if (!safety.data.allowed) {
      await this.options.database.aIValidationEvent.create({
        data: {
          errorJson: { category: safety.data.category, rationale: safety.data.rationale },
          jobId: job.id,
          safetyValid: false,
          schemaValid: true,
        },
      });
      throw new Error(safety.data.learnerMessage);
    }

    const coursePrompt = template('course_outline.generate.v1');
    const generated = await generateStructured({
      maxRetries: 2,
      messages: [
        { content: coursePrompt.template, role: 'system' },
        {
          content: JSON.stringify({
            learner: {
              baselineNotes: context.owner.learnerProfile?.baselineNotes,
              interests: context.owner.learnerProfile?.interests,
              pace: context.owner.learnerProfile?.pace,
            },
            request: input,
            schema: z.toJSONSchema(courseOutlineSchema),
          }),
          role: 'user',
        },
      ],
      model: this.options.models.course,
      outputSchema: courseOutlineSchema,
      outputSchemaName: 'course_outline.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'course',
      this.options.models.course,
      generated.calls,
      coursePrompt.key,
    );

    const stored = await this.options.database.$transaction(async (transaction) => {
      const latestVersion = await transaction.courseVersion.aggregate({
        _max: { version: true },
        where: { courseId: context.id },
      });
      const isRegeneration = latestVersion._max.version !== null;
      const version = await transaction.courseVersion.create({
        data: {
          courseId: context.id,
          outlineJson: generated.data as Prisma.InputJsonValue,
          sourcePromptVersion: `${coursePrompt.key}:${coursePrompt.version}`,
          status: isRegeneration ? 'DRAFT' : 'ACTIVE',
          version: (latestVersion._max.version ?? 0) + 1,
        },
      });

      const topics = new Map<string, string>();
      for (const graphNode of generated.data.topicGraph) {
        const topic = await transaction.topic.create({
          data: {
            courseVersionId: version.id,
            description: `Topic in ${generated.data.title}: ${graphNode.topic}`,
            difficulty: graphNode.difficulty,
            name: graphNode.topic,
            tags: [],
          },
        });
        topics.set(graphNode.topic.toLowerCase(), topic.id);
      }

      for (const graphNode of generated.data.topicGraph) {
        const toTopicId = topics.get(graphNode.topic.toLowerCase());
        if (!toTopicId) continue;
        for (const prerequisite of graphNode.prerequisites) {
          const fromTopicId = topics.get(prerequisite.toLowerCase());
          if (fromTopicId) {
            await transaction.topicEdge.create({
              data: { fromTopicId, relationType: 'prerequisite', toTopicId },
            });
          }
        }
      }

      let firstLessonId: string | undefined;
      for (const generatedModule of generated.data.modules) {
        const courseModule = await transaction.module.create({
          data: {
            courseVersionId: version.id,
            orderIndex: generatedModule.orderIndex,
            summary: generatedModule.summary,
            title: generatedModule.title,
          },
        });
        for (const [lessonIndex, generatedLesson] of generatedModule.lessons.entries()) {
          const lesson = await transaction.lesson.create({
            data: {
              difficulty: generatedLesson.difficulty,
              estimatedMinutes: generatedLesson.estimatedMinutes,
              moduleId: courseModule.id,
              orderIndex: lessonIndex + 1,
              summary: generatedLesson.summary,
              title: generatedLesson.title,
            },
          });
          firstLessonId ??= lesson.id;
          for (const topicName of generatedLesson.topics) {
            const topicId = topics.get(topicName.toLowerCase());
            if (topicId) {
              await transaction.lessonTopic.create({
                data: { lessonId: lesson.id, topicId },
              });
            }
          }
        }
      }
      if (!firstLessonId) throw new Error('Generated course has no lesson to start');

      const lessonJob = isRegeneration
        ? null
        : await transaction.aIGenerationJob.create({
            data: {
              courseId: context.id,
              idempotencyKey: `lesson:${firstLessonId}:v1`,
              inputJson: { reason: 'first_lesson' },
              lessonId: firstLessonId,
              type: 'LESSON_GENERATE',
              userId: job.userId,
            },
          });
      if (!isRegeneration) {
        await transaction.lesson.update({
          data: { status: 'GENERATING' },
          where: { id: firstLessonId },
        });
        await transaction.course.update({
          data: {
            activeVersionId: version.id,
            description: policy.notice
              ? `${policy.notice} ${generated.data.description}`
              : generated.data.description,
            level: generated.data.targetLevel,
            status: 'ACTIVE',
            subject: generated.data.subject,
            title: generated.data.title,
          },
          where: { id: context.id },
        });
      }
      await transaction.aIGenerationJob.update({
        data: {
          completedAt: new Date(),
          error: null,
          outputRefId: version.id,
          status: 'SUCCEEDED',
        },
        where: { id: job.id },
      });
      await transaction.aIValidationEvent.create({
        data: {
          errorJson: {},
          jobId: job.id,
          repairAttempted: generated.repairCount > 0,
          safetyValid: true,
          schemaValid: true,
        },
      });
      return lessonJob;
    });

    if (stored) await this.options.queue.add('lesson.generate', { jobId: stored.id });
  }

  private async generateLesson(job: AIGenerationJob) {
    if (!job.lessonId || !job.courseId) {
      throw new Error('Lesson generation job is missing lesson or course context');
    }
    const lesson = await this.options.database.lesson.findFirstOrThrow({
      include: {
        module: {
          include: {
            courseVersion: { include: { course: true } },
          },
        },
        topics: { include: { topic: true } },
      },
      where: { id: job.lessonId, module: { courseVersion: { courseId: job.courseId } } },
    });

    const safetyPrompt = template('safety.classify.v1');
    const safety = await generateStructured({
      maxRetries: 1,
      messages: [
        { content: safetyPrompt.template, role: 'system' },
        { content: `${lesson.title}\n${lesson.summary}`, role: 'user' },
      ],
      model: this.options.models.safety,
      outputSchema: safetyClassificationSchema,
      outputSchemaName: 'safety_classification.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'safety',
      this.options.models.safety,
      safety.calls,
      safetyPrompt.key,
    );
    if (!safety.data.allowed) throw new Error(safety.data.learnerMessage);

    const latestCourseAttempt = await this.options.database.quizAttempt.findFirst({
      include: { quiz: true },
      orderBy: { submittedAt: 'desc' },
      where: {
        learnerId: job.userId,
        submittedAt: { not: null },
        quiz: {
          lesson: {
            module: { courseVersion: { courseId: job.courseId } },
          },
        },
      },
    });
    const adaptiveDifficulty = latestCourseAttempt
      ? adaptDifficultyFromScore({
          currentDifficulty: latestCourseAttempt.quiz.difficulty,
          scorePercent: scorePercent(latestCourseAttempt.score, latestCourseAttempt.maxScore),
        })
      : lesson.difficulty;
    const lessonPrompt = template('lesson_content.generate.v1');
    const generated = await generateStructured({
      maxRetries: 2,
      messages: [
        { content: lessonPrompt.template, role: 'system' },
        {
          content: JSON.stringify({
            course: {
              description: lesson.module.courseVersion.course.description,
              level: lesson.module.courseVersion.course.level,
              subject: lesson.module.courseVersion.course.subject,
              title: lesson.module.courseVersion.course.title,
            },
            lesson: {
              difficulty: adaptiveDifficulty,
              estimatedMinutes: lesson.estimatedMinutes,
              summary: lesson.summary,
              title: lesson.title,
              topics: lesson.topics.map(({ topic }) => topic.name),
            },
            schema: z.toJSONSchema(lessonContentSchema),
          }),
          role: 'user',
        },
      ],
      model: this.options.models.lesson,
      outputSchema: lessonContentSchema,
      outputSchemaName: 'lesson_content.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'lesson',
      this.options.models.lesson,
      generated.calls,
      lessonPrompt.key,
    );

    const plainText = [
      generated.data.lessonTitle,
      ...generated.data.learningObjectives,
      ...generated.data.sections.flatMap((section) => [
        section.heading,
        section.body,
        ...section.examples,
        ...section.keyTerms.flatMap((term) => [term.term, term.definition]),
      ]),
      generated.data.summary,
    ].join('\n\n');

    const embeddingJob = await this.options.database.$transaction(async (transaction) => {
      const latest = await transaction.lessonContent.aggregate({
        _max: { version: true },
        where: { lessonId: lesson.id },
      });
      const content = await transaction.lessonContent.create({
        data: {
          contentJson: generated.data as Prisma.InputJsonValue,
          lessonId: lesson.id,
          plainText,
          validationStatus: 'VALID',
          version: (latest._max.version ?? 0) + 1,
        },
      });
      await transaction.lesson.update({
        data: { difficulty: adaptiveDifficulty, status: 'READY' },
        where: { id: lesson.id },
      });
      await transaction.aIGenerationJob.update({
        data: {
          completedAt: new Date(),
          error: null,
          outputRefId: content.id,
          status: 'SUCCEEDED',
        },
        where: { id: job.id },
      });
      await transaction.aIValidationEvent.create({
        data: {
          errorJson: {},
          jobId: job.id,
          repairAttempted: generated.repairCount > 0,
          safetyValid: true,
          schemaValid: true,
        },
      });
      return transaction.aIGenerationJob.create({
        data: {
          courseId: job.courseId,
          idempotencyKey: `embedding:${content.id}`,
          inputJson: { lessonContentId: content.id },
          lessonId: lesson.id,
          type: 'EMBEDDING_CREATE',
          userId: job.userId,
        },
      });
    });

    await this.options.queue.add('embedding.create', { jobId: embeddingJob.id });
  }

  private async createEmbeddings(job: AIGenerationJob) {
    if (!job.lessonId || !job.courseId) {
      throw new Error('Embedding job is missing lesson or course context');
    }
    const input = z.object({ lessonContentId: z.uuid() }).parse(job.inputJson);
    const content = await this.options.database.lessonContent.findFirstOrThrow({
      include: { lesson: true },
      where: { id: input.lessonContentId, lessonId: job.lessonId },
    });
    const lessonData = lessonContentSchema.parse(content.contentJson);
    const chunks = lessonData.sections.map((section, index) => ({
      metadata: {
        chunkIndex: index,
        contentVersion: content.version,
        lessonTitle: lessonData.lessonTitle,
      },
      sectionTitle: section.heading,
      text: [
        section.heading,
        section.body,
        ...section.examples,
        ...section.keyTerms.map((term) => `${term.term}: ${term.definition}`),
      ].join('\n\n'),
    }));
    const embedded = await this.options.provider.embed(
      chunks.map((chunk) => chunk.text),
      this.options.models.embedding,
    );

    await this.options.database.embedding.deleteMany({ where: { lessonId: job.lessonId } });
    const storedIds: string[] = [];
    for (const [index, chunk] of chunks.entries()) {
      const stored = await this.options.database.embedding.create({
        data: {
          chunkText: chunk.text,
          courseId: job.courseId,
          lessonId: job.lessonId,
          metadataJson: chunk.metadata,
          ownerId: content.id,
          ownerType: 'lesson_content',
          sectionTitle: chunk.sectionTitle,
        },
      });
      storedIds.push(stored.id);
      const vector = embedded.vectors[index];
      if (embedded.dimensions === 1_536 && vector?.length === 1_536) {
        const literal = `[${vector.join(',')}]`;
        await this.options.database.$executeRaw(
          Prisma.sql`UPDATE "Embedding" SET "vector" = ${literal}::vector WHERE "id" = ${stored.id}::uuid`,
        );
      }
    }

    await this.options.database.$transaction([
      this.options.database.lLMCall.create({
        data: {
          feature: 'embedding',
          inputSummary: {
            chunkCount: chunks.length,
            dimensions: embedded.dimensions,
            semanticIndexUsed: embedded.dimensions === 1_536,
          },
          inputTokens: embedded.usage.inputTokens,
          jobId: job.id,
          latencyMs: embedded.latencyMs,
          model: embedded.model,
          provider: this.options.provider.name,
          status: 'SUCCEEDED',
        },
      }),
      this.options.database.aIGenerationJob.update({
        data: {
          completedAt: new Date(),
          error: null,
          outputRefId: storedIds[0],
          status: 'SUCCEEDED',
        },
        where: { id: job.id },
      }),
    ]);
  }

  private async generateQuiz(job: AIGenerationJob) {
    if (!job.lessonId || !job.courseId) {
      throw new Error('Quiz generation job is missing lesson or course context');
    }
    const input = generateQuizRequestSchema.parse(job.inputJson);
    const lesson = await this.options.database.lesson.findFirstOrThrow({
      include: {
        contents: { orderBy: { version: 'desc' }, take: 1 },
        topics: { include: { topic: true } },
      },
      where: { id: job.lessonId },
    });
    const content = lesson.contents[0];
    if (!content) throw new Error('Quiz generation requires validated lesson content');

    const safetyPrompt = template('safety.classify.v1');
    const safety = await generateStructured({
      maxRetries: 1,
      messages: [
        { content: safetyPrompt.template, role: 'system' },
        { content: `${lesson.title}\n${lesson.summary}`, role: 'user' },
      ],
      model: this.options.models.safety,
      outputSchema: safetyClassificationSchema,
      outputSchemaName: 'safety_classification.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'safety',
      this.options.models.safety,
      safety.calls,
      safetyPrompt.key,
    );
    if (!safety.data.allowed) throw new Error(safety.data.learnerMessage);

    const previousQuiz = input.retake
      ? await this.options.database.quiz.findFirst({
          include: { questions: { orderBy: { orderIndex: 'asc' } } },
          where: { id: input.retake.previousQuizId, lessonId: lesson.id },
        })
      : null;
    const quizPrompt = template('quiz.generate.v1');
    const generated = await generateStructured({
      maxRetries: 2,
      messages: [
        { content: quizPrompt.template, role: 'system' },
        {
          content: JSON.stringify({
            difficulty: input.difficulty,
            lesson: lessonContentSchema.parse(content.contentJson),
            retake: input.retake
              ? {
                  instruction:
                    input.retake.style === 'reframed_questions'
                      ? 'Create a retake that assesses the same lesson content with differently framed prompts, examples, and distractors. Do not copy prior wording.'
                      : 'Create a retake with different questions from the same lesson content. Avoid repeating prior prompts and examples.',
                  previousQuestionPrompts:
                    previousQuiz?.questions.map((question) => question.prompt) ?? [],
                  style: input.retake.style,
                }
              : undefined,
            schema: z.toJSONSchema(quizSchema),
            topics: lesson.topics.map(({ topic }) => topic.name),
          }),
          role: 'user',
        },
      ],
      model: this.options.models.quiz,
      outputSchema: quizSchema,
      outputSchemaName: 'quiz.v1',
      provider: this.options.provider,
    });
    await this.recordCalls(
      job.id,
      'quiz',
      this.options.models.quiz,
      generated.calls,
      quizPrompt.key,
    );

    await this.options.database.$transaction(async (transaction) => {
      const quiz = await transaction.quiz.create({
        data: {
          difficulty: input.difficulty,
          generatedByJobId: job.id,
          lessonId: lesson.id,
          topicId: lesson.topics[0]?.topicId,
          title: generated.data.title,
          questions: {
            create: generated.data.questions.map((question, orderIndex) => {
              const randomized = randomizeQuestionChoices(question);
              return {
                answerKeyJson: { correctChoiceId: randomized.correctChoiceId },
                choicesJson: randomized.choices,
                difficulty: question.difficulty,
                explanation: question.explanation,
                orderIndex: orderIndex + 1,
                prompt: question.prompt,
                topicTags: question.topicTags,
                type: question.type,
              };
            }),
          },
        },
      });
      await transaction.aIGenerationJob.update({
        data: { completedAt: new Date(), error: null, outputRefId: quiz.id, status: 'SUCCEEDED' },
        where: { id: job.id },
      });
      await transaction.aIValidationEvent.create({
        data: {
          errorJson: {},
          jobId: job.id,
          repairAttempted: generated.repairCount > 0,
          safetyValid: true,
          schemaValid: true,
        },
      });
    });
  }
}
