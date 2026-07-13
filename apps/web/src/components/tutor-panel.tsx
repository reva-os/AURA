'use client';

import { createTutorSessionSchema, tutorSessionResponseSchema } from '@aura/shared';
import { Bot, LoaderCircle, Send, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../features/auth/auth-context';

interface Citation {
  chunkId: string;
  lessonId: string;
  sectionTitle: string;
}

export function TutorPanel({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { request, stream } = useAuth();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [citations, setCitations] = useState<Citation[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  const ask = async () => {
    if (!question.trim()) return;
    setWorking(true);
    setError('');
    setAnswer('');
    try {
      let currentSession = sessionId;
      if (!currentSession) {
        const input = createTutorSessionSchema.parse({ courseId, lessonId });
        const created = tutorSessionResponseSchema.parse(
          await request('/tutor/sessions', { body: JSON.stringify(input), method: 'POST' }),
        );
        currentSession = created.session.id;
        setSessionId(currentSession);
      }
      const response = await stream(`/tutor/sessions/${currentSession}/messages`, {
        body: JSON.stringify({ content: question }),
        method: 'POST',
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Tutor stream was unavailable');
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const event of events) {
          const type = event.match(/^event: (.+)$/m)?.[1];
          const data = event.match(/^data: (.+)$/m)?.[1];
          if (!data) continue;
          const parsed = JSON.parse(data) as { citations?: Citation[]; text?: string };
          if (type === 'meta' && parsed.citations) setCitations(parsed.citations);
          if (type === 'chunk' && parsed.text) setAnswer((current) => current + parsed.text);
        }
        if (done) break;
      }
      setQuestion('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Tutor request failed');
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-5 z-20 flex h-12 items-center gap-2 rounded-full bg-[var(--indigo-deep)] px-5 font-bold text-white shadow-lg md:bottom-7 md:right-8"
      >
        <Bot size={19} />
        Ask tutor
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-black/25"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <aside
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutor-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-[var(--line)] p-5">
              <div>
                <p className="utility-type text-xs uppercase tracking-[0.13em] text-[var(--teal)]">
                  Lesson context
                </p>
                <h2 id="tutor-title" className="mt-1 text-lg font-semibold">
                  AURA tutor
                </h2>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close tutor"
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cloud)]"
              >
                <X size={19} />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-5" aria-live="polite">
              {!answer && !working ? (
                <div className="rounded-[var(--radius-md)] bg-[var(--cloud)] p-5">
                  <Bot className="text-[var(--teal)]" />
                  <p className="mt-3 font-semibold">Ask about this lesson</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    I will answer from the current lesson and point back to the exact sections I
                    used.
                  </p>
                </div>
              ) : null}
              {working && !answer ? (
                <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
                  <LoaderCircle className="animate-spin" size={17} />
                  Finding the most relevant lesson sections…
                </div>
              ) : null}
              {answer ? (
                <div className="rounded-[var(--radius-md)] bg-[var(--cloud)] p-5">
                  <p className="leading-7">{answer}</p>
                  {citations.length ? (
                    <div className="mt-5 border-t border-[var(--line)] pt-4">
                      <p className="utility-type text-xs uppercase tracking-[0.12em] text-[var(--muted)]">
                        From this lesson
                      </p>
                      {citations.map((citation) => (
                        <a
                          className="mt-2 block text-sm font-semibold text-[var(--indigo)] hover:underline"
                          href={`#chunk-${citation.chunkId}`}
                          key={citation.chunkId}
                        >
                          {citation.sectionTitle}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {error ? (
                <p role="alert" className="mt-4 text-sm text-[var(--danger)]">
                  {error}
                </p>
              ) : null}
            </div>
            <form
              className="border-t border-[var(--line)] p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void ask();
              }}
            >
              <label htmlFor="tutor-question" className="sr-only">
                Ask a lesson question
              </label>
              <div className="flex gap-2">
                <textarea
                  id="tutor-question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  rows={2}
                  placeholder="Explain this with a simple example…"
                  className="min-h-12 flex-1 resize-none rounded-[var(--radius-sm)] border border-[var(--line)] p-3"
                />
                <button
                  disabled={working || !question.trim()}
                  className="grid w-12 place-items-center rounded-[var(--radius-sm)] bg-[var(--teal)] text-white disabled:opacity-50"
                  aria-label="Send question"
                >
                  <Send size={18} />
                </button>
              </div>
            </form>
          </aside>
        </div>
      ) : null}
    </>
  );
}
