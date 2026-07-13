export type ChoiceId = 'A' | 'B' | 'C' | 'D';

export interface ScorableQuestion {
  answer: ChoiceId;
  explanation: string;
  questionId: string;
}

export interface SubmittedAnswer {
  answer: ChoiceId;
  questionId: string;
}

export interface ScoredAnswer {
  answer: ChoiceId;
  feedback: string;
  isCorrect: boolean;
  pointsAwarded: number;
  questionId: string;
}

export function scoreMultipleChoiceQuiz(
  questions: ScorableQuestion[],
  submittedAnswers: SubmittedAnswer[],
) {
  const submittedByQuestion = new Map(
    submittedAnswers.map((answer) => [answer.questionId, answer.answer]),
  );
  if (submittedByQuestion.size !== submittedAnswers.length) {
    throw new Error('Each question can be answered only once');
  }

  const answers: ScoredAnswer[] = questions.map((question) => {
    const answer = submittedByQuestion.get(question.questionId);
    if (!answer) throw new Error(`Missing answer for question ${question.questionId}`);
    const isCorrect = answer === question.answer;
    return {
      answer,
      feedback: question.explanation,
      isCorrect,
      pointsAwarded: isCorrect ? 1 : 0,
      questionId: question.questionId,
    };
  });

  return {
    answers,
    maxScore: questions.length,
    score: answers.reduce((total, answer) => total + answer.pointsAwarded, 0),
  };
}
