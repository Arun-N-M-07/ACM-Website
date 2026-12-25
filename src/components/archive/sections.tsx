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
import { FAQ } from '@/content/faq';
import { GALLERY } from '@/content/gallery';
import type { MediaAsset } from '@/content/media';
import { NEWSLETTER } from '@/content/newsletter';
import { FACULTY } from '@/content/team';

export const pad2 = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const formatMonth = (iso: string) => {
  const [year, month] = iso.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
};

/** A link out of the site. */
export function Out({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<OutArrow /></a>;
}

/** Who can join, what it costs, and how. */
export function Membership() {
  return <div className="chapter-membership">
    <p>{CHAPTER.membership.openTo}</p>
    <p>{CHAPTER.membership.fee}</p>
    <p className="publication-copy">{CHAPTER.membership.howToJoin}</p>
  </div>;
}

/** Title / photograph / copy: the same editorial measure throughout the chapter. */
function EditorialRow({ title, image, text }: { title: string; image: MediaAsset; text: string }) {
  return <section className="publication-row">
    <h3>{title}</h3>
    <figure>
      <PagePhoto src={image.src} alt={image.alt} shown={[[640, 94], [1000, 54], [0, 32]]} />
    </figure>
    <p>{text}</p>
  </section>;
}

/** Since when, what for, and what it does. */
export function Purpose() {
  return <>
    <p className="publication-label publication-section-label">Purpose &amp; perspective</p>
    <EditorialRow title={`Since ${CHAPTER.established}`} image={GALLERY[4].media} text={CHAPTER.about} />
    <EditorialRow title="Our mission" image={GALLERY[1].media} text={CHAPTER.mission} />
    <EditorialRow title="What we do" image={GALLERY[0].media} text={CHAPTER.whatWeDo} />
  </>;
}

export function Legacy() {
  return <div className="chapter-legacy">
    <ul aria-label="Legacy">{CHAPTER.legacy.stats.map((s) => <li key={s.label}><strong>{s.value}</strong><span>{s.label}</span></li>)}</ul>
    <p className="publication-copy">{CHAPTER.legacy.text}</p>
  </div>;
}

/** `first`: they are what the page opens on (rather than a long way down it). */
export function GalleryPhotographs({ first = false }: { first?: boolean }) {
  return <div className="chapter-gallery">{GALLERY.map((item, i) => <figure key={item.media.id} data-category={item.category}>
    <PagePhoto src={item.media.src} alt={item.media.alt} shown={[[640, 94], [1000, 47], [0, 32]]} first={first && i === 0} />
    <figcaption><span>{pad2(i + 1)}{item.media.caption ? ` · ${item.media.caption}` : ''}</span><span>{item.category}</span></figcaption>
  </figure>)}</div>;
}

export function Faculty({ first = false }: { first?: boolean }) {
  return <div className="chapter-faculty">{FACULTY.map((faculty, i) => <article key={faculty.id} className="publication-row faculty-row">
    <header><h3>{faculty.name}</h3><p className="publication-label">{faculty.role}</p></header>
    <figure><PagePhoto src={faculty.photo.src} alt={faculty.name} shown={[[640, 94], [1000, 54], [0, 32]]} first={first && i === 0} /></figure>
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
  return <div className="chapter-reading">
    <p className="publication-label">Formerly {NEWSLETTER.formerly}.</p>
    <div><ul className="chapter-issues">{NEWSLETTER.issues.map((issue) => <li key={issue.href}>
      <Out href={issue.href}>{issue.name}</Out>
      <time dateTime={issue.date}>{formatMonth(issue.date)}</time>
      {issue.latest && <span className="publication-label">Latest</span>}
    </li>)}</ul>
    <p className="publication-links"><Out href={NEWSLETTER.archiveUrl}>Full archive</Out></p></div>
  </div>;
}

export function Questions() {
  return <div className="chapter-reading"><span className="publication-label">FAQ</span><div>
    {FAQ.map((item) => <details key={item.q}><summary>{item.q}</summary><p className="publication-copy">{item.a}</p></details>)}
  </div></div>;
}

export function ContactDetails() {
  return <div className="chapter-reading">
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
