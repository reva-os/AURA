import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  courseOutlineSchema,
  lessonContentSchema,
  quizSchema,
  tutorResponseSchema,
} from './contracts.js';
import { generateStructured } from './pipeline.js';
import { promptTemplates } from './prompts.js';
import { OpenAICompatibleProvider } from './providers/openai-compatible.js';

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the opt-in live-provider smoke suite`);
  return value;
};

describe('configured OpenAI-compatible provider', () => {
  it('satisfies course, lesson, quiz, and tutor contracts and reports usage', async () => {
    expect(process.env.AI_PROVIDER ?? 'openai-compatible').toBe('openai-compatible');
    const provider = new OpenAICompatibleProvider({
      apiKey: required('AI_API_KEY'),
      baseURL: required('AI_BASE_URL'),
      timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 60_000),
    });
    const prompt = (key: string) => {
      const value = promptTemplates.find((item) => item.key === key);
      if (!value) throw new Error(`Missing prompt ${key}`);
      return value.template;
    };
    const metrics: { contract: string; latencyMs: number; tokens: number }[] = [];
    const run = async <T>(
      contract: string,
      model: string,
      system: string,
      input: unknown,
      schema: z.ZodType<T>,
    ) => {
      const result = await generateStructured({
        maxRetries: 1,
        messages: [
          { content: system, role: 'system' },
          { content: JSON.stringify({ input, schema: z.toJSONSchema(schema) }), role: 'user' },
        ],
        model,
        outputSchema: schema,
        outputSchemaName: contract,
        provider,
      });
      metrics.push({
        contract,
        latencyMs: result.calls.reduce((sum, call) => sum + call.latencyMs, 0),
        tokens: result.calls.reduce(
          (sum, call) => sum + (call.usage.inputTokens ?? 0) + (call.usage.outputTokens ?? 0),
          0,
        ),
      });
      return result.data;
    };

    const course = await run(
      'course_outline.v1',
      required('AI_MODEL_COURSE'),
      prompt('course_outline.generate.v1'),
      {
        goal: 'Learn spreadsheet automation with Python',
        lessonsPerModule: 2,
        moduleCount: 2,
        targetLevel: 'beginner',
      },
      courseOutlineSchema,
    );
    const lesson = await run(
      'lesson_content.v1',
      required('AI_MODEL_LESSON'),
      prompt('lesson_content.generate.v1'),
      course.modules[0]?.lessons[0],
      lessonContentSchema,
    );
    const quiz = await run(
      'quiz.v1',
      required('AI_MODEL_QUIZ'),
      prompt('quiz.generate.v1'),
      lesson,
      quizSchema,
    );
    const tutor = await run(
      'tutor_response.v1',
      required('AI_MODEL_TUTOR'),
      prompt('tutor.answer.v1'),
      { context: lesson.sections.slice(0, 1), question: 'Explain the main idea with one example.' },
      tutorResponseSchema,
    );

    expect(course.modules.length).toBeGreaterThanOrEqual(2);
    expect(lesson.sections.length).toBeGreaterThan(0);
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(tutor.answer.length).toBeGreaterThan(0);
    process.stdout.write(`\nAURA live AI smoke metrics\n${JSON.stringify(metrics, null, 2)}\n`);
  });
});
