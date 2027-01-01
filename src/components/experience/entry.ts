/**
 * The way in, once the world is ready: from the threshold's Enter (LoadingScreen), or from the front door's red pill
 * (components/offer/World).
 */
import { MUSIC } from '@/config/music';
import { mosaic } from '@/components/mosaic/wall';
import { SEGMENTS } from '@/config/timeline';
import { isAvailable } from '@/content/media';
import { eventBySlug, EVENTS } from '@/content/events';
import { TEAM_DOMAINS } from '@/content/teams';
import { backstage } from '@/experience/backstage';
import { progressAtIntroTime } from '@/intro/controller';
import { SCORE_IN, T } from '@/intro/timeline';
import { asked, say } from '@/lib/hearing';
import { useExperience } from '@/store/experience';
import { music } from '@/systems/audio/music';
import { jumpToProgress } from '@/systems/scroll/ScrollTimeline';
import { goToChapter, goToDomain, goToRoom } from './navigation';
import { comeAgain, comeHome } from './passage';

/** A link is followed once: taken out of the address bar (a later refresh is a normal entry). */
const followed = () => history.replaceState(history.state, '', window.location.pathname + window.location.search);
/** Keyboard focus must not be left on a button, or Space would press it instead of scrolling the journey. */
const toTheStage = () => {
  (document.activeElement as HTMLElement | null)?.blur();
  document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true });
};

/** Where a deep link points, as an action — or null (no link: the film plays). */
function deepLink(): (() => void) | null {
  const hash = window.location.hash.replace('#', '');
  if (!hash || hash === 'archive') return null;
  followed();
  if (hash === 'crew' || hash === 'team' || hash === 'teams') return () => goToChapter('teams');
  const domain = TEAM_DOMAINS.findIndex((d) => d.slug === hash);
  if (domain >= 0) return () => goToDomain(domain);
  if (hash in SEGMENTS) return () => jumpToProgress(SEGMENTS[hash as keyof typeof SEGMENTS].start + 0.002);
  const ev = eventBySlug(hash);
  if (ev) return () => goToRoom(EVENTS.indexOf(ev));
  return null;
}

/** Whether there is a score to play: the file isn't in the repository (docs/ASSETS.md). Without it the journey has all of its other sounds. */
export const SCORE = isAvailable(MUSIC.src);

/** Starts the sound, and the score. Inside the click: the gesture every browser needs before it plays any. */
export function startScore() {
  if (SCORE) void music.playFrom(SCORE_IN, MUSIC.fade);
  else music.open();
  useExperience.getState().set({ musicOn: true });
  // (The pages have sound too, then, gone on to from here.)
  say(true, false);
}

/**
 * …and if it can't be heard a moment later — nobody has pressed anything the browser would take for that; or the press came before this was here, or the file
 * is slow — the next touch or key starts it. (`after`: ms from now, so that the screen answers a press first: setting up the sound holds the page a tenth
 * of a second on a phone. It is still the press's to start: browsers allow a second.) Returns how to let that be.
 */
export function startScoreSoon(after = 40) {
  const gestures = ['touchend', 'click', 'keydown'] as const;
  const again = () => {
    drop();
    if (music.wantsSound && !music.running) startScore();
  };
  const drop = () => gestures.forEach((g) => window.removeEventListener(g, again, true));
  const begin = window.setTimeout(startScore, after);
  const heard = window.setTimeout(() => {
    if (SCORE && !music.running) gestures.forEach((g) => window.addEventListener(g, again, true));
  }, 2500);
  return () => {
    window.clearTimeout(begin);
    window.clearTimeout(heard);
    drop();
  };
}

/** Into the journey: at its beginning, or where a deep link points. */
export function enterJourney() {
  const link = deepLink();
  // A normal entry starts the journey at its beginning, deterministically: the scroll, the
  // camera's progress, and anything left open, whatever the browser restored.
  useExperience.getState().set({ phase: 'cinematic', dossier: null, menuOpen: false, activeRoom: -1 });
  // (The film's first frame: the track begins a little before it.)
  if (!link) jumpToProgress(progressAtIntroTime(T.prologue));
  requestAnimationFrame(() => {
    toTheStage();
    link?.();
  });
}

/** Asked for at its end, from the chapter's page under it (visits: COME_HOME). */
export const atItsEnd = () => document.documentElement.dataset.home !== undefined;
/** (Opened there by its address, and not come to from the page, it has no mosaic in its first picture: that closes over the dark, then, as soon as it is made.) */
export function standAtTheEnd() {
  const there = () => document.querySelector('.mosaic[data-is]');
  if (there()) return;
  void mosaic.want(true).then(() => {
    if (atItsEnd() && !there()) void mosaic.close('down');
  });
}
/**
 * …and into it there: the mosaic stands until the world behind it is built (all of it: that part comes last), and then opens on it, as it does for whoever
 * comes back to a journey the browser has kept.
 */
export function enterAtTheEnd() {
  followed();
  comeHome();
  const built = () => {
    if (!backstage.complete) return void window.setTimeout(built, 50);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      delete document.documentElement.dataset.home;
      toTheStage();
      // (With sound, for whoever has it on in the pages: they are one site.)
      if (asked()) startScoreSoon();
      comeAgain();
    }));
  };
  built();
}
