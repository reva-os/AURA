'use client';

import {
  courseDetailResponseSchema,
  courseVersionListResponseSchema,
  generationStatusResponseSchema,
} from '@aura/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Clock3,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PageFrame } from '../../../../components/page-frame';
import { useAuth } from '../../../../features/auth/auth-context';

export default function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { request } = useAuth();
  const queryClient = useQueryClient();
  const [revisionGoal, setRevisionGoal] = useState('');
  const [revisionStatus, setRevisionStatus] = useState('');
  const course = useQuery({
    queryFn: async () => courseDetailResponseSchema.parse(await request(`/courses/${courseId}`)),
    queryKey: ['course', courseId],
    refetchInterval: (query) => (query.state.data?.course.status === 'GENERATING' ? 1_500 : false),
  });
  const versions = useQuery({
    enabled: Boolean(course.data?.course.activeVersion),
    queryFn: async () =>
      courseVersionListResponseSchema.parse(await request(`/courses/${courseId}/versions`)),
    queryKey: ['course', courseId, 'versions'],
  });
  const activate = useMutation({
    mutationFn: (versionId: string) =>
      request(`/courses/${courseId}/versions/${versionId}/activate`, { method: 'POST' }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['course', courseId] }),
        queryClient.invalidateQueries({ queryKey: ['course', courseId, 'versions'] }),
      ]);
    },
  });

  const regenerate = async () => {
    if (!course.data) return;
    setRevisionStatus('Generating a private draft outline…');
    try {
      const response = generationStatusResponseSchema.parse(
        await request(`/courses/${courseId}/regenerate`, {
          body: JSON.stringify({
            goal: revisionGoal.trim() || course.data.course.description,
            lessonsPerModule: 3,
            moduleCount: 3,
            targetLevel: course.data.course.level,
          }),
          method: 'POST',
        }),
      );
      let status = response.job.status;
      while (status === 'QUEUED' || status === 'RUNNING') {
        await new Promise((resolve) => window.setTimeout(resolve, 1_250));
        const latest = generationStatusResponseSchema.parse(
          await request(`/jobs/${response.job.id}`),
        );
        status = latest.job.status;
        if (status === 'FAILED') throw new Error(latest.job.error ?? 'Draft generation failed');
      }
      setRevisionStatus('Draft ready. Review it below before activation.');
      await queryClient.invalidateQueries({ queryKey: ['course', courseId, 'versions'] });
    } catch (error) {
      setRevisionStatus(error instanceof Error ? error.message : 'Draft generation failed');
    }
  };

  if (course.isLoading)
    return (
      <div className="grid min-h-[60vh] place-items-center text-[var(--muted)]">
        <LoaderCircle className="animate-spin" />
      </div>
    );
  if (!course.data)
    return (
      <PageFrame eyebrow="Course" title="Course unavailable">
        <p className="text-[var(--danger)]">{course.error?.message}</p>
      </PageFrame>
    );
  const data = course.data.course;
  const drafts = versions.data?.versions.filter((version) => version.status === 'DRAFT') ?? [];

  return (
    <PageFrame
      eyebrow={data.subject}
      title={data.title}
      description={data.description}
      action={
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/courses/${courseId}/careers`}
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-3.5 text-sm font-bold text-white"
          >
            <BriefcaseBusiness size={16} aria-hidden="true" />
            Explore careers
          </Link>
          <span className="rounded-full bg-[var(--cloud)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">
            {data.level}
          </span>
        </div>
      }
    >
      {!data.activeVersion ? (
        <div
          className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-8 text-center"
          role="status"
        >
          <LoaderCircle className="mx-auto animate-spin text-[var(--teal)]" />
          <h2 className="mt-4 font-semibold">Mapping modules and prerequisites</h2>
          <p className="mt-2 text-[var(--muted)]">
            This page will update when validation is complete.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {data.activeVersion.modules.map((module) => (
            <section
              key={module.id}
              className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6 sm:p-8"
            >
              <div className="flex gap-4">
                <span className="utility-type mt-1 text-xs text-[var(--teal)]">
                  M{module.orderIndex.toString().padStart(2, '0')}
                </span>
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.025em]">{module.title}</h2>
                  <p className="mt-2 text-[var(--muted)]">{module.summary}</p>
                </div>
              </div>
              <ol className="relative mt-7 space-y-1 border-l border-[var(--line)] pl-6">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id} className="relative">
                    <span
                      className={`absolute -left-[1.85rem] top-5 h-3.5 w-3.5 rounded-full border-2 ${lesson.status === 'READY' ? 'border-[var(--teal)] bg-[var(--teal)]' : 'border-[var(--line)] bg-white'}`}
                    />
                    <Link
                      href={`/lessons/${lesson.id}`}
                      className="group flex flex-col gap-3 rounded-[var(--radius-sm)] p-4 hover:bg-[var(--cloud)] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <BookOpen size={16} className="text-[var(--teal)]" />
                          <h3 className="font-semibold">{lesson.title}</h3>
                        </div>
                        <p className="mt-1 text-sm text-[var(--muted)]">{lesson.summary}</p>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                          <Clock3 size={13} />
                          {lesson.estimatedMinutes} min · Difficulty {lesson.difficulty}
                        </span>
                      </div>
                      <ArrowRight
                        size={17}
                        className="shrink-0 text-[var(--indigo)] transition group-hover:translate-x-1"
                      />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {data.activeVersion ? (
        <section className="mt-8 rounded-[var(--radius-md)] bg-[var(--cloud)] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <RefreshCw className="mt-1 text-[var(--teal)]" size={19} />
            <div>
              <h2 className="text-xl font-semibold">Revise this learning path</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                A revision creates an immutable draft. Your active path, progress, quizzes, and
                telemetry remain unchanged until you activate it.
              </p>
            </div>
          </div>
          <label className="mt-5 block">
            <span className="mb-2 block text-sm font-semibold">What should change?</span>
            <textarea
              value={revisionGoal}
              onChange={(event) => setRevisionGoal(event.target.value)}
              rows={3}
              placeholder="Add more practical exercises and a stronger data-handling module"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white p-4"
            />
          </label>
          <button
            type="button"
            onClick={() => void regenerate()}
            disabled={revisionStatus.startsWith('Generating')}
            className="mt-4 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-5 py-3 font-bold text-white disabled:opacity-60"
          >
            Create revised outline
          </button>
          {revisionStatus ? (
            <p className="mt-3 text-sm text-[var(--muted)]" role="status">
              {revisionStatus}
            </p>
          ) : null}
        </section>
      ) : null}

      {drafts.map((version) => (
        <section
          key={version.id}
          className="mt-7 rounded-[var(--radius-md)] border-2 border-[var(--saffron)] bg-white p-6 sm:p-8"
        >
          <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
            Draft version {version.version}
          </p>
          <h2 className="mt-2 text-xl font-semibold">Preview before activation</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {version.modules.map((module) => (
              <div key={module.id} className="rounded-[var(--radius-sm)] bg-[var(--cloud)] p-4">
                <h3 className="font-semibold">
                  {module.orderIndex}. {module.title}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">{module.summary}</p>
                <ul className="mt-3 space-y-1 text-sm">
                  {module.lessons.map((lesson) => (
                    <li key={lesson.id}>• {lesson.title}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => activate.mutate(version.id)}
            disabled={activate.isPending}
            className="mt-6 rounded-[var(--radius-sm)] bg-[var(--teal)] px-5 py-3 font-bold text-white disabled:opacity-60"
          >
            Make this version active
          </button>
        </section>
      ))}
    </PageFrame>
  );
}
