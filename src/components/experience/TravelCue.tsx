'use client';
/**
 * How to go on. At the foot of the screen when the journey is at rest and nobody has done anything for a moment: "Press
 * Space to continue", or on a touch screen "Swipe up, or tap" — and it is itself the button that does it. It goes as soon
 * as anything moves; and once it has been used a few times it has been learnt, and waits a good while longer to offer.
 *
 * It keeps quiet where the place has a way on of its own to show: the matrix (EventsUI), an event's record, the portal
 * (PortalHold), a domain that is open, the end (JourneyEnd).
 */
import { useEffect, useRef, useState } from 'react';
import { isIntroChapter } from '@/config/timeline';
import { atHub } from '@/scenes/events/controller';
import { eventsState } from '@/scenes/events/state';
import { useExperience } from '@/store/experience';
import { progress } from '@/systems/scroll/progress';
import { teams } from '@/teams/state';
import { JOURNEY_START } from './journey';
import { ending } from './JourneyEnd';
import { steps, travelOn } from './travel';
import { useProgressFrame } from './useProgressFrame';

/** How long all is still before it shows (ms): at the very start; until it has been learnt; and after. */
const AT_FIRST = 1300;
const LEARNING = 2600;
const LEARNT = 8000;

export function TravelCue() {
  const [on, setOn] = useState(false);
  const film = useExperience((s) => isIntroChapter(s.chapter));
  const still = useRef(0);
  /** A keyboard is likely: there is a mouse. */
  const [keys, setKeys] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const set = () => setKeys(mq.matches);
    set();
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, []);

  useProgressFrame((p) => {
    const st = useExperience.getState();
    const crew = teams().state;
    const now = performance.now();
    const quiet = st.phase === 'cinematic' && !st.menuOpen && !st.dossier && !st.textVersionOpen && (crew === 'outside' || crew === 'teamsActive') && !eventsState().visiting && !atHub(p);
    if (!quiet || (!st.reducedMotion && Math.abs(progress.target - p) > 1e-4)) still.current = now;
    const wait = steps.taken > 2 ? LEARNT : p < JOURNEY_START + 0.001 ? AT_FIRST : LEARNING;
    const show = now - Math.max(still.current, progress.lastInputAt) > wait && !ending.said;
    if (show !== on) setOn(show);
  });

  return (
    <button
      type="button"
      className="hud-btn travel-cue"
      data-on={on}
      data-film={film}
      aria-label="Continue to the next stop"
      onClick={(e) => {
        travelOn(1);
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      {keys ? (
        <span>
          Press <kbd>Space</kbd> to continue<small> or scroll</small>
        </span>
      ) : (
        <span>
          Swipe up<small>, or tap</small>
          <small className="cue-more"> to continue</small>
        </span>
      )}
      <svg viewBox="0 0 16 22" width="14" height="19" aria-hidden="true">
        <path d="M8 1v18M2 13.5l6 6 6-6" />
      </svg>
    </button>
  );
}
