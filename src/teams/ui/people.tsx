'use client';
/** Who a domain's people are, and their portraits: what the laptop's hand (MemberHand) and a phone's cards (MemberCards) share. */
import { useEffect, useRef } from 'react';
import { type CrewPortrait, crewPortrait, crewPortraitSources } from '@/content/crewPortraits';
import type { TeamDomain } from '@/content/teams';

export interface Person {
  role: string;
  name: string;
  portrait: CrewPortrait | null;
}

/** CORE's officers with their offices; each of the six domains is led by its people, its directors. */
export const peopleOf = (domain: TeamDomain): Person[] =>
  (domain.officers ? domain.officers.map((o) => ({ role: o.role, name: o.name })) : domain.members.map((name) => ({ role: 'Director', name }))).map((p) => ({
    ...p,
    portrait: crewPortrait(p.name),
  }));

/** "4 Officers", "1 Director" */
export const countOf = (domain: TeamDomain, n: number) => `${n} ${domain.officers ? 'Officer' : 'Director'}${n === 1 ? '' : 's'}`;

let fetched = false;
/**
 * Fetch every print ahead of the domains (once, when the browser is idle; not on a data saver), so
 * a domain opens on its people rather than waiting for them. DomainDetail calls it as the visitor
 * comes to the portal.
 */
export function preloadCrewPortraits() {
  if (fetched || typeof window === 'undefined') return;
  fetched = true;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 300));
  idle(() => {
    for (const src of crewPortraitSources()) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }
  });
}

/**
 * The member's portrait on the card. Unseen until it has loaded, then it comes up in the coat (a print
 * that has not arrived, or never does, leaves the typographic card as it was — never a broken image).
 */
export function Print({ portrait }: { portrait: CrewPortrait }) {
  const img = useRef<HTMLImageElement>(null);
  const show = () => img.current?.parentElement?.setAttribute('data-ready', 'true');
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) show();
  }, []);
  return (
    <span className="hand-card__print" aria-hidden="true">
      <img ref={img} src={portrait.src} width={portrait.width} height={portrait.height} alt="" decoding="async" draggable={false} onLoad={show} />
    </span>
  );
}
