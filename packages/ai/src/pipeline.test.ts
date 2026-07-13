import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { generateStructured } from './pipeline.js';
import { SequenceProvider } from './testing/sequence-provider.js';

describe('structured AI generation pipeline', () => {
  it('repairs invalid JSON once and returns only schema-valid output', async () => {
    const provider = new SequenceProvider(['not json', '{"answer":"grounded"}']);

    const result = await generateStructured({
      maxRetries: 2,
      messages: [{ role: 'user', content: 'Answer from the lesson' }],
      model: 'test-model',
      outputSchema: z.object({ answer: z.string() }),
      outputSchemaName: 'test.answer.v1',
      provider,
    });

    expect(result.data).toEqual({ answer: 'grounded' });
    expect(result.repairCount).toBe(1);
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1]?.messages.at(-1)?.content).toContain('not valid');
  });
});
