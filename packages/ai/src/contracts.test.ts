import { describe, expect, it } from 'vitest';
import {
  courseOutlineSchema,
  lessonContentSchema,
  quizSchema,
  tutorResponseSchema,
} from './contracts.js';
import { lessonContentFixture } from './testing/fixtures.js';

describe('AI output contracts', () => {
  it('rejects course outlines that are too small for a coherent demo course', () => {
    expect(() =>
      courseOutlineSchema.parse({
        description: 'Too short',
        estimatedHours: 1,
        modules: [],
        subject: 'Python',
        targetLevel: 'beginner',
        title: 'Python basics',
        topicGraph: [],
      }),
    ).toThrow();
  });

  it('rejects an MCQ whose answer key is not one of its four choices', () => {
    expect(() =>
      quizSchema.parse({
        difficulty: 2,
        questions: [
          {
            choices: [
              { id: 'A', text: 'One' },
              { id: 'B', text: 'Two' },
              { id: 'C', text: 'Three' },
              { id: 'D', text: 'Four' },
            ],
            correctChoiceId: 'E',
            difficulty: 2,
            explanation: 'Explanation',
            prompt: 'Choose one',
            topicTags: ['variables'],
            type: 'mcq',
          },
        ],
        title: 'Checkpoint',
      }),
    ).toThrow();
  });

  it('requires tutor answers to declare confidence and an actionable next step', () => {
    expect(() =>
      tutorResponseSchema.parse({
        answer: 'A variable holds a value.',
        example: 'age = 16',
        relatedTopics: ['assignment'],
        safetyFlags: [],
        steps: ['Choose a name', 'Assign a value'],
      }),
    ).toThrow();
  });

  it('rejects raw model-generated HTML before persistence', () => {
    expect(() =>
      lessonContentSchema.parse({
        ...lessonContentFixture,
        sections: lessonContentFixture.sections.map((section, index) =>
          index === 0 ? { ...section, body: `${section.body}<script>alert(1)</script>` } : section,
        ),
      }),
    ).toThrow(/Raw HTML/);
  });
});
