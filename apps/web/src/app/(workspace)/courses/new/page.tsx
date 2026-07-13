'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  generateCourseRequestSchema,
  generateCourseResponseSchema,
  generationStatusResponseSchema,
} from '@aura/shared';
import type { GenerateCourseResponse } from '@aura/shared';
import type { z } from 'zod';
import { ArrowLeft, LoaderCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { PageFrame } from '../../../../components/page-frame';
import { useAuth } from '../../../../features/auth/auth-context';

export default function NewCoursePage() {
  const router = useRouter();
  const { request } = useAuth();
  const [generation, setGeneration] = useState<GenerateCourseResponse | null>(null);
  const form = useForm<
    z.input<typeof generateCourseRequestSchema>,
    unknown,
    z.output<typeof generateCourseRequestSchema>
  >({
    defaultValues: { goal: '', lessonsPerModule: 3, moduleCount: 3, targetLevel: 'beginner' },
    resolver: zodResolver(generateCourseRequestSchema),
  });
  useEffect(() => {
    if (!generation || generation.job.status === 'FAILED') return;
    const timer = window.setInterval(() => {
      void request(`/courses/${generation.course.id}/status`)
        .then((payload) => generationStatusResponseSchema.parse(payload))
        .then(({ job }) => {
          setGeneration((current) => (current ? { ...current, job } : current));
          if (job.status === 'SUCCEEDED') {
            window.clearInterval(timer);
            router.push(`/courses/${generation.course.id}`);
          }
        });
    }, 1_500);
    return () => window.clearInterval(timer);
  }, [generation?.course.id, generation?.job.status, request, router]);
  const onSubmit = form.handleSubmit(async (input) => {
    try {
      const response = await request('/courses/generate', {
        body: JSON.stringify(input),
        method: 'POST',
      });
      setGeneration(generateCourseResponseSchema.parse(response));
    } catch (error) {
      form.setError('root', {
        message: error instanceof Error ? error.message : 'Course generation failed',
      });
    }
  });
  return (
    <PageFrame
      eyebrow="Create a course"
      title="What do you want to understand?"
      description="AURA will map the complete course first, then prepare lessons as you reach them."
      action={
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)]"
        >
          <ArrowLeft size={16} />
          Dashboard
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_19rem]">
        <form
          onSubmit={onSubmit}
          className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-6 sm:p-8"
        >
          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Learning goal</span>
            <textarea
              {...form.register('goal')}
              rows={5}
              placeholder="Python basics for practical automation"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] p-4 text-lg leading-7"
            />
            {form.formState.errors.goal ? (
              <span className="mt-2 block text-sm text-[var(--danger)]">
                {form.formState.errors.goal.message}
              </span>
            ) : null}
          </label>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            <label>
              <span className="mb-2 block text-sm font-semibold">Starting level</span>
              <select
                {...form.register('targetLevel')}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-3"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            <label>
              <span className="mb-2 block text-sm font-semibold">Modules</span>
              <select
                {...form.register('moduleCount', { valueAsNumber: true })}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-3"
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label>
              <span className="mb-2 block text-sm font-semibold">Lessons each</span>
              <select
                {...form.register('lessonsPerModule', { valueAsNumber: true })}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-3"
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
          </div>
          {form.formState.errors.root ? (
            <p
              role="alert"
              className="mt-5 rounded-[var(--radius-sm)] bg-red-50 p-3 text-sm text-[var(--danger)]"
            >
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <button
            disabled={form.formState.isSubmitting || Boolean(generation)}
            className="mt-7 flex h-12 items-center gap-3 rounded-[var(--radius-sm)] bg-[var(--indigo)] px-6 font-bold text-white disabled:opacity-60"
            type="submit"
          >
            {generation ? (
              <LoaderCircle className="animate-spin" size={18} />
            ) : (
              <Sparkles size={18} />
            )}{' '}
            {generation ? 'Mapping your course…' : 'Generate course map'}
          </button>
        </form>
        <aside className="rounded-[var(--radius-md)] bg-[var(--cloud)] p-6">
          <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
            How it unfolds
          </p>
          <ol className="relative mt-6 space-y-7 border-l border-[var(--teal)]/30 pl-6">
            {[
              'Outline and prerequisites',
              'First lesson',
              'Quiz and mastery',
              'Your next recommendation',
            ].map((step, index) => (
              <li key={step} className="relative">
                <span className="absolute -left-[1.9rem] grid h-4 w-4 place-items-center rounded-full border-2 border-[var(--teal)] bg-[var(--cloud)]" />
                <span className="utility-type text-xs text-[var(--muted)]">0{index + 1}</span>
                <p className="mt-1 text-sm font-semibold">{step}</p>
              </li>
            ))}
          </ol>
          {generation ? (
            <div className="mt-7 border-t border-[var(--line)] pt-5" role="status">
              <p className="text-sm font-semibold">{generation.job.status.toLowerCase()}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                A real model is validating the course structure.
              </p>
            </div>
          ) : null}
        </aside>
      </div>
    </PageFrame>
  );
}
