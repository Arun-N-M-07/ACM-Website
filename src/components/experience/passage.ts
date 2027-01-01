/**
 * The way between the journey and the chapter as a page (/archive). It lies past the last card of the Crew and over the top of the page. The
 * next scroll there sets it going, and from then on it goes by itself, whatever the hand does (lib/crossing):
 *
 *   out of the journey   the original light-to-dust shader carries the picture into handwritten credits (experience/dust),
 *                        then the page opens beneath the same finished signature (components/mosaic retains the crossing lifecycle).
 *   and back             up past the page's top the signature gives way to the journey as it was left
 *
 * Both have the same to show where the one goes over into the other, whichever way. That is so for a reason: what a browser keeps of a
 * page is the last there was to be seen of it, and it may show that first when the page is come back to. So the last of each has to be the
 * first of the other, both ways.
 *
 * What is left of the scroll that got to the last card ends there (lib/push): that card, too, is to be seen. The next one goes over, however
 * little it is; and so do Space, N and the bar's Read as Page.
 *
 * With reduced motion a plain soft crossfade replaces the granular dissolve; and by the bar's link from anywhere else in the journey there is the page's own
 * dark between the two.
 *
 * Come home to a journey the browser hasn't kept, it is opened there (THE_END: what is after the address's #), with the mosaic standing for as long as it takes
 * to be built, and then that opens on the world.
 */
import type { MouseEvent } from 'react';
import { mosaic } from '@/components/mosaic/wall';
import { DARKENS, OPENS, RETURN_COVER, SEEN, stillStands, THERE } from '@/lib/crossing';
import { goTo } from '@/lib/places';
import { PAUSE, Push, wheeled } from '@/lib/push';
import { sayWhereFrom, THE_END } from '@/lib/visits';
import { resetEvents } from '@/scenes/events/controller';
import { useExperience } from '@/store/experience';
import { progress } from '@/systems/scroll/progress';
import { holdStill, jumpToProgress, letGo, scrollSpan } from '@/systems/scroll/ScrollTimeline';
import { resetFocus } from '@/teams/focus';
import { LAST } from '@/teams/layout';
import { teams, teamsFrame } from '@/teams/state';
import { placeInside } from '@/teams/travel';
import { JOURNEY_END } from './journey';

const PAGES = '/archive';

export const passage = {
  /** How far over: 0 the journey … 1 nothing of it. */
  k: 0,
  /** In the journey; on the way out of it; gone over, the page on its way; or coming back. */
  is: 'here' as 'here' | 'out' | 'gone' | 'back',
  /** By the dark, and not by the mosaic. */
  plain: false,
  /** For how much longer the mosaic stands on the way back, before it opens (ms). */
  stands: 0,
};
/** When this part of the way began (performance.now), from how far over; and how long all of it takes (ms). */
let since = 0;
let from = 0;
let takes = THERE;
/** The restored document must actually stand for its hold; a BFCache frame's stale dt must not consume it. */
let standsUntil = 0;

/** This near to the last card it is there (px of the scroll; and cards, as it is seen: the camera comes a little after). */
const NEAR = 40;
const SEEN_BY = 0.4;
/** A fresh swipe clears the cards' 12 px tap slop; a finger that has brought the journey there must keep going a little further. */
const SWIPED = 16;
const DRAGGED = 90;
/** After this long (ms) with no page to show for it — no connection — the journey comes back. */
const NO_PAGE = 12000;
/** …and after this long somebody notices that it takes its time. */
const LATE = 1200;

/** When it began, by the clock: the page is told; and whether nothing was open over the journey then. */
let began = 0;
let clear = false;
/** The scroll is held: for as long as it goes, and until what is left of the one that set it going has died away, or the finger has been lifted. */
let held = false;
/** Where in the journey it was left from (progress); and whether the page before was left as this one goes over into it. */
let leftAt = 0;
let pageAsLeft = false;
let giveUp = 0;
/** When it was last come back to; and its address is to be its own again soon after that. */
let homeAt = 0;
let marks = 0;
/** A wheel's or a trackpad's movement; and the one finger on the glass: where, whether it was laid down at the last card, and where it was there (px). */
const push = new Push();
let touching = false;
let finger: { x: number; y: number; there: boolean; from: number | null } | null = null;

/** The journey is there to be moved: nothing is open over it, nor is a card of the Crew's. */
export const isFree = () => {
  const st = useExperience.getState();
  return st.phase === 'cinematic' && !st.menuOpen && !st.dossier && !st.textVersionOpen && (!teamsFrame.inside || teams().state === 'teamsActive');
};
/** At the last card. */
export const atTheEnd = () => teamsFrame.inside && progress.target >= JOURNEY_END - 0.0002;
/** …or as good as there, and it has been seen. */
export const isThere = () => teamsFrame.inside && (JOURNEY_END - progress.target) * scrollSpan() < NEAR && teamsFrame.c > LAST - SEEN_BY;

/** At the last card there is nothing left to scroll meanwhile: a finger may be on it. */
const hold = () => {
  held = true;
  holdStill(leftAt, leftAt === JOURNEY_END);
};
const release = () => {
  held = false;
  letGo(leftAt);
};

/** Told of every movement of a hand (JourneyEnds). */
export function handMoves(e: Event, claimSwipe = false) {
  // (A page the browser had kept is told, as it wakes, of what was still on its way to it as it was left: that is over.)
  if (e.timeStamp < homeAt) return;
  if (e.type === 'wheel') {
    const far = wheeled(e as WheelEvent);
    if (!far) return;
    const another = push.another(e.timeStamp, Math.abs(far), isThere());
    if (!another || passage.is !== 'here') return;
    if (held) release();
    if (far > 0) goOver();
  } else if (e.type === 'keydown') {
    const { key, target } = e as KeyboardEvent;
    if ((key === 'ArrowDown' || key === 'PageDown' || key === 'End') && !(target as Element | null)?.closest?.('input, textarea, select')) goOver();
  } else touched(e as TouchEvent, claimSwipe);
}
function touched(e: TouchEvent, claimSwipe: boolean) {
  const { type, touches } = e;
  const [t] = touches;
  if (type === 'touchend' || type === 'touchcancel') {
    touching = type === 'touchend' && touches.length > 0;
    finger = null;
    return;
  }
  touching = touches.length > 0;
  if (touches.length !== 1) finger = null;
  else if (type === 'touchstart') {
    // A fresh gesture belongs to this document, even if the preceding one lost its touchend during navigation.
    if (held && passage.is === 'here') release();
    finger = { x: t.clientX, y: t.clientY, there: isThere(), from: null };
  } else if (finger && !isThere()) finger.from = null;
  else if (finger) {
    finger.from ??= finger.there ? finger.y : t.clientY;
    const up = finger.from - t.clientY;
    if (up > 0 && up > 1.2 * Math.abs(t.clientX - finger.x) && isFree()) {
      // At the physical end there is no native scroll left: keep this swipe out of WebKit's overscroll gesture.
      if (claimSwipe && e.cancelable) e.preventDefault();
      if (up > (finger.there ? SWIPED : DRAGGED)) goOver();
    }
  }
}
/** Scrolled on from the last card. */
const goOver = () => void (passage.is === 'here' && isThere() && isFree() && goOn());

/** Over: from the last card by the mosaic; from anywhere else, and with a domain open, through the dark. */
export function goOn() {
  if (passage.is !== 'here') return;
  void fetchAhead();
  clear = isFree();
  const last = clear && isThere();
  leftAt = last ? JOURNEY_END : progress.target;
  hold();
  Object.assign(passage, { is: 'out', k: 0, plain: !last });
  go(last ? THERE : DARKENS);
  began = Date.now();
  if (last) void close();
}
/** This part of the way begins now, and all of it takes so long (ms). */
function go(ms: number) {
  since = performance.now();
  from = passage.k;
  takes = ms;
}

/** The mosaic, over the world; and then the page. */
async function close() {
  // (It has been had ready since the cards before the last one. If it hasn't, whoever is waiting doesn't wait long.)
  if (!mosaic.ready) await Promise.race([mosaic.want(true), new Promise((late) => window.setTimeout(late, 1200))]);
  if (passage.is !== 'out') return;
  // (There is none to be had: the dark, then, as from anywhere else.)
  if (!mosaic.ready) {
    Object.assign(passage, { k: 0, plain: true });
    return go(DARKENS);
  }
  if (passage.is !== 'out') return;
  passage.k = 0;
  go(THERE);
  began = Date.now();
  await mosaic.close('up');
  if (passage.is !== 'out') return;
  passage.k = 1;
  over();
}
/** Nothing of the journey is to be seen any more. */
function over() {
  passage.is = 'gone';
  // (Not before all of that has been seen as it is: a browser goes on showing the last there was to be seen, and keeps it.)
  requestAnimationFrame(() => requestAnimationFrame(openThePages));
}

/** Back, if it isn't over yet. */
export function comeBack() {
  if (passage.is !== 'out') return;
  passage.stands = 0;
  passage.is = 'back';
  go(passage.plain ? DARKENS : THERE);
  if (!passage.plain) void mosaic.turnBack();
}

/** A link to the pages, pressed in the journey: the same way over. (One that asks for a new tab or window is the browser's.) */
export function goOnBy(e: MouseEvent) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  goOn();
}

/** Moves it on, a frame at a time (JourneyEnds). */
export function movePassage(dt: number) {
  const a = passage;
  if (a.is === 'out') {
    // (Something has been opened over it meanwhile.)
    if (clear && !isFree()) return comeBack();
    a.k = Math.min(1, from + (performance.now() - since) / takes);
    // (The mosaic says itself when it lies.)
    if (a.plain && a.k >= 1) over();
  } else if (a.is === 'back') {
    if (a.stands > 0) {
      a.stands = Math.max(0, standsUntil - performance.now());
      if (a.stands > 0) return;
      go(a.plain ? DARKENS : OPENS);
      if (!a.plain) void mosaic.open('down');
    }
    a.k = Math.max(0, from - (performance.now() - since) / takes);
    if (a.k > 0) return;
    Object.assign(a, { is: 'here', plain: false });
    window.passagePicture?.clear();
    // (What is said to a visitor who has done nothing for a while isn't said at once.)
    progress.lastInputAt = performance.now();
  } else if (held && a.is === 'here' && !touching && performance.now() - push.at > PAUSE) release();
}

let fetched = false;
/** (Held on to until they have come.) */
const ahead: Node[] = [];
/**
 * The page, its styles and the photographs it opens with, fetched ahead as it is about to be wanted: it is all there as it comes
 * up, and not one thing after another. (Not for a visitor who is saving data.)
 */
export async function fetchAhead() {
  if (fetched || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  fetched = true;
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = PAGES;
  document.head.append(link);
  try {
    const page = new DOMParser().parseFromString(await (await fetch(PAGES)).text(), 'text/html');
    for (const css of page.querySelectorAll('link[rel="stylesheet"]')) void fetch(css.getAttribute('href') ?? '').catch(() => undefined);
    for (const picture of page.querySelectorAll('.page-strip picture')) {
      // (Which of its kinds and sizes this screen wants, the browser works out for itself; what is for browsers that can't, it leaves.)
      for (const name of ['src', 'loading']) picture.querySelector('img')?.removeAttribute(name);
      ahead.push(document.importNode(picture, true));
    }
  } catch {
    // (It will fetch them itself.)
  }
}
let looked = 0;
/** …and the mosaic, made ready; and made anew, should the window become another. (Asked for every frame, it is looked after now and then.) */
export function bringMosaic() {
  const now = performance.now();
  if (now - looked < 300) return;
  looked = now;
  void mosaic.want();
}

/** What is after the address's #. */
const mark = (name: string) => History.prototype.replaceState.call(history, history.state, '', location.pathname + location.search + (name && `#${name}`));

/** Over it goes: the page. */
function openThePages() {
  const end = !passage.plain;
  window.passagePicture?.arm();
  document.documentElement.dataset.gone = end ? 'end' : '';
  sayWhereFrom(end ? 'end' : 'journey', began);
  // (Back from the page finds the journey where it was left, if the browser has kept it; if not, the journey opened at its end: entry.)
  window.clearTimeout(marks);
  if (end) mark(THE_END);
  giveUp = window.setTimeout(() => comeAgain(), NO_PAGE);
  // (It takes its time: the light goes over the mosaic here, too.)
  if (end) window.setTimeout(() => passage.is === 'gone' && mosaic.stand('up'), LATE);
  // (Gone over to from its end, the page the browser still has from the last time will do, if it was left as this is.)
  if (end && pageAsLeft) goTo(PAGES, 'after');
  else window.location.assign(PAGES);
}

/** The journey, come back to, or built anew: where it was left; or, gone up into from the page (`asked`: when that began), at its end, wherever it was left. */
export function comeAgain(asked: number | null = null) {
  window.clearTimeout(giveUp);
  if (asked !== null && (passage.is !== 'gone' || leftAt < JOURNEY_END)) comeHome();
  if (passage.is !== 'gone') return;
  if (!passage.plain) mosaic.stand('down');
  homeAt = performance.now();
  pageAsLeft = asked !== null;
  delete document.documentElement.dataset.gone;
  // (Not at once: Next, which hears of it too, writes the address again as it found it.)
  marks = window.setTimeout(mark, 400, '');
  push.forget();
  // (A finger that was on the glass as it was left isn't any more, as far as is known: nobody was here to see it go.)
  finger = null;
  touching = false;
  hold();
  passage.stands = Math.max(1, asked === null || useExperience.getState().reducedMotion ? SEEN : stillStands(asked, RETURN_COVER + SEEN));
  standsUntil = performance.now() + passage.stands;
  passage.is = 'back';
}

/** To its end, out of sight, as if it had been left there: comeAgain brings it back. */
export function comeHome() {
  const st = useExperience.getState();
  leftAt = JOURNEY_END;
  resetEvents();
  resetFocus();
  st.set({ dossier: null, menuOpen: false, textVersionOpen: false, activeRoom: -1 });
  jumpToProgress(placeInside(leftAt), 0, { fade: false });
  Object.assign(passage, { is: 'gone', k: 1, plain: false });
}
