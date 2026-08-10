import { z } from 'zod';
import type { AIMessage, AIProvider, GenerationResult } from './provider.js';

export interface StructuredGenerationOptions<T> {
  maxRetries: number;
  messages: AIMessage[];
  model: string;
  outputSchema: z.ZodType<T>;
  outputSchemaName: string;
  provider: AIProvider;
}

export interface StructuredGenerationResult<T> {
  calls: GenerationResult[];
  data: T;
  repairCount: number;
}

const extractJson = (content: string) => {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1] ?? trimmed;
};

export async function generateStructured<T>(
  options: StructuredGenerationOptions<T>,
): Promise<StructuredGenerationResult<T>> {
  const calls: GenerationResult[] = [];
  const schemaInstruction: AIMessage = {
    role: 'developer',
    content: [
      `Return only a JSON object matching ${options.outputSchemaName}.`,
      'Do not include Markdown fences or commentary.',
      `JSON schema: ${JSON.stringify(z.toJSONSchema(options.outputSchema))}`,
    ].join('\n'),
  };
  let messages = [...options.messages, schemaInstruction];
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
    const result = await options.provider.generate({
      messages,
      model: options.model,
      temperature: 0,
    });
    calls.push(result);

    try {
      const data = options.outputSchema.parse(JSON.parse(extractJson(result.content)));
      return { calls, data, repairCount: attempt };
    } catch (error) {
      lastError = error;
      messages = [
        ...options.messages,
        schemaInstruction,
        {
          role: 'assistant',
          content: result.content,
        },
        {
          role: 'developer',
          content: [
            `The previous response is not valid ${options.outputSchemaName} JSON.`,
            'Return only a corrected JSON object. Do not include Markdown fences or commentary.',
            `Validation error: ${error instanceof Error ? error.message : 'unknown error'}`,
          ].join('\n'),
        },
      ];
    }
  }

  throw new Error(`AI output failed ${options.outputSchemaName} validation`, { cause: lastError });
}
