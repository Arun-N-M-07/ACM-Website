'use client';
/**
 * The bar over the whole journey, from the film's first frame to the last of the Crew: the chapter's mark, where the
 * journey is, and the ways to everything else — the chapter as pages, the sound, and Explore, which has all of it: every
 * chapter, room and domain, the pages, and whom to write to. Nothing of the site waits for the journey to be finished.
 *
 * (It steps aside only in the deep of the mist the journey comes round through: journey.css, data-mist.)
 */
import type { MouseEvent } from 'react';
import { CHAPTERS, isIntroChapter } from '@/config/timeline';
import { useExperience } from '@/store/experience';
import { SoundToggle } from './SoundToggle';

/** Pressed with the pointer, a control lets go of the keyboard: Space travels on. */
const letGo = (e: MouseEvent<HTMLElement>) => {
  if (e.detail > 0) e.currentTarget.blur();
};

export function TopBar() {
  const chapter = useExperience((s) => s.chapter);
  const phase = useExperience((s) => s.phase);
  const reduced = useExperience((s) => s.reducedMotion);
  const set = useExperience((s) => s.set);
  const current = CHAPTERS.find((c) => c.id === chapter);
  const explore = (e: MouseEvent<HTMLElement>) => {
    letGo(e);
    set({ menuOpen: true });
  };

  if (phase === 'loading' || phase === 'ready') return null;

  return (
    <header className="topbar" data-film={isIntroChapter(chapter)}>
      <button type="button" className="wordmark" onClick={explore} aria-label="ACM-CEG — open the index">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="wordmark-logo" src="/offer/logo.webp" alt="ACM-CEG Student Chapter" width={243} height={132} />
      </button>
      <p className="chapter-indicator" aria-live="polite">
        <span className="num">{current?.number}</span>
        <span className="label">{current?.label}</span>
      </p>
      <nav className="controls" aria-label="Experience controls">
        <button type="button" className={`ctl ctl-motion ${reduced ? 'on' : ''}`} aria-pressed={reduced} onClick={() => set({ reducedMotion: !reduced })}>
          <span className="dot" aria-hidden="true" />
          {reduced ? 'Reduced motion' : 'Full motion'}
        </button>
        <a className="hud-btn ctl-page" href="/archive">
          Read as Page
        </a>
        <SoundToggle />
        <button type="button" className="hud-btn ctl-index" onClick={explore} aria-haspopup="dialog">
          Explore <span className="index-symbol" aria-hidden="true">＋</span>
        </button>
      </nav>
    </header>
  );
}
