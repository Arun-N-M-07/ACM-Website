'use client';
/**
 * The threshold. While the world is built behind it, a mark and a count — no
 * headline, no map, nothing that explains what is on the other side. When
 * everything the opening needs is ready (the world, its compiled shaders),
 * one word: Enter. Entering is the user gesture browsers need for sound —
 * the score is started right there, inside the click, and fetched as it plays:
 * nobody waits for it, or downloads it who comes in without sound — and
 * it hands the page's scroll to the visitor: the journey (the opening first)
 * moves only as they scroll.
 *
 * A deep link (#events, an event, a domain, #crew) opens the journey where
 * it points instead — once: the hash is consumed as it is followed, so the
 * address bar no longer carries it and a refresh is a normal entry again.
 * Without one, Enter always starts the opening from its first frame, whatever
 * the browser remembered (a restored scroll offset, a stale dossier…).
 * (Entering itself is ./entry: the red pill at the site's front door goes in the
 * same way, without ever showing this. And come up into from the chapter's page,
 * at its end, it is entered by itself: only how far it is shows, on a tile of the
 * mosaic that stands there — journey.css: data-home.)
 */
import { useEffect, useRef, useState } from 'react';
import { useExperience } from '@/store/experience';
import { MUSIC } from '@/config/music';
import { playSoon, want } from '@/systems/audio/foley';
import { music } from '@/systems/audio/music';
import { CHAPTER } from '@/content/chapter';
import { atItsEnd, enterAtTheEnd, enterJourney, SCORE, standAtTheEnd, startScore } from './entry';
import mark from './mark.webp';

export function LoadingScreen() {
  const phase = useExperience((s) => s.phase);
  const loadProgress = useExperience((s) => s.loadProgress);
  const label = useExperience((s) => s.loadLabel);
  const [gone, setGone] = useState(false);
  const [slow, setSlow] = useState(false);
  const enterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 15000);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (atItsEnd()) standAtTheEnd();
    if (SCORE) music.preload();
  }, []);

  const ready = phase === 'ready';

  useEffect(() => {
    if (ready && atItsEnd()) return enterAtTheEnd();
    // (What Enter sounds like: the one thing that has to be there before anybody has asked for sound.)
    if (ready) want(['enter']);
    // (Under a finger it has the focus — whoever is read the page starts there — but not the keyboard's ring round it.)
    if (ready) enterRef.current?.focus({ preventScroll: true, focusVisible: !window.matchMedia('(hover: none)').matches } as FocusOptions);
    if (phase !== 'loading' && phase !== 'ready') {
      const t = window.setTimeout(() => setGone(true), 2200);
      return () => window.clearTimeout(t);
    }
  }, [phase, ready]);

  if (gone) return null;

  const enter = (withSound: boolean) => {
    if (withSound) {
      startScore();
      playSoon('enter');
    }
    enterJourney();
  };

  const leaving = phase !== 'loading' && phase !== 'ready';
  const pct = Math.round(loadProgress * 100);
  return (
    <div className="loader threshold" data-state={leaving ? 'leaving' : ready ? 'ready' : 'loading'} role="dialog" aria-modal="true" aria-label="ACM-CEG">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="threshold-mark" src="/offer/logo.webp" srcSet={`/offer/logo.webp 243w, ${mark.src} ${mark.width}w`} sizes="118px" alt="" width={243} height={132} />
      <div className="threshold-center">
        <div className="threshold-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={ready ? 'Ready' : label}>
          <span className="threshold-line">
            <span style={{ transform: `scaleX(${loadProgress})` }} />
          </span>
          <span className="threshold-count">{pct}%</span>
        </div>
        <div className="loader-enter" aria-hidden={!ready}>
          <button ref={enterRef} className="hud-btn threshold-enter" disabled={!ready} onClick={() => enter(true)} aria-label="Enter with sound">
            Enter
          </button>
          <button className="hud-btn threshold-quiet" disabled={!ready} onClick={() => enter(false)} aria-label="Enter silently">
            Enter without sound
          </button>
        </div>
      </div>
      <p className="threshold-foot">
        {SCORE && (
          <span className="threshold-credit">
            Sound: {MUSIC.title}, {MUSIC.artist}
          </span>
        )}
        <a className="hud-btn glass threshold-page" href="/archive">
          Read as Page
        </a>
        {slow && !ready ? <span>This is taking longer than usual.</span> : null}
      </p>
      <p className="sr-only">
        {CHAPTER.name}, {CHAPTER.institution}.
      </p>
    </div>
  );
}
