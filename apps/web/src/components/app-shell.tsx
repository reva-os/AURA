'use client';

import { BarChart3, BookOpen, Gauge, LogOut, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../features/auth/auth-context';

const learnerLinks = [
  { href: '/dashboard', icon: Gauge, label: 'Today' },
  { href: '/courses/new', icon: Plus, label: 'New course' },
  { href: '/progress', icon: BarChart3, label: 'Progress' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuth();
  const links =
    user?.role === 'ADMIN'
      ? [
          { href: '/admin', icon: ShieldCheck, label: 'Overview' },
          { href: '/admin/ai', icon: Sparkles, label: 'AI operations' },
        ]
      : learnerLinks;

  return (
    <div className="min-h-screen bg-[var(--paper)] md:grid md:grid-cols-[15.5rem_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-[var(--line)] bg-[var(--white)] md:flex">
        <div className="hidden items-center gap-3 px-7 py-7 md:flex">
          <span className="grid h-9 w-9 place-items-center rounded-[0.65rem] bg-[var(--saffron)] text-[var(--ink)]">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <span className="font-bold tracking-[0.16em]">AURA</span>
        </div>
        <nav
          className="relative flex-1 px-4 py-4 md:flex md:flex-col md:justify-start md:gap-2"
          aria-label="Primary navigation"
        >
          <span
            className="absolute bottom-10 left-[2.15rem] top-12 hidden w-px bg-[var(--line)] md:block"
            aria-hidden="true"
          />
          {links.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                href={href}
                key={href}
                className={`relative flex items-center gap-3 rounded-[var(--radius-sm)] px-4 py-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--cloud)] text-[var(--indigo-deep)]'
                    : 'text-[var(--muted)] hover:bg-[var(--cloud)] hover:text-[var(--ink)]'
                }`}
              >
                <span
                  className={`relative z-10 grid h-7 w-7 place-items-center rounded-full ${active ? 'bg-[var(--teal)] text-white' : 'bg-white'}`}
                >
                  <Icon size={17} aria-hidden="true" />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-[var(--line)] p-4 md:block">
          <p className="truncate px-3 text-sm font-semibold">{user?.name}</p>
          <p className="truncate px-3 text-xs text-[var(--muted)]">{user?.email}</p>
          <button
            className="mt-4 flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--cloud)] hover:text-[var(--ink)]"
            onClick={() => void logout().then(() => router.replace('/login'))}
            type="button"
          >
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 pb-10 md:pb-0">
        <header className="flex h-16 items-center justify-between border-b border-[var(--line)] bg-white/80 px-5 backdrop-blur md:px-10">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold md:hidden">
            <BookOpen size={19} aria-hidden="true" /> AURA
          </Link>
          <p className="utility-type hidden text-xs uppercase tracking-[0.13em] text-[var(--muted)] md:block">
            Learn · test · adapt
          </p>
          <span className="rounded-full bg-[var(--cloud)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">
            {user?.role === 'ADMIN' ? 'Admin workspace' : 'Learning workspace'}
          </span>
        </header>
        <nav
          className="sticky top-0 z-30 flex justify-around border-b border-[var(--line)] bg-white px-2 py-2 md:hidden"
          aria-label="Primary navigation"
        >
          {links.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                href={href}
                key={href}
                className={`relative flex min-w-16 flex-col items-center gap-1 rounded-[var(--radius-sm)] px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--cloud)] text-[var(--indigo-deep)]'
                    : 'text-[var(--muted)] hover:bg-[var(--cloud)] hover:text-[var(--ink)]'
                }`}
              >
                <span
                  className={`relative z-10 grid h-7 w-7 place-items-center rounded-full ${active ? 'bg-[var(--teal)] text-white' : 'bg-white'}`}
                >
                  <Icon size={17} aria-hidden="true" />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>
        {children}
      </main>
    </div>
  );
}
