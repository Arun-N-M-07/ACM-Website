/** One page of the mini-website: its title, what is on it, and the next. */
import type { ReactNode } from 'react';
import { PageLink } from './PageLink';
import { PAGES } from './pages';

/** `says`: what the page is, for one whose title is only a name. */
export function PageFrame({ at, title, says, children }: { at: (typeof PAGES)[number]['href']; title: string; says?: string; children: ReactNode }) {
  const next = PAGES[(PAGES.findIndex((p) => p.href === at) + 1) % PAGES.length];
  return (
    <article className="chapter-body page-body">
      <header className="page-head" data-says={says && true}>
        <h1>{title}</h1>
        {says && <p className="publication-label">{says}</p>}
      </header>
      {children}
      <p className="page-next">
        <PageLink href={next.href}><span className="publication-label">Next</span>{next.label} →</PageLink>
      </p>
    </article>
  );
}
