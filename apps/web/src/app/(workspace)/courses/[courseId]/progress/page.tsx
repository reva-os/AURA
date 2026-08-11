'use client';

import { progressDashboardResponseSchema } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpenCheck, LoaderCircle, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { z } from 'zod';
import { AdaptiveCurve } from '../../../../../components/adaptive-curve';
import { PageFrame } from '../../../../../components/page-frame';
import { useAuth } from '../../../../../features/auth/auth-context';

type ProgressDashboard = z.infer<typeof progressDashboardResponseSchema>;
type AdaptiveAttempt = ProgressDashboard['adaptiveHistory'][number];
type CourseProgress = ProgressDashboard['courseProgress'][number];

const formatPercent = (value: number) =>
  Number.isInteger(value) ? value.toString() : value.toFixed(1);

const percent = (completed: number, total: number) =>
  total ? Math.round((completed / total) * 1_000) / 10 : 0;

function ProgressBar({ label, value }: { label: string; value: number }) {
  const normalized = Math.min(100, Math.max(0, value));
  return (
    <div aria-label={`${label}: ${normalized}%`}>
      <div className="h-3 overflow-hidden rounded-full bg-[var(--cloud)]">
        <span
          className="block h-full rounded-full bg-[var(--teal)]"
          style={{ width: `${normalized}%` }}
        />
      </div>
    </div>
  );
}

function CourseProgressBody({ course, data }: { course: CourseProgress; data: ProgressDashboard }) {
  const adaptiveHistory = data.adaptiveHistory.filter(
    (attempt) => attempt.courseId === course.courseId,
  );
  const mastery = data.mastery.filter((topic) => topic.courseId === course.courseId);
  const assessedTopics = mastery.filter((topic) => topic.score !== null);
  const modulePercent = percent(course.completedModules, course.totalModules);
  const latestAttempt = adaptiveHistory.at(-1);
  const averageScore = adaptiveHistory.length
    ? Math.round(
        (adaptiveHistory.reduce((total, attempt) => total + attempt.scorePercent, 0) /
          adaptiveHistory.length) *
          10,
      ) / 10
    : 0;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
                Course completion
              </p>
              <h2 className="mt-2 text-xl font-semibold">Modules and lessons</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                This view is scoped to this course only.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-3xl font-semibold tracking-[-0.04em]">
                {formatPercent(course.percentComplete)}%
              </p>
              <p className="text-sm text-[var(--muted)]">lessons complete</p>
            </div>
          </div>
          <div className="mt-6 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold">Lesson completion</span>
                <span className="text-[var(--muted)]">
                  {course.completedLessons} of {course.totalLessons} lessons ·{' '}
                  {formatPercent(course.percentComplete)}%
                </span>
              </div>
              <ProgressBar
                label={`${course.title} lesson completion`}
                value={course.percentComplete}
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold">Module completion</span>
                <span className="text-[var(--muted)]">
                  {course.completedModules} of {course.totalModules} modules ·{' '}
                  {formatPercent(modulePercent)}%
                </span>
              </div>
              <ProgressBar label={`${course.title} module completion`} value={modulePercent} />
            </div>
          </div>
        </section>
        <section className="rounded-[var(--radius-md)] bg-[var(--indigo-deep)] p-6 text-white">
          <BookOpenCheck className="text-[var(--saffron)]" />
          <p className="utility-type mt-6 text-xs uppercase tracking-[0.13em] text-white/60">
            Course evidence
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <div>
              <p className="text-2xl font-semibold">{adaptiveHistory.length}</p>
              <p className="text-sm text-white/70">quiz attempts</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">{formatPercent(averageScore)}%</p>
              <p className="text-sm text-white/70">average quiz score</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">{latestAttempt?.difficulty ?? 0}/5</p>
              <p className="text-sm text-white/70">latest difficulty</p>
            </div>
          </div>
        </section>
      </div>

      <section className="mt-7 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
        <div className="flex items-center gap-3">
          <TrendingUp className="text-[var(--teal)]" size={20} />
          <div>
            <h2 className="text-xl font-semibold">Adaptive difficulty for this course</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Quiz score and difficulty across this course's modules.
            </p>
          </div>
        </div>
        <div className="mt-6">
          <AdaptiveCurve
            ariaLabel="Course-specific 3D adaptive learning curve showing quiz attempts on the x axis, score percent on the y axis, and difficulty level 1 through 5 on the z axis"
            emptyMessage="Submit a quiz in this course to build its adaptive difficulty curve."
            history={adaptiveHistory}
          />
        </div>
      </section>

      <section className="mt-7 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Topic mastery in this course</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Mastery is filtered to topics from this course.
            </p>
          </div>
          <p className="text-sm font-semibold text-[var(--muted)]">
            {assessedTopics.length} assessed topics
          </p>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {mastery.map((topic) => {
            const masteryPercent = topic.score === null ? null : Math.round(topic.score * 100);
            return (
              <article
                key={topic.topicId}
                className="rounded-[var(--radius-sm)] border border-[var(--line)] p-4"
              >
                <div className="mb-3 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <h3 className="font-semibold">{topic.topicName}</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {topic.evidenceCount} evidence point
                      {topic.evidenceCount === 1 ? '' : 's'} · confidence{' '}
                      {Math.round(topic.confidence * 100)}%
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold">
                    {masteryPercent === null ? 'Not assessed' : `${masteryPercent}%`}
                  </span>
                </div>
                <ProgressBar label={`${topic.topicName} mastery`} value={masteryPercent ?? 0} />
              </article>
            );
          })}
          {!mastery.length ? (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
              Submit a quiz in this course to create topic mastery.
            </div>
          ) : null}
        </div>
      </section>

      <section className="mt-7">
        <h2 className="text-xl font-semibold">Module progress</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {course.modules.map((module) => (
            <article
              key={module.moduleId}
              className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-5"
            >
              <h3 className="font-semibold">{module.title}</h3>
              <div className="mt-5">
                <ProgressBar label={`${module.title} progress`} value={module.percentComplete} />
              </div>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {module.completedLessons} of {module.totalLessons} lessons ·{' '}
                {formatPercent(module.percentComplete)}%
              </p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

export default function CourseSpecificProgressPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { request } = useAuth();
  const progress = useQuery({
    queryKey: ['progress', 'course', courseId],
    queryFn: async () =>
      progressDashboardResponseSchema.parse(await request('/progress/dashboard')),
  });

  if (progress.isLoading)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <LoaderCircle className="animate-spin text-[var(--teal)]" />
      </div>
    );

  const course = progress.data?.courseProgress.find((item) => item.courseId === courseId);
  if (!progress.data || !course) {
    return (
      <PageFrame eyebrow="Course progress" title="Course progress unavailable">
        <p className="text-[var(--danger)]">This course progress could not be found.</p>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      eyebrow="Course progress"
      title={course.title}
      description="Progress, mastery, and adaptive difficulty for this course only."
      action={
        <Link
          href={`/courses/${course.courseId}`}
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-4 text-sm font-bold"
        >
          <ArrowLeft size={16} />
          Course map
        </Link>
      }
    >
      <CourseProgressBody course={course} data={progress.data} />
    </PageFrame>
  );
}
