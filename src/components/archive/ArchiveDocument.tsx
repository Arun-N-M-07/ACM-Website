/**
 * The complete edition: every part of the chapter (sections.tsx) in one document — the journey's Text version, and what
 * takes its place where there is no WebGL. Read as Page is the same parts, a page each: app/(page).
 */
import { CHAPTER } from '@/content/chapter';
import { EVENTS, linksOf } from '@/content/events';
import { NEWSLETTER } from '@/content/newsletter';
import { PRODIGY_PROGRAMME } from '@/content/prodigy';
import { AlumniYears, ContactDetails, Credits, Crew, Faculty, GalleryPhotographs, Legacy, Membership, NewsletterIssues, Out, pad2, Purpose, Questions } from './sections';

const TOC = [
  ['about', 'Chapter'], ['programmes', 'Programmes'], ['gallery', 'Gallery'],
  ['team', 'Crew'], ['alumni', 'Alumni'], ['newsletter', 'Newsletter'],
  ['faq', 'FAQ'], ['contact', 'Contact'],
] as const;

function SectionHeading({ id, number, title }: { id: string; number: string; title: string }) {
  return <header className="chapter-section-head">
    <p className="publication-label">{number}</p>
    <h2 id={id}>{title}</h2>
  </header>;
}

export function ArchiveDocument({ headingLevel = 1 }: { headingLevel?: 1 | 2 }) {
  const H = headingLevel === 1 ? 'h1' : 'h2';
  return <article className="publication chapter-publication">
    <header className="chapter-mast">
      <p className="publication-kicker">{CHAPTER.institution} · {CHAPTER.university} · {CHAPTER.city}</p>
      <H className="chapter-title">ACM-CEG</H>
      <div className="chapter-deck">
        <p className="publication-label">Since {CHAPTER.established}</p>
        <p>Student Chapter of the {CHAPTER.acmFullForm}.</p>
      </div>
      <nav className="editorial-index" aria-label="Sections">
        {TOC.map(([id, label], i) => <a key={id} href={`#${id}`}><span>{pad2(i + 1)}</span>{label}</a>)}
      </nav>
    </header>

    <div className="chapter-body">
      <section id="about" className="chapter-section" aria-labelledby="about-h">
        <div className="publication-intro">
          <h2 id="about-h" className="publication-title">About the chapter</h2>
          <p>{CHAPTER.whatIsAcm}</p>
          <Membership />
        </div>
        <Purpose />
        <Legacy />
      </section>

      <section id="programmes" className="chapter-section" aria-labelledby="programmes-h">
        <SectionHeading id="programmes-h" number="02 · Programmes" title="Programmes & events" />
        <div className="chapter-events">
          {EVENTS.map((event, i) => <article key={event.slug} id={event.slug} className="chapter-event">
            <header>
              <p className="publication-kicker">{pad2(i + 1)} · {event.kind} · {event.cadence}{event.flagship ? ' · Flagship' : ''}</p>
              <h3><a href={`/events/${event.slug}`}>{event.title}</a></h3>
            </header>
            <div className="chapter-event-story">
              <p className="chapter-event-lede">{event.summary}</p>
              <p className="publication-copy">{event.description}</p>
            </div>
            <div>
              <dl className="publication-facts">{event.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
              {linksOf(event).length > 0 && <p className="publication-links">{linksOf(event).map((link) => <Out key={link.href} href={link.href}>{link.label}</Out>)}</p>}
            </div>
          </article>)}
        </div>
        <div className="chapter-subhead"><h3 id="prodigy-events">At Prodigy</h3></div>
        <ol className="chapter-programme">{PRODIGY_PROGRAMME.map((item, i) => <li key={item.title}>
          <span className="publication-label">{pad2(i + 1)}</span>
          <h4>{item.title}</h4><p className="publication-copy">{item.text}</p>
        </li>)}</ol>
      </section>

      <section id="gallery" className="chapter-section" aria-labelledby="gallery-h">
        <SectionHeading id="gallery-h" number="03 · In photographs" title="Gallery" />
        <GalleryPhotographs />
      </section>

      <section id="team" className="chapter-section" aria-labelledby="team-h">
        <SectionHeading id="team-h" number="04 · The chapter's people" title="Founder & faculty" />
        <Faculty />
        <Crew prefix="archive-crew" />
      </section>

      <section id="alumni" className="chapter-section" aria-labelledby="alumni-h">
        <SectionHeading id="alumni-h" number="05 · The network" title="Alumni & office bearers" />
        <AlumniYears />
      </section>

      <section id="newsletter" className="chapter-section" aria-labelledby="newsletter-h">
        <SectionHeading id="newsletter-h" number="06 · The newsletter" title={NEWSLETTER.title} />
        <NewsletterIssues />
      </section>

      <section id="faq" className="chapter-section" aria-labelledby="faq-h">
        <SectionHeading id="faq-h" number="07 · Questions" title="Frequently asked" />
        <Questions />
      </section>

      <section id="contact" className="chapter-section" aria-labelledby="contact-h">
        <SectionHeading id="contact-h" number="08 · Contact" title="Get in touch" />
        <ContactDetails />
      </section>

      <footer className="chapter-foot"><Credits /></footer>
    </div>
  </article>;
}
