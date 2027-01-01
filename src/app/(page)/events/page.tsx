import { EventKind, Out } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { PageLink } from '@/components/page/PageLink';
import { EVENTS } from '@/content/events';
import { reportOf } from '@/content/reports';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/events', 'Programmes & events', `The chapter’s programmes and events: ${EVENTS.map((e) => e.title).join(', ')}.`);

/** Every programme, in a line or two; the rest of each is on its own page. */
export default function EventsPage() {
  return (
    <PageFrame at="/events" title="Programmes & events">
      <div className="chapter-events">
        {EVENTS.map((event) => (
          <article key={event.slug} id={event.slug} className="chapter-event page-event">
            <header>
              <EventKind event={event} />
              <h2><PageLink href={`/events/${event.slug}`}>{event.title}</PageLink></h2>
            </header>
            <p className="chapter-event-lede">{event.summary}</p>
            {reportOf(event.slug) && <p className="page-event-report" data-report><Out href={reportOf(event.slug)!}>Event report</Out></p>}
          </article>
        ))}
      </div>
    </PageFrame>
  );
}
