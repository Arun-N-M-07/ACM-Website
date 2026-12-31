'use client';
/**
 * The scroll system: one tall track, Lenis for smooth wheel/touch input
 * (disabled for reduced motion), and a single ScrollTrigger that maps the
 * track to progress 0..1. Nothing else in the app listens to scroll.
 *
 * In the film the wheel's, the trackpad's and the finger's movement is the
 * film's own to follow, at a pace that can be watched (./filmGlide); Lenis
 * then only puts the page where the glide says.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect, useRef } from 'react';
import { EVENTS_TRACK, INTRO_PROGRESS_END, PORTAL_GATE, SCROLL_LENGTH_VH } from '@/config/timeline';
import { useExperience } from '@/store/experience';
import { useTeams, type TeamsState } from '@/teams/state';
import { progress } from './progress';
import { filmGlide } from './filmGlide';
import { eventsState } from '@/scenes/events/state';

let lenis: Lenis | null = null;
let trigger: ScrollTrigger | null = null;
/** The track the page is as long as; and what holds it, which can be shorter (layInPage). */
let way: HTMLElement | null = null;
let stretch: HTMLElement | null = null;
/** ScrollTrigger has been put down (its own loop with it), and is to be taken up again. */
let resting = false;
/** Where the page is being scrolled to (scrollToProgress): until it is there, is sent somewhere else, or the visitor takes the scroll. */
let heading: { p: number; duration: number; from: number; opts: TravelOptions } | null = null;
export const headingTo = () => heading?.p ?? null;
const WHEEL_MULTIPLIER = 0.95;
const TOUCH_MULTIPLIER = 1.4;
/** How soon the page follows the wheel (Lenis's own measure, a frame at 60): smooth, and soon enough to feel like the hand's. */
const FOLLOW = 0.11;
/** The same, by the second: what is still to go, over this, is how fast the page goes. */
const FOLLOW_RATE = -60 * Math.log(1 - FOLLOW);

/**
 * The page's scroll position for progress `p`, by the same measure the ScrollTrigger reads progress
 * with. (Not the window's height now: on a phone it changes as the browser's bars come and go, and
 * the trigger — rightly — isn't re-measured for that; a position from the live height would land
 * the journey a little off where it was sent, and move it across the loop's seam by a little more
 * or less than the seam.)
 */
function scrollAt(p: number) {
  if (trigger && trigger.end > trigger.start) return trigger.start + p * (trigger.end - trigger.start);
  return p * Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

/** How far the page scrolls (px) for the whole journey — progress 0 → 1 — by the same measure. */
export function scrollSpan() {
  return scrollAt(1) - scrollAt(0);
}

/** The screen the track is measured in: the large viewport (px), whatever a phone's bars are doing. */
export const trackScreen = () => ((way?.offsetHeight ?? 0) / SCROLL_LENGTH_VH) * 100 || window.innerHeight;

/**
 * Something that lies in the page itself, for the browser to scroll as it does any page: an event's record, under a finger.
 * Its top is where the scroll reaches it at progress `from`, one whole screen on: it comes up from the foot of the screen, pixel
 * for pixel with the finger, whatever else the page is busy with. While it `ends` the page, there is nothing after it: the
 * browser stops at its foot by itself. (The track is as long as ever, and progress means what it did: only what is under
 * the record can't be reached.)
 */
const laid = { el: null as HTMLElement | null, from: 0, ends: false };
export function layInPage(el: HTMLElement | null, from = 0, ends = false) {
  if (laid.el === el && (!el || (laid.from === from && laid.ends === ends))) return;
  Object.assign(laid, { el, from, ends: !!el && ends });
  lay();
}
/**
 * Where the journey ends (progress): the track goes on a little further, but the page doesn't, and the browser stops there by itself. What
 * comes after that goes by itself (components/experience/passage).
 */
let closes = 1;
/** What the page isn't scrolled for: something is open over it, or being gone through; and it is on its way over into the chapter's pages (holdStill). */
let locked = false;
let still = false;
let shut = false;
export function endsAt(p: number) {
  closes = p;
  if (trigger) lay();
}
function lay() {
  // (On a whole pixel: between two, its letters are smeared over both.)
  const top = Math.round(scrollAt(laid.from) + trackScreen());
  if (laid.el) laid.el.style.top = `${top}px`;
  const end = laid.ends ? top : closes < 1 ? Math.ceil(scrollAt(closes) + trackScreen()) : 0;
  if (stretch) stretch.style.height = shut ? '0px' : end ? `${end}px` : '';
  measurePage();
}
/** The page is as long as it is now. (Lenis takes it no further than it last knew it to be long. Only its measure: what it is doing goes on.) */
export const measurePage = () => lenis?.dimensions.resize();

/** Is the page, at `y`, somewhere in the film (or the mist before it)? */
const inFilm = (y: number) => y < scrollAt(INTRO_PROGRESS_END) - 1;

/** The film takes the page from Lenis where it is, as fast as it is going, with what the hand had still asked for. */
function takeOver(l: Lenis) {
  if (filmGlide.on) return;
  const owed = heading ? 0 : l.targetScroll - l.animatedScroll;
  const speed = heading ? pageSpeed : owed * FOLLOW_RATE;
  filmGlide.begin(l.animatedScroll, speed, scrollAt(0), scrollSpan() / SCROLL_LENGTH_VH, scrollAt(progress.lock.min), owed);
}
/** When the page was last come back to, the browser having kept it. */
let wokeAt = 0;

/** How fast the page is being moved (px/s): by whatever moves it. */
let pageSpeed = 0;

/**
 * The hand's movement, if it is the film's to follow: true when it has been taken (nothing else is to move the page for it).
 */
function filmHand(l: Lenis, { deltaX, deltaY, event }: { deltaX: number; deltaY: number; event: WheelEvent | TouchEvent }) {
  if (event.type === 'touchstart') {
    filmGlide.fingerDown();
    return false;
  }
  // (What set off in the film is its own until it is at rest, or the finger is lifted: nothing of it is lost at the door.)
  if (l.isStopped || !(inFilm(l.animatedScroll) || filmGlide.on)) return false;
  if (event.type === 'wheel') {
    if ((event as WheelEvent).ctrlKey || !deltaY) return false;
    takeOver(l);
    if (event.cancelable) event.preventDefault();
    filmGlide.wheel(deltaY / WHEEL_MULTIPLIER);
    return true;
  }
  if (event.type === 'touchend') return filmGlide.fingerUp();
  // (Two fingers are the browser's; so is a movement it has already begun to scroll by.)
  if ((event as TouchEvent).touches.length > 1 || !event.cancelable || !filmGlide.isSwipe(deltaX, deltaY)) return false;
  takeOver(l);
  event.preventDefault();
  filmGlide.fingerMove(deltaY / TOUCH_MULTIPLIER);
  return true;
}

/** A deliberate press takes ownership from existing input settling, without moving the page. */
export function cancelScrollMotion() {
  // Lenis exposes cancellation through its public stop/start pair. Both happen in this input
  // callback, so no frame is locked; do not reach into its private animation/reset internals.
  heading = null;
  filmGlide.stop();
  if (lenis && !lenis.isStopped) { lenis.stop(); lenis.start(); }
  // Also cancel native touch momentum at the current position. The next actual scroll input is
  // still free to move; this is not a scroll lock or a new animation controller.
  window.scrollTo({ top: window.scrollY, behavior: 'instant' });
}

interface TravelOptions {
  easing?: (t: number) => number;
  onComplete?: () => void;
}
/**
 * Smoothly scroll the journey to progress `p` — the page's own scroll, moved (any input takes it
 * back at once). `easing` shapes the move; `onComplete` runs if it arrives (not if input took over).
 */
export function scrollToProgress(p: number, duration = 2.4, opts: TravelOptions = {}) {
  sendOff();
  const y = scrollAt(p);
  filmGlide.stop();
  const move = (heading = lenis ? { p, duration, from: performance.now(), opts } : null);
  const onComplete = () => {
    if (heading === move) heading = null;
    opts.onComplete?.();
  };
  if (lenis) lenis.scrollTo(y, { duration, force: true, easing: opts.easing ?? ((t: number) => 1 - Math.pow(1 - t, 3)), onComplete });
  else {
    window.scrollTo({ top: y, behavior: 'auto' });
    opts.onComplete?.();
  }
}

/**
 * Move the whole journey by `delta` (progress) without a cut: the scroll position, its target and
 * the camera's damped progress all move by the same amount, and whatever the visitor's scroll was
 * still doing — Lenis's smoothing towards where the input asked to go — carries on from the new
 * place. (Past the rooms nobody went into: scenes/events/controller.)
 */
export function shiftProgress(delta: number) {
  const dy = scrollAt(delta) - scrollAt(0);
  heading = null;
  progress.target += delta;
  progress.value += delta;
  if (lenis) {
    const pending = filmGlide.on ? filmGlide.rest(1 / FOLLOW_RATE) : lenis.targetScroll - lenis.animatedScroll;
    filmGlide.stop();
    const y = lenis.animatedScroll + dy;
    lenis.scrollTo(y, { immediate: true, force: true });
    // The rest of the input's motion, as the input's own (not a programmatic scroll: Lenis keeps a
    // programmatic target pinned to where it is, so the next wheel event would drop the rest).
    if (Math.abs(pending) > 0.5) lenis.scrollTo(y + pending, { programmatic: false, lerp: lenis.options.lerp, force: true });
  } else window.scrollTo({ top: window.scrollY + dy, behavior: 'auto' });
}

/**
 * Jump to progress `p`: the camera cuts (behind a brief fade) instead of flying — landing `lead`
 * short of it (progress units, within the walls) and carried the rest of the way by its own
 * damped follow, if asked. (`fade: false`: no dip to black — for a cut hidden some other way.)
 */
export function jumpToProgress(p: number, lead = 0, opts: { fade?: boolean } = {}) {
  if (progress.deaf || still) sendOff();
  p = progress.clampToLock(p);
  heading = null;
  filmGlide.stop();
  progress.target = p;
  progress.snap = true;
  progress.snapFade = opts.fade ?? true;
  progress.snapLead = Math.max(0, Math.min(lead, p - progress.lock.min));
  const y = scrollAt(p);
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: 'auto' });
}

/** Which of them it is that is still seeing to its place. */
let placing = 0;
/**
 * Move the scroll position to `p` without a cut — the camera is already there
 * (the end of the push through the door hands over to the team tour).
 */
export function placeScroll(p: number) {
  sendOff();
  const mine = placing;
  const v = Math.min(1, Math.max(0, p));
  progress.target = progress.value = v;
  progress.hold = v;
  progress.holdUntil = performance.now() + 1500;
  filmGlide.stop();
  // Scrolling is locked during the impact and unlocks a frame or two later;
  // keep nudging the page until its scroll position agrees.
  let tries = 0;
  const place = () => {
    // (It has been sent somewhere else since.)
    if (mine !== placing) return;
    const y = scrollAt(v);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: 'auto' });
    if (progress.hold !== null && ++tries < 40) requestAnimationFrame(place);
  };
  requestAnimationFrame(place);
}

/** In its place, for so many frames in a row. */
const SURE = 3;
/**
 * The page put at `p`, where the journey is already, and not listened to before it has stayed there: a page an iPhone had kept comes back at
 * its top, and goes on telling so for a while after it has been sent somewhere else.
 */
function settleAt(p: number) {
  const mine = ++placing;
  progress.target = p;
  progress.hold = null;
  progress.deaf = true;
  let there = 0;
  let tries = 0;
  const see = () => {
    // (It has been sent somewhere else since.)
    if (mine !== placing) return;
    const y = scrollAt(p);
    if (Math.abs(window.scrollY - y) < 2) there++;
    else {
      there = 0;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: 'auto' });
    }
    if (there < SURE && ++tries < 120) return void requestAnimationFrame(see);
    progress.deaf = false;
    progress.setTarget(window.scrollY > 0 ? (window.scrollY - scrollAt(0)) / scrollSpan() : p);
    lock();
  };
  see();
}

/** As it is to be now. (Let go of, it is the visitor's only once it is in its place: until then nothing pulls it away from there.) */
const lock = () => {
  document.documentElement.classList.toggle('scroll-locked', locked);
  document.documentElement.toggleAttribute('data-still', still);
  if (locked || still) lenis?.stop();
  else lenis?.start();
};
/**
 * Held at `p`, whatever the hand does (components/experience/passage), until it is let go of or sent somewhere else. `shut`: there is nothing to scroll at all, and
 * nothing the page says of its scroll counts. (A finger that is still on an iPhone's glass as one page gives way to another goes on scrolling
 * the next one, from as far down as this one was. Not where something lies in the page: it would be gone.)
 */
export function holdStill(p: number, closed: boolean) {
  still = true;
  shut = closed;
  heading = null;
  filmGlide.stop();
  lay();
  lock();
  if (!shut) return settleAt(p);
  placing++;
  progress.target = p;
  progress.hold = null;
  progress.deaf = true;
}
/** …and let go of, at `p`: if it hasn't been sent somewhere else since. */
export function letGo(p: number) {
  if (!still) return;
  still = shut = false;
  lay();
  settleAt(p);
}
/** It is sent somewhere else. */
function sendOff() {
  placing++;
  progress.deaf = false;
  const was = still || document.documentElement.hasAttribute('data-still');
  still = shut = false;
  if (!was) return;
  lay();
  lock();
}

/**
 * Input pushed past a wall (the portal): put the page's scroll position back
 * on the wall so Lenis doesn't keep a runaway target. Once per frame at most.
 */
let pullQueued = false;
function pullBack() {
  if (pullQueued) return;
  pullQueued = true;
  requestAnimationFrame(() => {
    pullQueued = false;
    const y = scrollAt(progress.target);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: 'auto' });
  });
}

/** Teams states in which the page must not scroll (travel, arrival, a card opening or open). */
const LOCKING: TeamsState[] = ['portalEntering', 'teamsEntering', 'cardFocused', 'domainDetail', 'portalExiting'];

export function ScrollTimeline() {
  const track = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const reducedMotion = useExperience((s) => s.reducedMotion);
  const phase = useExperience((s) => s.phase);
  const asleep = useExperience((s) => s.asleep);
  const overlay = useExperience((s) => s.menuOpen || !!s.dossier || s.textVersionOpen);
  const teamsLock = useTeams((s) => LOCKING.includes(s.state));

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    stretch = room.current;
    way = track.current;
    const woke = (e: PageTransitionEvent) => {
      if (e.persisted) wokeAt = performance.now();
    };
    window.addEventListener('pageshow', woke);
    return () => {
      window.removeEventListener('pageshow', woke);
      stretch = way = null;
    };
  }, []);

  useEffect(() => {
    // Behind the front door, ready and waiting to be wanted, the journey has nothing to scroll: neither this loop nor the
    // library's own runs until it is.
    if (asleep) return;
    gsap.registerPlugin(ScrollTrigger);
    if (resting) ScrollTrigger.enable();
    resting = false;
    const instance = reducedMotion
      ? null
      : new Lenis({
          lerp: FOLLOW,
          wheelMultiplier: WHEEL_MULTIPLIER,
          touchMultiplier: TOUCH_MULTIPLIER,
          autoRaf: false,
          virtualScroll: (data) => {
            // (What was still on its way here as the page was left is over, now that it has been come back to.)
            if (data.event.type === 'wheel' && data.event.timeStamp < wokeAt) {
              if (data.event.cancelable) data.event.preventDefault();
              return false;
            }
            const taken = !!lenis && filmHand(lenis, data);
            // (A tap has moved nothing, nor has a movement across, or a pinch: what was on its way somewhere still is.)
            if (data.deltaY && !(data.event as WheelEvent).ctrlKey) heading = null;
            if (taken) return false;
            if (data.event.type === 'wheel') {
              // Keep the physical approach normally smoothed; the editorial responds immediately.
              // Use the SAME Lenis target for both so no unconsumed wheel distance is dropped at the
              // boundary. No velocity multiplier or second camera-follow is added to Events.
              // The portal passage is the SAME physical hall, and is walked at the same gain: pixel for pixel.
              const inHall = progress.target <= PORTAL_GATE;
              if (lenis) lenis.options.lerp = inHall && eventsState().visiting && progress.target >= EVENTS_TRACK.unfold.start ? 1 : FOLLOW;
              if (inHall) {
                data.deltaX /= WHEEL_MULTIPLIER;
                data.deltaY /= WHEEL_MULTIPLIER;
              }
            }
            return true;
          },
        });
    lenis = instance;
    let was = 0;
    const tick = (time: number, delta: number) => {
      if (!instance) return;
      const dt = Math.min(0.1, Math.max(1, delta) / 1000);
      // (Scrolled back into the film from the hall, with some of it still to go: it is the film's from there.)
      if (!filmGlide.on && !heading && instance.isScrolling === 'smooth' && inFilm(instance.animatedScroll)) takeOver(instance);
      if (instance.isStopped) filmGlide.stop();
      if (filmGlide.on) instance.scrollTo(filmGlide.step(dt), { immediate: true, force: true });
      instance.raf(time * 1000);
      pageSpeed = (instance.animatedScroll - was) / dt;
      was = instance.animatedScroll;
    };
    if (instance) {
      instance.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }
    let measuredWidth = window.innerWidth;
    let measuredTrackHeight = track.current?.offsetHeight;
    const st = ScrollTrigger.create({
      trigger: track.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        // Native scrolling can report a browser resize/clamp before ScrollTrigger refreshes its
        // old pixel range. Do not mistake that geometry change for navigation in ANY chapter. The existing
        // refresh hooks below restore this same normalized position against the new range.
        // Compare the stable lvh track, not innerHeight: phone toolbar movement intentionally
        // does not resize that track and must not suspend scrolling while its bars animate.
        if (window.innerWidth !== measuredWidth || track.current?.offsetHeight !== measuredTrackHeight) return;
        // (Where the page itself ends at the wall, there is nothing to pull it back from.)
        if (progress.setTarget(self.progress) && !laid.ends) pullBack();
      },
    });
    trigger = st;
    if (laid.el || closes < 1) lay();
    progress.setTarget(st.progress);
    // The track is sized in viewport heights, so a resize (rotation, window
    // drag) would change what the current pixel offset means. Keep the
    // journey where it was instead.
    let kept = progress.target;
    const beforeRefresh = () => {
      kept = progress.target;
    };
    const afterRefresh = () => {
      const y = scrollAt(kept);
      filmGlide.stop();
      measuredWidth = window.innerWidth;
      measuredTrackHeight = track.current?.offsetHeight;
      if (laid.el || closes < 1) lay();
      // (Lenis measures the page on a debounce of its own, a little after the trigger's refresh:
      // measured now, or a longer page — a phone turned back upright — is scrolled no further than
      // the shorter one went, and the next touch reads the journey from there.)
      instance?.resize();
      if (instance) instance.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: 'auto' });
      progress.target = kept;
      // (On its way somewhere as the screen was turned: it goes on, in what was left of its time.)
      if (heading) scrollToProgress(heading.p, Math.max(0.4, heading.duration - (performance.now() - heading.from) / 1000), heading.opts);
    };
    ScrollTrigger.addEventListener('refreshInit', beforeRefresh);
    ScrollTrigger.addEventListener('refresh', afterRefresh);
    const phaseNow = useExperience.getState().phase;
    if (instance && phaseNow !== 'cinematic') instance.stop();
    return () => {
      ScrollTrigger.removeEventListener('refreshInit', beforeRefresh);
      ScrollTrigger.removeEventListener('refresh', afterRefresh);
      st.kill();
      trigger = null;
      filmGlide.stop();
      if (instance) {
        gsap.ticker.remove(tick);
        instance.destroy();
      }
      lenis = null;
      heading = null;
      ScrollTrigger.disable(false);
      resting = true;
    };
  }, [reducedMotion, asleep]);

  // Scrolling only drives the journey in cinematic mode.
  useEffect(() => {
    locked = phase !== 'cinematic' || overlay || teamsLock;
    lock();
  }, [phase, overlay, teamsLock, reducedMotion, asleep]);

  return (
    <div ref={room} className="scroll-room" aria-hidden="true">
      <div ref={track} className="scroll-track" style={{ ['--track' as string]: SCROLL_LENGTH_VH }} />
    </div>
  );
}
