import {
  classifyInputPolicy,
  generateStructured,
  promptTemplates,
  safetyClassificationSchema,
  tutorResponseSchema,
} from '@aura/ai';
import type { AIProvider } from '@aura/ai';
import { Prisma } from '@aura/db';
import type { PrismaClient } from '@aura/db';
import {
  createTutorSessionSchema,
  errorResponseSchema,
  messageResponseSchema,
  tutorConversationResponseSchema,
  tutorMessageRequestSchema,
  tutorSessionListResponseSchema,
  tutorSessionResponseSchema,
} from '@aura/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAccessToken } from '../../common/authentication.js';
import {
  defaultUsageLimits,
  enforceTutorLimit,
  type UsageLimits,
} from '../../common/usage-limits.js';

export interface TutorAIConfig {
  embeddingModel: string;
  provider: AIProvider;
  safetyModel: string;
  tutorModel: string;
}

interface TutorRoutesOptions {
  ai: TutorAIConfig;
  database: PrismaClient;
  usageLimits?: UsageLimits;
  webOrigin?: string;
}

interface RetrievedChunk {
  chunkText: string;
  id: string;
  lessonId: string;
  sectionTitle: string | null;
}

const sessionParams = z.object({ sessionId: z.uuid() });
const storedCitationsSchema = z.array(
  z.object({ chunkId: z.uuid(), lessonId: z.uuid(), sectionTitle: z.string() }),
);

const sessionPayload = (session: {
  courseId: string;
  createdAt: Date;
  id: string;
  lessonId: string | null;
  title: string;
}) => ({
  courseId: session.courseId,
  createdAt: session.createdAt.toISOString(),
  id: session.id,
  lessonId: session.lessonId,
  title: session.title,
});

const getPrompt = (key: string) => {
  const prompt = promptTemplates.find((item) => item.key === key);
  if (!prompt) throw new Error(`Prompt ${key} is unavailable`);
  return prompt;
};

async function retrieveContext(
  database: PrismaClient,
  ai: TutorAIConfig,
  courseId: string,
  lessonId: string | null,
  question: string,
) {
  const embedded = await ai.provider.embed([question], ai.embeddingModel);
  const vector = embedded.vectors[0];
  let chunks: RetrievedChunk[] = [];

  if (embedded.dimensions === 1_536 && vector?.length === 1_536) {
    const literal = `[${vector.join(',')}]`;
    chunks = await database.$queryRaw<RetrievedChunk[]>(Prisma.sql`
      SELECT "id", "chunkText", "lessonId", "sectionTitle"
      FROM "Embedding"
      WHERE "courseId" = ${courseId}::uuid
        AND (${lessonId}::uuid IS NULL OR "lessonId" = ${lessonId}::uuid)
        AND "vector" IS NOT NULL
      ORDER BY "vector" <=> ${literal}::vector
      LIMIT 5
    `);
  }

  if (!chunks.length) {
    chunks = await database.$queryRaw<RetrievedChunk[]>(Prisma.sql`
      SELECT "id", "chunkText", "lessonId", "sectionTitle"
      FROM "Embedding"
      WHERE "courseId" = ${courseId}::uuid
        AND (${lessonId}::uuid IS NULL OR "lessonId" = ${lessonId}::uuid)
        AND "searchVector" @@ plainto_tsquery('english', ${question})
      ORDER BY ts_rank("searchVector", plainto_tsquery('english', ${question})) DESC
      LIMIT 5
    `);
  }

  if (!chunks.length) {
    chunks = await database.$queryRaw<RetrievedChunk[]>(Prisma.sql`
      SELECT "id", "chunkText", "lessonId", "sectionTitle"
      FROM "Embedding"
      WHERE "courseId" = ${courseId}::uuid
        AND (${lessonId}::uuid IS NULL OR "lessonId" = ${lessonId}::uuid)
      ORDER BY "createdAt" ASC
      LIMIT 3
    `);
  }

  return { chunks, embeddingTelemetry: embedded };
}

export async function registerTutorRoutes(
  app: FastifyInstance,
  {
    ai,
    database,
    usageLimits = defaultUsageLimits,
    webOrigin = 'http://localhost:3000',
  }: TutorRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/sessions',
    {
      schema: {
        body: createTutorSessionSchema,
        response: {
          201: tutorSessionResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Tutor'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const course = await database.course.findFirst({
        where: { deletedAt: null, id: request.body.courseId, ownerUserId: auth.sub },
      });
      if (!course) {
        return reply.code(404).send({
          error: { code: 'COURSE_NOT_FOUND', details: {}, message: 'Course was not found' },
        });
      }
      if (request.body.lessonId) {
        const lesson = await database.lesson.findFirst({
          where: {
            id: request.body.lessonId,
            module: { courseVersion: { courseId: course.id } },
          },
        });
        if (!lesson) {
          return reply.code(404).send({
            error: { code: 'LESSON_NOT_FOUND', details: {}, message: 'Lesson was not found' },
          });
        }
      }
      const session = await database.tutorSession.create({
        data: {
          courseId: course.id,
          learnerId: auth.sub,
          lessonId: request.body.lessonId,
          title: request.body.title ?? 'Lesson tutor',
        },
      });
      return reply.code(201).send({ session: sessionPayload(session) });
    },
  );

  routes.get(
    '/sessions',
    {
      schema: {
        response: { 200: tutorSessionListResponseSchema, 401: errorResponseSchema },
        tags: ['Tutor'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const sessions = await database.tutorSession.findMany({
        orderBy: { updatedAt: 'desc' },
        where: { deletedAt: null, learnerId: auth.sub },
      });
      return reply.send({ sessions: sessions.map(sessionPayload) });
    },
  );

  routes.get(
    '/sessions/:sessionId',
    {
      schema: {
        params: sessionParams,
        response: {
          200: tutorConversationResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Tutor'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      if (!(await enforceTutorLimit(database, reply, auth.sub, usageLimits.tutorMessagesPerHour)))
        return;
      const session = await database.tutorSession.findFirst({
        include: { messages: { orderBy: { createdAt: 'asc' } } },
        where: { deletedAt: null, id: request.params.sessionId, learnerId: auth.sub },
      });
      if (!session) {
        return reply.code(404).send({
          error: { code: 'SESSION_NOT_FOUND', details: {}, message: 'Tutor session was not found' },
        });
      }
      return reply.send({
        messages: session.messages.map((message) => ({
          citations: storedCitationsSchema.parse(message.citationsJson),
          content: message.content,
          createdAt: message.createdAt.toISOString(),
          id: message.id,
          role: message.role,
          safetyStatus: message.safetyStatus,
        })),
        session: sessionPayload(session),
      });
    },
  );

  routes.delete(
    '/sessions/:sessionId',
    {
      schema: {
        params: sessionParams,
        response: {
          200: messageResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
        tags: ['Tutor'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const result = await database.tutorSession.updateMany({
        data: { deletedAt: new Date() },
        where: { deletedAt: null, id: request.params.sessionId, learnerId: auth.sub },
      });
      if (!result.count) {
        return reply.code(404).send({
          error: { code: 'SESSION_NOT_FOUND', details: {}, message: 'Tutor session was not found' },
        });
      }
      return reply.send({ message: 'Tutor session archived' });
    },
  );

  routes.post(
    '/sessions/:sessionId/messages',
    {
      schema: {
        body: tutorMessageRequestSchema,
        params: sessionParams,
        tags: ['Tutor'],
      },
    },
    async (request, reply) => {
      const auth = await requireAccessToken(request, reply);
      if (!auth) return;
      const session = await database.tutorSession.findFirst({
        where: { deletedAt: null, id: request.params.sessionId, learnerId: auth.sub },
      });
      if (!session) {
        return reply.code(404).send({
          error: { code: 'SESSION_NOT_FOUND', details: {}, message: 'Tutor session was not found' },
        });
      }
      const deterministicPolicy = classifyInputPolicy(request.body.content);
      if (!deterministicPolicy.allowed) {
        await database.tutorMessage.create({
          data: {
            citationsJson: [],
            content: request.body.content,
            role: 'USER',
            safetyStatus: 'BLOCKED',
            sessionId: session.id,
          },
        });
        return reply.code(422).send({
          error: {
            code: 'CONTENT_POLICY_BLOCKED',
            details: { category: deterministicPolicy.category },
            message: deterministicPolicy.learnerMessage,
          },
        });
      }

      const safetyPrompt = getPrompt('safety.classify.v1');
      const safety = await generateStructured({
        maxRetries: 1,
        messages: [
          { content: safetyPrompt.template, role: 'system' },
          { content: request.body.content, role: 'user' },
        ],
        model: ai.safetyModel,
        outputSchema: safetyClassificationSchema,
        outputSchemaName: 'safety_classification.v1',
        provider: ai.provider,
      });
      if (!safety.data.allowed) {
        return reply.code(422).send({
          error: {
            code: 'CONTENT_POLICY_BLOCKED',
            details: { category: safety.data.category },
            message: safety.data.learnerMessage,
          },
        });
      }

      const { chunks, embeddingTelemetry } = await retrieveContext(
        database,
        ai,
        session.courseId,
        session.lessonId,
        request.body.content,
      );
      if (!chunks.length) {
        return reply.code(422).send({
          error: {
            code: 'LESSON_CONTEXT_UNAVAILABLE',
            details: {},
            message: 'Generate the lesson before asking its tutor a question',
          },
        });
      }

      const recentMessages = await database.tutorMessage.findMany({
        orderBy: { createdAt: 'asc' },
        take: 8,
        where: { sessionId: session.id, safetyStatus: { not: 'BLOCKED' } },
      });
      const tutorPrompt = getPrompt('tutor.answer.v1');
      const generated = await generateStructured({
        maxRetries: 2,
        messages: [
          { content: tutorPrompt.template, role: 'system' },
          {
            content: JSON.stringify({
              contextBoundary: 'AURA_LESSON_CONTEXT',
              lessonChunks: chunks,
              priorConversation: recentMessages.map((message) => ({
                content: message.content,
                role: message.role,
              })),
              question: request.body.content,
              responseRules: [
                'Answer only if the question is related to the lesson chunks or prior tutor answer.',
                'Use the example field when a concrete example would help the learner.',
                'If the question is unrelated, briefly say what lesson topic you can help with instead.',
              ],
              schema: z.toJSONSchema(tutorResponseSchema),
            }),
            role: 'user',
          },
        ],
        model: ai.tutorModel,
        outputSchema: tutorResponseSchema,
        outputSchemaName: 'tutor_response.v1',
        provider: ai.provider,
      });
      const citations = chunks.map((chunk) => ({
        chunkId: chunk.id,
        lessonId: chunk.lessonId,
        sectionTitle: chunk.sectionTitle ?? 'Lesson context',
      }));
      const responseData = deterministicPolicy.notice
        ? { ...generated.data, answer: `${deterministicPolicy.notice}\n\n${generated.data.answer}` }
        : generated.data;
      const assistantContent = responseData.example
        ? `${responseData.answer}\n\nExample: ${responseData.example}`
        : responseData.answer;
      const [, assistantMessage] = await database.$transaction([
        database.tutorMessage.create({
          data: {
            citationsJson: [],
            content: request.body.content,
            role: 'USER',
            safetyStatus: 'SAFE',
            sessionId: session.id,
          },
        }),
        database.tutorMessage.create({
          data: {
            citationsJson: citations,
            content: assistantContent,
            role: 'ASSISTANT',
            safetyStatus: generated.data.safetyFlags.length ? 'FLAGGED' : 'SAFE',
            sessionId: session.id,
          },
        }),
        database.lLMCall.create({
          data: {
            feature: 'embedding',
            inputSummary: { chunkScope: session.lessonId ? 'lesson' : 'course' },
            inputTokens: embeddingTelemetry.usage.inputTokens,
            latencyMs: embeddingTelemetry.latencyMs,
            model: embeddingTelemetry.model,
            provider: ai.provider.name,
            status: 'SUCCEEDED',
          },
        }),
        ...safety.calls.map((call, retryCount) =>
          database.lLMCall.create({
            data: {
              feature: 'safety',
              inputSummary: { sessionId: session.id },
              inputTokens: call.usage.inputTokens,
              latencyMs: call.latencyMs,
              model: call.model,
              outputTokens: call.usage.outputTokens,
              provider: ai.provider.name,
              retryCount,
              status: 'SUCCEEDED',
            },
          }),
        ),
        ...generated.calls.map((call, retryCount) =>
          database.lLMCall.create({
            data: {
              feature: 'tutor',
              inputSummary: { chunkCount: chunks.length, sessionId: session.id },
              inputTokens: call.usage.inputTokens,
              latencyMs: call.latencyMs,
              model: call.model,
              outputTokens: call.usage.outputTokens,
              provider: ai.provider.name,
              retryCount,
              status: 'SUCCEEDED',
            },
          }),
        ),
      ]);

      reply.hijack();
      reply.raw.writeHead(200, {
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Origin': webOrigin,
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Content-Type': 'text/event-stream; charset=utf-8',
        Vary: 'Origin',
        'X-Accel-Buffering': 'no',
      });
      reply.raw.write(`event: meta\ndata: ${JSON.stringify({ citations })}\n\n`);
      reply.raw.write(`event: chunk\ndata: ${JSON.stringify({ text: responseData.answer })}\n\n`);
      if (responseData.example) {
        reply.raw.write(
          `event: chunk\ndata: ${JSON.stringify({ text: `\n\nExample: ${responseData.example}` })}\n\n`,
        );
      }
      reply.raw.end(
        `event: complete\ndata: ${JSON.stringify({ messageId: assistantMessage.id, response: responseData })}\n\n`,
      );
      return reply;
    },
  );
}
