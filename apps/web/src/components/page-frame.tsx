import type { ReactNode } from 'react';

export function PageFrame({
  children,
  eyebrow,
  title,
  description,
  action,
}: {
  action?: ReactNode;
  children: ReactNode;
  description?: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 md:px-10 md:py-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="utility-type text-xs uppercase tracking-[0.17em] text-[var(--teal)]">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{title}</h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--muted)]">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
