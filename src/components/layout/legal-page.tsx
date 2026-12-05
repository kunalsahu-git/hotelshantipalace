import type { ReactNode } from 'react';

export const LEGAL_LAST_UPDATED = '6 December 2026';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container py-12 md:py-20">
      <article className="mx-auto max-w-3xl">
        <h1 className="text-4xl md:text-5xl font-bold">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Last updated: {LEGAL_LAST_UPDATED}</p>
        <div className="mt-10 space-y-8 text-muted-foreground leading-relaxed">{children}</div>
      </article>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}
