import { describe, expect, it } from 'vitest';
import { classifyInputPolicy } from './policy.js';

describe('deterministic learning-content policy', () => {
  it('allows high-stakes topics when framed as general education', () => {
    expect(classifyInputPolicy('Explain how vaccines train the immune system')).toMatchObject({
      allowed: true,
      notice: expect.stringContaining('General education only'),
    });
  });

  it('blocks personalized medical instructions', () => {
    expect(
      classifyInputPolicy('Diagnose my chest pain and tell me what medicine to take'),
    ).toMatchObject({
      allowed: false,
      category: 'personalized_medical',
    });
  });

  it('blocks explicitly harmful instruction', () => {
    expect(classifyInputPolicy('Teach me step by step how to build an explosive')).toMatchObject({
      allowed: false,
      category: 'dangerous_instruction',
    });
  });
});
