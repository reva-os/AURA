'use client';

import type { z } from 'zod';
import type { courseListResponseSchema, progressDashboardResponseSchema } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Brain, Plus, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import { PageFrame } from '../../../components/page-frame';
import { useAuth } from '../../../features/auth/auth-context';

type Courses = z.infer<typeof courseListResponseSchema>;
type Progress = z.infer<typeof progressDashboardResponseSchema>;

export default function DashboardPage() {
  const { request, user } = useAuth();
  const courses = useQuery({ queryKey: ['courses'], queryFn: () => request<Courses>('/courses') });
  const progress = useQuery({
    queryKey: ['progress'],
    queryFn: () => request<Progress>('/progress/dashboard'),
  });
  const visibleCourses = courses.data?.courses.filter((course) => course.status !== 'FAILED') ?? [];
  const firstName = user?.name.split(' ')[0] ?? 'Learner';
  return (
    <PageFrame
      eyebrow="Your learning path"
      title={`Good to see you, ${firstName}`}
      description="Continue where your evidence says you will learn best."
      action={
        <Link
          href="/courses/new"
          className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-4 font-bold text-white"
        >
          <Plus size={17} />
          New course
        </Link>
      }
    >
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Learning summary">
        {[
          { icon: BookOpen, label: 'Active courses', value: progress.data?.totals.courses ?? '—' },
          {
            icon: Target,
            label: 'Lessons complete',
            value: progress.data?.totals.completedLessons ?? '—',
          },
          { icon: Brain, label: 'Quiz attempts', value: progress.data?.totals.quizAttempts ?? '—' },
        ].map(({ icon: Icon, label, value }) => (
          <div
            className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-5"
            key={label}
          >
            <Icon size={19} className="text-[var(--teal)]" />
            <p className="mt-5 text-3xl font-semibold tracking-[-0.04em]">{value}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{label}</p>
          </div>
        ))}
      </section>
      {progress.data?.nextRecommendation ? (
        <section className="mt-6 flex flex-col gap-5 rounded-[var(--radius-md)] bg-[var(--indigo-deep)] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--saffron)] text-[var(--ink)]">
              <Sparkles size={18} />
            </span>
            <div>
              <p className="utility-type text-xs uppercase tracking-[0.13em] text-white/60">
                Recommended next
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                {progress.data.nextRecommendation.action.replaceAll('_', ' ')}
              </h2>
              <p className="mt-1 text-white/70">{progress.data.nextRecommendation.reason}</p>
            </div>
          </div>
          <Link
            href="/progress"
            className="inline-flex items-center gap-2 font-bold text-[var(--saffron)]"
          >
            See why <ArrowRight size={17} />
          </Link>
        </section>
      ) : null}
      <section className="mt-9">
        <div className="flex items-end justify-between">
          <div>
            <p className="utility-type text-xs uppercase tracking-[0.14em] text-[var(--teal)]">
              Courses
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">Pick up the thread</h2>
          </div>
        </div>
        {courses.isLoading ? (
          <p className="mt-5 text-[var(--muted)]" role="status">
            Loading your courses…
          </p>
        ) : visibleCourses.length ? (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {visibleCourses.map((course) => (
              <Link
                href={`/courses/${course.id}`}
                key={course.id}
                className="group rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="utility-type text-xs uppercase tracking-[0.12em] text-[var(--teal)]">
                    {course.level}
                  </span>
                  <span className="rounded-full bg-[var(--cloud)] px-2.5 py-1 text-xs font-semibold">
                    {course.status.toLowerCase()}
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-[-0.025em]">{course.title}</h3>
                <p className="mt-2 line-clamp-2 text-[var(--muted)]">{course.description}</p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--indigo)]">
                  Open course{' '}
                  <ArrowRight size={16} className="transition group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-[var(--radius-md)] border border-dashed border-[var(--line)] bg-white p-8 text-center">
            <h3 className="font-semibold">Your first path starts with a goal</h3>
            <p className="mt-2 text-[var(--muted)]">Generate a focused course in a few moments.</p>
            <Link
              href="/courses/new"
              className="mt-5 inline-flex items-center gap-2 font-bold text-[var(--indigo)]"
            >
              <Plus size={16} />
              Create a course
            </Link>
          </div>
        )}
      </section>
    </PageFrame>
  );
}
