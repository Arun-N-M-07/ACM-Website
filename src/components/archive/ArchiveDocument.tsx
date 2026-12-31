/**
 * The complete edition: every part of the chapter (sections.tsx) in one document — the journey's Text version, and what
 * takes its place where there is no WebGL. Read as Page is the same parts, a page each: app/(page).
 */
import { CHAPTER } from '@/content/chapter';
import { EVENTS, linksOf } from '@/content/events';
import { NEWSLETTER } from '@/content/newsletter';
import { PRODIGY_PROGRAMME } from '@/content/prodigy';
import { AlumniYears, ContactDetails, Credits, Crew, EventFacts, EventKind, Faculty, GalleryPhotographs, Legacy, Masthead, Membership, NewsletterIssues, Out, Purpose, Questions } from './sections';

const TOC = [
  ['about', 'Chapter'], ['programmes', 'Programmes'], ['gallery', 'Gallery'],
  ['team', 'Crew'], ['alumni', 'Alumni'], ['newsletter', 'Newsletter'],
  ['faq', 'FAQ'], ['contact', 'Contact'],
] as const;

export function ArchiveDocument({ headingLevel = 1 }: { headingLevel?: 1 | 2 }) {
  return <article className="publication chapter-publication">
    <header className="chapter-mast">
      <Masthead as={headingLevel === 1 ? 'h1' : 'h2'} />
      <nav className="editorial-index" aria-label="Sections">
        {TOC.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
    </header>

    <div className="chapter-body">
      <section id="about" className="chapter-section" aria-labelledby="about-h">
        <div className="publication-intro">
          <h2 id="about-h" className="publication-title">About the chapter</h2>
          <p className="publication-lead">{CHAPTER.whatIsAcm}</p>
          <Membership />
        </div>
        <Purpose />
        <Legacy />
      </section>

      <section id="programmes" className="chapter-section" aria-labelledby="programmes-h">
        <h2 id="programmes-h" className="publication-title">Programmes &amp; events</h2>
        <div className="chapter-events">
          {EVENTS.map((event) => <article key={event.slug} id={event.slug} className="chapter-event">
            <header>
              <EventKind event={event} />
              <h3><a href={`/events/${event.slug}`}>{event.title}</a></h3>
            </header>
            <div className="chapter-event-story">
              <p className="chapter-event-lede">{event.summary}</p>
              <p className="publication-copy">{event.description}</p>
            </div>
            <div>
              <EventFacts event={event} />
              {linksOf(event).length > 0 && <p className="publication-links">{linksOf(event).map((link) => <Out key={link.href} href={link.href}>{link.label}</Out>)}</p>}
            </div>
          </article>)}
        </div>
        <div className="chapter-subhead"><h3 id="prodigy-events">At Prodigy</h3></div>
        <ol className="chapter-programme">{PRODIGY_PROGRAMME.map((item) => <li key={item.title}>
          <h4>{item.title}</h4><p className="publication-copy">{item.text}</p>
        </li>)}</ol>
      </section>

      <section id="gallery" className="chapter-section" aria-labelledby="gallery-h">
        <h2 id="gallery-h" className="publication-title">Gallery</h2>
        <GalleryPhotographs />
      </section>

      <section id="team" className="chapter-section" aria-labelledby="team-h">
        <h2 id="team-h" className="publication-title">Founder &amp; faculty</h2>
        <Faculty />
        <Crew id="archive-crew" />
      </section>

      <section id="alumni" className="chapter-section" aria-labelledby="alumni-h">
        <h2 id="alumni-h" className="publication-title">Alumni &amp; office bearers</h2>
        <AlumniYears />
      </section>

      <section id="newsletter" className="chapter-section" aria-labelledby="newsletter-h">
        <h2 id="newsletter-h" className="publication-title">{NEWSLETTER.title}</h2>
        <NewsletterIssues />
      </section>

      <section id="faq" className="chapter-section" aria-labelledby="faq-h">
        <h2 id="faq-h" className="publication-title">Frequently asked</h2>
        <Questions />
      </section>

      <section id="contact" className="chapter-section" aria-labelledby="contact-h">
        <h2 id="contact-h" className="publication-title">Get in touch</h2>
        <ContactDetails />
      </section>

      <footer className="chapter-foot"><Credits /></footer>
    </div>
  </article>;
}
