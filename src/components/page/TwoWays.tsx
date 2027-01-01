'use client';
/**
 * The chapter's home and the end of the 3D journey lie next to each other, and what is between them goes by itself (lib/crossing; the journey's side of
 * it is components/experience/passage):
 *
 *   come to from there   the quiet dissolve (components/mosaic) stands over the page in its very first picture, as the journey has left it,
 *                        and opens on the page once that is there (data-arriving; lib/visits: COME_UP)
 *   up past the top      the page goes down a little with the hand, and over it is said where that leads. A little further, and it goes by itself: the mosaic
 *                        closes over the page, and then there is the journey, as it was left or opened at its end (data-leaving). Let go of
 *                        before that, the page goes back up
 *
 * While it goes, nothing a hand does counts, nor does what is left of the scroll that has set it going.
 *
 * Nothing of the journey is loaded before the page has gone.
 */
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Mosaic } from '@/components/mosaic/Mosaic';
import { mosaic } from '@/components/mosaic/wall';
import { goTo, tells } from '@/lib/places';
import { PAUSE, Push, wheeled } from '@/lib/push';
import { askForTheEnd, THE_END, wasSent } from '@/lib/visits';
import { HOME } from './pages';

const JOURNEY = '/journey';
/** So far down (px) it goes over, for whoever has come from there; and so much of the screen, by a wheel or a finger, for one who hasn't, and may not mean it. */
const LITTLE = 90;
const MUCH = { wheel: 0.6, finger: 0.3 };
/** Only a push that is meant for this pulls it down: not the last of those that have brought the page to its top (ms). */
const RESTED = 250;
/** How closely the page follows (a second): a trackpad; a wheel, whose notches are to be smoothed; and a finger. */
const FOLLOW = { pad: 26, notch: 14, finger: 70 };
/** A notch: so far at once (px), after so long (ms). */
const NOTCH = { far: 40, after: 35 };
/** Left alone for this long, it goes back up (ms). */
const ALONE = 900;
/** A finger's flick would carry it on for this long (s). */
const CARRY = 0.2;
/** A press of the arrow is this far (px); of a key that is worth a screen, so much of the screen. */
const STEP = 90;
const LEAP = 0.34;
/** A finger that has moved less than this hasn't said yet which way it is going (px). */
const UNSAID = 4;
/** For so long it is waited for, by whoever has opened the page itself and never been in the journey (ms); without it, it is the dark alone. */
const PATIENCE = 1500;
/** With no journey to show for it after this long (ms) — no connection — the page is there again. */
const NO_JOURNEY = 12000;

/** What lies open over the page. (A browser that has no popovers doesn't know them by name either.) */
const OPEN = () => (CSS.supports('selector(:popover-open)') ? ':popover-open, dialog[open]' : 'dialog[open]');

const within = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const smooth = (a: number, b: number, x: number) => {
  const t = within((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** From `a`, leaving it at `v`, to rest at `b`, in one time of its own (0 … 1). */
const settle = (a: number, v: number, b: number, t: number) => {
  const d = b - a;
  const t3 = t * t * t;
  return a + v * t + t3 * (10 * d - 6 * v) + t3 * t * (8 * v - 15 * d) + t3 * t * t * (6 * d - 3 * v);
};
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stop = (e: Event) => void (e.cancelable && e.preventDefault());

export function TwoWays() {
  const here = usePathname().replace(/(.)\/$/, '$1') === HOME;
  return here ? <Between /> : null;
}

/** This is where the document was opened (and not come to from one of the other pages). */
let opened = true;

function Between() {
  const says = useRef<HTMLParagraphElement>(null);
  const [fingers, setFingers] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const { dataset } = root;
    const caption = says.current;
    const parts = [...document.querySelectorAll<HTMLElement>('.page > .site-bar, .page > main')];
    if (!caption || parts.length < 2) return;
    /** How long the tab's history was as this page came straight from the journey: nowhere else since, and that is the one before it. */
    let straight = dataset.from && opened ? window.history.length : -1;
    opened = false;
    const open = OPEN();
    const push = new Push();

    /** It has gone over into the journey. */
    let gone = false;
    /** The journey is still giving way to it. */
    const arriving = () => dataset.arriving === 'end' || dataset.held !== undefined;
    /** …and what is left of the scroll that has brought it here still comes. */
    let rest = arriving();
    if (rest) push.ends(performance.now());
    /** When it was last come to (what was on its way to it before that is over), and got to its top. */
    let came = 0;
    let topAt = -1e9;
    let timer = 0;

    const atTop = () => window.scrollY <= 0.5;
    /** Nothing is open over it, and nobody is looking closer. */
    const free = () => !document.querySelector(open) && (window.visualViewport?.scale ?? 1) < 1.02;
    const needs = () => (dataset.from ? LITTLE : MUCH[by === 'finger' ? 'finger' : 'wheel'] * window.innerHeight);

    // ── the page, pulled down ──
    /** How far it is down (px), how fast it goes (px a second), and where the hand has it. */
    let y = 0;
    let v = 0;
    let to = 0;
    let by: keyof typeof FOLLOW = 'pad';
    let moved = 0;
    /** By itself, from there to there. */
    let glide: { from: number; v: number; to: number; since: number; long: number } | null = null;
    let last = 0;
    let raf = 0;
    const down = () => y > 0 || to > 0;

    const show = () => {
      const pulled = y > 0.05 && !calm();
      root.toggleAttribute('data-pulled', down());
      caption.style.transform = `translate3d(0, ${(y / 2).toFixed(1)}px, 0) translateY(-50%)`;
      caption.style.opacity = pulled ? smooth(26, 72, y).toFixed(3) : '0';
      for (const part of parts) {
        part.style.transform = pulled ? `translate3d(0, ${y.toFixed(2)}px, 0)` : '';
        part.style.willChange = pulled ? 'transform' : '';
      }
    };
    /** By itself to `end`, from as fast as it is going, and to rest there. */
    const glideTo = (end: number, now: number, long: number) => {
      // (Not so fast that it would have to come back; nor the other way first.)
      const most = (2 * (end - y)) / long;
      glide = { from: y, v: within(v, Math.min(0, most), Math.max(0, most)), to: end, since: now, long };
      to = end;
    };
    const step = (now: number) => {
      const dt = within((now - last) / 1000, 0.001, 0.05);
      const was = y;
      last = now;
      if (glide) {
        const t = Math.min(1, (now - glide.since) / 1000 / glide.long);
        y = settle(glide.from, glide.v * glide.long, glide.to, Math.max(0, t));
        if (t >= 1) {
          y = glide.to;
          glide = null;
          if (gone) return void (raf = 0);
        }
      } else {
        y += (to - y) * (1 - Math.exp(-dt * FOLLOW[by]));
        if (Math.abs(to - y) < 0.3) y = to;
      }
      v += ((y - was) / dt - v) * Math.min(1, dt * 30);
      if (!glide && !touch && !gone && y > 0 && now - moved > ALONE) glideTo(0, now, 0.55);
      if (y <= 0 && to <= 0) {
        y = v = to = raf = 0;
        return show();
      }
      show();
      raf = requestAnimationFrame(step);
    };
    const run = () => {
      if (raf || gone) return;
      last = performance.now();
      raf = requestAnimationFrame(step);
    };
    /** The hand has it, where it is, and moves it: `far` px further down, or up. */
    const take = (now: number) => {
      if (glide || !raf) to = y;
      glide = null;
      moved = now;
    };
    const move = (far: number, now: number) => {
      // (Had ready: whoever comes from the journey has it from there.)
      void mosaic.want(true);
      take(now);
      to = within(to + far, 0, needs());
      if (to >= needs()) leave();
      run();
    };

    // ── into the journey ──
    const leave = () => {
      if (gone) return;
      gone = true;
      touch = null;
      dataset.leaving = '';
      // Hold the actual pulled position while it is covered; don't add a second, scripted drift.
      cancelAnimationFrame(raf);
      to = y;
      v = raf = 0;
      glide = null;
      show();
      window.clearTimeout(timer);
      void close();
    };
    const close = async () => {
      if (!mosaic.ready) await Promise.race([mosaic.want(true), new Promise((late) => window.setTimeout(late, PATIENCE))]);
      if (!gone) return;
      askForTheEnd(Date.now());
      if (mosaic.ready) {
        await mosaic.close('down');
      } else {
        dataset.leaving = 'dark';
        await new Promise((dark) => window.setTimeout(dark, 420));
      }
      if (gone) requestAnimationFrame(() => requestAnimationFrame(go));
    };
    /** Over: the journey as it was left, if this tab has it; or opened at its end. */
    const go = () => {
      if (!gone) return;
      timer = window.setTimeout(stay, NO_JOURNEY);
      if (!tells() && straight === window.history.length) window.history.back();
      else goTo(JOURNEY, 'before', `${JOURNEY}#${THE_END}`);
    };
    /** There is no journey to be had: here, as before. */
    const stay = () => {
      gone = false;
      delete dataset.leaving;
      void mosaic.open('up');
      glideTo(0, performance.now(), 0.8);
      run();
    };

    // ── out of it ──
    /** (This page, kept by the browser as it was left, and come back to: with all of that standing over it.) */
    const shown = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      straight = -1;
      const sent = wasSent();
      if (!sent && !gone) return;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      came = performance.now();
      push.ends(came);
      rest = true;
      gone = false;
      touch = glide = null;
      y = v = to = raf = 0;
      show();
      window.scrollTo(0, 0);
      attend();
      // (Not before its clock goes again: what begins now would have begun when it was left, and be over.)
      raf = requestAnimationFrame(() => {
        raf = 0;
        delete dataset.leaving;
        // (Come to from the middle of the journey there is the dark between them, and no mosaic.)
        if (sent?.where === 'journey') mosaic.away();
        window.comeUp?.(sent?.where ?? 'end', sent?.began ?? 0);
      });
    };

    // ── by a wheel, a trackpad ──
    /** Whether this push of it is for this. */
    let ours = false;
    const wheel = (e: WheelEvent) => {
      // (A page the browser had kept is told, as it wakes, of what was still on its way to it as it was left: that is over.)
      if (gone || e.timeStamp < came) return stop(e);
      const dy = wheeled(e);
      if (!dy) return;
      const since = e.timeStamp - push.at;
      const another = push.another(e.timeStamp, Math.abs(dy), atTop());
      if (another) {
        rest = false;
        ours = dy < 0 && atTop() && free() && e.timeStamp - topAt > RESTED && (since <= PAUSE || since > RESTED);
      }
      if (arriving() || rest) return stop(e);
      if (!down() && !ours) return;
      stop(e);
      if (!down() && dy > 0) return;
      by = Math.abs(dy) > NOTCH.far && since > NOTCH.after ? 'notch' : 'pad';
      setFingers(false);
      move(-dy, performance.now());
    };

    // ── by a finger ──
    let touch: { x: number; y: number; from: number; ours: boolean } | null = null;
    const lay = (e: TouchEvent) => {
      const [t] = e.touches;
      touch = null;
      if (gone || arriving() || e.touches.length !== 1 || !(down() || (atTop() && free()))) return;
      // (Laid on it as it goes, it stops it.)
      if (down()) {
        take(performance.now());
        run();
      }
      touch = { x: t.clientX, y: t.clientY, from: to, ours: false };
    };
    const drag = (e: TouchEvent) => {
      if (gone || arriving()) return stop(e);
      if (!touch) return;
      const [t] = e.touches;
      const dy = t.clientY - touch.y;
      const dx = Math.abs(t.clientX - touch.x);
      if (!touch.ours) {
        if (Math.max(Math.abs(dy), dx) < UNSAID && e.touches.length === 1) return;
        // (Across, or on down the page: the browser's.)
        if (!down() && (dx > Math.abs(dy) || e.touches.length > 1 || dy <= 0)) return void (touch = null);
        touch.ours = true;
        // (From where it was laid, not from where it had said so: it doesn't start with a leap.)
        touch.y += Math.sign(dy) * UNSAID;
      }
      stop(e);
      by = 'finger';
      setFingers(true);
      const want = touch.from + (t.clientY - touch.y);
      move(want - to, performance.now());
      // (On up past its place: the page itself.)
      if (want < 0) window.scrollTo(0, -want);
    };
    const lift = () => {
      if (!touch) return;
      touch = null;
      if (gone || !down()) return;
      if (y + v * CARRY > needs()) return leave();
      glideTo(0, performance.now(), 0.5);
      run();
    };

    // ── by the keys ──
    const key = (e: KeyboardEvent) => {
      const where = e.target as HTMLElement;
      const up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
      if (!(up || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (gone || arriving()) return stop(e);
      if (!up || !atTop() || e.repeat || performance.now() - topAt < RESTED || !free() || (e.key === ' ' && where.closest('a, button')) || where.closest('input, textarea, select, [contenteditable]')) return;
      stop(e);
      by = 'notch';
      setFingers(false);
      move(e.key === 'ArrowUp' ? STEP : LEAP * window.innerHeight, performance.now());
    };

    /** The hand is only listened to here: further down, the browser scrolls the page without having to ask. */
    let attending = false;
    let wasTop = atTop();
    const attend = () => {
      const top = atTop();
      // (Got to by a scroll: what comes next is the rest of that.)
      if (top && !wasTop) {
        topAt = performance.now();
        push.ends(topAt);
        ours = false;
      }
      wasTop = top;
      const here = top || down();
      if (here === attending) return;
      attending = here;
      const [does, what] = here ? [window.addEventListener, { passive: false }] : [window.removeEventListener, undefined];
      does('wheel', wheel as EventListener, what);
      does('touchmove', drag as EventListener, what);
    };

    window.addEventListener('scroll', attend, { passive: true });
    window.addEventListener('touchstart', lay, { passive: true });
    window.addEventListener('touchend', lift);
    window.addEventListener('touchcancel', lift);
    window.addEventListener('keydown', key);
    window.addEventListener('pageshow', shown);
    attend();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('scroll', attend);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchmove', drag);
      window.removeEventListener('touchstart', lay);
      window.removeEventListener('touchend', lift);
      window.removeEventListener('touchcancel', lift);
      window.removeEventListener('keydown', key);
      window.removeEventListener('pageshow', shown);
      for (const mark of ['arriving', 'held', 'leaving', 'pulled']) delete dataset[mark];
      for (const part of parts) for (const p of ['transform', 'will-change']) part.style.removeProperty(p);
    };
  }, []);

  return (
    <>
      <div className="two-ways" aria-hidden="true">
        <Mosaic />
        <div className="two-ways-foot" />
      </div>
      <p className="two-ways-says" ref={says} aria-hidden="true">
        {fingers ? 'Keep pulling for the 3D journey' : 'Keep scrolling up for the 3D journey'}
      </p>
    </>
  );
}
