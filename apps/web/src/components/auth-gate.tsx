'use client';

import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../features/auth/auth-context';

export function AuthGate({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { loading, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && admin && user?.role !== 'ADMIN') router.replace('/dashboard');
  }, [admin, loading, router, user]);

  if (loading || !user || (admin && user.role !== 'ADMIN')) {
    return (
      <main className="grid min-h-screen place-items-center" aria-live="polite">
        <div className="flex items-center gap-3 text-[var(--muted)]">
          <LoaderCircle className="animate-spin" aria-hidden="true" />
          Opening your learning path…
        </div>
      </main>
    );
  }
  return children;
}
