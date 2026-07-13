import type {
  AIProvider,
  EmbeddingResult,
  GenerationRequest,
  GenerationResult,
} from '../provider.js';
import {
  courseOutlineFixture,
  lessonContentFixture,
  quizFixture,
  safeClassificationFixture,
  tutorResponseFixture,
} from './fixtures.js';

export class DeterministicTestProvider implements AIProvider {
  readonly name = 'test-deterministic';

  async embed(input: string[], model: string): Promise<EmbeddingResult> {
    return {
      dimensions: 1_536,
      latencyMs: 1,
      model,
      usage: { inputTokens: input.join(' ').split(/\s+/).length },
      vectors: input.map(() => Array.from({ length: 1_536 }, () => 0)),
    };
  }

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const system = request.messages.find((message) => message.role === 'system')?.content ?? '';
    const payload = system.includes('Classify the request')
      ? safeClassificationFixture
      : system.includes('curriculum designer')
        ? courseOutlineFixture
        : system.includes('precise learning designer')
          ? lessonContentFixture
          : system.includes('multiple-choice')
            ? quizFixture
            : tutorResponseFixture;
    return {
      content: JSON.stringify(payload),
      latencyMs: 1,
      model: request.model,
      usage: { inputTokens: 20, outputTokens: 40 },
    };
  }
}
