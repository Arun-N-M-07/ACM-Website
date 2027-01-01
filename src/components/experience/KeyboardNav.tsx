'use client';
/**
 * The keyboard, anywhere in the journey: Space travels on to the next stop (with Shift, back), N / P cut between the framed
 * stops, M opens the index, T the text version.
 *
 * Space is the browser's own key for a screenful of page, which would land the journey between things: here it is always the
 * journey's — except on something that is pressed or typed in, whose it is. Held down, it is still one step.
 */
import { useEffect } from 'react';
import { useExperience } from '@/store/experience';
import { teams } from '@/teams/state';
import { stepStop } from './navigation';
import { travelOn } from './travel';

/** What has a use of its own for the key. */
const PRESSED = 'button, a[href], input, textarea, select, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="switch"], [role="dialog"]';

export function KeyboardNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))) return;
      const st = useExperience.getState();
      if (st.phase === 'loading' || st.phase === 'ready' || st.dossier || st.textVersionOpen) return;
      if (e.key === ' ') {
        if (st.menuOpen || t?.closest(PRESSED)) return;
        e.preventDefault();
        if (!e.repeat) travelOn(e.shiftKey ? -1 : 1);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'm') st.set({ menuOpen: !st.menuOpen });
      else if (k === 't') st.set({ textVersionOpen: true });
      else if (st.phase === 'cinematic' && !st.menuOpen && (k === 'n' || k === 'p')) {
        // With a domain open, the arrow keys move between domains instead.
        const ts = teams().state;
        if (ts === 'cardFocused' || ts === 'domainDetail') return;
        stepStop(k === 'n' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return null;
}
