import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import type {
  AIProvider,
  EmbeddingResult,
  GenerationRequest,
  GenerationResult,
} from '../provider.js';

export interface OpenAICompatibleProviderOptions {
  apiKey: string;
  baseURL: string;
  timeoutMs?: number;
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly name = 'openai-compatible';
  private readonly client: OpenAI;

  constructor(options: OpenAICompatibleProviderOptions) {
    this.client = new OpenAI({
      apiKey: options.apiKey,
      baseURL: options.baseURL,
      maxRetries: 0,
      timeout: options.timeoutMs ?? 60_000,
    });
  }

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const startedAt = performance.now();
    const completion = await this.client.chat.completions.create({
      messages: request.messages as ChatCompletionMessageParam[],
      model: request.model,
      temperature: request.temperature ?? 0,
    });

    return {
      content: completion.choices[0]?.message.content ?? '',
      latencyMs: Math.round(performance.now() - startedAt),
      model: completion.model,
      usage: {
        inputTokens: completion.usage?.prompt_tokens,
        outputTokens: completion.usage?.completion_tokens,
      },
    };
  }

  async embed(input: string[], model: string): Promise<EmbeddingResult> {
    const startedAt = performance.now();
    const response = await this.client.embeddings.create({ input, model });
    const vectors = [...response.data]
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);

    return {
      dimensions: vectors[0]?.length ?? 0,
      latencyMs: Math.round(performance.now() - startedAt),
      model: response.model,
      usage: { inputTokens: response.usage.prompt_tokens },
      vectors,
    };
  }
}
