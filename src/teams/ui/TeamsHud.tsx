'use client';
/**
 * The Teams world's interface. Kept to type at the edges, the way the
 * reference keeps its own — the world is the interface:
 *
 *   nav       bottom-left: the six domains, a line each (the one in
 *             view is lit). A line travels the ring to its domain; the line
 *             for the domain already in view opens it. Real buttons — the
 *             keyboard / screen-reader path to every card. Types itself in
 *             when it appears, and steps away while a domain is open. On a
 *             small screen they go by their numbers, at its foot (or up in
 *             the bar, on a phone lying on its side).
 *   cursor    over a card, the ordinary hand (the card's own glint does the rest)
 *   pull      scrolling back at the start of the world: how far until the
 *             portal takes you back
 *
 * Past the last card there is no closing plate: a step on, and the journey goes over into the
 * chapter as a page (components/experience/passage).
 *
 * Per-frame values (hover cursor, pull) are written straight to
 * the DOM from the progress channel; React renders only when the state or the
 * card in view changes.
 */
import { useEffect, useRef, useState } from 'react';
import { domainTitle, TEAM_DOMAINS } from '@/content/teams';
import { useExperience } from '@/store/experience';
import { progress } from '@/systems/scroll/progress';
import { scrollToProgress } from '@/systems/scroll/ScrollTimeline';
import { atTheEnd, passage } from '@/components/experience/passage';
import { useMedia } from '@/components/experience/useMedia';
import { smooth, useProgressFrame } from '@/components/experience/useProgressFrame';
import { PULL_EXIT } from '../controller';
import { hopTo, selectDomain } from '../focus';
import { progressForDomain } from '../layout';
import { teams, teamsFrame, useTeams } from '../state';
import { SMALL } from './small';
import { TypeIn } from './TypeIn';

/** At the last card for this long (ms), untouched, it says how to go on. */
const RESTED = 1600;

function navTo(i: number) {
  const s = teams().state;
  if (s === 'teamsActive') {
    // Already in view: open it. Otherwise travel the ring to it.
    if (teams().current === i && Math.abs(teamsFrame.c - i) < 0.25) return selectDomain(i);
    const reduced = useExperience.getState().reducedMotion;
    scrollToProgress(progressForDomain(i), reduced ? 0.01 : Math.min(2.8, 1 + Math.abs(teamsFrame.c - i) * 0.4));
  } else if (s === 'domainDetail') hopTo(i);
}

export function TeamsHud() {
  const state = useTeams((s) => s.state);
  const current = useTeams((s) => s.current);
  const pull = useRef<HTMLDivElement>(null);
  const pullBar = useRef<HTMLSpanElement>(null);
  const nav = useRef<HTMLElement>(null);
  /** By their numbers there, not their names: nothing to type in. */
  const small = useMedia(SMALL);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [onward, setOnward] = useState(false);

  const live = state === 'teamsActive' || state === 'cardFocused' || state === 'domainDetail';
  const orbiting = state === 'teamsActive';
  // Re-type the nav each time it comes back (after a domain closes).
  const [typeKey, setTypeKey] = useState(0);
  useEffect(() => {
    if (orbiting) setTypeKey((k) => k + 1);
  }, [orbiting]);

  // Let global chrome know (the chapter rail and the Events' interface step aside inside).
  useEffect(() => {
    document.documentElement.dataset.teams = live || state === 'teamsEntering' ? 'inside' : 'outside';
  }, [live, state]);

  // A domain closed while focus was in it (a keyboard / screen-reader user):
  // bring focus back to that domain's line instead of the page body.
  useEffect(
    () =>
      useTeams.subscribe((s, prev) => {
        if (s.state !== 'teamsActive' || prev.state !== 'cardFocused') return;
        const a = document.activeElement;
        if (a && a !== document.body && (!a.isConnected || a.closest('.domain-detail'))) {
          const i = prev.selected ?? s.current;
          requestAnimationFrame(() => items.current[i]?.focus({ preventScroll: true }));
        }
      }),
    [],
  );

  useProgressFrame(() => {
    const f = teamsFrame;
    const root = document.documentElement;
    const hovering = orbiting && f.hover >= 0 && f.pointer.active;
    if ((root.dataset.teamsHover === 'true') !== hovering) root.dataset.teamsHover = hovering ? 'true' : 'false';
    const pl = pull.current;
    if (pl) {
      const k = Math.min(1, f.pull / PULL_EXIT);
      pl.style.opacity = String(orbiting ? smooth(0.04, 0.16, k) : 0);
      if (pullBar.current) pullBar.current.style.transform = `scaleX(${k.toFixed(3)})`;
    }
    // (On a small screen the cue has its place at the foot while the nav isn't there — journey.css, data-domains — and it says
    // itself, at the last of them, where the way goes on to.)
    const visible = orbiting ? smooth(0.75, 1, f.reveal) : 0;
    const on = small && orbiting && atTheEnd() && passage.is === 'here' && performance.now() - progress.lastInputAt > RESTED;
    if (on !== onward) setOnward(on);
    if (nav.current) {
      nav.current.style.opacity = String(visible);
      nav.current.style.visibility = visible < 0.01 ? 'hidden' : 'visible';
    }
    const domains = live && (visible >= 0.01 || !orbiting) ? 'shown' : '';
    if ((root.dataset.domains ?? '') !== domains) {
      if (domains) root.dataset.domains = domains;
      else delete root.dataset.domains;
    }
  });

  useEffect(
    () => () => {
      document.documentElement.dataset.teamsHover = 'false';
      delete document.documentElement.dataset.domains;
    },
    [],
  );

  if (!live) return null;

  return (
    <div className="teams-hud" data-state={state} data-ui>
      <nav ref={nav} className="teams-nav" aria-label="Core and domains" inert={!orbiting}>
        <p className="teams-nav-title" key={`t${typeKey}${onward}`}>
          <TypeIn text={onward ? 'Swipe up to read it as a page' : 'Core and the six domains'} delay={0} />
        </p>
        <ol>
          {TEAM_DOMAINS.map((dm, i) => (
            <li key={dm.slug} data-current={i === current}>
              <button
                ref={(el) => {
                  items.current[i] = el;
                }}
                onClick={() => navTo(i)}
                aria-current={i === current ? 'true' : undefined}
                aria-label={i === current ? `${dm.name} — open` : `${dm.name} — go to`}
              >
                <span className="num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="name" key={`n${typeKey}`}>
                  {small ? domainTitle(dm.name) : <TypeIn text={domainTitle(dm.name)} delay={0.08 + i * 0.07} />}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div ref={pull} className="teams-pull" aria-hidden="true">
        <p>Keep scrolling up to go back through the portal</p>
        <span className="teams-pull-bar">
          <span ref={pullBar} />
        </span>
      </div>

    </div>
  );
}
