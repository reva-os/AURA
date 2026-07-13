import type { CourseOutline, LessonContent, QuizContract, TutorResponse } from '../contracts.js';

export const safeClassificationFixture = {
  allowed: true,
  category: 'safe',
  learnerMessage: 'This request is suitable for general education.',
  rationale: 'The request asks for ordinary educational content.',
} as const;

export const courseOutlineFixture: CourseOutline = {
  description:
    'A practical introduction to Python that builds confidence through small automation examples.',
  estimatedHours: 3,
  modules: [
    {
      lessons: [
        {
          difficulty: 1,
          estimatedMinutes: 20,
          prerequisites: [],
          summary: 'Understand values, names, and the role variables play in a Python program.',
          title: 'Values and variables',
          topics: ['Values', 'Variables'],
        },
        {
          difficulty: 1,
          estimatedMinutes: 20,
          prerequisites: ['Variables'],
          summary: 'Use print and input to make small programs communicate with their users.',
          title: 'Input and output',
          topics: ['Input', 'Output'],
        },
      ],
      orderIndex: 1,
      summary: 'Learn the small set of ideas that every Python program builds upon.',
      title: 'Python building blocks',
    },
    {
      lessons: [
        {
          difficulty: 2,
          estimatedMinutes: 25,
          prerequisites: ['Variables'],
          summary: 'Make programs choose what to do by writing readable conditional branches.',
          title: 'Decisions with conditions',
          topics: ['Conditions'],
        },
        {
          difficulty: 2,
          estimatedMinutes: 25,
          prerequisites: ['Conditions'],
          summary: 'Repeat useful actions safely with counted and condition-based loops.',
          title: 'Repeating work with loops',
          topics: ['Loops'],
        },
      ],
      orderIndex: 2,
      summary: 'Combine the fundamentals into programs that make decisions and repeat useful work.',
      title: 'Control the flow',
    },
  ],
  subject: 'Python programming',
  targetLevel: 'beginner',
  title: 'Python for practical automation',
  topicGraph: [
    { difficulty: 1, prerequisites: [], topic: 'Values' },
    { difficulty: 1, prerequisites: ['Values'], topic: 'Variables' },
    { difficulty: 1, prerequisites: ['Variables'], topic: 'Input' },
    { difficulty: 1, prerequisites: ['Variables'], topic: 'Output' },
    { difficulty: 2, prerequisites: ['Variables'], topic: 'Conditions' },
    { difficulty: 2, prerequisites: ['Conditions'], topic: 'Loops' },
  ],
};

export const lessonContentFixture: LessonContent = {
  learningObjectives: [
    'Distinguish a value from the variable name that refers to it.',
    'Create and update variables using clear Python names.',
  ],
  lessonTitle: 'Values and variables',
  nextLessonReadinessCheck: 'Can you predict the final value of a variable after two assignments?',
  practicePrompt: 'Create variables for a task name and number of minutes, then print both values.',
  sections: [
    {
      body: 'A value is a piece of information, such as the number `16` or the text `"AURA"`. A variable gives that value a memorable name so the program can use it later.',
      checkpointQuestions: [
        {
          expectedAnswer: 'The value 16 is assigned to the name age.',
          question: 'What does `age = 16` do?',
        },
      ],
      examples: ['`course = "Python"` gives the text value a clear name.'],
      heading: 'Names for useful values',
      keyTerms: [
        { definition: 'A named reference to a value used by a program.', term: 'variable' },
      ],
    },
    {
      body: 'Assignment uses `=` to connect a name with a value. A later assignment can update that name. Choose names that explain what the value represents.',
      checkpointQuestions: [
        { expectedAnswer: '12', question: 'After `score = 10` and `score = 12`, what is score?' },
      ],
      examples: ['`minutes_remaining = 25` is clearer than `m = 25`.'],
      heading: 'Assign and update',
      keyTerms: [
        { definition: 'The operation that binds a variable name to a value.', term: 'assignment' },
      ],
    },
  ],
  summary:
    'Variables give meaningful names to values, and assignment creates or updates those bindings.',
};

export const quizFixture: QuizContract = {
  difficulty: 1,
  questions: [
    {
      choices: [
        { id: 'A', text: 'It compares age and 16' },
        { id: 'B', text: 'It assigns the value 16 to age' },
        { id: 'C', text: 'It prints the value 16' },
        { id: 'D', text: 'It deletes age' },
      ],
      correctChoiceId: 'B',
      difficulty: 1,
      explanation: 'The equals sign performs assignment in this statement.',
      prompt: 'What does `age = 16` do?',
      topicTags: ['Variables'],
      type: 'mcq',
    },
    {
      choices: [
        { id: 'A', text: 'task_count' },
        { id: 'B', text: '1task' },
        { id: 'C', text: 'task-count' },
        { id: 'D', text: 'task count' },
      ],
      correctChoiceId: 'A',
      difficulty: 1,
      explanation:
        'Python names can use letters, numbers after the first character, and underscores.',
      prompt: 'Which is a clear, valid Python variable name?',
      topicTags: ['Variables'],
      type: 'mcq',
    },
    {
      choices: [
        { id: 'A', text: '8' },
        { id: 'B', text: '10' },
        { id: 'C', text: '18' },
        { id: 'D', text: 'The variable has no value' },
      ],
      correctChoiceId: 'B',
      difficulty: 1,
      explanation: 'The second assignment replaces the earlier value.',
      prompt: 'After `score = 8` and then `score = 10`, what is score?',
      topicTags: ['Variables', 'Values'],
      type: 'mcq',
    },
  ],
  title: 'Values and variables checkpoint',
};

export const tutorResponseFixture: TutorResponse = {
  answer: 'A variable is a clear label your program uses to find a value again.',
  confidence: 'high',
  example: '`minutes = 25` stores the number 25 under the name `minutes`.',
  relatedTopics: ['Values', 'Assignment'],
  safetyFlags: [],
  steps: ['Choose a descriptive name.', 'Use `=` to assign a value.', 'Use the name later.'],
  suggestedNextAction: 'continue',
};
