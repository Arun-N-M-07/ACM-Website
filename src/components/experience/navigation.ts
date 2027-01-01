/**
 * Navigation actions shared by the index menu, keyboard shortcuts, deep links
 * and the HUD. Every jump goes through here so camera, scroll, phase and the
 * portal stay consistent.
 *
 * The journey — the opening (chapters 01–05) and the Events up to the portal
 * — is one scroll timeline, so destinations are progress values. The Teams world lies
 * through the portal: going there from anywhere stands you before it and
 * plays the travel (it is never a cut); leaving it for an earlier chapter
 * crosses back instantly behind the jump's fade.
 */
import { CHAPTERS, PORTAL_DWELL, SEGMENTS, type ChapterId } from '@/config/timeline';
import { EVENTS } from '@/content/events';
import { DOMAIN_COUNT } from '@/content/teams';
import { resetEvents, roomProgress } from '@/scenes/events/controller';
import { experience } from '@/store/experience';
import { activeStops } from '@/systems/camera/shots';
import { progress } from '@/systems/scroll/progress';
import { jumpToProgress, scrollToProgress } from '@/systems/scroll/ScrollTimeline';
import { closeDomain, resetFocus } from '@/teams/focus';
import { progressForDomain } from '@/teams/layout';
import { teams, teamsFrame } from '@/teams/state';
import { enterTeams, onArrival, placeOutside } from '@/teams/travel';
import { atTheEnd, goOn } from './passage';

function close() {
  experience().set({ menuOpen: false, dossier: null });
}

/** Leave the Teams world instantly (behind a cut), if we're in it or crossing. */
function leaveTeams() {
  if (teamsFrame.inside || teams().state === 'portalEntering' || teams().state === 'portalExiting') {
    resetFocus();
    placeOutside();
    experience().set({ phase: 'cinematic' });
  }
}

/** Jump to a point before the portal (leaving the Teams world first). */
function jumpOutside(p: number) {
  leaveTeams();
  jumpToProgress(p);
}

/** Standing before the portal. */
const PORTAL_STAND = SEGMENTS.portal.start + (SEGMENTS.portal.end - SEGMENTS.portal.start) * (PORTAL_DWELL + 0.1);

/**
 * Into the Teams world — optionally straight to a domain. From outside,
 * stand before the portal and go through it.
 */
export function enterTeamsWorld(domain?: number) {
  close();
  const reduced = experience().reducedMotion;
  if (teamsFrame.inside) {
    if (teams().state === 'domainDetail' || teams().state === 'cardFocused') closeDomain();
    if (domain !== undefined) scrollToProgress(progressForDomain(domain), reduced ? 0.01 : 2.2);
    return;
  }
  if (domain !== undefined) onArrival(() => scrollToProgress(progressForDomain(domain), reduced ? 0.01 : 2.4));
  const here = progress.value >= SEGMENTS.portal.start + (SEGMENTS.portal.end - SEGMENTS.portal.start) * (PORTAL_DWELL - 0.05);
  if (!here) {
    resetEvents();
    jumpToProgress(PORTAL_STAND);
  }
  // Let the cut land (and the portal settle) before going through.
  window.setTimeout(() => enterTeams({ reduced: experience().reducedMotion }), here ? 0 : 700);
}

/**
 * A chapter, chosen from the rail or the index: not a teleport, and not a fast-forward through the
 * film between here and there. The picture dims where it is; at black the journey moves (leaving
 * the Teams world, if you are in it); it lands a moment before the chapter's opening and the
 * camera's own follow carries it in as the picture comes up — you arrive, moving, into the
 * chapter. (Reduced motion: its framed stills, cut between as ever.)
 */
export function goToChapter(id: ChapterId) {
  close();
  if (id === 'teams') return enterTeamsWorld();
  const def = CHAPTERS.find((c) => c.id === id);
  if (!def || def.jumpTo === null) return;
  const to = def.jumpTo;
  if (experience().reducedMotion) {
    resetEvents();
    return jumpOutside(to);
  }
  progress.pending = () => {
    leaveTeams();
    // (A visit to an event's room never outlives a move elsewhere: let go behind the cut.)
    resetEvents();
    progress.fadeInRate = 1.15;
    jumpToProgress(to, CHAPTER_LEAD);
  };
}

/** How far before a chapter's opening a chapter change lands (progress: a couple of the film's beats). */
const CHAPTER_LEAD = 0.004;

/**
 * Event i's room, from the index or a link: the room visited — cut to behind the jump's fade, as its
 * installation begins (with reduced motion, its framed still, the installation played).
 */
export function goToRoom(index: number) {
  close();
  const p = roomProgress(Math.max(0, Math.min(EVENTS.length - 1, index)), experience().reducedMotion ? 1 : 0.02);
  jumpOutside(p);
}

/** Travel to domain i (entering the world if needed). */
export function goToDomain(i: number) {
  enterTeamsWorld(Math.max(0, Math.min(DOMAIN_COUNT - 1, i)));
}

/** Step to the next / previous framed stop (keyboard N / P). */
export function stepStop(dir: 1 | -1) {
  const p = progress.target;
  // (While an event is visited, its stills — and none past its end: the choice there is the visitor's.)
  const stops = activeStops();
  const next = dir > 0 ? stops.find((s) => s > p + 0.0005) : [...stops].reverse().find((s) => s < p - 0.0005);
  // The two ends: past the last still, the chapter's pages; before the first, nothing.
  if (next === undefined) {
    if (dir > 0 && atTheEnd()) goOn();
    return;
  }
  // At the portal, N means "go through".
  if (!teamsFrame.inside && next > progress.lock.max) return enterTeamsWorld();
  if (teamsFrame.inside && next < progress.lock.min) return;
  jumpToProgress(next);
}
