'use client';

import { generationStatusResponseSchema, lessonResponseSchema } from '@aura/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock3, LoaderCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { TutorPanel } from '../../../../components/tutor-panel';
import { useAuth } from '../../../../features/auth/auth-context';

interface LessonContent {
  learningObjectives: string[];
  lessonTitle: string;
  nextLessonReadinessCheck: string;
  practicePrompt: string;
  sections: Array<{
    body: string;
    checkpointQuestions: Array<{ expectedAnswer: string; question: string }>;
    examples: string[];
    heading: string;
    keyTerms: Array<{ definition: string; term: string }>;
  }>;
  summary: string;
}

export default function LessonPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { request } = useAuth();
  const [action, setAction] = useState('');
  const [actionError, setActionError] = useState('');
  const lesson = useQuery({
    queryKey: ['lesson', lessonId],
    queryFn: async () => lessonResponseSchema.parse(await request(`/lessons/${lessonId}`)),
    refetchInterval: (query) => (query.state.data?.lesson.status === 'GENERATING' ? 1_500 : false),
  });
  const generateLesson = async () => {
    try {
      setActionError('');
      setAction('lesson');
      await request(`/lessons/${lessonId}/generate`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['lesson', lessonId] });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The lesson could not be generated.');
    } finally {
      setAction('');
    }
  };
  const completeLesson = async () => {
    try {
      setActionError('');
      setAction('complete');
      await request(`/lessons/${lessonId}/progress`, {
        body: JSON.stringify({ status: 'COMPLETED' }),
        method: 'PATCH',
      });
      await queryClient.invalidateQueries({ queryKey: ['lesson', lessonId] });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The lesson could not be updated.');
    } finally {
      setAction('');
    }
  };
  const startQuiz = async (difficulty: number) => {
    try {
      setActionError('');
      setAction('quiz');
      const created = generationStatusResponseSchema.parse(
        await request(`/lessons/${lessonId}/quizzes/generate`, {
          body: JSON.stringify({ difficulty }),
          method: 'POST',
        }),
      );
      const timer = window.setInterval(() => {
        void request(`/jobs/${created.job.id}`)
          .then((payload) => generationStatusResponseSchema.parse(payload))
          .then(({ job }) => {
            if (job.status === 'SUCCEEDED' && job.outputRefId) {
              window.clearInterval(timer);
              router.push(`/quizzes/${job.outputRefId}`);
            }
            if (job.status === 'FAILED') {
              window.clearInterval(timer);
              setAction('');
              setActionError(job.error ?? 'The quiz could not be generated.');
            }
          })
          .catch((error: unknown) => {
            window.clearInterval(timer);
            setAction('');
            setActionError(
              error instanceof Error ? error.message : 'The quiz status could not be checked.',
            );
          });
      }, 1_200);
    } catch (error) {
      setAction('');
      setActionError(error instanceof Error ? error.message : 'The quiz could not be started.');
    }
  };
  if (lesson.isLoading)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <LoaderCircle className="animate-spin text-[var(--teal)]" />
      </div>
    );
  if (!lesson.data) return <div className="p-10 text-[var(--danger)]">{lesson.error?.message}</div>;
  const data = lesson.data.lesson;
  const content = data.content?.content as LessonContent | undefined;
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 md:px-10">
      <Link
        href={`/courses/${data.courseId}`}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)]"
      >
        <ArrowLeft size={16} />
        Course map
      </Link>
      <header className="mt-7 border-b border-[var(--line)] pb-7">
        <div className="flex flex-wrap items-center gap-3">
          <span className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
            Lesson · difficulty {data.difficulty}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
            <Clock3 size={13} />
            {data.estimatedMinutes} min
          </span>
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{data.title}</h1>
        <p className="mt-3 max-w-3xl text-lg leading-8 text-[var(--muted)]">{data.summary}</p>
      </header>
      {data.status === 'GENERATING' ? (
        <div
          className="mt-10 rounded-[var(--radius-md)] bg-[var(--cloud)] p-8 text-center"
          role="status"
        >
          <LoaderCircle className="mx-auto animate-spin text-[var(--teal)]" />
          <h2 className="mt-4 font-semibold">Preparing and validating this lesson</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            AURA is checking structure, safety, and level.
          </p>
        </div>
      ) : !content ? (
        <div className="mt-10 rounded-[var(--radius-md)] border border-dashed border-[var(--line)] bg-white p-8 text-center">
          <Sparkles className="mx-auto text-[var(--saffron)]" />
          <h2 className="mt-4 text-xl font-semibold">This lesson is ready to be written</h2>
          <button
            onClick={() => void generateLesson()}
            disabled={action === 'lesson'}
            className="mt-5 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-5 py-3 font-bold text-white"
          >
            Generate lesson
          </button>
        </div>
      ) : (
        <article className="mt-9">
          <section className="rounded-[var(--radius-md)] bg-[var(--cloud)] p-6">
            <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
              By the end
            </p>
            <ul className="mt-4 space-y-2">
              {content.learningObjectives.map((objective) => (
                <li key={objective} className="flex gap-3">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--teal)]" />
                  {objective}
                </li>
              ))}
            </ul>
          </section>
          {content.sections.map((section, index) => (
            <section key={section.heading} className="border-b border-[var(--line)] py-10">
              <p className="utility-type text-xs text-[var(--muted)]">
                {(index + 1).toString().padStart(2, '0')}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">{section.heading}</h2>
              <p className="mt-5 whitespace-pre-wrap text-lg leading-8">{section.body}</p>
              {section.examples.length ? (
                <div className="mt-6 rounded-[var(--radius-sm)] border-l-4 border-[var(--saffron)] bg-white p-5">
                  <p className="text-sm font-semibold">Example</p>
                  {section.examples.map((example) => (
                    <p key={example} className="mt-2 font-mono text-sm leading-6">
                      {example}
                    </p>
                  ))}
                </div>
              ) : null}
              {section.keyTerms.length ? (
                <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                  {section.keyTerms.map((term) => (
                    <div
                      key={term.term}
                      className="rounded-[var(--radius-sm)] bg-[var(--cloud)] p-4"
                    >
                      <dt className="font-semibold">{term.term}</dt>
                      <dd className="mt-1 text-sm leading-6 text-[var(--muted)]">
                        {term.definition}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </section>
          ))}
          <section className="py-10">
            <h2 className="text-2xl font-semibold">Lesson summary</h2>
            <p className="mt-4 text-lg leading-8">{content.summary}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => void completeLesson()}
                disabled={action === 'complete' || data.progress?.status === 'COMPLETED'}
                className="rounded-[var(--radius-sm)] bg-[var(--teal)] px-5 py-3 font-bold text-white disabled:opacity-60"
              >
                {data.progress?.status === 'COMPLETED' ? 'Lesson complete' : 'Mark complete'}
              </button>
              <button
                onClick={() => void startQuiz(data.difficulty)}
                disabled={action === 'quiz'}
                className="rounded-[var(--radius-sm)] border border-[var(--indigo)] px-5 py-3 font-bold text-[var(--indigo)]"
              >
                {action === 'quiz' ? 'Generating quiz…' : 'Take a smart quiz'}
              </button>
            </div>
            {actionError ? (
              <p className="mt-4 text-sm font-semibold text-[var(--danger)]">{actionError}</p>
            ) : null}
          </section>
        </article>
      )}
      <TutorPanel courseId={data.courseId} lessonId={data.id} />
    </div>
  );
}
