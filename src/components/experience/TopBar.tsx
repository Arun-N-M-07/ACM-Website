'use client';
/**
 * The bar over the whole journey, from the film's first frame to the last of the Crew: on the left the chapter's mark and
 * where the journey is; on the right the ways to everything else — the chapter as pages, the sound, and Explore, which has all
 * of it: every chapter, room and domain, the pages, and whom to write to. Nothing of the site waits for the journey to be
 * finished, and nothing of the interface stands in the middle of the picture, or down its side.
 *
 * (It steps aside only as the picture lets go, at the end: journey.css, data-going.)
 */
import type { MouseEvent } from 'react';
import { useExperience } from '@/store/experience';
import { ChapterBar } from './JourneyProgress';
import { goOnBy } from './passage';
import { SoundToggle } from './SoundToggle';

/** Pressed with the pointer, a control lets go of the keyboard: Space travels on. */
const letGo = (e: MouseEvent<HTMLElement>) => {
  if (e.detail > 0) e.currentTarget.blur();
};

export function TopBar() {
  const phase = useExperience((s) => s.phase);
  const set = useExperience((s) => s.set);
  const explore = (e: MouseEvent<HTMLElement>) => {
    letGo(e);
    set({ menuOpen: true });
  };

  if (phase === 'loading' || phase === 'ready') return null;

  return (
    <header className="topbar">
      <div className="bar glass">
        <button type="button" className="wordmark" onClick={explore} aria-label="ACM-CEG — open Explore">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wordmark-logo" src="/offer/logo.webp" alt="ACM-CEG Student Chapter" width={243} height={132} />
        </button>
        <ChapterBar />
      </div>
      <nav className="bar glass controls" aria-label="Experience controls">
        <a className="hud-btn ctl-page" href="/archive" onClick={goOnBy}>
          Read as Page
        </a>
        <SoundToggle />
        <button type="button" className="hud-btn ctl-index" onClick={explore} aria-haspopup="dialog">
          Explore
          <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true">
            <path d="M2.5 1h3A1.500 1.500 0 0 1 7 2.500v3A1.500 1.500 0 0 1 5.500 7h-3A1.500 1.500 0 0 1 1 5.500v-3A1.500 1.500 0 0 1 2.500 1zM12.500 1h3A1.500 1.500 0 0 1 17 2.500v3A1.500 1.500 0 0 1 15.500 7h-3A1.500 1.500 0 0 1 11 5.500v-3A1.500 1.500 0 0 1 12.500 1zM2.500 11h3A1.500 1.500 0 0 1 7 12.500v3A1.500 1.500 0 0 1 5.500 17h-3A1.500 1.500 0 0 1 1 15.500v-3A1.500 1.500 0 0 1 2.500 11zM12.500 11h3a1.500 1.500 0 0 1 1.500 1.500v3a1.500 1.500 0 0 1-1.500 1.500h-3a1.500 1.500 0 0 1-1.500-1.500v-3a1.500 1.500 0 0 1 1.500-1.500z" />
          </svg>
        </button>
      </nav>
    </header>
  );
}
