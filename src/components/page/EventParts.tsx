/**
 * What an event's page is made of (app/(page)/events/[slug]). Each part shows what the record has, and is not there where
 * it has nothing. Every word is the event's record (content/events.ts) or its dossier, which only rearranges it.
 */
import type { ReactNode } from 'react';
import { OutArrow } from '@/components/OutArrow';
import { pad2 } from '@/components/archive/sections';
import { PagePhoto } from '@/components/editorial/PagePhoto';
import { DOSSIERS, restatesFacts } from '@/content/dossiers';
import { EVENTS, eventBySlug, type EventRecord } from '@/content/events';
import { photographsOf } from '@/content/gallery';
import { reportOf } from '@/content/reports';
import { PageLink } from './PageLink';
import { ShareButton } from './ShareButton';

/** A part: what it is on the left, itself on the right. */
export function EventSection({ label, children }: { label: string; children: ReactNode }) {
  return <section className="chapter-reading event-part"><h2 className="publication-label">{label}</h2><div>{children}</div></section>;
}

/** What can be done about it: read its report, sign up, pass it on. */
export function EventActions({ event }: { event: EventRecord }) {
  const report = reportOf(event.slug);
  return (
    <ul className="event-acts" aria-label={`About ${event.title}`}>
      {report && <li><a className="page-act" data-first="true" data-report href={report} target="_blank" rel="noopener noreferrer">View the event report<OutArrow /></a></li>}
      {event.links.map((l) => <li key={l.href}><a className="page-act" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}<OutArrow /></a></li>)}
      <li><ShareButton title={`${event.title} · ACM-CEG`} /></li>
    </ul>
  );
}

export function EventFacts({ event }: { event: EventRecord }) {
  return <dl className="publication-facts">{event.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>;
}

export function EventPhotographs({ event }: { event: EventRecord }) {
  const all = photographsOf(event);
  if (!all.length) return null;
  return (
    <div className="event-photographs" data-count={Math.min(all.length, 3)}>
      {all.map((photo) => (
        <figure key={photo.id}>
          <PagePhoto src={photo.src} alt={photo.alt} shown={[[640, 94], [0, all.length === 1 ? 66 : 48]]} />
          {photo.caption && <figcaption>{photo.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

/** How it runs, step by step. (What the exhibition makes of it is the journey's, and stays there.) */
export function EventFlows({ event }: { event: EventRecord }) {
  const flows = DOSSIERS[event.slug]?.flows.filter((f) => !f.reading && !restatesFacts(f, event)) ?? [];
  return flows.map((flow) => {
    const List = flow.kind === 'sequence' ? 'ol' : 'ul';
    return (
      <EventSection key={flow.label} label={flow.label}>
        <List className="event-steps">
          {flow.steps.map((step, i) => (
            <li key={step.title}>
              {flow.kind === 'sequence' && <span className="event-step-number" aria-hidden="true">{pad2(i + 1)}</span>}
              <span className="event-step-title">{step.title}</span>
              {step.note && <span className="publication-copy">{step.note}</span>}
            </li>
          ))}
        </List>
      </EventSection>
    );
  });
}

/** What is on at it, by track. */
export function EventProgramme({ event }: { event: EventRecord }) {
  const all: { title: string; text: string; track?: string }[] = event.programme ?? [];
  if (!all.length) return null;
  const tracks = [...new Set(all.map((p) => p.track))];
  return (
    <section className="event-programme">
      <h2>At {event.title}</h2>
      {tracks.map((track) => (
        <div key={track ?? 'all'} className="chapter-reading">
          <h3 className="publication-label">{track ?? 'Programme'}</h3>
          <ol className="event-steps">
            {all.filter((p) => p.track === track).map((p) => (
              <li key={p.title}>
                <span className="event-step-number" aria-hidden="true">{pad2(all.indexOf(p) + 1)}</span>
                <span className="event-step-title">{p.title}</span>
                <span className="publication-copy">{p.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

export function EventRelated({ event }: { event: EventRecord }) {
  const related = (DOSSIERS[event.slug]?.related ?? []).flatMap((r) => { const other = eventBySlug(r.slug); return other ? [{ other, note: r.note }] : []; });
  if (!related.length) return null;
  return (
    <EventSection label="Connects to">
      <ul className="event-steps event-related">
        {related.map(({ other, note }) => (
          <li key={other.slug}><span className="event-step-title"><PageLink href={`/events/${other.slug}`}>{other.title} →</PageLink></span><span className="publication-copy">{note}</span></li>
        ))}
      </ul>
    </EventSection>
  );
}

/** The one before, all of them, and the one after. */
export function EventPager({ event }: { event: EventRecord }) {
  const i = EVENTS.indexOf(event);
  const before = EVENTS[(i - 1 + EVENTS.length) % EVENTS.length];
  const after = EVENTS[(i + 1) % EVENTS.length];
  return (
    <nav className="event-pager" aria-label="Other events">
      <PageLink href={`/events/${before.slug}`}><span className="publication-label">Before</span>←{'\u00a0'}{before.title}</PageLink>
      <PageLink href={`/events/${after.slug}`}><span className="publication-label">Next</span>{after.title}{'\u00a0'}→</PageLink>
    </nav>
  );
}
