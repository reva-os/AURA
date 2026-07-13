'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { loginRequestSchema } from '@aura/shared';
import type { LoginRequest } from '@aura/shared';
import { ArrowRight, CircleCheck, LoaderCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../features/auth/auth-context';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const form = useForm<LoginRequest>({
    defaultValues: { email: 'learner@aura.local', password: 'AuraDemo!2026' },
    resolver: zodResolver(loginRequestSchema),
  });

  const onSubmit = form.handleSubmit(async (input) => {
    try {
      const user = await login(input);
      router.replace(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (error) {
      form.setError('root', { message: error instanceof Error ? error.message : 'Sign in failed' });
    }
  });

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(28rem,0.72fr)]">
      <section className="relative flex min-h-[48vh] flex-col justify-between overflow-hidden bg-[var(--indigo-deep)] px-7 py-8 text-white sm:px-12 lg:min-h-screen lg:px-16 lg:py-12">
        <div className="absolute inset-y-0 right-10 w-px bg-white/15" aria-hidden="true" />
        <div
          className="absolute inset-y-0 right-10 flex flex-col justify-around"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((node) => (
            <span
              className="block h-3 w-3 translate-x-[5.5px] rounded-full border-2 border-[var(--saffron)] bg-[var(--indigo-deep)]"
              key={node}
            />
          ))}
        </div>
        <div className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[0.7rem] bg-[var(--saffron)] text-[var(--ink)]">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-[0.18em]">AURA</span>
        </div>
        <div className="relative max-w-2xl py-14 lg:py-0">
          <p className="utility-type mb-6 text-xs uppercase tracking-[0.2em] text-white/60">
            Your learning path · made visible
          </p>
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-6xl">
            Learn with a path that responds to you.
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-white/75">
            Build around your goal, study one clear lesson at a time, and let every answer shape
            what comes next.
          </p>
        </div>
        <div className="relative flex items-center gap-3 text-sm text-white/65">
          <CircleCheck size={17} className="text-[var(--saffron)]" aria-hidden="true" />
          Private courses · Explainable progress · Contextual tutor
        </div>
      </section>
      <section
        className="flex items-center px-7 py-12 sm:px-12 lg:px-16"
        aria-labelledby="access-title"
      >
        <div className="mx-auto w-full max-w-md">
          <p className="utility-type text-xs uppercase tracking-[0.18em] text-[var(--teal)]">
            Local learning workspace
          </p>
          <h2 id="access-title" className="mt-4 text-3xl font-semibold tracking-[-0.035em]">
            Continue your path
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--muted)]">
            Use the seeded learner account or sign in with your own.
          </p>
          <form className="mt-9 space-y-5" onSubmit={onSubmit} noValidate>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">Email address</span>
              <input
                {...form.register('email')}
                type="email"
                autoComplete="email"
                className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-4"
              />
              {form.formState.errors.email ? (
                <span className="mt-1 block text-sm text-[var(--danger)]">
                  {form.formState.errors.email.message}
                </span>
              ) : null}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">Password</span>
              <input
                {...form.register('password')}
                type="password"
                autoComplete="current-password"
                className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-4"
              />
            </label>
            {form.formState.errors.root ? (
              <p
                role="alert"
                className="rounded-[var(--radius-sm)] bg-red-50 p-3 text-sm text-[var(--danger)]"
              >
                {form.formState.errors.root.message}
              </p>
            ) : null}
            <button
              disabled={form.formState.isSubmitting}
              type="submit"
              className="group flex h-12 w-full items-center justify-between rounded-[var(--radius-sm)] bg-[var(--indigo)] px-5 font-bold text-white hover:bg-[var(--indigo-deep)] disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
              {form.formState.isSubmitting ? (
                <LoaderCircle className="animate-spin" size={18} />
              ) : (
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
              )}
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-[var(--muted)]">
            New to AURA?{' '}
            <Link
              href="/register"
              className="font-semibold text-[var(--indigo)] underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
