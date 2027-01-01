'use client';
/**
 * Explore: all of the site, over the journey, which waits blurred behind it. Every chapter by its picture, every event and
 * its room, every domain of the crew and its people, the pages, whom to write to, and how the journey moves.
 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Photo } from '@/components/editorial/Photo';
import { OutArrow } from '@/components/OutArrow';
import { PAGES } from '@/components/page/pages';
import { CHAPTERS } from '@/config/timeline';
import { EVENT_ROOMS } from '@/config/world';
import { CHAPTER } from '@/content/chapter';
import { CREW_PEOPLE } from '@/content/crewPeople';
import { domainTitle, TEAM_DOMAINS } from '@/content/teams';
import { useExperience } from '@/store/experience';
import { CROSS, eventIcon, Icon, INFO, MAIL, PHONE } from './exploreIcons';
import { goToChapter, goToDomain, goToRoom } from './navigation';
import { useModalFocus } from './useModalFocus';

/** How long it takes to go (ms: journey.css, .index). */
const LEAVING = 200;
const person = (name: string) => CREW_PEOPLE.find((p) => p.name === name);
/** Things in a row, each to be kept in one piece where the line is short (journey.css): no name is broken in two. */
const Whole = ({ all }: { all: readonly string[] }) =>
  all.map((one, i) => (
    <Fragment key={one}>
      {i > 0 && ', '}
      <span>{one}</span>
    </Fragment>
  ));

export function IndexMenu() {
  const open = useExperience((s) => s.menuOpen);
  const set = useExperience((s) => s.set);
  const chapter = useExperience((s) => s.chapter);
  const reduced = useExperience((s) => s.reducedMotion);
  /** There, or still on its way out. */
  const [shown, setShown] = useState(open);
  const root = useRef<HTMLDivElement>(null);
  const chapters = useRef<HTMLOListElement>(null);
  if (open && !shown) setShown(true);
  useModalFocus(open && shown, root);

  useEffect(() => {
    // (What of the journey's own interface is under it stands aside: journey.css.)
    document.documentElement.toggleAttribute('data-explore', open);
    if (!open) {
      const gone = window.setTimeout(() => setShown(false), LEAVING);
      return () => window.clearTimeout(gone);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set({ menuOpen: false });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, set]);

  // (On a phone the chapters are a row to push along: it opens on the one the journey is in.)
  useLayoutEffect(() => {
    const row = chapters.current;
    const here = row?.querySelector<HTMLElement>('.current');
    if (row && here) row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }, [shown]);

  if (!shown) return null;
  const close = () => set({ menuOpen: false });
  return (
    <div
      ref={root}
      className="index"
      data-open={open}
      role="dialog"
      aria-modal="true"
      aria-label="Explore the chapter"
      inert={!open}
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="index-sheet">
        <header className="index-head">
          <button type="button" className="index-close" onClick={close} aria-label="Close">
            <Icon d={CROSS} />
          </button>
          <h2>Explore</h2>
        </header>
        <div className="index-scroll">
          <nav className="index-journey" aria-label="Chapters">
            <h3>The journey</h3>
            <ol ref={chapters} className="index-chapters">
              {CHAPTERS.map((c) => (
                <li key={c.id} className={c.id === chapter ? 'current' : ''}>
                  <button type="button" onClick={() => goToChapter(c.id)} aria-current={c.id === chapter ? 'step' : undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/chapters/${c.id}.webp`} alt="" width={400} height={250} decoding="async" />
                    <span>{c.label}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <nav className="index-events" aria-label="Event rooms">
            <h3>Events</h3>
            <ol className="index-card index-rooms">
              {EVENT_ROOMS.map((r) => (
                <li key={r.event.slug}>
                  <button type="button" className="index-row" onClick={() => goToRoom(r.index)}>
                    <span className="index-sign" style={{ ['--tone' as string]: r.event.accent }}>
                      <Icon d={eventIcon(r.event.slug)} size={18} />
                    </span>
                    <span className="index-what">
                      <b>{r.event.title}</b>
                      <small>{r.event.kind}</small>
                    </span>
                  </button>
                  <button type="button" className="index-info" onClick={() => set({ dossier: r.event.slug, menuOpen: false })} aria-label={`About ${r.event.title}`} title="Details">
                    <Icon d={INFO} />
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <nav className="index-crew" aria-label="Meet the crew">
            <h3>The Crew</h3>
            <ol className="index-card">
              {TEAM_DOMAINS.map((d, i) => (
                <li key={d.slug}>
                  <button type="button" className="index-row" onClick={() => goToDomain(i)}>
                    <span className="index-faces" aria-hidden="true">
                      {d.members.slice(0, 2).map((name) => {
                        const p = person(name);
                        return p ? <Photo key={name} src={p.src} alt="" shown={[[0, 4]]} first /> : null;
                      })}
                    </span>
                    <span className="index-what">
                      <b>{domainTitle(d.name)}</b>
                      <small>
                        <Whole all={d.members} />
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="index-side">
            <nav className="index-pages" aria-label="Read as Page">
              <h3>Read as Page</h3>
              <ul>
                {PAGES.map((p) => (
                  <li key={p.href}>
                    <a href={p.href}>{p.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
            <section className="index-contact" aria-label="Contact">
              <h3>Contact</h3>
              <ul className="index-card">
                <li>
                  <a className="index-row" href={`mailto:${CHAPTER.contact.email}`}>
                    <Icon d={MAIL} />
                    <span className="index-what">
                      <b>{CHAPTER.contact.email}</b>
                    </span>
                  </a>
                </li>
                {CHAPTER.contact.phones.map((p) => (
                  <li key={p.number}>
                    <a className="index-row" href={`tel:${p.number.replace(/\s/g, '')}`}>
                      <Icon d={PHONE} />
                      <span className="index-what">
                        <b>{p.number}</b>
                        <small>
                          <Whole all={[p.name, p.role.toLowerCase()]} />
                        </small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <ul className="index-out">
                <li>
                  <a href={CHAPTER.siteUrl} target="_blank" rel="noopener noreferrer">
                    {CHAPTER.siteUrl.replace(/^https?:\/\//, '')}
                    <OutArrow />
                  </a>
                </li>
                {CHAPTER.socials.map((s) => (
                  <li key={s.href}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.label}, ${s.handle}`}>
                      {s.label}
                      <OutArrow />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <footer className="index-foot">
            <div className="index-more">
              <button type="button" className="index-switch" role="switch" aria-checked={reduced} onClick={() => set({ reducedMotion: !reduced })}>
                Reduce motion
                <i aria-hidden="true" />
              </button>
              <button type="button" className="index-text" onClick={() => set({ textVersionOpen: true, menuOpen: false })}>
                Text version
              </button>
            </div>
            <p className="index-keys only-keys">
              <span>
                <kbd>Space</kbd> next stop
              </span>
              <span>
                <kbd>Shift</kbd>
                <kbd>Space</kbd> back
              </span>
              <span>
                <kbd>M</kbd> Explore
              </span>
              <span>
                <kbd>T</kbd> text version
              </span>
            </p>
            <p className="index-credit">
              Map data ©{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
                OpenStreetMap contributors
              </a>{' '}
              (ODbL)
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
