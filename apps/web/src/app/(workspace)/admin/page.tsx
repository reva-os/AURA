'use client';

import { adminContentResponseSchema, adminOverviewResponseSchema } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import { Activity, BookOpen, Bot, Clock3, Coins, LoaderCircle, Users } from 'lucide-react';
import { AuthGate } from '../../../components/auth-gate';
import { PageFrame } from '../../../components/page-frame';
import { useAuth } from '../../../features/auth/auth-context';

export default function AdminOverviewPage() {
  const { request } = useAuth();
  const overview = useQuery({
    queryFn: async () =>
      adminOverviewResponseSchema.parse(await request('/admin/analytics/overview')),
    queryKey: ['admin', 'overview'],
  });
  const content = useQuery({
    queryFn: async () => adminContentResponseSchema.parse(await request('/admin/content')),
    queryKey: ['admin', 'content'],
  });

  return (
    <AuthGate admin>
      <PageFrame
        eyebrow="Read-only operations"
        title="AURA at a glance"
        description="Inspect adoption, content, and generation health without changing learner data."
      >
        {overview.isLoading ? (
          <div className="grid min-h-48 place-items-center" role="status">
            <LoaderCircle className="animate-spin text-[var(--teal)]" />
            <span className="sr-only">Loading admin analytics</span>
          </div>
        ) : overview.isError || !overview.data ? (
          <p role="alert" className="rounded-[var(--radius-sm)] bg-red-50 p-4 text-[var(--danger)]">
            Admin analytics could not be loaded.
          </p>
        ) : (
          <>
            <section
              aria-label="Operational summary"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {[
                { icon: Users, label: 'Users', value: overview.data.users },
                { icon: BookOpen, label: 'Active courses', value: overview.data.content.courses },
                {
                  icon: Activity,
                  label: 'AI success',
                  value: `${overview.data.ai.generationSuccessRate}%`,
                },
                {
                  icon: Clock3,
                  label: 'Average latency',
                  value: `${overview.data.ai.averageLatencyMs} ms`,
                },
              ].map(({ icon: Icon, label, value }) => (
                <article
                  key={label}
                  className="rounded-[var(--radius-md)] border border-[var(--line)] bg-white p-5"
                >
                  <Icon size={18} className="text-[var(--teal)]" aria-hidden="true" />
                  <p className="mt-5 text-3xl font-semibold tracking-[-0.04em]">{value}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{label}</p>
                </article>
              ))}
            </section>
            <section className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-white">
                <div className="border-b border-[var(--line)] p-5">
                  <h2 className="font-semibold">Recent private courses</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--cloud)] text-[var(--muted)]">
                      <tr>
                        <th className="p-4">Course</th>
                        <th className="p-4">Owner</th>
                        <th className="p-4">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {content.data?.courses.slice(0, 8).map((course) => (
                        <tr key={course.id} className="border-t border-[var(--line)]">
                          <td className="p-4 font-semibold">{course.title}</td>
                          <td className="p-4 text-[var(--muted)]">{course.ownerEmail}</td>
                          <td className="p-4">{course.status.toLowerCase()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <aside className="rounded-[var(--radius-md)] bg-[var(--indigo-deep)] p-6 text-white">
                <Bot className="text-[var(--saffron)]" aria-hidden="true" />
                <p className="utility-type mt-6 text-xs uppercase tracking-[0.13em] text-white/60">
                  Provider footprint
                </p>
                <p className="mt-3 text-3xl font-semibold">{overview.data.ai.calls}</p>
                <p className="text-sm text-white/70">validated AI calls</p>
                <div className="mt-6 border-t border-white/15 pt-5">
                  <p className="flex items-center gap-2 text-sm">
                    <Coins size={16} /> ${overview.data.ai.estimatedCost.toFixed(4)} estimated
                  </p>
                  <p className="mt-2 text-sm text-white/70">
                    {overview.data.ai.inputTokens + overview.data.ai.outputTokens} recorded tokens
                  </p>
                </div>
              </aside>
            </section>
          </>
        )}
      </PageFrame>
    </AuthGate>
  );
}
