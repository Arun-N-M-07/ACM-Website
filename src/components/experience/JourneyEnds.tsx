'use client';
/**
 * The journey's two ends.
 *
 *   the start    is the film's first frame: there is nothing to scroll to before it.
 *   the end      is the last card of the Crew: there the scroll ends. Past it is the way out, into the chapter as a page, which goes by itself:
 *                passage.ts has how far out it is. The original particle dissolve writes the credits, with no added camera drift.
 *
 * And it is noticed here that all of the journey has been travelled, and remembered (lib/visits): from then on the visitor is shown
 * the pages first. All of it is the Events, the portal, and every domain of the Crew, reached by the visitor's own scroll, step or
 * choice: opening the journey is not that, nor is skipping its opening, which only lands in the Events; nor is being carried past
 * them. Sent from Explore straight to the last domain, a visitor has seen the last domain. (Skipping the film and then travelling
 * the rest is: the film is an opening.)
 */
import { useEffect, useRef } from 'react';
import { DOMAIN_COUNT } from '@/content/teams';
import { SEEN_FROM } from '@/experience/dust';
import { endAskedFor, rememberJourney } from '@/lib/visits';
import { useExperience } from '@/store/experience';
import { fx } from '@/systems/camera/effects';
import { progress } from '@/systems/scroll/progress';
import { endsAt } from '@/systems/scroll/ScrollTimeline';
import { LAST } from '@/teams/layout';
import { teams, teamsFrame } from '@/teams/state';
import { JOURNEY_END, JOURNEY_START } from './journey';
import { bringMosaic, comeAgain, comeBack, fetchAhead, handMoves, isFree, isThere, movePassage, passage } from './passage';
import { carried } from './travel';
import { smooth, useProgressFrame } from './useProgressFrame';

/** How far through the dissolve the score and interface have receded. */
const LIES = 0.68;
/** How near a card's centre is at it (cards). */
const AT = 0.3;
const endSwipe = (e: Event) => handMoves(e, true);

export function JourneyEnds() {
  const seen = useRef({ events: false, portal: false, domains: new Set<number>(), whole: false });
  const away = useRef(false);
  const takesSwipe = useRef(false);

  useEffect(() => {
    endsAt(JOURNEY_END);
    takesSwipe.current = false;
    const key = (e: KeyboardEvent) => {
      handMoves(e);
      if (e.key === 'Escape') comeBack();
    };
    // (Back from the pages, with the journey kept as it was left.)
    const show = (e: PageTransitionEvent) => {
      if (e.persisted) comeAgain(endAskedFor());
    };
    for (const t of ['wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) window.addEventListener(t, handMoves, { passive: true });
    window.addEventListener('keydown', key);
    window.addEventListener('pageshow', show);
    return () => {
      for (const t of ['wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) window.removeEventListener(t, handMoves);
      window.removeEventListener('touchmove', endSwipe);
      window.removeEventListener('keydown', key);
      window.removeEventListener('pageshow', show);
      document.documentElement.removeAttribute('data-going');
    };
  }, []);

  useProgressFrame((_, dt) => {
    const { phase, chapter } = useExperience.getState();
    const inside = teamsFrame.inside;
    const free = isFree();
    // Only the final boundary needs to claim a swipe; ordinary touch scrolling stays passive everywhere else.
    const take = free && isThere();
    if (take !== takesSwipe.current) {
      window.removeEventListener('touchmove', takesSwipe.current ? endSwipe : handMoves);
      takesSwipe.current = take;
      window.addEventListener('touchmove', take ? endSwipe : handMoves, { passive: !take });
    }

    // ── all of it, once ──
    const s = seen.current;
    const crew = teams();
    if (phase === 'cinematic') {
      if (chapter === 'events') s.events = true;
      if (chapter === 'portal') s.portal = true;
      if (inside && crew.state === 'teamsActive') {
        const i = Math.round(teamsFrame.c);
        if (i >= 0 && i < DOMAIN_COUNT && Math.abs(teamsFrame.c - i) < AT && !carried()) s.domains.add(i);
      } else if (crew.state === 'domainDetail' && crew.selected !== null) s.domains.add(crew.selected);
    }
    if (!s.whole && s.events && s.portal && s.domains.size === DOMAIN_COUNT) {
      s.whole = true;
      rememberJourney();
    }

    // (Nothing is before the film's first frame.)
    if (!inside && free && phase === 'cinematic') progress.lock.min = Math.min(JOURNEY_START, Math.max(progress.lock.min, progress.target));
    if (inside && teamsFrame.c > LAST - 0.1) void fetchAhead();
    if (inside && teamsFrame.c > LAST - 1.4) bringMosaic();

    // ── the way out ──
    movePassage(dt);
    const { k, is, plain } = passage;
    const dust = !plain && !useExperience.getState().reducedMotion ? Math.max(0, (k - 0.07) / 0.93) : 0;
    fx.dust = dust;
    fx.wall = plain ? 0 : smooth(0, LIES, k);
    // Reuse the last complete picture once the world has left; only its dust and ink still draw.
    fx.still = dust > SEEN_FROM;
    fx.dusk = plain ? smooth(0, 1, k) : 0;
    if (is === 'back') fx.dusk = Math.min(fx.dusk, 0.999);
    teamsFrame.sink = 0;
    // (The interface goes first, and comes back last.)
    const going = is === 'back' ? k > 0.3 : is !== 'here';
    if (going !== away.current) {
      away.current = going;
      document.documentElement.toggleAttribute('data-going', going);
    }
  });

  return null;
}
