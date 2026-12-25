'use client';
/**
 * The end of the journey: notices that all of it has been travelled, remembers it (lib/visits), and says so on the last
 * card, with the two ways on from there: the pages, which is where the next visit will begin, and round again.
 *
 * All of it is the Events, the portal, and every domain of the Crew, reached by the visitor's own scroll, step or choice:
 *
 *   – opening the journey is not that, nor is skipping its opening, which only lands in the Events;
 *   – nor is being carried past them: sent from Explore straight to the last domain, a visitor has seen the last domain;
 *   – nor coming to the end from the wrong side, backwards out of the beginning.
 *
 * (Skipping the film and then travelling the rest is: the film is an opening.)
 */
import { useRef, useState } from 'react';
import { DOMAIN_COUNT } from '@/content/teams';
import { rememberJourney } from '@/lib/visits';
import { useExperience } from '@/store/experience';
import { progress } from '@/systems/scroll/progress';
import { teams, teamsFrame } from '@/teams/state';
import { carried, travelOn } from './travel';
import { useProgressFrame } from './useProgressFrame';

/** How near a card's centre is at it (cards); and how long the last one is rested on before anything is said (ms). */
const AT = 0.3;
const REST = 900;
/** Said now: the cue (TravelCue) keeps quiet. */
export const ending = { said: false };

export function JourneyEnd() {
  const [said, say] = useState(false);
  const [kept, setKept] = useState(false);
  const seen = useRef({ events: false, portal: false, domains: new Set<number>(), whole: false, still: 0 });

  useProgressFrame((p) => {
    const st = useExperience.getState();
    const s = seen.current;
    const crew = teams();
    if (st.phase === 'cinematic') {
      if (st.chapter === 'events') s.events = true;
      if (st.chapter === 'portal') s.portal = true;
      if (teamsFrame.inside && crew.state === 'teamsActive') {
        const i = Math.round(teamsFrame.c);
        if (i >= 0 && i < DOMAIN_COUNT && Math.abs(teamsFrame.c - i) < AT && !carried()) s.domains.add(i);
      } else if (crew.state === 'domainDetail' && crew.selected !== null) s.domains.add(crew.selected);
    }
    if (!s.whole && s.events && s.portal && s.domains.size === DOMAIN_COUNT) {
      s.whole = true;
      setKept(rememberJourney());
    }
    const now = performance.now();
    const last = s.whole && teamsFrame.inside && crew.state === 'teamsActive' && Math.abs(teamsFrame.c - (DOMAIN_COUNT - 1)) < 0.08;
    const open = st.menuOpen || !!st.dossier || st.textVersionOpen;
    if (!last || open || (!st.reducedMotion && Math.abs(progress.target - p) > 1e-4)) s.still = now;
    ending.said = now - s.still > REST;
    if (ending.said !== said) say(ending.said);
  });

  return (
    <section className="journey-end" data-on={said} aria-label="The end of the journey" aria-hidden={!said}>
      <div role="status">
        {said && (
          <>
            <p className="journey-end-title">That was the whole journey.</p>
            {kept && <p>Next time, ACM-CEG opens on its pages, with the journey one press away.</p>}
          </>
        )}
      </div>
      <div className="journey-end-ways">
        <a className="hud-btn" data-first="true" href="/archive">
          Read as Page
        </a>
        <button
          type="button"
          className="hud-btn"
          onClick={(e) => {
            travelOn(1);
            if (e.detail > 0) e.currentTarget.blur();
          }}
        >
          Travel it again
          <kbd className="only-keys" aria-hidden="true">
            Space
          </kbd>
        </button>
      </div>
    </section>
  );
}
