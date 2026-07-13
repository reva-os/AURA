'use client';

import {
  quizAttemptResultSchema,
  quizAttemptStartResponseSchema,
  quizClientResponseSchema,
} from '@aura/shared';
import type { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, LoaderCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PageFrame } from '../../../../components/page-frame';
import { useAuth } from '../../../../features/auth/auth-context';

type Quiz = z.infer<typeof quizClientResponseSchema>['quiz'];
type Result = z.infer<typeof quizAttemptResultSchema>;

export default function QuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const { request } = useAuth();
  const quiz = useQuery({
    queryKey: ['quiz', quizId],
    queryFn: async () => quizClientResponseSchema.parse(await request(`/quizzes/${quizId}`)).quiz,
  });
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submit = async (data: Quiz) => {
    setSubmitting(true);
    const started = quizAttemptStartResponseSchema.parse(
      await request(`/quizzes/${quizId}/attempts`, { method: 'POST' }),
    );
    const response = await request(`/quiz-attempts/${started.attempt.id}/submit`, {
      body: JSON.stringify({
        answers: data.questions.map((question) => ({
          answer: answers[question.id],
          questionId: question.id,
        })),
      }),
      method: 'POST',
    });
    setResult(quizAttemptResultSchema.parse(response));
    setSubmitting(false);
  };
  if (quiz.isLoading)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <LoaderCircle className="animate-spin text-[var(--teal)]" />
      </div>
    );
  if (!quiz.data) return <div className="p-10 text-[var(--danger)]">Quiz unavailable.</div>;
  return (
    <PageFrame
      eyebrow={`Difficulty ${quiz.data.difficulty}`}
      title={quiz.data.title}
      description={
        result
          ? 'Your feedback is now part of your mastery evidence.'
          : 'Choose one answer for every question. Correct answers remain hidden until submission.'
      }
    >
      {result ? (
        <section className="rounded-[var(--radius-md)] bg-[var(--indigo-deep)] p-7 text-white">
          <p className="utility-type text-xs uppercase tracking-[0.13em] text-white/60">
            Quiz result
          </p>
          <h2 className="mt-2 text-2xl font-semibold">Quiz complete</h2>
          <p className="mt-3 text-5xl font-semibold">
            {result.attempt.score}/{result.attempt.maxScore}
          </p>
          <p className="mt-3 text-white/75">{result.recommendation?.reason}</p>
          <Link
            href="/progress"
            className="mt-5 inline-flex rounded-[var(--radius-sm)] bg-white px-4 py-2 font-bold text-[var(--indigo-deep)]"
          >
            View progress
          </Link>
        </section>
      ) : null}
      <ol className="mt-6 space-y-5">
        {quiz.data.questions.map((question, index) => {
          const feedback = result?.attempt.answers.find(
            (answer) => answer.questionId === question.id,
          );
          return (
            <li
              key={question.id}
              className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6"
            >
              <div className="flex gap-3">
                <span className="utility-type text-xs text-[var(--teal)]">
                  {(index + 1).toString().padStart(2, '0')}
                </span>
                <h2 className="font-semibold">{question.prompt}</h2>
              </div>
              <fieldset className="mt-5 space-y-2" disabled={Boolean(result)}>
                <legend className="sr-only">Choose an answer</legend>
                {question.choices.map((choice) => (
                  <label
                    key={choice.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border p-3 ${answers[question.id] === choice.id ? 'border-[var(--teal)] bg-[var(--cloud)]' : 'border-[var(--line)]'}`}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      value={choice.id}
                      checked={answers[question.id] === choice.id}
                      onChange={() =>
                        setAnswers((current) => ({ ...current, [question.id]: choice.id }))
                      }
                    />
                    <span className="utility-type text-xs">{choice.id}</span>
                    <span>{choice.text}</span>
                  </label>
                ))}
              </fieldset>
              {feedback ? (
                <div
                  className={`mt-5 flex gap-3 rounded-[var(--radius-sm)] p-4 ${feedback.isCorrect ? 'bg-emerald-50' : 'bg-red-50'}`}
                >
                  {feedback.isCorrect ? (
                    <CheckCircle2 className="shrink-0 text-[var(--teal)]" />
                  ) : (
                    <XCircle className="shrink-0 text-[var(--danger)]" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {feedback.isCorrect
                        ? 'Correct'
                        : `Correct answer: ${feedback.correctChoiceId}`}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                      {feedback.feedback}
                    </p>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {!result ? (
        <button
          onClick={() => void submit(quiz.data)}
          disabled={submitting || Object.keys(answers).length !== quiz.data.questions.length}
          className="mt-6 flex h-12 items-center gap-3 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-6 font-bold text-white disabled:opacity-50"
        >
          {submitting ? <LoaderCircle className="animate-spin" size={18} /> : null}
          {submitting ? 'Scoring answers…' : 'Submit quiz'}
        </button>
      ) : null}
    </PageFrame>
  );
}
