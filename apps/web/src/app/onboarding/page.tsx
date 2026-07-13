'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { learnerProfileInputSchema } from '@aura/shared';
import type { z } from 'zod';
import { ArrowRight, LoaderCircle, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { AuthGate } from '../../components/auth-gate';
import { useAuth } from '../../features/auth/auth-context';

export default function OnboardingPage() {
  const router = useRouter();
  const { request, user } = useAuth();
  const form = useForm<
    z.input<typeof learnerProfileInputSchema>,
    unknown,
    z.output<typeof learnerProfileInputSchema>
  >({
    defaultValues: { goals: [''], interests: [], level: 'beginner', pace: 'steady' },
    resolver: zodResolver(learnerProfileInputSchema),
  });
  const onSubmit = form.handleSubmit(async (input) => {
    try {
      await request('/profile', { body: JSON.stringify(input), method: 'PUT' });
      await request('/profile/onboarding-complete', { method: 'POST' });
      router.replace('/dashboard');
    } catch (error) {
      form.setError('root', {
        message: error instanceof Error ? error.message : 'Profile setup failed',
      });
    }
  });
  return (
    <AuthGate>
      <main className="min-h-screen px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[0.65rem] bg-[var(--saffron)]">
              <Sparkles size={18} />
            </span>
            <span className="font-bold tracking-[0.15em]">AURA</span>
          </div>
          <div className="mt-10 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-7 shadow-[var(--shadow-soft)] sm:p-10">
            <p className="utility-type text-xs uppercase tracking-[0.16em] text-[var(--teal)]">
              A path shaped around you
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-0.04em]">
              Welcome, {user?.name.split(' ')[0]}
            </h1>
            <p className="mt-3 text-[var(--muted)]">
              Tell AURA where you are starting. You can change this later.
            </p>
            <form onSubmit={onSubmit} className="mt-8 space-y-6">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">What do you want to learn?</span>
                <input
                  {...form.register('goals.0')}
                  placeholder="Use Python to automate repetitive work"
                  className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] px-4"
                />
              </label>
              <div className="grid gap-5 sm:grid-cols-2">
                <label>
                  <span className="mb-2 block text-sm font-semibold">Current level</span>
                  <select
                    {...form.register('level')}
                    className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-4"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </label>
                <label>
                  <span className="mb-2 block text-sm font-semibold">Preferred pace</span>
                  <select
                    {...form.register('pace')}
                    className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-4"
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="steady">Steady</option>
                    <option value="intensive">Intensive</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">
                  What do you already know?{' '}
                  <span className="font-normal text-[var(--muted)]">Optional</span>
                </span>
                <textarea
                  {...form.register('baselineNotes')}
                  rows={4}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] p-4"
                />
              </label>
              {form.formState.errors.root ? (
                <p role="alert" className="text-sm text-[var(--danger)]">
                  {form.formState.errors.root.message}
                </p>
              ) : null}
              <button
                disabled={form.formState.isSubmitting}
                className="flex h-12 w-full items-center justify-between rounded-[var(--radius-sm)] bg-[var(--indigo)] px-5 font-bold text-white disabled:opacity-60"
                type="submit"
              >
                {form.formState.isSubmitting ? 'Saving your path…' : 'Build my workspace'}
                {form.formState.isSubmitting ? (
                  <LoaderCircle className="animate-spin" size={18} />
                ) : (
                  <ArrowRight size={18} />
                )}
              </button>
            </form>
          </div>
        </div>
      </main>
    </AuthGate>
  );
}
