import { formatMonth, Membership, Out, pad2 } from '@/components/archive/sections';
import { PagePhoto } from '@/components/editorial/PagePhoto';
import { PageLink } from '@/components/page/PageLink';
import { Replay } from '@/components/page/Replay';
import { PageIndex } from '@/components/page/SiteFoot';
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

const SEEN = [GALLERY[13], GALLERY[0], GALLERY[14]];

export default function HomePage() {
  const latest = NEWSLETTER.issues.find((issue) => 'latest' in issue && issue.latest) ?? NEWSLETTER.issues[0];
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PASS_ON }} />
      <Replay />
      <header className="chapter-mast">
        <p className="publication-kicker">{CHAPTER.institution} · {CHAPTER.university} · {CHAPTER.city}</p>
        <h1 className="chapter-title">ACM-CEG</h1>
        <div className="chapter-deck">
          <p className="publication-label">Since {CHAPTER.established}</p>
          <p>Student Chapter of the {CHAPTER.acmFullForm}.</p>
        </div>
        <PageIndex label="Contents" />
      </header>

      <div className="chapter-body">
        <section className="chapter-section" aria-labelledby="home-about">
          <div className="publication-intro">
            <h2 id="home-about" className="publication-title">About the chapter</h2>
            <div><p className="page-say">{CHAPTER.whatIsAcm}</p><p className="page-more"><PageLink href="/about">More about the chapter →</PageLink></p></div>
            <Membership />
          </div>
        </section>

        <section className="chapter-section" aria-labelledby="home-events">
          <header className="page-part">
            <h2 id="home-events">Programmes &amp; events</h2>
            <p className="page-more"><PageLink href="/events">All programmes →</PageLink></p>
          </header>
          <ul className="page-list">
            {EVENTS.map((event, i) => (
              <li key={event.slug}>
                <PageLink href={`/events/${event.slug}`}>
                  <span className="page-list-number">{pad2(i + 1)}</span>
                  <span className="page-list-title">{event.title}</span>
                  <span className="page-list-kind">{event.kind} · {event.cadence}</span>
                </PageLink>
              </li>
            ))}
          </ul>
        </section>

        <section className="chapter-section" aria-labelledby="home-gallery">
          <header className="page-part">
            <h2 id="home-gallery">Gallery</h2>
            <p className="page-more"><PageLink href="/gallery">All photographs →</PageLink></p>
          </header>
          <div className="page-strip">
            {SEEN.map((item) => <PagePhoto key={item.media.id} src={item.media.src} alt={item.media.alt} shown={[[0, 32]]} />)}
          </div>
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
