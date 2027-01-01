/**
 * The site's own sounds, for whoever plays them: `want` has them made, `play` plays one once, and `round` turns one that goes round and round up and down.
 *
 * Nothing is fetched and nothing is anybody's recording: they are worked out, once a visit, in a thread of their own (./worker), and only when somebody
 * wants sound. So with the sound off none of this costs anything, and with it on no frame. One that isn't there yet when its moment comes isn't heard:
 * late would be worse than not at all.
 */
import { music } from '../music';
import { bring, forget as drop, has, once, setLayer } from '../sfx';
import type { Order, Score } from './make';
import { gainOf, type Sound, WHEN } from './mix';
import type { Made } from './order';

export { type Sound, WHEN };
export type { Score } from './make';

/** What each part of the site asks for as it comes near. */
export const SETS = {
  door: ['walk', 'surgeRed', 'surgeBlue', 'penRed', 'penBlue', 'takeRed', 'takeBlue'],
  journey: ['roomIn', 'roomOut', 'sheetUp', 'sheetDown'],
  crew: ['gather', 'note', 'ice', 'tap', 'into', 'outOf', 'deal', 'sand', 'drops', 'draw', 'back'],
} satisfies Record<string, Sound[]>;

/** What has been asked for; and what happens in it, for one that is made to a picture. */
const asked = new Map<Sound, Score | undefined>();
let worker: Worker | null = null;
let due = 0;
let closing = 0;

/** Nothing left to do: the thread is given back. */
function rest() {
  worker?.terminate();
  worker = null;
}
function take({ name, rate, l, r }: Made) {
  due--;
  if (!due) closing = window.setTimeout(rest, 4000);
  // (Let go of again before it was made.)
  if (!asked.has(name)) return;
  const buffer = new AudioBuffer({ length: l.length, numberOfChannels: r ? 2 : 1, sampleRate: rate });
  buffer.copyToChannel(l, 0);
  if (r) buffer.copyToChannel(r, 1);
  bring(name, buffer);
}

/** Without a thread to spare (an old browser, a strict one): here, one at a time, whenever there is nothing else to do. */
async function byHand(orders: Order[]) {
  const { make } = await import('./order');
  for (const order of orders) {
    await new Promise((go) => window.setTimeout(go, 60));
    take(make(order));
  }
}

/** Have these made. (`scores`: what happens when, for those that are made to a picture.) */
export function want(names: readonly Sound[], scores: Partial<Record<Sound, Score>> = {}) {
  const orders = [...new Set(names)].filter((n) => !asked.has(n)).map((name) => ({ name, score: scores[name] }));
  if (!orders.length) return;
  for (const { name, score } of orders) asked.set(name, score);
  due += orders.length;
  window.clearTimeout(closing);
  try {
    if (!worker) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Made>) => take(data);
      worker.onerror = () => {
        worker = null;
        void byHand([...asked].filter(([name]) => !has(name)).map(([name, score]) => ({ name, score })));
      };
    }
    worker.postMessage(orders);
  } catch {
    void byHand(orders);
  }
}
/** They won't be wanted again: what they took up is free. */
export function forget(names: readonly Sound[]) {
  for (const n of names) asked.delete(n);
  drop(names);
}

export interface How {
  /** Of its place in the mix: 1 as loud as that says. */
  level?: number;
  /** −1 left … 1 right. */
  pan?: number;
  /** How fast: 2 is twice as fast, and an octave up. */
  rate?: number;
  /** So long from now (s); and from so far into it (s). */
  delay?: number;
  from?: number;
}
/**
 * Once. Returns how it can be let go of (in so many seconds), if it is played at all. (What is played is heard a little later: out of a laptop at once, in
 * headphones without a wire after a sixth of a second. One that is made round a moment begins by so much further in, and has it when it is to be seen.)
 */
export function play(name: Sound, { level = 1, rate = 1, delay = 0, from = 0, pan }: How = {}) {
  const late = name in WHEN ? Math.min(0.3, music.context?.outputLatency || 0) : 0;
  return once(name, { level: level * gainOf(name), pan, rate, delay: Math.max(0, delay - late), from: from + Math.max(0, late - delay) * rate });
}
/**
 * Once, as soon as it can be: sound that has only just been switched on, or a page that has just been come back to, takes a moment before it can be heard.
 * What has been missed by then is left out, so it still fits what is to be seen; and later than `within` (s) it isn't worth it.
 */
export function playSoon(name: Sound, how: How = {}, within = 0.8) {
  const began = performance.now();
  let id = 0;
  let stop: ReturnType<typeof play> = null;
  const go = () => {
    const late = (performance.now() - began) / 1000;
    const { delay = 0, from = 0 } = how;
    if (late > within + delay) return;
    stop = play(name, { ...how, delay: Math.max(0, delay - late), from: from + Math.max(0, late - delay) });
    if (!stop) id = window.setTimeout(go, 30);
  };
  go();
  return (seconds?: number) => {
    window.clearTimeout(id);
    stop?.(seconds);
  };
}
/** Further from its picture than this (s), a piece that is played to one is begun again where that is. */
const OFF = 0.09;
/**
 * A piece as long as what it belongs to (a film, a room's installation), played from wherever that is, and told of that as often as one likes: skipped into,
 * begun again, or held up, what is heard is what is seen. (What is played is heard a little later: by so much it goes ahead.)
 */
export function inStep() {
  let on: { name: Sound; stop: (seconds?: number) => void; from: number } | null = null;
  return {
    /** The picture is at `at` (s). */
    to(name: Sound, at: number) {
      const ctx = music.context;
      if (!ctx) return;
      const ahead = at + (ctx.outputLatency || 0);
      if (on?.name === name && Math.abs(ctx.currentTime - on.from - ahead) < OFF) return;
      on?.stop(0.06);
      const stop = play(name, { from: ahead });
      on = stop && { name, stop, from: ctx.currentTime - ahead };
    },
    /** It has stopped where it is. */
    stop(seconds = 0.2) {
      on?.stop(seconds);
      on = null;
    },
    /** It is over: what is still sounding dies away by itself. */
    leave() {
      on = null;
    },
  };
}
/** How soon each of those that go round is as loud as it is told to be (s: a third of the way). The others go with a hand, and answer at once. */
const SOON: Partial<Record<Sound, number>> = { gather: 0.06, currentRed: 0.16, currentBlue: 0.16, waits: 0.9, calm: 1.6 };
/** Round and round, this loud from now on (0: silent, and before long it isn't even running). It may be asked every frame. */
export const round = (name: Sound, level: number, how: { pan?: number; rate?: number } = NONE, soon = SOON[name]) => setLayer(name, level * gainOf(name), how, soon);
const NONE = Object.freeze({});
/** A little higher or lower every time, as nothing in the world is ever twice the same. */
export const about = (by: number) => 1 + (Math.random() * 2 - 1) * by;
