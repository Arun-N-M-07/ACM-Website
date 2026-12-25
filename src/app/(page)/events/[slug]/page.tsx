import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pad2 } from '@/components/archive/sections';
import { EventActions, EventFacts, EventFlows, EventPager, EventPhotographs, EventProgramme, EventRelated, EventSection } from '@/components/page/EventParts';
import { PageLink } from '@/components/page/PageLink';
import { photoFile } from '@/components/editorial/Photo';
import { EVENTS, eventBySlug } from '@/content/events';
import { photographsOf } from '@/content/gallery';
import { pageMetadata, SITE_URL } from '@/lib/seo';

/** Every event has a page of its own, made with the site: /events/its-name. Any other name is not an event. */
export const dynamicParams = false;
export const generateStaticParams = () => EVENTS.map((e) => ({ slug: e.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = eventBySlug((await params).slug);
  if (!event) return {};
  return pageMetadata(`/events/${event.slug}`, event.title, event.summary, `/events/${event.slug}/card.png`);
}

export default async function EventPage({ params }: Props) {
  const event = eventBySlug((await params).slug);
  if (!event) notFound();
  const path = `/events/${event.slug}`;
  const photographs = photographsOf(event).map((p) => photoFile(p.src, 1200)?.url).filter((u): u is string => !!u);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EventSeries',
    name: event.title,
    description: event.description,
    url: SITE_URL + path,
    ...(photographs.length ? { image: photographs.map((u) => SITE_URL + u) } : {}),
    organizer: { '@type': 'Organization', name: 'ACM-CEG Student Chapter', url: SITE_URL },
    location: { '@type': 'Place', name: 'College of Engineering Guindy, Anna University, Chennai' },
  };

  return (
    <article className="chapter-body page-body event-page">
      <header className="event-head">
        <p className="event-crumb">
          <PageLink href="/events">← All events</PageLink>
          <span className="publication-label">{pad2(EVENTS.indexOf(event) + 1)} / {pad2(EVENTS.length)}</span>
        </p>
        <h1>{event.title}</h1>
        <p className="publication-kicker">{event.kind} · {event.cadence}{event.flagship ? ' · Flagship' : ''}</p>
      </header>

      <div className="event-open">
        <div>
          <p className="page-say">{event.summary}</p>
          <EventActions event={event} />
        </div>
        <EventFacts event={event} />
      </div>

      <EventPhotographs event={event} />
      {event.description !== event.summary && <EventSection label="About"><p className="event-about">{event.description}</p></EventSection>}
      <EventFlows event={event} />
      <EventProgramme event={event} />
      <EventRelated event={event} />
      <EventSection label="In the 3D journey"><p className="page-more"><a href={`/journey#${event.slug}`}>See the {event.title} room →</a></p></EventSection>

      <EventPager event={event} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </article>
  );
}
