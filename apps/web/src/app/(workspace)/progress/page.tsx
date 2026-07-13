'use client';

import { progressDashboardResponseSchema } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { AlertCircle, ArrowRight, Brain, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { PageFrame } from '../../../components/page-frame';
import { useAuth } from '../../../features/auth/auth-context';

const MasteryChart = dynamic(
  () => import('../../../components/mastery-chart').then((module) => module.MasteryChart),
  { ssr: false },
);

export default function ProgressPage() {
  const { request } = useAuth();
  const progress = useQuery({
    queryKey: ['progress'],
    queryFn: async () =>
      progressDashboardResponseSchema.parse(await request('/progress/dashboard')),
  });
  if (progress.isLoading)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <LoaderCircle className="animate-spin text-[var(--teal)]" />
      </div>
    );
  const data = progress.data;
  return (
    <PageFrame
      eyebrow="Evidence, not guesses"
      title="Your progress"
      description="Mastery reflects correctness, difficulty, and repeated evidence. Study speed never lowers your score."
    >
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
          <h2 className="text-lg font-semibold">Topic mastery</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Unassessed topics stay unscored until you answer a quiz.
          </p>
          <div className="mt-6">
            <MasteryChart data={data?.mastery ?? []} />
          </div>
        </section>
        <section className="rounded-[var(--radius-md)] bg-[var(--indigo-deep)] p-6 text-white">
          <Brain className="text-[var(--saffron)]" />
          <p className="utility-type mt-6 text-xs uppercase tracking-[0.13em] text-white/60">
            Next recommendation
          </p>
          <h2 className="mt-3 text-xl font-semibold capitalize">
            {data?.nextRecommendation?.action.replaceAll('_', ' ') ?? 'Take your first quiz'}
          </h2>
          <p className="mt-3 leading-7 text-white/70">
            {data?.nextRecommendation?.reason ??
              'A short assessment gives AURA the first evidence for your path.'}
          </p>
        </section>
      </div>
      <section className="mt-7">
        <h2 className="text-xl font-semibold">Course completion</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {data?.courseProgress.map((course) => (
            <Link
              key={course.courseId}
              href={`/courses/${course.courseId}`}
              className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-5"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-semibold">{course.title}</h3>
                <ArrowRight size={16} />
              </div>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--cloud)]">
                <span
                  className="block h-full rounded-full bg-[var(--teal)]"
                  style={{ width: `${course.percentComplete}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {course.completedLessons} of {course.totalLessons} lessons ·{' '}
                {course.percentComplete}%
              </p>
            </Link>
          ))}
        </div>
      </section>
      {data?.weakTopics.length ? (
        <section className="mt-7 rounded-[var(--radius-md)] border border-amber-200 bg-amber-50 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="text-[var(--saffron)]" />
            <h2 className="font-semibold">Topics worth revisiting</h2>
          </div>
          <ul className="mt-4 space-y-2">
            {data.weakTopics.map((topic) => (
              <li key={topic.topicId} className="flex justify-between text-sm">
                <span>{topic.topicName}</span>
                <span className="font-semibold">{Math.round(topic.score * 100)}% mastery</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageFrame>
  );
}
