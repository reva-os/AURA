import { describe, expect, it } from 'vitest';
import { scoreMultipleChoiceQuiz } from './quiz-scoring.js';

describe('multiple-choice scoring', () => {
  it('scores submitted answers and returns independent learner feedback', () => {
    const result = scoreMultipleChoiceQuiz(
      [
        {
          answer: 'B',
          explanation: 'Variables bind names to values.',
          questionId: '11111111-1111-4111-8111-111111111111',
        },
        {
          answer: 'A',
          explanation: 'The print function displays a value.',
          questionId: '22222222-2222-4222-8222-222222222222',
        },
      ],
      [
        { answer: 'B', questionId: '11111111-1111-4111-8111-111111111111' },
        { answer: 'D', questionId: '22222222-2222-4222-8222-222222222222' },
      ],
    );

    expect(result.score).toBe(1);
    expect(result.maxScore).toBe(2);
    expect(result.answers).toEqual([
      expect.objectContaining({ isCorrect: true, pointsAwarded: 1 }),
      expect.objectContaining({ isCorrect: false, pointsAwarded: 0 }),
    ]);
  });
});
