/** One page of the mini-website: its place in the index, its title, what is on it, and the next. */
import type { ReactNode } from 'react';
import { pad2 } from '@/components/archive/sections';
import { PageLink } from './PageLink';
import { PAGES } from './pages';

export function PageFrame({ at, label, title, children }: { at: (typeof PAGES)[number]['href']; label: string; title: string; children: ReactNode }) {
  const i = PAGES.findIndex((p) => p.href === at);
  const next = PAGES[(i + 1) % PAGES.length];
  return (
    <article className="chapter-body page-body">
      <header className="chapter-section-head page-head">
        <p className="publication-label">{pad2(i)} · {label}</p>
        <h1>{title}</h1>
      </header>
      {children}
      <p className="page-next">
        <PageLink href={next.href}><span className="publication-label">Next</span>{next.label} →</PageLink>
      </p>
    </article>
  );
}
