export type AIMessageRole = 'system' | 'developer' | 'user' | 'assistant';

export interface AIMessage {
  content: string;
  role: AIMessageRole;
}

export interface GenerationRequest {
  messages: AIMessage[];
  model: string;
  temperature?: number;
}

export interface GenerationResult {
  content: string;
  latencyMs: number;
  model: string;
  usage: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface EmbeddingResult {
  dimensions: number;
  latencyMs: number;
  model: string;
  vectors: number[][];
  usage: { inputTokens?: number };
}

export interface AIProvider {
  embed(input: string[], model: string): Promise<EmbeddingResult>;
  generate(request: GenerationRequest): Promise<GenerationResult>;
  readonly name: string;
}
