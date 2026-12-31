/**
 * The workshop the site's sounds are made in (./door, ./crew, ./site): noise, filters that move, things that are struck and ring, and a room to put them in.
 *
 * Plain numbers in, plain numbers out: nothing here knows of a browser. It runs in a worker (./worker), so making a sound never costs the page
 * a frame, and under node, where every sound is looked at (docs/SOUND.md).
 */

/** Two ears' worth of sound: so many moments a second. */
export interface Take {
  rate: number;
  l: Float32Array<ArrayBuffer>;
  r: Float32Array<ArrayBuffer>;
}
export const TAU = Math.PI * 2;
export const RATE = 44100;
/** For what has no high notes: half the work, and half the room. */
export const DARK = 22050;

export const take = (seconds: number, rate = RATE): Take => {
  const n = Math.max(1, Math.round(seconds * rate));
  return { rate, l: new Float32Array(n), r: new Float32Array(n) };
};

// ─── chance, and shapes ──────────────────────────────────────────────────────

/** Chance that is the same every time: the same sound for everybody. */
export function dice(seed: number) {
  let a = seed | 0;
  const roll = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(roll, {
    between: (lo: number, hi: number) => lo + (hi - lo) * roll(),
    /** As likely an octave down as an octave up. */
    pitch: (lo: number, hi: number) => lo * (hi / lo) ** roll(),
    /** Mostly small, now and then large (1). */
    size: (small: number) => small ** (1 - roll() ** 2),
    pick: <T>(all: readonly T[]) => all[Math.floor(roll() * all.length)],
  });
}
export type Dice = ReturnType<typeof dice>;

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** From one pitch to another as an ear hears it: evenly. */
export const glide = (from: number, to: number, k: number) => from * (to / from) ** clamp(k);
/** It comes up to its height at `at`, the steeper the larger `hard`, and dies away from there: to a third in `falls`. */
export const swell = (t: number, at: number, hard: number, falls: number) => (t < 0 ? 0 : t < at ? (t / at) ** hard : Math.exp(-(t - at) / falls));
/** Struck: there within `sets`, and a third of it left after `falls`. */
export const struck = (t: number, sets: number, falls: number) => (t < 0 ? 0 : Math.min(1, t / sets) * Math.exp(-t / falls));
/** Through some points of time and height, in straight lines. */
export const through =
  (...points: [number, number][]) =>
  (t: number) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) if (t < points[i][0]) return mix(points[i - 1][1], points[i][1], (t - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
    return points[points.length - 1][1];
  };
export const db = (d: number) => 10 ** (d / 20);

// ─── noise, through a filter that moves ──────────────────────────────────────

type Shape = number | ((t: number) => number);
const shape = (s: Shape) => (typeof s === 'number' ? () => s : s);
/** How often what moves is asked where it is (moments). */
const LOOK = 32;

export interface Breath {
  /** When it begins and how long it is (s). */
  at?: number;
  long: number;
  /** What is let through, and round which pitch (Hz), and how narrow. */
  as: 'low' | 'band' | 'high';
  hz: Shape;
  q?: Shape;
  loud: Shape;
  /** Where it is: −1 left … 1 right. */
  pan?: Shape;
  /** How little the two ears have to do with each other: 0 one and the same … 1 nothing. */
  wide?: number;
  /** Softer towards the high notes, as most of the world is. */
  brown?: boolean;
  /** A second filter of the same kind after the first: steeper. */
  steep?: boolean;
  roll: Dice;
}
/** Air, sand, cloth, sparks: noise, given a shape. (`t` in every shape: seconds from where this one begins.) */
export function breath(out: Take, b: Breath) {
  const { rate, l, r } = out;
  const from = Math.round((b.at ?? 0) * rate);
  const n = Math.round(b.long * rate);
  const [hz, q, loud, pan] = [shape(b.hz), shape(b.q ?? 0.7), shape(b.loud), shape(b.pan ?? 0)];
  const wide = b.wide ?? 0;
  // (A state-variable filter, one an ear, and the steeper one's second: it may be moved as fast as one likes.)
  const s = new Float64Array(8);
  let [g, k, a1, a2, a3, gl, gr, last1, last2] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  let [toL, toR, was] = [0, 0, -1];
  for (let i = 0; i < n; i++) {
    if (i % LOOK === 0) {
      const t = i / rate;
      g = Math.tan(Math.PI * Math.min(0.49, hz(t) / rate));
      k = 1 / Math.max(0.05, q(t));
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
      const p = (clamp(pan(t), -1, 1) + 1) * (Math.PI / 4);
      const v = loud(t);
      toL = v * Math.cos(p) * Math.SQRT2;
      toR = v * Math.sin(p) * Math.SQRT2;
      if (was < 0) [gl, gr, was] = [toL, toR, 1];
    }
    gl += (toL - gl) * 0.06;
    gr += (toR - gr) * 0.06;
    let x = b.roll() * 2 - 1;
    let y = wide ? x * (1 - wide) + (b.roll() * 2 - 1) * wide : x;
    if (b.brown) {
      last1 = (last1 + 0.04 * x) / 1.04;
      last2 = (last2 + 0.04 * y) / 1.04;
      x = last1 * 5;
      y = last2 * 5;
    }
    for (let ear = 0; ear < 2; ear++) {
      let v = ear ? y : x;
      for (let stage = 0; stage < (b.steep ? 2 : 1); stage++) {
        const j = ear * 4 + stage * 2;
        const v3 = v - s[j + 1];
        const v1 = a1 * s[j] + a2 * v3;
        const v2 = s[j + 1] + a2 * s[j] + a3 * v3;
        s[j] = 2 * v1 - s[j];
        s[j + 1] = 2 * v2 - s[j + 1];
        v = b.as === 'low' ? v2 : b.as === 'band' ? v1 * k : v - k * v1 - v2;
      }
      const at = from + i;
      if (at < 0 || at >= l.length) continue;
      if (ear) r[at] += v * gr;
      else l[at] += v * gl;
    }
  }
  return out;
}

// ─── things that ring ────────────────────────────────────────────────────────

/** Something struck: at `at` (s), a note (Hz) this loud that is down to a third after `falls` (s). `sets`: how soon it is there; `bends`: how far its pitch falls as it dies (of it). */
export function ring(out: Take, at: number, hz: number, loud: number, falls: number, { pan = 0, turn = 0, sets = 0.0006, bends = 0 } = {}) {
  const { rate, l, r } = out;
  const from = Math.round(at * rate);
  const n = Math.min(l.length - from, Math.round(falls * 7 * rate));
  const p = (clamp(pan, -1, 1) + 1) * (Math.PI / 4);
  const [toL, toR] = [loud * Math.cos(p) * Math.SQRT2, loud * Math.sin(p) * Math.SQRT2];
  const dies = Math.exp(-1 / (falls * rate));
  const rises = Math.max(1, sets * rate);
  if (bends) {
    let angle = turn;
    let v = 1;
    for (let i = 0; i < n; i++) {
      angle += (TAU * hz * (1 - bends * (1 - v))) / rate;
      v *= dies;
      const x = Math.sin(angle) * v * Math.min(1, i / rises);
      if (from + i < 0) continue;
      l[from + i] += x * toL;
      r[from + i] += x * toR;
    }
    return out;
  }
  // (Each moment of a dying wave follows from the two before it: far quicker than asking for the wave itself.)
  const w = (TAU * hz) / rate;
  const a = 2 * Math.cos(w) * dies;
  const b = -dies * dies;
  let last = Math.sin(turn - w) / dies;
  let now = Math.sin(turn);
  for (let i = 0; i < n; i++) {
    const x = i < rises ? (now * i) / rises : now;
    if (from + i >= 0) {
      l[from + i] += x * toL;
      r[from + i] += x * toR;
    }
    const then = a * now + b * last;
    last = now;
    now = then;
  }
  return out;
}

/** A held note, or many a little apart: how loud it is and where its pitch goes over its time. */
export function tone(out: Take, at: number, long: number, hz: Shape, loud: Shape, { pan = 0 as Shape, turn = 0, soft = 0 } = {}) {
  const { rate, l, r } = out;
  const from = Math.round(at * rate);
  const n = Math.min(l.length - from, Math.round(long * rate));
  const [f, v, p] = [shape(hz), shape(loud), shape(pan)];
  // (It doesn't stop short: that would click.)
  const off = 0.06 * rate;
  let [angle, step, gl, gr, toL, toR] = [turn, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (i % LOOK === 0) {
      const t = i / rate;
      const a = (clamp(p(t), -1, 1) + 1) * (Math.PI / 4);
      const g = v(t) * Math.min(1, Math.max(0, n - i - LOOK) / off);
      step = (TAU * f(t)) / rate;
      toL = g * Math.cos(a) * Math.SQRT2;
      toR = g * Math.sin(a) * Math.SQRT2;
    }
    gl += (toL - gl) * 0.03;
    gr += (toR - gr) * 0.03;
    angle += step;
    let x = Math.sin(angle);
    // (A little of the notes above it.)
    if (soft) x += soft * (0.5 * Math.sin(2 * angle) + 0.28 * Math.sin(3 * angle));
    if (from + i < 0) continue;
    l[from + i] += x * gl;
    r[from + i] += x * gr;
  }
  return out;
}

// ─── a room ──────────────────────────────────────────────────────────────────

export interface Room {
  /** How long a clap hangs in it: until it is a thousandth (s). */
  long: number;
  /** From where on its walls swallow the high notes (Hz). */
  dull: number;
  /** How far its walls are: 1 a hall, 0.3 a small room. */
  size?: number;
  /** How soon the first of it comes back (s). */
  after?: number;
  /** How much of it there is, and how much of the sound itself. */
  wet: number;
  dry?: number;
}
/** Eight ways through the room, none in step with another. */
const WAYS = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0689, 0.0797];
/** The sound in a room: what comes back from its walls, again and again, each time a little duller. (`out` has to be long enough for it to die away in.) */
export function room(out: Take, { long, dull, size = 1, after = 0.012, wet, dry = 1 }: Room) {
  const { rate, l, r } = out;
  const n = l.length;
  const lines = WAYS.map((s) => new Float32Array(Math.max(8, Math.round(s * size * rate))));
  const keeps = lines.map((d) => 10 ** ((-3 * d.length) / rate / long));
  const at = new Int32Array(8);
  const low = new Float64Array(8);
  const swallow = 1 - Math.exp((-TAU * dull) / rate);
  const pre = Math.round(after * rate);
  const [inL, inR] = [Float32Array.from(l), Float32Array.from(r)];
  const y = new Float64Array(8);
  let [hpL, hpR] = [0, 0];
  for (let i = 0; i < n; i++) {
    const j = i - pre;
    const [xl, xr] = j >= 0 ? [inL[j], inR[j]] : [0, 0];
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const d = lines[k];
      low[k] += (d[at[k]] - low[k]) * swallow;
      y[k] = low[k] * keeps[k];
      sum += y[k];
    }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) {
      const d = lines[k];
      d[at[k]] = y[k] - sum + (k % 2 ? xr : xl) * 0.5;
      if (++at[k] === d.length) at[k] = 0;
    }
    const wl = y[0] - y[2] + y[4] - y[6];
    const wr = y[1] - y[3] + y[5] - y[7];
    // (No boom: what is under a hundred hertz stays out of it.)
    hpL += (wl - hpL) * 0.012;
    hpR += (wr - hpR) * 0.012;
    l[i] = inL[i] * dry + (wl - hpL) * wet;
    r[i] = inR[i] * dry + (wr - hpR) * wet;
  }
  return out;
}

// ─── the last touches ────────────────────────────────────────────────────────

/** Added to another, from `at` (s) on, this loud. */
export function add(to: Take, from: Take, at = 0, loud = 1) {
  const o = Math.round(at * to.rate);
  for (let i = Math.max(0, -o); i < from.l.length && i + o < to.l.length; i++) {
    to.l[i + o] += from.l[i] * loud;
    to.r[i + o] += from.r[i] * loud;
  }
  return to;
}
/** Every moment through a function of its height. */
export function each(out: Take, f: (x: number, t: number) => number) {
  for (const d of [out.l, out.r]) for (let i = 0; i < d.length; i++) d[i] = f(d[i], i / out.rate);
  return out;
}
/** As a tape would: what is too loud is bent, not cut. */
export const warm = (out: Take, drive: number) => each(out, (x) => Math.tanh(x * drive) / Math.tanh(drive));
/** Duller, or without its lowest notes. */
export function filter(out: Take, as: 'low' | 'high', hz: Shape) {
  const f = shape(hz);
  for (const d of [out.l, out.r]) {
    let [a, b, k] = [0, 0, 0];
    for (let i = 0; i < d.length; i++) {
      if (i % LOOK === 0) k = 1 - Math.exp((-TAU * f(i / out.rate)) / out.rate);
      a += (d[i] - a) * k;
      b += (a - b) * k;
      d[i] = as === 'low' ? b : d[i] - a;
    }
  }
  return out;
}
/** One filter of the kind the measure of loudness is made of. */
function weigh(x: Float32Array, b: number[], a: number[]) {
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    [x2, x1, y2, y1] = [x1, x[i], y1, v];
    x[i] = v;
  }
}
/** How loud it is to an ear, in its loudest tenth of a second (LUFS: ITU-R BS.1770, but for the tenth). */
export function loudness(out: Take) {
  const { rate } = out;
  let k = Math.tan((Math.PI * 1681.974) / rate);
  const [q, vh, vb] = [0.7071752, 1.5848932, 1.2587209];
  let a0 = 1 + k / q + k * k;
  const shelf = [[(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0], [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]];
  k = Math.tan((Math.PI * 38.13547) / rate);
  a0 = 1 + k / 0.5003270 + k * k;
  const cut = [[1, -2, 1], [(2 * (k * k - 1)) / a0, (1 - k / 0.5003270 + k * k) / a0]];
  const w = Math.round(rate / 10);
  const sum = new Float64Array(out.l.length);
  for (const d of [out.l, out.r]) {
    const x = Float32Array.from(d);
    weigh(x, shelf[0], shelf[1]);
    weigh(x, cut[0], cut[1]);
    for (let i = 0; i < x.length; i++) sum[i] += x[i] * x[i];
  }
  let [s, most] = [0, 0];
  for (let i = 0; i < sum.length; i++) {
    s += sum[i] - (i >= w ? sum[i - w] : 0);
    most = Math.max(most, s);
  }
  return -0.691 + 10 * Math.log10(most / w + 1e-15);
}
export const peakOf = (out: Take) => {
  let p = 0;
  for (const d of [out.l, out.r]) for (const x of d) p = Math.max(p, Math.abs(x));
  return p;
};
/** Its loudest moment is this loud (dB under the loudest there is), and it begins and ends in nothing. */
export function finish(out: Take, peak: number, { comes = 0.001, goes = 0.02 } = {}) {
  const k = db(peak) / (peakOf(out) || 1);
  const n = out.l.length;
  const [a, b] = [Math.max(1, comes * out.rate), Math.max(1, goes * out.rate)];
  for (const d of [out.l, out.r]) for (let i = 0; i < n; i++) d[i] *= k * Math.min(1, i / a, (n - 1 - i) / b);
  return out;
}
/** Round and round without a seam: its first `seam` seconds are laid over its last, and it is that much shorter. */
export function loop(out: Take, seam: number): Take {
  const s = Math.round(seam * out.rate);
  const n = out.l.length - s;
  const turn = (d: Float32Array) => {
    const o = d.slice(0, n) as Float32Array<ArrayBuffer>;
    for (let i = 0; i < s; i++) {
      const k = (i / s) * (Math.PI / 2);
      o[i] = d[i] * Math.sin(k) + d[n + i] * Math.cos(k);
    }
    return o;
  };
  return { rate: out.rate, l: turn(out.l), r: turn(out.r) };
}
