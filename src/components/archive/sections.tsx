/**
 * The chapter, part by part. Each part is a page of the mini-website (app/(page)) and a section of the complete edition,
 * the journey's text version (ArchiveDocument): one of each, so the two cannot come to disagree. All of the words are the
 * content modules'.
 */
import { OutArrow } from '@/components/OutArrow';
import { CrewPeople } from '@/components/editorial/CrewPublication';
import { PagePhoto } from '@/components/editorial/PagePhoto';
import { ALUMNI } from '@/content/alumni';
import { CHAPTER } from '@/content/chapter';
import type { EventRecord } from '@/content/events';
import { FAQ } from '@/content/faq';
import { GALLERY } from '@/content/gallery';
import type { MediaAsset } from '@/content/media';
import { NEWSLETTER } from '@/content/newsletter';
import { FACULTY } from '@/content/team';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const formatMonth = (iso: string) => {
  const [year, month] = iso.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
};

/** A link out of the site. */
export function Out({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<OutArrow /></a>;
}

/** Things in a row, as the records have them (“OS · DBMS”): a line may end with the dot between two of them, and never begins with one. */
export const inRow = (said: string) => said.replaceAll(' · ', '\u00a0· ');

/** Whose pages these are, where, and since when. (Where: in a line, or in two on a phone, the first dot the end of one: editorial.css.) */
export function Masthead({ as: Title = 'h1' }: { as?: 'h1' | 'h2' }) {
  return <>
    <Title className="chapter-title">ACM-CEG</Title>
    <p className="chapter-whose">Student Chapter of the {CHAPTER.acmFullForm}.</p>
    <p className="publication-kicker">{CHAPTER.institution}<span className="line-end"> · </span>{CHAPTER.university} · {CHAPTER.city}</p>
    <p className="publication-label">Since {CHAPTER.established}</p>
  </>;
}

/** Who can join, what it costs, and how. */
export function Membership() {
  return <div className="chapter-membership">
    <p>{CHAPTER.membership.openTo}</p>
    <p>{CHAPTER.membership.fee}</p>
    <p className="publication-copy">{CHAPTER.membership.howToJoin}</p>
  </div>;
}

/** A photograph, what it is about, and the words. */
function EditorialRow({ title, image, text }: { title: string; image: MediaAsset; text: string }) {
  return <section className="publication-row">
    <h3>{title}</h3>
    <figure>
      <PagePhoto src={image.src} alt={image.alt} shown={[[599, 90], [1000, 50], [0, 32]]} />
    </figure>
    <p>{text}</p>
  </section>;
}

/** Since when, what for, and what it does. */
export function Purpose() {
  return <>
    <p className="publication-section-label">Purpose &amp; perspective</p>
    <div className="chapter-purpose">
      <EditorialRow title={`Since ${CHAPTER.established}`} image={GALLERY[4].media} text={CHAPTER.about} />
      <EditorialRow title="Our mission" image={GALLERY[1].media} text={CHAPTER.mission} />
      <EditorialRow title="What we do" image={GALLERY[0].media} text={CHAPTER.whatWeDo} />
    </div>
  </>;
}

/** What kind of thing an event is, and how often there is one. */
export const EventKind = ({ event }: { event: EventRecord }) => <p className="publication-kicker">{event.kind} · {event.cadence}{event.flagship ? ' · Flagship' : ''}</p>;

export function EventFacts({ event }: { event: EventRecord }) {
  return <dl className="publication-facts">{event.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{inRow(f.value)}</dd></div>)}</dl>;
}

export function Legacy() {
  return <div className="chapter-legacy">
    <ul aria-label="Legacy">{CHAPTER.legacy.stats.map((s) => <li key={s.label}><strong>{s.value}</strong><span>{s.label}</span></li>)}</ul>
    <p className="publication-copy">{CHAPTER.legacy.text}</p>
  </div>;
}

/** `first`: they are what the page opens on (rather than a long way down it). Each says what it is of, or else what kind of thing. */
export function GalleryPhotographs({ first = false }: { first?: boolean }) {
  return <div className="chapter-gallery">{GALLERY.map((item, i) => <figure key={item.media.id} data-category={item.category}>
    {/* (On a phone held upright every third one is the width of the screen, and the two after it share it: editorial.css.) */}
    <PagePhoto src={item.media.src} alt={item.media.alt} shown={[[599, i % 3 ? 45 : 90], [1000, 32], [0, 32]]} first={first && i === 0} />
    <figcaption>{item.media.caption ?? item.category}</figcaption>
  </figure>)}</div>;
}

export function Faculty({ first = false }: { first?: boolean }) {
  return <div className="chapter-faculty">{FACULTY.map((faculty, i) => <article key={faculty.id} className="publication-row faculty-row">
    <header><h3>{faculty.name}</h3><p className="publication-label">{faculty.role}</p></header>
    <figure><PagePhoto src={faculty.photo.src} alt={faculty.name} shown={[[599, 30], [1000, 17], [0, 32]]} first={first && i === 0} /></figure>
    {faculty.bio && <p>{faculty.bio}</p>}
  </article>)}</div>;
}

export { CrewPeople as Crew };

export function AlumniYears() {
  return <div className="chapter-alumni">{ALUMNI.map((year) => <section key={year.year}>
    <h3>{year.year}</h3><ul>{year.bearers.map((bearer) => <li key={bearer.name + bearer.position}>
      {bearer.linkedin ? <Out href={bearer.linkedin}>{bearer.name}</Out> : <span>{bearer.name}</span>}
      <span className="publication-label">{bearer.position}</span>
    </li>)}</ul>
  </section>)}</div>;
}

export function NewsletterIssues() {
  return <>
    <p className="publication-label chapter-formerly">Formerly {NEWSLETTER.formerly}.</p>
    <ul className="chapter-issues">{NEWSLETTER.issues.map((issue) => <li key={issue.href}>
      <Out href={issue.href}>{issue.name}</Out>
      {/* (Most are named for their month, and say it once.) */}
      {!issue.name.includes(formatMonth(issue.date)) && <time dateTime={issue.date}>{formatMonth(issue.date)}</time>}
      {issue.latest && <span className="chapter-latest">Latest</span>}
    </li>)}</ul>
    <p className="publication-links"><Out href={NEWSLETTER.archiveUrl}>Full archive</Out></p>
  </>;
}

export function Questions() {
  return <div className="chapter-questions">
    {/* (One may be opened before React arrives, and stays open.) */}
    {FAQ.map((item) => <details key={item.q} suppressHydrationWarning><summary>{item.q}</summary><p className="publication-copy">{item.a}</p></details>)}
  </div>;
}

export function ContactDetails() {
  return <div className="chapter-reach">
    <address>{CHAPTER.contact.address.map((line) => <span key={line}>{line}</span>)}<p className="publication-copy">{CHAPTER.contact.officeNote}</p></address>
    <ul className="chapter-contact">
      <li><a href={`mailto:${CHAPTER.contact.email}`}>{CHAPTER.contact.email}</a></li>
      {CHAPTER.contact.phones.map((phone) => <li key={phone.number}><span>{phone.name}</span><a href={`tel:${phone.number.replace(/\s/g, '')}`}>{phone.number}</a></li>)}
      {CHAPTER.socials.map((social) => <li key={social.href}><Out href={social.href}>{social.label}</Out></li>)}
    </ul>
  </div>;
}

/** Whose map the journey's campus is drawn from: its licence asks that it be said. */
export function Credits() {
  return <>
    <p>© ACM-CEG Student Chapter · {CHAPTER.institution}, {CHAPTER.university}</p>
    <p>Campus map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> (ODbL).</p>
  </>;
}
