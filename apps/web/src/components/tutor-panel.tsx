'use client';

import {
  createTutorSessionSchema,
  tutorConversationResponseSchema,
  tutorSessionListResponseSchema,
  tutorSessionResponseSchema,
} from '@aura/shared';
import { Bot, LoaderCircle, Send, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { z } from 'zod';
import { useAuth } from '../features/auth/auth-context';

interface Citation {
  chunkId: string;
  lessonId: string;
  sectionTitle: string;
}

type TutorMessage = z.infer<typeof tutorConversationResponseSchema>['messages'][number];

type MessageBlock =
  { content: string; language: string; type: 'code' } | { content: string; type: 'paragraph' };

function splitMessageContent(content: string): MessageBlock[] {
  const blocks: MessageBlock[] = [];
  const fencePattern = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  for (const match of content.matchAll(fencePattern)) {
    const matchIndex = match.index ?? 0;
    const prose = content.slice(lastIndex, matchIndex);
    blocks.push(
      ...prose
        .split(/\n{2,}/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => ({ content: part, type: 'paragraph' as const })),
    );
    blocks.push({
      content: match[2]?.trim() ?? '',
      language: match[1] ?? '',
      type: 'code',
    });
    lastIndex = matchIndex + match[0].length;
  }
  const remainder = content.slice(lastIndex);
  blocks.push(
    ...remainder
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => ({ content: part, type: 'paragraph' as const })),
  );
  return blocks;
}

function InlineText({ inverted, text }: { inverted: boolean; text: string }) {
  return text.split(/(`[^`]+`)/g).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
      return (
        <code
          key={`${part}-${index}`}
          className={`rounded px-1.5 py-0.5 font-mono text-[0.92em] ${
            inverted ? 'bg-white/15 text-white' : 'bg-white text-[var(--indigo-deep)]'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part.split('\n').map((line, lineIndex) => (
      <span key={`${part}-${index}-${lineIndex}`}>
        {lineIndex > 0 ? <br /> : null}
        {line}
      </span>
    ));
  });
}

function MessageContent({ content, inverted = false }: { content: string; inverted?: boolean }) {
  return (
    <div className="mt-2 space-y-3 leading-7">
      {splitMessageContent(content).map((block, index) =>
        block.type === 'code' ? (
          <div
            key={`${block.content}-${index}`}
            className={`overflow-hidden rounded-[var(--radius-sm)] border ${
              inverted ? 'border-white/15 bg-black/20' : 'border-[var(--line)] bg-white'
            }`}
          >
            {block.language ? (
              <div
                className={`border-b px-3 py-1.5 font-mono text-xs uppercase ${
                  inverted
                    ? 'border-white/15 text-white/70'
                    : 'border-[var(--line)] text-[var(--muted)]'
                }`}
              >
                {block.language}
              </div>
            ) : null}
            <pre className="overflow-x-auto p-3 text-sm leading-6">
              <code>{block.content}</code>
            </pre>
          </div>
        ) : (
          <p key={`${block.content}-${index}`} className="whitespace-pre-wrap">
            <InlineText inverted={inverted} text={block.content} />
          </p>
        ),
      )}
    </div>
  );
}

export function TutorPanel({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { request, stream } = useAuth();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [clearingConversation, setClearingConversation] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  const loadConversation = async (id: string) => {
    const conversation = tutorConversationResponseSchema.parse(
      await request(`/tutor/sessions/${id}`),
    );
    setMessages(conversation.messages);
  };

  const openTutor = async () => {
    setOpen(true);
    if (sessionId) return;
    setError('');
    setLoadingHistory(true);
    try {
      const existingSessions = tutorSessionListResponseSchema.parse(
        await request('/tutor/sessions'),
      );
      const existingSession = existingSessions.sessions.find(
        (session) => session.courseId === courseId && session.lessonId === lessonId,
      );
      if (existingSession) {
        setSessionId(existingSession.id);
        await loadConversation(existingSession.id);
        return;
      }

      const input = createTutorSessionSchema.parse({ courseId, lessonId });
      const created = tutorSessionResponseSchema.parse(
        await request('/tutor/sessions', { body: JSON.stringify(input), method: 'POST' }),
      );
      setSessionId(created.session.id);
      await loadConversation(created.session.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Tutor session could not be opened');
    } finally {
      setLoadingHistory(false);
    }
  };

  const clearConversation = async () => {
    if (!sessionId) {
      setMessages([]);
      setQuestion('');
      setError('');
      return;
    }
    setClearingConversation(true);
    setError('');
    try {
      await request(`/tutor/sessions/${sessionId}`, { method: 'DELETE' });
      setSessionId(null);
      setMessages([]);
      setQuestion('');
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Tutor conversation could not be cleared',
      );
    } finally {
      setClearingConversation(false);
    }
  };

  const ask = async (content = question) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setWorking(true);
    setError('');
    const pendingId = `pending-${Date.now()}`;
    const assistantId = `assistant-${Date.now()}`;
    setMessages((current) => [
      ...current,
      {
        citations: [],
        content: trimmed,
        createdAt: new Date().toISOString(),
        id: pendingId,
        role: 'USER',
        safetyStatus: 'PENDING',
      },
      {
        citations: [],
        content: '',
        createdAt: new Date().toISOString(),
        id: assistantId,
        role: 'ASSISTANT',
        safetyStatus: 'PENDING',
      },
    ]);
    setQuestion('');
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
        body: JSON.stringify({ content: trimmed }),
        method: 'POST',
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Tutor stream was unavailable');
      const decoder = new TextDecoder();
      let buffer = '';
      let streamedText = '';
      let streamedCitations: Citation[] = [];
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
          if (type === 'meta' && parsed.citations) {
            streamedCitations = parsed.citations;
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId ? { ...message, citations: streamedCitations } : message,
              ),
            );
          }
          if (type === 'chunk' && parsed.text) {
            streamedText += parsed.text;
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId ? { ...message, content: streamedText } : message,
              ),
            );
          }
        }
        if (done) break;
      }
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId ? { ...message, safetyStatus: 'SAFE' } : message,
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Tutor request failed');
      setMessages((current) => current.filter((message) => message.id !== assistantId));
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void openTutor()}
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
              <div className="flex items-center gap-1">
                <button
                  onClick={() => void clearConversation()}
                  aria-label="Clear tutor conversation"
                  title="Clear conversation"
                  disabled={
                    loadingHistory ||
                    clearingConversation ||
                    working ||
                    (!sessionId && !messages.length)
                  }
                  className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--cloud)] hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {clearingConversation ? (
                    <LoaderCircle className="animate-spin" size={17} />
                  ) : (
                    <Trash2 size={17} />
                  )}
                </button>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close tutor"
                  className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cloud)]"
                >
                  <X size={19} />
                </button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto p-5" aria-live="polite">
              {loadingHistory ? (
                <div className="mb-4 flex items-center gap-3 rounded-[var(--radius-md)] bg-[var(--cloud)] p-4 text-sm text-[var(--muted)]">
                  <LoaderCircle className="animate-spin" size={17} />
                  Loading saved tutor conversation…
                </div>
              ) : null}
              {!loadingHistory && !messages.length && !working ? (
                <div className="rounded-[var(--radius-md)] bg-[var(--cloud)] p-5">
                  <Bot className="text-[var(--teal)]" />
                  <p className="mt-3 font-semibold">Ask about this lesson</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    I will answer from this lesson, the previous tutor answers, and include examples
                    when they help.
                  </p>
                </div>
              ) : null}
              <div className="space-y-4">
                {messages.map((message) => (
                  <article
                    key={message.id}
                    className={`rounded-[var(--radius-md)] p-4 ${
                      message.role === 'USER'
                        ? 'ml-8 bg-[var(--indigo)] text-white'
                        : 'mr-8 bg-[var(--cloud)]'
                    }`}
                  >
                    <p className="utility-type text-xs uppercase tracking-[0.12em] opacity-70">
                      {message.role === 'USER' ? 'You' : 'AURA tutor'}
                    </p>
                    {message.content ? (
                      <MessageContent
                        content={message.content}
                        inverted={message.role === 'USER'}
                      />
                    ) : (
                      <div className="mt-2 flex items-center gap-2 text-sm text-[var(--muted)]">
                        <LoaderCircle className="animate-spin" size={16} />
                        Thinking through the lesson context…
                      </div>
                    )}
                    {message.role === 'ASSISTANT' && message.citations.length ? (
                      <div className="mt-4 border-t border-[var(--line)] pt-3">
                        <p className="utility-type text-xs uppercase tracking-[0.12em] text-[var(--muted)]">
                          From this lesson
                        </p>
                        {message.citations.map((citation) => (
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
                  </article>
                ))}
              </div>
              {working && messages.every((message) => message.content) ? (
                <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
                  <LoaderCircle className="animate-spin" size={17} />
                  Finding the most relevant lesson sections…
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
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      if (!working && !loadingHistory && !clearingConversation) void ask();
                    }
                  }}
                  disabled={loadingHistory || clearingConversation}
                  rows={2}
                  placeholder="Explain this with a simple example…"
                  className="min-h-12 flex-1 resize-none rounded-[var(--radius-sm)] border border-[var(--line)] p-3"
                />
                <button
                  disabled={loadingHistory || clearingConversation || working || !question.trim()}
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
