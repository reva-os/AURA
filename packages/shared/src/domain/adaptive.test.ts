import { describe, expect, it } from 'vitest';
import { recommendNextAction, updateMastery } from './adaptive.js';

describe('explainable mastery rules', () => {
  it('keeps unseen topics explicitly unassessed until evidence exists', () => {
    expect(recommendNextAction({ confidence: 0, evidenceCount: 0, score: null })).toMatchObject({
      action: 'take_quiz',
      reason: 'This topic has not been assessed yet.',
    });
  });

  it('uses correctness and difficulty but never completion speed', () => {
    const result = updateMastery({
      correctnessRatio: 0.8,
      difficulty: 4,
      previous: { confidence: 0, evidenceCount: 0, score: null },
    });

    expect(result).toEqual({ confidence: 0.12, evidenceCount: 1, score: 0.864 });
    expect(result).not.toHaveProperty('timeWeight');
  });

  it('recommends prerequisite review for demonstrated weak mastery', () => {
    expect(recommendNextAction({ confidence: 0.5, evidenceCount: 4, score: 0.42 })).toMatchObject({
      action: 'review_prerequisite',
    });
  });
});
