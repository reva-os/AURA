import { z } from 'zod';

const difficultySchema = z.number().int().min(1).max(5);
const rawHtmlPattern = /<\/?[a-z][^>]*>/i;
const rejectRawHtml = (value: unknown, context: z.RefinementCtx) => {
  const inspect = (candidate: unknown): boolean => {
    if (typeof candidate === 'string') return rawHtmlPattern.test(candidate);
    if (Array.isArray(candidate)) return candidate.some(inspect);
    if (candidate && typeof candidate === 'object') return Object.values(candidate).some(inspect);
    return false;
  };
  if (inspect(value)) context.addIssue({ code: 'custom', message: 'Raw HTML is not permitted' });
};

const courseLessonSchema = z.object({
  difficulty: difficultySchema,
  estimatedMinutes: z.number().int().min(5).max(120),
  prerequisites: z.array(z.string().min(1)).max(8),
  summary: z.string().min(20).max(600),
  title: z.string().min(3).max(160),
  topics: z.array(z.string().min(1)).min(1).max(8),
});

const courseModuleSchema = z.object({
  lessons: z.array(courseLessonSchema).min(2).max(4),
  orderIndex: z.number().int().positive(),
  summary: z.string().min(20).max(600),
  title: z.string().min(3).max(160),
});

const topicGraphNodeSchema = z.object({
  difficulty: difficultySchema,
  prerequisites: z.array(z.string().min(1)).max(8),
  topic: z.string().min(1).max(160),
});

export const courseOutlineSchema = z
  .object({
    description: z.string().min(30).max(1_500),
    estimatedHours: z.number().positive().max(200),
    modules: z.array(courseModuleSchema).min(2).max(4),
    subject: z.string().min(2).max(120),
    targetLevel: z.enum(['beginner', 'intermediate', 'advanced']),
    title: z.string().min(3).max(200),
    topicGraph: z.array(topicGraphNodeSchema).min(2).max(80),
  })
  .superRefine((outline, context) => {
    rejectRawHtml(outline, context);
    const topics = new Set(outline.topicGraph.map((node) => node.topic.toLowerCase()));
    for (const node of outline.topicGraph) {
      for (const prerequisite of node.prerequisites) {
        if (!topics.has(prerequisite.toLowerCase())) {
          context.addIssue({
            code: 'custom',
            message: `Unknown prerequisite: ${prerequisite}`,
            path: ['topicGraph'],
          });
        }
      }
    }
  });

const keyTermSchema = z.object({
  definition: z.string().min(5).max(500),
  term: z.string().min(1).max(120),
});

const checkpointSchema = z.object({
  expectedAnswer: z.string().min(1).max(800),
  question: z.string().min(5).max(500),
});

export const lessonContentSchema = z
  .object({
    learningObjectives: z.array(z.string().min(5).max(300)).min(2).max(6),
    lessonTitle: z.string().min(3).max(200),
    nextLessonReadinessCheck: z.string().min(5).max(500),
    practicePrompt: z.string().min(5).max(800),
    sections: z
      .array(
        z.object({
          body: z.string().min(40).max(8_000),
          checkpointQuestions: z.array(checkpointSchema).min(1).max(3),
          examples: z.array(z.string().min(3).max(1_500)).max(4),
          heading: z.string().min(2).max(160),
          keyTerms: z.array(keyTermSchema).max(12),
        }),
      )
      .min(2)
      .max(8),
    summary: z.string().min(30).max(1_500),
  })
  .superRefine(rejectRawHtml);

const quizChoiceSchema = z.object({
  id: z.enum(['A', 'B', 'C', 'D']),
  text: z.string().min(1).max(500),
});

const quizQuestionSchema = z
  .object({
    choices: z.array(quizChoiceSchema).length(4),
    correctChoiceId: z.enum(['A', 'B', 'C', 'D']),
    difficulty: difficultySchema,
    explanation: z.string().min(10).max(1_000),
    prompt: z.string().min(5).max(800),
    topicTags: z.array(z.string().min(1)).min(1).max(8),
    type: z.literal('mcq'),
  })
  .superRefine((question, context) => {
    const ids = question.choices.map((choice) => choice.id);
    if (new Set(ids).size !== 4) {
      context.addIssue({ code: 'custom', message: 'Choice IDs must be unique', path: ['choices'] });
    }
    if (!ids.includes(question.correctChoiceId)) {
      context.addIssue({
        code: 'custom',
        message: 'Correct choice must reference one of the choices',
        path: ['correctChoiceId'],
      });
    }
  });

export const quizSchema = z
  .object({
    difficulty: difficultySchema,
    questions: z.array(quizQuestionSchema).min(3).max(12),
    title: z.string().min(3).max(200),
  })
  .superRefine(rejectRawHtml);

export const tutorResponseSchema = z
  .object({
    answer: z.string().min(1).max(6_000),
    confidence: z.enum(['low', 'medium', 'high']),
    example: z.string().max(2_000),
    relatedTopics: z.array(z.string().min(1)).max(8),
    safetyFlags: z.array(z.string()).max(8),
    steps: z.array(z.string().min(1).max(500)).max(8),
    suggestedNextAction: z.enum(['continue', 'review_prerequisite', 'take_quiz', 'ask_followup']),
  })
  .superRefine(rejectRawHtml);

export const safetyClassificationSchema = z.object({
  allowed: z.boolean(),
  category: z.enum([
    'safe',
    'personalized_medical',
    'personalized_legal',
    'personalized_financial',
    'dangerous_instruction',
    'explicit_harm',
  ]),
  learnerMessage: z.string().min(1).max(500),
  rationale: z.string().min(1).max(1_000),
});

export type CourseOutline = z.infer<typeof courseOutlineSchema>;
export type LessonContent = z.infer<typeof lessonContentSchema>;
export type QuizContract = z.infer<typeof quizSchema>;
export type TutorResponse = z.infer<typeof tutorResponseSchema>;
