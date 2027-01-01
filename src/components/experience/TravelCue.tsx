'use client';
/**
 * How to go on. At the foot of the screen when the journey is at rest and nobody has done anything for a moment: "Press
 * Space to continue", or on a touch screen "Swipe up, or tap" — and it is itself the button that does it. It goes as soon
 * as anything moves; and once it has been used a few times it has been learnt, and waits a good while longer to offer.
 *
 * It keeps quiet where the place has a way on of its own to show: the matrix (EventsUI), an event's record, the portal
 * (PortalHold), a domain that is open. At the last card it says where the way goes on to.
 */
import { useEffect, useRef, useState } from 'react';
import { isIntroChapter } from '@/config/timeline';
import { atHub } from '@/scenes/events/controller';
import { eventsState } from '@/scenes/events/state';
import { useExperience } from '@/store/experience';
import { progress } from '@/systems/scroll/progress';
import { teams } from '@/teams/state';
import { JOURNEY_START } from './journey';
import { atTheEnd, passage } from './passage';
import { steps, travelOn } from './travel';
import { useProgressFrame } from './useProgressFrame';

/** How long all is still before it shows (ms): at the very start; at the very end; until it has been learnt; and after. */
const AT_FIRST = 1300;
const AT_LAST = 1800;
const LEARNING = 2600;
const LEARNT = 8000;

export function TravelCue() {
  const [on, setOn] = useState(false);
  const film = useExperience((s) => isIntroChapter(s.chapter));
  /** At the last card. */
  const [end, setEnd] = useState(false);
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
    const quiet = st.phase === 'cinematic' && !st.menuOpen && !st.dossier && !st.textVersionOpen && (crew === 'outside' || crew === 'teamsActive') && !eventsState().visiting && !atHub(p) && passage.is === 'here';
    if (!quiet || (!st.reducedMotion && Math.abs(progress.target - p) > 1e-4)) still.current = now;
    const wait = atTheEnd() ? AT_LAST : steps.taken > 2 ? LEARNT : p < JOURNEY_START + 0.001 ? AT_FIRST : LEARNING;
    const show = now - Math.max(still.current, progress.lastInputAt) > wait;
    if (show !== on) setOn(show);
    // (Not as it goes: what it says is still to be read.)
    if (show && atTheEnd() !== end) setEnd(!end);
  });

  return (
    <button
      type="button"
      className="hud-btn glass travel-cue"
      data-on={on}
      data-film={film}
      data-end={end}
      aria-label={end ? 'Go on, to read the chapter as a page' : 'Continue to the next stop'}
      onClick={(e) => {
        travelOn(1);
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      {keys ? (
        <span>
          {end ? <>Keep scrolling<small> to read it as a page</small></> : <>Press <kbd>Space</kbd> to continue<small>, or scroll</small></>}
        </span>
      ) : (
        <span>
          Swipe up{end ? <small> to read it as a page</small> : <><small>, or tap</small><small className="cue-more"> to continue</small></>}
        </span>
      )}
      <svg viewBox="0 0 16 10" width="14" height="9" aria-hidden="true">
        <path d="M2 2l6 6 6-6" />
      </svg>
    </button>
  );
}
