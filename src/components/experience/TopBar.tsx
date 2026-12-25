'use client';
/**
 * Minimal persistent chrome: wordmark (opens the index), current chapter,
 * and the sound / motion / text-version controls. Stays out of the way —
 * it recedes during camera moves and returns on pointer activity.
 */
import { CHAPTERS, isIntroChapter } from '@/config/timeline';
import { useExperience } from '@/store/experience';
import { SoundToggle } from './SoundToggle';
import Image from 'next/image';

export function TopBar() {
  const chapter = useExperience((s) => s.chapter);
  const phase = useExperience((s) => s.phase);
  const reduced = useExperience((s) => s.reducedMotion);
  const set = useExperience((s) => s.set);
  const current = CHAPTERS.find((c) => c.id === chapter);

  // Nothing competes with the opening film.
  if (phase === 'loading' || phase === 'ready' || isIntroChapter(chapter)) return null;

  return (
    <header className="topbar">
      <button className="wordmark" onClick={() => set({ menuOpen: true })} aria-label="ACM-CEG — open the index">
        <Image className="wordmark-logo" src="/brand/acm_logo.png" alt="ACM-CEG Student Chapter" width={108} height={54} sizes="(max-width: 760px) 80px, 108px" />
      </button>
      <p className="chapter-indicator" aria-live="polite">
        <span className="num">{current?.number}</span>
        <span className="label">{current?.label}</span>
      </p>
      <nav className="controls" aria-label="Experience controls">
        <SoundToggle />
        <button className={`ctl ctl-motion ${reduced ? 'on' : ''}`} aria-pressed={reduced} onClick={() => set({ reducedMotion: !reduced })}>
          <span className="dot" aria-hidden="true" />
          {reduced ? 'Reduced motion' : 'Full motion'}
        </button>
        <button className="ctl ctl-text" onClick={() => set({ textVersionOpen: true })}>
          Text version
        </button>
        <button className="hud-btn ctl-index" onClick={() => set({ menuOpen: true })} aria-haspopup="dialog">
          Explore <span className="index-symbol" aria-hidden="true">＋</span>
        </button>
      </nav>
    </header>
  );
}
