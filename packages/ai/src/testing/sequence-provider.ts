import type {
  AIProvider,
  EmbeddingResult,
  GenerationRequest,
  GenerationResult,
} from '../provider.js';

export class SequenceProvider implements AIProvider {
  readonly name = 'sequence-test-provider';
  readonly requests: GenerationRequest[] = [];
  private cursor = 0;

  constructor(private readonly responses: string[]) {}

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    this.requests.push(request);
    const content = this.responses[this.cursor];
    this.cursor += 1;
    if (content === undefined) throw new Error('No test provider response remains');
    return {
      content,
      latencyMs: 1,
      model: request.model,
      usage: { inputTokens: 1, outputTokens: 1 },
    };
  }

  async embed(input: string[], model: string): Promise<EmbeddingResult> {
    return {
      dimensions: 3,
      latencyMs: 1,
      model,
      usage: { inputTokens: input.length },
      vectors: input.map((_, index) => [index, index + 1, index + 2]),
    };
  }
}
