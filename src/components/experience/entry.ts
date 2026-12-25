/**
 * The way in, once the world is ready: from the threshold's Enter (LoadingScreen), or from the front door's red pill
 * (components/offer/World).
 */
import { MUSIC } from '@/config/music';
import { SEGMENTS } from '@/config/timeline';
import { eventBySlug, EVENTS } from '@/content/events';
import { TEAM_DOMAINS } from '@/content/teams';
import { progressAtIntroTime } from '@/intro/controller';
import { SCORE_IN, T } from '@/intro/timeline';
import { useExperience } from '@/store/experience';
import { music } from '@/systems/audio/music';
import { jumpToProgress } from '@/systems/scroll/ScrollTimeline';
import { goToChapter, goToDomain, goToRoom } from './navigation';

/** Where a deep link points, as an action — or null (no link: the film plays). */
function deepLink(): (() => void) | null {
  const hash = window.location.hash.replace('#', '');
  if (!hash || hash === 'archive') return null;
  // Followed once: take it out of the address bar (a later refresh is a normal entry).
  history.replaceState(history.state, '', window.location.pathname + window.location.search);
  if (hash === 'crew' || hash === 'team' || hash === 'teams') return () => goToChapter('teams');
  const domain = TEAM_DOMAINS.findIndex((d) => d.slug === hash);
  if (domain >= 0) return () => goToDomain(domain);
  if (hash in SEGMENTS) return () => jumpToProgress(SEGMENTS[hash as keyof typeof SEGMENTS].start + 0.002);
  const ev = eventBySlug(hash);
  if (ev) return () => goToRoom(EVENTS.indexOf(ev));
  return null;
}

/** Starts the score. Inside the click: the gesture every browser needs before it plays sound. */
export function startScore() {
  void music.playFrom(SCORE_IN, MUSIC.fade);
  useExperience.getState().set({ musicOn: true });
}

/** Into the journey: at its beginning, or where a deep link points. */
export function enterJourney() {
  const link = deepLink();
  // A normal entry starts the journey at its beginning, deterministically: the scroll, the
  // camera's progress, and anything left open, whatever the browser restored.
  useExperience.getState().set({ phase: 'cinematic', dossier: null, menuOpen: false, activeRoom: -1 });
  // (The film's first frame — the track begins a little before it, in the mist the loop comes round through.)
  if (!link) jumpToProgress(progressAtIntroTime(T.prologue));
  // Keyboard focus must not be left on a button, or Space would press it
  // instead of scrolling the journey.
  requestAnimationFrame(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true });
    link?.();
  });
}
