'use client';

import {
  adminJobsResponseSchema,
  adminPromptListResponseSchema,
  adminTelemetryResponseSchema,
} from '@aura/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { AuthGate } from '../../../../components/auth-gate';
import { PageFrame } from '../../../../components/page-frame';
import { useAuth } from '../../../../features/auth/auth-context';

export default function AIOperationsPage() {
  const { request } = useAuth();
  const queryClient = useQueryClient();
  const jobs = useQuery({
    queryFn: async () => adminJobsResponseSchema.parse(await request('/admin/ai/jobs')),
    queryKey: ['admin', 'jobs'],
  });
  const telemetry = useQuery({
    queryFn: async () => adminTelemetryResponseSchema.parse(await request('/admin/ai/telemetry')),
    queryKey: ['admin', 'telemetry'],
  });
  const prompts = useQuery({
    queryFn: async () => adminPromptListResponseSchema.parse(await request('/admin/prompts')),
    queryKey: ['admin', 'prompts'],
  });
  const retry = useMutation({
    mutationFn: async (jobId: string) =>
      request(`/admin/ai/jobs/${jobId}/retry`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'jobs'] }),
  });
  const activate = useMutation({
    mutationFn: async (promptId: string) =>
      request(`/admin/prompts/${promptId}/activate`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'prompts'] }),
  });
  const loading = jobs.isLoading || telemetry.isLoading || prompts.isLoading;

  return (
    <AuthGate admin>
      <PageFrame
        eyebrow="AI operations"
        title="Generation health"
        description="Review redacted telemetry, retry failed jobs, and activate an existing versioned prompt."
      >
        {loading ? (
          <div className="grid min-h-48 place-items-center" role="status">
            <LoaderCircle className="animate-spin text-[var(--teal)]" />
            <span className="sr-only">Loading AI operations</span>
          </div>
        ) : null}
        {!loading ? (
          <div className="space-y-7">
            <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-white">
              <div className="border-b border-[var(--line)] p-5">
                <h2 className="font-semibold">Generation jobs</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Failed jobs remain visible with their original reason.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[46rem] text-left text-sm">
                  <thead className="bg-[var(--cloud)]">
                    <tr>
                      <th className="p-4">Created</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Reason</th>
                      <th className="p-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.data?.jobs.map((job) => (
                      <tr key={job.id} className="border-t border-[var(--line)]">
                        <td className="p-4">{new Date(job.createdAt).toLocaleString()}</td>
                        <td className="p-4 font-mono text-xs">{job.type}</td>
                        <td className="p-4">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-semibold ${job.status === 'FAILED' ? 'bg-red-50 text-[var(--danger)]' : 'bg-[var(--cloud)] text-[var(--teal)]'}`}
                          >
                            {job.status.toLowerCase()}
                          </span>
                        </td>
                        <td className="max-w-xs truncate p-4 text-[var(--muted)]">
                          {job.error ?? '—'}
                        </td>
                        <td className="p-4">
                          {job.status === 'FAILED' ? (
                            <button
                              type="button"
                              onClick={() => retry.mutate(job.id)}
                              disabled={retry.isPending}
                              className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] px-3 py-2 font-semibold"
                            >
                              <RefreshCw size={14} />
                              Retry
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="grid gap-7 xl:grid-cols-2">
              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-white">
                <div className="p-5">
                  <h2 className="font-semibold">Prompt versions</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    Templates are immutable here; only activation is available.
                  </p>
                </div>
                <ul>
                  {prompts.data?.prompts.map((prompt) => (
                    <li
                      key={prompt.id}
                      className="flex items-center justify-between gap-4 border-t border-[var(--line)] p-4"
                    >
                      <div>
                        <p className="font-mono text-xs">{prompt.key}</p>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          Version {prompt.version} · {prompt.outputSchemaKey}
                        </p>
                      </div>
                      {prompt.isActive ? (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--teal)]">
                          <ShieldCheck size={15} />
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => activate.mutate(prompt.id)}
                          className="rounded-[var(--radius-sm)] border border-[var(--line)] px-3 py-2 text-sm font-semibold"
                        >
                          Activate
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-white">
                <div className="p-5">
                  <h2 className="font-semibold">Recent model calls</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    No raw prompts or responses are shown.
                  </p>
                </div>
                <ul>
                  {telemetry.data?.calls.slice(0, 12).map((call) => (
                    <li
                      key={call.id}
                      className="grid grid-cols-[1fr_auto] gap-3 border-t border-[var(--line)] p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold">{call.feature}</p>
                        <p className="mt-1 font-mono text-xs text-[var(--muted)]">
                          {call.provider} · {call.model}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p>{call.latencyMs} ms</p>
                        <p className="mt-1 text-[var(--muted)]">
                          {(call.inputTokens ?? 0) + (call.outputTokens ?? 0)} tokens
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        ) : null}
      </PageFrame>
    </AuthGate>
  );
}
