import { formatMonth, Masthead, Membership, Out } from '@/components/archive/sections';
import { PagePhoto } from '@/components/editorial/PagePhoto';
import { PageLink } from '@/components/page/PageLink';
import { Replay } from '@/components/page/Replay';
import { CHAPTER } from '@/content/chapter';
import { EVENTS } from '@/content/events';
import { GALLERY } from '@/content/gallery';
import { NEWSLETTER } from '@/content/newsletter';
import { TEAM_DOMAINS } from '@/content/teams';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/archive',
  'The chapter in print',
  'The ACM-CEG Student Chapter, page by page: programmes and events, Prodigy and CodHer, the team, alumni, the Stack’D newsletter, FAQ and contact.',
);

/**
 * All of this was one long page, and its parts were anchors on it (/archive#faq). Addresses shared then still arrive: they
 * are passed on, before anything is shown, to the page that part has now.
 */
const MOVED: Record<string, string> = {
  about: '/about', programmes: '/events', 'prodigy-events': '/events/prodigy', gallery: '/gallery', team: '/team',
  alumni: '/alumni', newsletter: '/newsletter', faq: '/faq', contact: '/contact',
  ...Object.fromEntries(EVENTS.map((e) => [e.slug, `/events/${e.slug}`])),
  ...Object.fromEntries(TEAM_DOMAINS.map((d) => [d.slug, `/team#${d.slug}`])),
};
const PASS_ON = `(function(){var to=${JSON.stringify(MOVED)}[location.hash.slice(1)];if(typeof to==='string')location.replace(to)})()`;

const SEEN = [GALLERY[14], GALLERY[13], GALLERY[0]];

export default function HomePage() {
  const latest = NEWSLETTER.issues.find((issue) => 'latest' in issue && issue.latest) ?? NEWSLETTER.issues[0];
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PASS_ON }} />
      <header className="chapter-mast"><Masthead /></header>
      <Replay />

      <div className="chapter-body">
        <section className="home-gallery" aria-labelledby="home-gallery">
          <h2 id="home-gallery" className="sr-only">Gallery</h2>
          <div className="page-strip">
            {SEEN.map((item, i) => <PagePhoto key={item.media.id} src={item.media.src} alt={item.media.alt} shown={[[599, i ? 45 : 90], [1000, 32], [0, i ? 32 : 65]]} />)}
          </div>
          <p className="page-more"><PageLink href="/gallery">All photographs →</PageLink></p>
        </section>

        <section className="chapter-section" aria-labelledby="home-about">
          <div className="publication-intro">
            <h2 id="home-about" className="publication-title">About the chapter</h2>
            <div><p className="publication-lead">{CHAPTER.whatIsAcm}</p><p className="page-more"><PageLink href="/about">More about the chapter →</PageLink></p></div>
            <Membership />
          </div>
        </section>

        <section className="chapter-section home-events" aria-labelledby="home-events">
          <h2 id="home-events" className="publication-title">Programmes &amp; events</h2>
          <ul className="page-list">
            {EVENTS.map((event) => (
              <li key={event.slug}>
                <PageLink href={`/events/${event.slug}`}>
                  <span className="page-list-title">{event.title}</span>
                  <span className="page-list-kind">{event.kind} · {event.cadence}</span>
                </PageLink>
              </li>
            ))}
          </ul>
          <p className="page-more"><PageLink href="/events">All programmes →</PageLink></p>
        </section>

        <section className="chapter-section page-pair">
          <div>
            <p className="publication-label">The newsletter · {formatMonth(latest.date)}</p>
            <h2><Out href={latest.href}>{latest.name}</Out></h2>
            <p className="page-more"><PageLink href="/newsletter">Every issue →</PageLink></p>
          </div>
          <div>
            <p className="publication-label">Contact</p>
            <h2><a href={`mailto:${CHAPTER.contact.email}`}>{CHAPTER.contact.email}</a></h2>
            <p className="page-more"><PageLink href="/contact">All contact details →</PageLink></p>
          </div>
        </section>
      </div>
    </>
  );
}
