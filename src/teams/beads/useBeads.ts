'use client';
/**
 * Cards that come apart under a cursor or a finger (./stage), for whoever lays them out (MemberHand, MemberCards): when that is made
 * ready, when it is shown, and when it isn't.
 *
 * It is prepared once a domain is open and the page has a moment to spare — the pictures of its cards one at a time, the GPU's part beside
 * the page — so that the first touch finds it there. Nothing of it runs while the cards are whole, and what it holds is given back a while
 * after the last domain is closed. With reduced motion, and where the browser draws on the CPU, there is none of it.
 */
import { useEffect, useRef, type RefObject } from 'react';
import type { QualityTier } from '@/config/quality';
import { useExperience } from '@/store/experience';
import type { Follower } from './matter';
import type { CardPicture } from './picture';
import { beadsQa } from './qa';
import type { BeadStage, CardStance, HandPlace, Matter } from './stage';

export interface Layout extends HandPlace {
  /** How many cards, and card `i` as a picture, `scale` of its points to a pixel (null: there is none to be had, so there are no beads). */
  n: number;
  picture: (i: number, paint: typeof import('./picture'), scale: number) => CardPicture | null;
  /** All the room they take, their beads in flight counted in (CSS px). */
  box: { x: number; y: number; w: number; h: number };
  /** How much larger than laid out a card is ever seen. */
  most: number;
}

/** What the cards are made of on a device, and how many of the screen's own points they are drawn with. */
const MATTER: Record<QualityTier, (Matter & { dpr: number }) | null> = {
  high: { pitch: 2.9, deep: 3, haze: true, dpr: 2 },
  medium: { pitch: 3.3, deep: 2, haze: false, dpr: 1.5 },
  phone: { pitch: 3.2, deep: 2, haze: false, dpr: 2.5 },
  low: null,
};

/** The most points their canvas has, however large the window: a 16-inch laptop's whole screen (as the journey's own: ExperienceCanvas). */
const MOST = 1728 * 1117 * 4;

/** When the page has a moment. */
const spare = () => new Promise<void>((go) => (window.requestIdleCallback ? window.requestIdleCallback(() => go(), { timeout: 500 }) : window.setTimeout(go, 80)));

/** (One for every hand there is: they are never open together.) */
let kept: BeadStage | null = null;
let letGo = 0;
const KEPT_FOR = 20000;
const forget = () => {
  kept?.dispose();
  kept = null;
};
/** A slow frame (ms); and how many of them, together with the beads, are seen before something is spared. */
const SLOW = 21;
const LOOKS = 40;
/** A machine that has shown it can't draw them so fine, and one that can't at all: from then on neither is asked to. */
let coarse = false;
let unable = false;

/** What stirs them: a cursor, or a finger, on the screen (px). */
export interface Stirrer {
  x: number;
  y: number;
  on: boolean;
  finger: boolean;
}

export function useBeads(host: RefObject<HTMLElement | null>, tone: string, open: boolean) {
  const me = useRef({ stage: null as BeadStage | null, layout: null as Layout | null, open: false, asked: 0, cursor: null as Follower | null, finger: false, sum: 0, seen: 0, usual: 16 }).current;
  const api = useRef({
    /** Have it ready for the cards as they are laid out now. */
    begin() {
      const { layout } = me;
      const ask = ++me.asked;
      const { reducedMotion, quality } = useExperience.getState();
      const matter = MATTER[quality];
      if (!layout || !me.open || reducedMotion || !matter || unable) return;
      const still = () => me.asked === ask && !!host.current;
      const ready = async () => {
        const [{ BeadStage }, painting] = await Promise.all([import('./stage'), import('./picture')]);
        if (!still()) return;
        window.clearTimeout(letGo);
        unable = true;
        const stage = (kept ??= new BeadStage());
        unable = false;
        stage.onLost = () => {
          api.current.end();
          kept = null;
        };
        host.current!.append(stage.canvas);
        const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : matter.dpr, Math.sqrt(MOST / (layout.box.w * layout.box.h)));
        stage.lay(layout.n, layout, layout.box, dpr, matter);
        // (No finer than it is ever seen.)
        const scale = Math.min(1100 / layout.u, layout.most * dpr);
        // (Not before the portraits are there: a card would come apart without its face.)
        await Promise.all([...host.current!.querySelectorAll('img')].map((img) => (img.complete ? null : img.decode().catch(() => undefined))));
        for (let i = 0; i < layout.n; i++) {
          await spare();
          if (!still()) return;
          const picture = layout.picture(i, painting, scale);
          if (!picture) return;
          stage.paint(i, picture, tone);
        }
        await stage.warm();
        if (!still()) return;
        me.stage = stage;
        beadsQa.ready = true;
      };
      // (Without it the cards are cards, and that is all.)
      void spare().then(() => (still() ? ready() : undefined)).catch(() => undefined);
    },
    /** They are laid out, and their names set. */
    lay(layout: Layout) {
      api.current.end();
      me.layout = layout;
      api.current.begin();
    },
    /** The page's own cards again: at once, or (`melts`) the beads gone into them. */
    end(melts = false) {
      me.asked++;
      me.layout = null;
      me.stage?.hide(melts);
      me.stage = null;
      beadsQa.ready = false;
      host.current?.removeAttribute('data-beads');
    },
    /** A frame: the cards standing so, and what stirs them on card `card` (−1: none). */
    frame(now: number, dt: number, stances: CardStance[], by: Stirrer, card: number) {
      if (!me.stage) return;
      // (From the one to the other it doesn't go: it is taken up afresh.)
      const on = by.on && card >= 0 && by.finger === me.finger;
      me.finger = by.finger;
      const c = (me.cursor ??= me.stage.cursor());
      c.follow(by.x, by.y, on, dt);
      const shows = me.stage.frame(now, dt, stances, on ? { x: c.x, y: c.y, vx: c.vx, vy: c.vy, card } : null);
      if (host.current && host.current.hasAttribute('data-beads') !== shows) host.current.toggleAttribute('data-beads', shows);
      // How long a frame takes with them, and without: is it they that hold it up?
      if (!shows) {
        me.usual += (dt * 1000 - me.usual) * 0.05;
        me.sum = me.seen = 0;
        return;
      }
      me.sum += dt * 1000;
      if (++me.seen < LOOKS) return;
      const took = me.sum / me.seen;
      me.sum = me.seen = 0;
      if (took > SLOW && took > 1.2 * me.usual && !me.stage.ease()) coarse = true;
    },
  });

  useEffect(() => {
    me.open = open;
    if (open) api.current.begin();
    // (Closing, it is only not begun any more: beads that are under way go home as their card goes back into the ring.)
    else me.asked++;
  }, [open, me]);
  useEffect(() => {
    const { end } = api.current;
    return () => {
      end();
      kept?.canvas.remove();
      window.clearTimeout(letGo);
      letGo = window.setTimeout(forget, KEPT_FOR);
    };
  }, []);
  return api.current;
}

/** The finger on the screen, while there is one (and only one). */
export function useFinger(open: boolean) {
  const finger = useRef<Stirrer>({ x: 0, y: 0, on: false, finger: true });
  useEffect(() => {
    if (!open) return;
    const f = finger.current;
    const at = (e: TouchEvent) => {
      f.on = e.touches.length === 1;
      if (!f.on) return;
      f.x = e.touches[0].clientX;
      f.y = e.touches[0].clientY;
    };
    const kinds = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
    kinds.forEach((k) => window.addEventListener(k, at, { passive: true }));
    return () => {
      kinds.forEach((k) => window.removeEventListener(k, at));
      f.on = false;
    };
  }, [open]);
  return finger.current;
}
