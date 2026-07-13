'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { registerRequestSchema } from '@aura/shared';
import type { RegisterRequest } from '@aura/shared';
import { ArrowLeft, ArrowRight, LoaderCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../features/auth/auth-context';

export default function RegisterPage() {
  const router = useRouter();
  const { register: createAccount } = useAuth();
  const form = useForm<RegisterRequest>({ resolver: zodResolver(registerRequestSchema) });
  const onSubmit = form.handleSubmit(async (input) => {
    try {
      await createAccount(input);
      router.replace('/onboarding');
    } catch (error) {
      form.setError('root', {
        message: error instanceof Error ? error.message : 'Registration failed',
      });
    }
  });
  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-lg">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft size={16} />
          Back to sign in
        </Link>
        <div className="mt-12 rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-7 shadow-[var(--shadow-soft)] sm:p-10">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[0.65rem] bg-[var(--saffron)]">
              <Sparkles size={18} />
            </span>
            <span className="font-bold tracking-[0.15em]">AURA</span>
          </div>
          <h1 className="mt-8 text-3xl font-semibold tracking-[-0.04em]">Start a learning path</h1>
          <p className="mt-3 text-[var(--muted)]">Your courses stay private to your account.</p>
          <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
            {(['name', 'email', 'password'] as const).map((field) => (
              <label className="block" key={field}>
                <span className="mb-2 block text-sm font-semibold">
                  {field === 'name'
                    ? 'Your name'
                    : field === 'email'
                      ? 'Email address'
                      : 'Password'}
                </span>
                <input
                  {...form.register(field)}
                  type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'}
                  autoComplete={field === 'password' ? 'new-password' : field}
                  className="h-12 w-full rounded-[var(--radius-sm)] border border-[var(--line)] px-4"
                />
                {form.formState.errors[field] ? (
                  <span className="mt-1 block text-sm text-[var(--danger)]">
                    {form.formState.errors[field]?.message}
                  </span>
                ) : null}
              </label>
            ))}
            <label className="flex items-start gap-3 rounded-[var(--radius-sm)] bg-[var(--cloud)] p-4">
              <input
                {...form.register('ageConfirmed')}
                type="checkbox"
                className="mt-1 h-4 w-4 accent-[var(--teal)]"
              />
              <span className="text-sm leading-6">
                I confirm that I am at least 16 years old. AURA is not a child-directed service.
                {form.formState.errors.ageConfirmed ? (
                  <span className="mt-1 block text-[var(--danger)]">
                    {form.formState.errors.ageConfirmed.message}
                  </span>
                ) : null}
              </span>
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
              {form.formState.isSubmitting ? 'Creating account…' : 'Create account'}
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
  );
}
