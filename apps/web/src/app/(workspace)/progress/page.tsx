'use client';

import { progressDashboardResponseSchema } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Brain,
  LoaderCircle,
  TrendingUp,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AdaptiveCurve } from '../../../components/adaptive-curve';
import { PageFrame } from '../../../components/page-frame';
import { useAuth } from '../../../features/auth/auth-context';

type ProgressDashboard = z.infer<typeof progressDashboardResponseSchema>;
type AdaptiveAttempt = ProgressDashboard['adaptiveHistory'][number];
type CourseProgress = ProgressDashboard['courseProgress'][number];
type DetailModal =
  | { bars: BarDatum[]; kind: 'bars'; summary: string; title: string }
  | { history: AdaptiveAttempt[]; kind: 'adaptive'; summary: string; title: string };

interface BarDatum {
  detail: string;
  label: string;
  value: number;
}

interface CourseAdaptiveSummary {
  averageScore: number;
  courseId: string;
  courseTitle: string;
  history: AdaptiveAttempt[];
  latestAttempt: AdaptiveAttempt;
  moduleCount: number;
  movement: string;
}

function ProgressBar({
  label,
  onPress,
  value,
}: {
  label: string;
  onPress?: () => void;
  value: number;
}) {
  const normalized = Math.min(100, Math.max(0, value));
  const bar = (
    <div aria-label={`${label}: ${normalized}%`}>
      <div className="h-3 overflow-hidden rounded-full bg-[var(--cloud)]">
        <span
          className="block h-full rounded-full bg-[var(--teal)]"
          style={{ width: `${normalized}%` }}
        />
      </div>
    </div>
  );
  if (!onPress) return bar;
  return (
    <button
      type="button"
      onClick={onPress}
      className="block w-full rounded-full text-left focus:outline-none focus:ring-2 focus:ring-[var(--saffron)] focus:ring-offset-2"
      aria-label={`Open details for ${label}`}
    >
      {bar}
    </button>
  );
}

const formatPercent = (value: number) =>
  Number.isInteger(value) ? value.toString() : value.toFixed(1);

const percent = (completed: number, total: number) =>
  total ? Math.round((completed / total) * 1_000) / 10 : 0;

function difficultyMovement(history: AdaptiveAttempt[], index: number) {
  const current = history[index]?.difficulty ?? 0;
  if (index === 0) return `Started at difficulty ${current}/5`;
  const previous = history[index - 1]?.difficulty ?? current;
  if (current > previous) return `Difficulty increased from ${previous}/5 to ${current}/5`;
  if (current < previous) return `Difficulty decreased from ${previous}/5 to ${current}/5`;
  return `Difficulty stayed at ${current}/5`;
}

function courseAdaptiveSummaries(
  courseProgress: CourseProgress[],
  adaptiveHistory: AdaptiveAttempt[],
): CourseAdaptiveSummary[] {
  return courseProgress.flatMap((course) => {
    const history = adaptiveHistory.filter((attempt) => attempt.courseId === course.courseId);
    const latestAttempt = history.at(-1);
    if (!latestAttempt) return [];
    const moduleIds = new Set(
      history
        .map((attempt) => attempt.moduleId)
        .filter((moduleId): moduleId is string => Boolean(moduleId)),
    );
    return {
      averageScore:
        Math.round(
          (history.reduce((total, attempt) => total + attempt.scorePercent, 0) / history.length) *
            10,
        ) / 10,
      courseId: course.courseId,
      courseTitle: course.title,
      history,
      latestAttempt,
      moduleCount: moduleIds.size,
      movement: difficultyMovement(history, history.length - 1),
    };
  });
}

function BarGraph({ data }: { data: BarDatum[] }) {
  if (!data.length) {
    return (
      <p className="rounded-[var(--radius-sm)] border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
        No progress data is available yet.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {data.map((item) => (
        <div key={item.label}>
          <div className="mb-2 flex items-start justify-between gap-4 text-sm">
            <div>
              <p className="font-semibold">{item.label}</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{item.detail}</p>
            </div>
            <span className="shrink-0 font-semibold">{formatPercent(item.value)}%</span>
          </div>
          <ProgressBar label={`${item.label} detail`} value={item.value} />
        </div>
      ))}
    </div>
  );
}

function DetailDialog({ detail, onClose }: { detail: DetailModal; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/35 p-4" role="presentation" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="progress-detail-title"
        className="mx-auto mt-8 max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-[var(--radius-md)] bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
              Progress details
            </p>
            <h2 id="progress-detail-title" className="mt-2 text-2xl font-semibold">
              {detail.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{detail.summary}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-[var(--cloud)]"
            aria-label="Close progress details"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-6">
          {detail.kind === 'adaptive' ? (
            <AdaptiveCurve
              ariaLabel="3D adaptive learning curve showing quiz attempts on the x axis, score percent on the y axis, and difficulty level 1 through 5 on the z axis"
              emptyMessage="Take and submit quizzes to build an adaptive learning curve."
              history={detail.history}
            />
          ) : (
            <BarGraph data={detail.bars} />
          )}
        </div>
      </section>
    </div>
  );
}

export default function ProgressPage() {
  const { request } = useAuth();
  const [detail, setDetail] = useState<DetailModal | null>(null);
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
  const courseProgress = data?.courseProgress ?? [];
  const totalLessons = courseProgress.reduce((total, course) => total + course.totalLessons, 0);
  const completedLessons =
    data?.totals.completedLessons ??
    courseProgress.reduce((total, course) => total + course.completedLessons, 0);
  const totalModules = courseProgress.reduce((total, course) => total + course.totalModules, 0);
  const completedModules = courseProgress.reduce(
    (total, course) => total + course.completedModules,
    0,
  );
  const lessonPercent = percent(completedLessons, totalLessons);
  const modulePercent = percent(completedModules, totalModules);
  const assessedTopics = data?.mastery.filter((topic) => topic.score !== null) ?? [];
  const adaptiveHistory = data?.adaptiveHistory ?? [];
  const adaptiveByCourse = courseAdaptiveSummaries(courseProgress, adaptiveHistory);
  const courseLessonBars: BarDatum[] = courseProgress.map((course) => ({
    detail: `${course.completedLessons} of ${course.totalLessons} lessons complete`,
    label: course.title,
    value: course.percentComplete,
  }));
  const courseModuleBars: BarDatum[] = courseProgress.map((course) => ({
    detail: `${course.completedModules} of ${course.totalModules} modules complete`,
    label: course.title,
    value: percent(course.completedModules, course.totalModules),
  }));
  const openCourseDetail = (course: CourseProgress) => {
    setDetail({
      bars: course.modules.map((module) => ({
        detail: `${module.completedLessons} of ${module.totalLessons} lessons complete`,
        label: module.title,
        value: module.percentComplete,
      })),
      kind: 'bars',
      summary: 'Module-by-module lesson completion inside this course.',
      title: course.title,
    });
  };
  return (
    <PageFrame
      eyebrow="Evidence, not guesses"
      title="Your progress"
      description="Mastery reflects correctness, difficulty, and repeated evidence. Study speed never lowers your score."
    >
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
                Overall progress
              </p>
              <h2 className="mt-2 text-xl font-semibold">All course modules</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Completed modules and lessons across every active course.
              </p>
            </div>
            <div className="text-left md:text-right">
              <p className="text-3xl font-semibold tracking-[-0.04em]">
                {formatPercent(modulePercent)}%
              </p>
              <p className="text-sm text-[var(--muted)]">modules complete</p>
            </div>
          </div>
          <div className="mt-6 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold">Module completion</span>
                <span className="text-[var(--muted)]">
                  {completedModules} of {totalModules} modules · {formatPercent(modulePercent)}%
                </span>
              </div>
              <ProgressBar
                label="Overall module completion"
                value={modulePercent}
                onPress={() =>
                  setDetail({
                    bars: courseModuleBars,
                    kind: 'bars',
                    summary: 'Each bar shows fully completed modules within one active course.',
                    title: 'Overall module completion',
                  })
                }
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold">Lesson completion</span>
                <span className="text-[var(--muted)]">
                  {completedLessons} of {totalLessons} lessons · {formatPercent(lessonPercent)}%
                </span>
              </div>
              <ProgressBar
                label="Overall lesson completion"
                value={lessonPercent}
                onPress={() =>
                  setDetail({
                    bars: courseLessonBars,
                    kind: 'bars',
                    summary: 'Each bar shows lesson completion within one active course.',
                    title: 'Overall lesson completion',
                  })
                }
              />
            </div>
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
      <section className="mt-7 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Topic mastery</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Quiz-based mastery is scored from 0% to 100% for each topic.
            </p>
          </div>
          <p className="text-sm font-semibold text-[var(--muted)]">
            {assessedTopics.length} assessed topics
          </p>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {(data?.mastery ?? []).map((topic) => {
            const masteryPercent = topic.score === null ? null : Math.round(topic.score * 100);
            return (
              <div
                key={topic.topicId}
                className="rounded-[var(--radius-sm)] border border-[var(--line)] p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">{topic.topicName}</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {topic.evidenceCount} quiz evidence point
                      {topic.evidenceCount === 1 ? '' : 's'} · confidence{' '}
                      {Math.round(topic.confidence * 100)}%
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">
                    {masteryPercent === null ? 'Not assessed' : `${masteryPercent}%`}
                  </span>
                </div>
                <div className="mt-4">
                  <ProgressBar
                    label={`${topic.topicName} mastery`}
                    value={masteryPercent ?? 0}
                    onPress={() =>
                      setDetail({
                        bars: [
                          {
                            detail: 'Quiz-weighted mastery score for this topic',
                            label: 'Mastery',
                            value: masteryPercent ?? 0,
                          },
                          {
                            detail: `${topic.evidenceCount} quiz evidence point${
                              topic.evidenceCount === 1 ? '' : 's'
                            }`,
                            label: 'Confidence',
                            value: Math.round(topic.confidence * 100),
                          },
                        ],
                        kind: 'bars',
                        summary:
                          'Mastery estimates understanding; confidence grows as repeated quiz evidence accumulates.',
                        title: topic.topicName,
                      })
                    }
                  />
                </div>
              </div>
            );
          })}
          {data && !data.mastery.length ? (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
              Take a quiz to create the first topic mastery bar.
            </div>
          ) : null}
        </div>
      </section>
      <section className="mt-7 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--cloud)] text-[var(--teal)]">
              <TrendingUp size={19} />
            </span>
            <div>
              <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
                Adaptive learning curve
              </p>
              <h2 className="mt-2 text-xl font-semibold">Course-wise quiz difficulty</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Track quiz attempts inside each course across modules, including when difficulty
                rises, drops, or stays level after each round.
              </p>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {adaptiveByCourse.map((course) => (
            <article
              key={course.courseId}
              className="rounded-[var(--radius-sm)] border border-[var(--line)] p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold">{course.courseTitle}</h3>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {course.history.length} quiz attempt
                    {course.history.length === 1 ? '' : 's'} across {course.moduleCount} module
                    {course.moduleCount === 1 ? '' : 's'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--cloud)] px-3 py-1 text-sm font-semibold">
                  {course.latestAttempt.difficulty}/5
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--radius-sm)] bg-[var(--cloud)] p-3">
                  <p className="text-xl font-semibold">{formatPercent(course.averageScore)}%</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">average quiz score</p>
                </div>
                <div className="rounded-[var(--radius-sm)] bg-[var(--cloud)] p-3">
                  <p className="text-sm font-semibold leading-5">{course.movement}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">latest difficulty movement</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDetail({
                    history: course.history,
                    kind: 'adaptive',
                    summary:
                      'Each point is one submitted quiz attempt for this course. Attempt cards show the module and lesson used for that quiz.',
                    title: `${course.courseTitle} difficulty curve`,
                  })
                }
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-4 font-bold text-white"
              >
                <BarChart3 size={17} />
                View course curve
              </button>
            </article>
          ))}
          {data && !adaptiveByCourse.length ? (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
              Submit quizzes in a course to see its difficulty curve across modules.
            </div>
          ) : null}
        </div>
      </section>
      <section className="mt-7">
        <h2 className="text-xl font-semibold">Course completion</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {courseProgress.map((course) => (
            <article
              key={course.courseId}
              className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-5"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-semibold">{course.title}</h3>
                <Link
                  href={`/courses/${course.courseId}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-[var(--cloud)]"
                  aria-label={`Open ${course.title}`}
                >
                  <ArrowRight size={16} />
                </Link>
              </div>
              <div className="mt-5">
                <ProgressBar
                  label={`${course.title} lesson completion`}
                  value={course.percentComplete}
                  onPress={() => openCourseDetail(course)}
                />
              </div>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {course.completedLessons} of {course.totalLessons} lessons ·{' '}
                {formatPercent(course.percentComplete)}%
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {course.completedModules} of {course.totalModules} modules fully complete
              </p>
            </article>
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
      {detail ? <DetailDialog detail={detail} onClose={() => setDetail(null)} /> : null}
    </PageFrame>
  );
}
