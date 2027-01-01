/**
 * Ice that gives under a hand: a few seconds of it, to be played round and round and only turned up and down (teams/ice/sound).
 *
 *   ticks    its thin edges: very short and high, dozens a second, a few of them much louder than the rest
 *   snaps    small pieces letting go: a few thousandths of a second of a note in the middle. A block rings at the same few notes wherever it
 *            is struck, and that is what makes it one block; some ring on a little
 *   the ice  itself: a low shifting underneath, and the breath of all that is too small to be heard apart
 */
import { dice, RATE, TAU, type Take } from './dsp';

/** How long it is before it comes round (s). */
const SECONDS = 4;
/** What the block rings at (Hz). */
const NOTES = [388, 446, 612, 688, 795, 902, 1034, 1168, 1287, 1455, 1702, 1986, 2270];

/** Noise with little below `from` and above `to` (Hz), added to `out` this loud, swelling and sinking a little; it joins up with itself at its end. */
function breathe(out: Float32Array, rate: number, from: number, to: number, loud: (round: number) => number, roll: () => number) {
  const n = out.length;
  const white = new Float32Array(n);
  for (let i = 0; i < n; i++) white[i] = roll() * 2 - 1;
  const down = 1 - Math.exp((-TAU * to) / rate);
  const up = 1 - Math.exp((-TAU * from) / rate);
  let [a, b, c, d, e, level] = [0, 0, 0, 0, 0, 0];
  // (It begins a little before the beginning, at the end: so it starts as it stops.)
  for (let i = -Math.min(n, Math.round(rate / 8)); i < n; i++) {
    a += (white[i < 0 ? i + n : i] - a) * down;
    b += (a - b) * down;
    c += (b - c) * up;
    d += (b - c - d) * up;
    e += (b - c - d - e) * up;
    if (i < 0) continue;
    if (i % 64 === 0) level = loud(i / n);
    out[i] += (b - c - d - e) * level;
  }
}

export function ice(): Take {
  const rate = RATE;
  const n = Math.round(SECONDS * rate);
  const out = new Float32Array(n);
  const roll = dice(1947);
  const { between, size } = roll;

  const [p, q] = [between(0, 6), between(0, 6)];
  const shifting = (k: number) => 1 + 0.34 * Math.sin(6 * Math.PI * k + p) + 0.26 * Math.sin(14 * Math.PI * k + q);
  breathe(out, rate, 62, 170, (k) => 1.05 * shifting(k), roll);
  breathe(out, rate, 330, 1500, (k) => 0.2 * shifting(k), roll);
  breathe(out, rate, 1500, 9000, () => 0.026, roll);

  /** So many a second, wherever chance has them, each put there by `one`. */
  const scatter = (many: number, one: (from: number) => void) => {
    for (let at = 0; at < n; at += (-Math.log(1 - roll()) * rate) / many) one(Math.floor(at));
  };
  /** A note that is struck and dies away: how loud, how many of its waves a moment (as an angle), after how many moments it is down to a third, and how it begins. */
  const strike = (from: number, loud: number, note: number, fades: number, turn: number) => {
    const dies = Math.exp(-1 / fades);
    const sets = 0.0002 * rate;
    // (Each moment of a dying wave follows from the two before it: far quicker than asking for the wave itself.)
    const a = 2 * Math.cos(note) * dies;
    const b = -dies * dies;
    let last = (loud * Math.sin(turn - note)) / dies;
    let now = loud * Math.sin(turn);
    for (let k = 0; k < fades * 5; k++) {
      const i = from + k;
      out[i < n ? i : i - n] += k < sets ? (now * k) / sets : now;
      const then = a * now + b * last;
      last = now;
      now = then;
    }
  };
  // Ticks.
  scatter(210, (from) => {
    const loud = 2 * size(0.055);
    const fades = between(0.00016, 0.0006) * rate;
    const dies = Math.exp(-1 / fades);
    let [a, b, c, now] = [0, 0, 0, loud];
    for (let k = 0; k < fades * 5; k++) {
      const w = roll() * 2 - 1;
      a += (w - a) * 0.66;
      b += (a - b) * 0.24;
      c += (a - b - c) * 0.6;
      now *= dies;
      out[from + k < n ? from + k : from + k - n] += c * now;
    }
  });
  // Snaps.
  scatter(150, (from) => {
    const loud = 0.46 * size(0.12);
    const note = (TAU * NOTES[Math.floor(roll() * NOTES.length)] * between(0.985, 1.015)) / rate;
    const rings = roll() < 0.3;
    strike(from, loud * (rings ? 0.34 : 1), note, (rings ? between(0.01, 0.026) : between(0.0006, 0.0022)) * rate, between(0, TAU));
  });
  // And the block, now and then.
  scatter(2, (from) => strike(from, 0.06 * size(0.35), (TAU * between(80, 170)) / rate, between(0.008, 0.02) * rate, 0));

  let sum = 0;
  for (let i = 0; i < n; i++) sum += out[i] * out[i];
  const level = 0.05 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) out[i] *= level;
  // (One and the same for both ears.)
  return { rate, l: out, r: out };
}
