/** The rest of the site, heard: its buttons and panels, the rooms of the Events, the way over between the journey and the pages, and the pages' own calm. */
import { breath, DARK, type Dice, dice, finish, glide, ring, room, struck, swell, take, TAU, tone, type Take } from './dsp';
import { FELT, WHEN } from './mix';
import { Ab2, Ab3, Ab4, Ab5, Ab6, Bb1, Bb4, Bb5, Bb6, C5, Db2, Db3, Db4, Db5, Db6, Db7, Eb5, F2, F3, F4, F5, F6, F7, F8 } from './notes';

// ─── what is pressed ─────────────────────────────────────────────────────────

/** Something that can be pressed, under the cursor: hardly more than a grain of ice. */
export function tick(): Take {
  const roll = dice(1);
  const out = take(0.09);
  breath(out, { long: 0.03, as: 'high', hz: 6800, loud: (t) => 0.7 * struck(t, 0.0002, 0.0024), wide: 0.4, roll });
  ring(out, 0, F8, 0.22, 0.007, { sets: 0.0003 });
  ring(out, 0, F7 * 1.002, 0.12, 0.005, { sets: 0.0003 });
  return finish(out, -12, { comes: 0.0002, goes: 0.02 });
}
/** Pressed: small, round and exact. */
export function press(): Take {
  const roll = dice(2);
  const out = take(0.5);
  breath(out, { long: 0.02, as: 'band', hz: 3600, q: 0.8, loud: (t) => 0.7 * struck(t, 0.0002, 0.002), roll });
  for (const [hz, v, falls] of [[Bb5, 0.4, 0.034], [F6, 0.24, 0.024], [Bb6, 0.12, 0.014], [233, 0.5, 0.011], [117, 0.35, 0.02]]) ring(out, 0, hz, v, falls, { sets: 0.0006 });
  room(out, { long: 0.6, dull: 6000, size: 0.5, wet: 0.1 });
  return finish(out, -12, { comes: 0.0002, goes: 0.12 });
}
/** The sound itself, switched on: a step up. (Off is off: that needs no sound.) */
export function on(): Take {
  const out = take(1.1);
  for (const [at, hz, v] of [[0, F5, 0.8], [0.085, Bb5, 1]]) for (const [k, loud, falls] of [[1, 1, 0.16], [2, 0.3, 0.1], [3.01, 0.1, 0.05]]) ring(out, at, hz * k, 0.3 * v * loud, falls, { sets: 0.003, pan: at ? 0.12 : -0.12 });
  room(out, { long: 1.1, dull: 6000, size: 0.8, wet: 0.2 });
  return finish(out, -14, { goes: 0.3 });
}

/** A panel comes up over the picture… */
export function open(): Take {
  const roll = dice(5);
  const out = take(1.3);
  breath(out, { long: 0.7, as: 'band', hz: (t) => glide(420, 4600, t / 0.26), q: 0.6, loud: (t) => 0.3 * swell(t, 0.2, 1.9, 0.075), wide: 0.9, roll });
  for (const [hz, v, at] of [[Bb5, 1, 0.06], [Db6, 0.6, 0.1], [F6, 0.5, 0.14]]) ring(out, at, hz, 0.034 * v, 0.2, { sets: 0.03, pan: roll.between(-0.6, 0.6) });
  room(out, { long: 1.2, dull: 6000, size: 0.9, wet: 0.22 });
  return finish(out, -16, { comes: 0.005, goes: 0.3 });
}
/** …and goes. */
export function shut(): Take {
  const roll = dice(6);
  const out = take(0.8);
  breath(out, { long: 0.5, as: 'band', hz: (t) => glide(3700, 380, t / 0.24), q: 0.6, loud: (t) => 0.3 * swell(t, 0.05, 1.2, 0.085), wide: 0.9, roll });
  ring(out, 0.015, F5, 0.03, 0.12, { sets: 0.012 });
  room(out, { long: 0.9, dull: 4200, size: 0.8, wet: 0.2 });
  return finish(out, -18, { comes: 0.003, goes: 0.2 });
}

// ─── the journey: in at its door, and the Events ─────────────────────────────

/** Enter. */
export function enter(): Take {
  const roll = dice(11);
  const out = take(3.4, DARK);
  tone(out, 0, 3.2, (t) => glide(F2, Bb1, t / 0.5), (t) => 0.5 * swell(t, 0.28, 1.4, 0.7), { soft: 0.2 });
  breath(out, { long: 3, as: 'low', hz: (t) => (t < 0.7 ? glide(160, 2400, t / 0.7) : glide(2400, 140, (t - 0.7) / 1.6)), loud: (t) => 0.24 * swell(t, 0.6, 1.9, 0.6), wide: 0.9, roll });
  for (const [hz, v] of [[F4, 1], [Bb4, 0.8], [Db5, 0.5], [F5, 0.3]]) tone(out, 0.1, 3, hz, (t) => 0.02 * v * swell(t, 0.7, 1.6, 0.6), { pan: roll.between(-0.6, 0.6) });
  room(out, { long: 2.8, dull: 3600, size: 1.4, after: 0.03, wet: 0.36 });
  return finish(out, -11, { comes: 0.004, goes: 1 });
}

/** Into one of the event rooms: the hall draws in, and the room is round you. */
export function roomIn(): Take {
  const roll = dice(12);
  const out = take(2.4, DARK);
  const IN = WHEN.roomIn;
  breath(out, { long: 2.3, as: 'low', hz: (t) => (t < IN ? glide(140, 3400, (t / IN) ** 1.5) : glide(3400, 170, (t - IN) / 1)), loud: (t) => 0.3 * swell(t, IN, 2.3, 0.3), wide: 0.85, roll });
  tone(out, 0, 2.2, (t) => glide(F2, Bb1, t / IN), (t) => 0.3 * swell(t, IN, 2.2, 0.32), { soft: 0.2 });
  room(out, { long: 1.5, dull: 3000, size: 0.9, wet: 0.22 });
  return finish(out, -12, { comes: 0.02, goes: 0.6 });
}
/** …and back into the hall. */
export function roomOut(): Take {
  const roll = dice(13);
  const out = take(2, DARK);
  breath(out, { long: 1.9, as: 'band', hz: (t) => glide(2600, 190, t / 0.9), q: 0.5, loud: (t) => 0.4 * swell(t, 0.2, 1.5, 0.3), wide: 0.95, roll });
  tone(out, 0, 1.8, (t) => glide(Bb1 * 1.5, F2, t / 0.8), (t) => 0.16 * swell(t, 0.34, 1.6, 0.3));
  room(out, { long: 2.4, dull: 2800, size: 1.4, after: 0.024, wet: 0.32 });
  return finish(out, -15, { comes: 0.01, goes: 0.6 });
}

/** A record, laid open: a great sheet of paper that comes up and lies still. */
export function sheetUp(): Take {
  const roll = dice(14);
  const out = take(1.2);
  breath(out, { long: 0.62, as: 'band', hz: (t) => glide(620, 2500, t / 0.42), q: 0.7, loud: (t) => 0.42 * swell(t, 0.32, 1.5, 0.09) * (0.72 + 0.28 * Math.sin(t * 61)), wide: 0.6, roll });
  for (let i = 0; i < 7; i++) breath(out, { at: 0.08 + 0.42 * roll(), long: 0.03, as: 'band', hz: roll.between(2100, 4600), q: 1.4, loud: (t) => 0.22 * struck(t, 0.001, 0.005), pan: roll.between(-0.5, 0.5), roll });
  breath(out, { at: 0.44, long: 0.12, as: 'band', hz: 760, q: 0.7, loud: (t) => 0.4 * struck(t, 0.004, 0.022), wide: 0.4, roll });
  ring(out, 0.44, 96, 0.3, 0.032, { sets: 0.004 });
  room(out, { long: 0.9, dull: 3800, size: 0.8, wet: 0.16 });
  return finish(out, -15, { comes: 0.004, goes: 0.3 });
}
export function sheetDown(): Take {
  const roll = dice(15);
  const out = take(1);
  breath(out, { long: 0.6, as: 'band', hz: (t) => glide(2300, 520, t / 0.4), q: 0.7, loud: (t) => 0.4 * swell(t, 0.1, 1.2, 0.13) * (0.75 + 0.25 * Math.sin(t * 53)), wide: 0.6, roll });
  room(out, { long: 0.9, dull: 3200, size: 0.8, wet: 0.18 });
  return finish(out, -18, { comes: 0.004, goes: 0.3 });
}

// ─── the way over ────────────────────────────────────────────────────────────

/**
 * The mosaic (components/mosaic; when what of it moves is in mosaic.css): a wave of small stone tiles, laid one after another from one side of the window to the
 * other. When it comes to each (0 the first … 1 the last), and where that is (−1 left … 1 right). (About every other one is heard: all of them would run together.)
 */
function* tiles(roll: Dice, cols = 13, rows = 8) {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (roll() < 0.52) yield { on: 0.72 * ((j + 0.5) / rows) + 0.22 * ((i + 0.5) / cols) + 0.06 * roll(), side: ((i + 0.5) / cols) * 2 - 1 };
}
/** How long the wave is on its way, and a leaf until it is as good as down (s). */
const [WAVE, LIES] = [0.5, 0.15];
/** Up the soundtrack's key, for the ring of them: the later in the wave, the higher. */
const STONES = [Bb4, Db5, F5, Ab5, Bb5, Db6, F6, Ab6, Bb6, Db7];
/** One of them, laid: the touch of its edge, the stone, and what it lies on. */
function laid(out: Take, at: number, hz: number, loud: number, pan: number, roll: Dice) {
  breath(out, { at, long: 0.012, as: 'band', hz: roll.between(3800, 6400), q: 0.7, loud: (t) => 0.42 * loud * struck(t, 0.0003, 0.0017), pan, roll });
  ring(out, at, hz, 0.34 * loud, 0.011, { pan, sets: 0.0005 });
  ring(out, at, hz * 2.76, 0.12 * loud, 0.004, { pan, sets: 0.0003 });
  ring(out, at, 236, 0.2 * loud, 0.007, { pan, sets: 0.0008 });
}
/** The five words, as each lies: they are read, and heard, one after another, and the last is at rest. */
const WORDS = [[F4, 0.8], [Bb4, 0.6], [F5, 1], [Db5, 0.6], [Bb4, 0.75]] as const;
/**
 * It closes: the wave of them, a breath of air under it, and it is shut; then whose work it is comes out in it, a soft note for every word, and the portrait's
 * pieces about them. (All of it is over before the document is left: that cuts off whatever still sounds.)
 */
export function closes(): Take {
  const roll = dice(31);
  const out = take(1.5);
  for (const { on, side } of tiles(roll)) laid(out, WAVE * on + LIES + 0.02 * roll(), STONES[Math.min(9, Math.floor(on * 8 + 2.2 * roll()))], 0.16 + 0.5 * roll.size(0.25), 0.85 * side, roll);
  breath(out, { long: 0.95, as: 'band', hz: (t) => glide(420, 2900, t / 0.62), q: 0.6, loud: (t) => 0.15 * swell(t, 0.4, 1.7, 0.13), wide: 0.95, roll });
  ring(out, WAVE + LIES, 92, 0.34, 0.075, { sets: 0.012 });
  WORDS.forEach(([hz, loud], k) => {
    const [at, pan] = [WHEN.closes + 0.08 * k, -0.42 + 0.1 * k];
    laid(out, at, hz * 4, 0.42 * loud, pan, roll);
    for (const [n, v, falls] of [[1, 1, 0.24], [2.003, 0.3, 0.13], [3.01, 0.11, 0.07], [4.02, 0.04, 0.04]]) ring(out, at, hz * n, 0.42 * v * loud, falls, { pan, sets: 0.0035 });
  });
  for (let i = 0; i < 26; i++) laid(out, WHEN.closes - 0.02 + 0.38 * Math.sqrt((i + 0.5) / 26) + 0.03 * roll(), roll.pick(STONES.slice(4)), 0.1 + 0.16 * roll(), 0.3 + roll.between(-0.25, 0.3), roll);
  room(out, { long: 0.75, dull: 5200, size: 0.95, wet: 0.17 });
  return finish(out, -10, { comes: 0.002, goes: 0.3 });
}
/** …and it opens: they are lifted off again, which is lighter, and there is light behind them. */
export function opens(): Take {
  const roll = dice(32);
  const out = take(1.5);
  for (const { on, side } of tiles(roll)) {
    const at = WAVE * on + 0.1 + 0.05 * roll();
    const loud = 0.3 + 0.7 * roll.size(0.3);
    breath(out, { at, long: 0.05, as: 'band', hz: (t) => glide(1900 + 1500 * on, 4600 + 1800 * on, t / 0.03), q: 0.9, loud: (t) => 0.3 * loud * struck(t, 0.007, 0.009), pan: 0.85 * side, roll });
    ring(out, at + 0.004, STONES[Math.min(9, Math.floor(on * 7 + 3 * roll()))], 0.06 * loud, 0.014, { pan: 0.85 * side, sets: 0.002 });
  }
  breath(out, { long: 1.3, as: 'band', hz: (t) => glide(700, 3600, t / 0.7), q: 0.6, loud: (t) => 0.17 * swell(t, 0.5, 1.4, 0.2), wide: 1, roll });
  room(out, { long: 1.1, dull: 5600, size: 1.1, wet: 0.2 });
  return finish(out, -14, { comes: 0.004, goes: 0.4 });
}
/** The page comes up out of the dark: the same notes, and they are light now (D flat major). */
export function arrive(): Take {
  const roll = dice(23);
  const out = take(3.6, DARK);
  breath(out, { long: 1.6, as: 'low', hz: (t) => glide(2600, 300, t / 1.1), loud: (t) => 0.1 * swell(t, 0.18, 1.2, 0.4), wide: 1, roll });
  for (const [hz, v, at] of [[Db3, 1, 0], [Ab3, 0.8, 0.05], [F4, 0.7, 0.1], [Ab4, 0.45, 0.17], [Eb5, 0.3, 0.26], [Ab4 * 2, 0.1, 0.34]]) tone(out, at, 3.2, (t) => hz * (1 + 0.0008 * Math.sin(t * 4 + hz)), (t) => 0.085 * v * swell(t, 0.34, 1.5, 0.75), { pan: roll.between(-0.6, 0.6), soft: 0.12 });
  room(out, { long: 2.6, dull: 5200, size: 1.2, after: 0.02, wet: 0.36 });
  return finish(out, -16, { comes: 0.01, goes: 1 });
}
/** From one page to the next. */
export function turn(): Take {
  const roll = dice(25);
  const out = take(0.7);
  breath(out, { long: 0.4, as: 'band', hz: (t) => glide(900, 2900, t / 0.16), q: 0.8, loud: (t) => 0.4 * swell(t, 0.11, 1.5, 0.045), pan: (t) => -0.3 + t * 1.8, wide: 0.5, roll });
  ring(out, 0.13, Db5 * 2, 0.03, 0.09, { sets: 0.006 });
  room(out, { long: 0.8, dull: 5000, size: 0.7, wet: 0.16 });
  return finish(out, -16, { goes: 0.2 });
}

// ─── held ────────────────────────────────────────────────────────────────────

/**
 * Notes that come and go by themselves, and never the same way for as long as anybody listens. Every one of them, and every swell of it, goes round a
 * whole number of times in `long` seconds: so there is no seam, and nothing to hide.
 */
function held(long: number, voices: [hz: number, loud: number, swells: number, pan: number][], dull: number, wet: number): Take {
  const rate = DARK;
  const out = take(long, rate);
  const n = out.l.length;
  const whole = (hz: number) => Math.round(hz * long) / long;
  voices.forEach(([hz, loud, swells, pan], v) => {
    const p = (pan + 1) * (Math.PI / 4);
    const [toL, toR] = [Math.cos(p), Math.sin(p)];
    // (Each is three, a hair apart: they drift against each other.)
    const three = [whole(hz), whole(hz + 0.3 + 0.07 * v), whole(hz - 0.26)].map((f) => [2 * Math.cos((TAU * f) / rate), Math.sin(v * 2.4 - (TAU * f) / rate), Math.sin(v * 2.4)]);
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (const t of three) {
        x += t[2];
        const then = t[0] * t[2] - t[1];
        t[1] = t[2];
        t[2] = then;
      }
      const k = 0.5 - 0.5 * Math.cos((TAU * swells * i) / n + v * 1.7);
      x *= loud * (0.18 + 0.82 * k * k);
      out.l[i] += x * toL;
      out.r[i] += x * toR;
    }
  });
  // (In its room twice round, and the second time is kept: it is there already when it begins.)
  const twice = take(long * 2, rate);
  for (let i = 0; i < 2 * n && i < twice.l.length; i++) {
    twice.l[i] = out.l[i % n];
    twice.r[i] = out.r[i % n];
  }
  room(twice, { long: 3.4, dull, size: 1.3, after: 0.03, wet, dry: 0.7 });
  out.l.set(twice.l.subarray(n, 2 * n));
  out.r.set(twice.r.subarray(n, 2 * n));
  return finish(out, -14, { comes: 0, goes: 0 });
}
/** The pages: D flat major, high and thin, like the light in a reading room. */
export const calm = () => held(16, [[Db3, 0.5, 1, 0], [Ab3, 0.42, 2, -0.35], [Db4, 0.3, 3, 0.3], [F4, 0.3, 2, 0.45], [Ab4, 0.2, 3, -0.5], [C5, 0.075, 1, 0.6], [Eb5, 0.1, 2, -0.6], [Db6, 0.022, 3, 0.2]], 3800, 0.6);
/**
 * One soft hammer on one string, in a large quiet room: what plays over it, now this note and now that (./calm). It is made at FELT and played faster
 * for the higher ones and slower for the lower.
 */
export function felt(): Take {
  const roll = dice(26);
  const out = take(4.6, DARK);
  // (The notes above a string's own are a hair sharp of where they should be, and are gone sooner.)
  for (const [k, v, falls] of [[1, 1, 1.15], [2.0015, 0.36, 0.74], [3.005, 0.16, 0.46], [4.013, 0.07, 0.3], [5.025, 0.035, 0.2], [6.04, 0.014, 0.13]])
    for (const side of [-1, 1]) ring(out, 0.004, FELT * k * (1 + side * 0.0005), 0.16 * v, falls, { sets: 0.006, pan: side * 0.22, turn: side > 0 ? 0.4 : 0 });
  // The felt, and the wood behind it.
  breath(out, { long: 0.12, as: 'low', hz: 900, loud: (t) => 0.13 * struck(t, 0.002, 0.014), wide: 0.4, roll });
  ring(out, 0, 118, 0.05, 0.03, { sets: 0.002 });
  room(out, { long: 4.2, dull: 3000, size: 1.35, after: 0.022, wet: 0.5 });
  return finish(out, -14, { comes: 0.0005, goes: 1.6 });
}
/** The front door, while somebody makes up his mind: two notes, a fifth apart, and nobody says yet which way it goes. */
export const waits = () => held(12, [[Bb1, 0.9, 1, 0], [F2, 0.6, 2, 0.1], [Bb1 * 2, 0.24, 1, -0.3], [F3, 0.14, 2, 0.35], [Ab2, 0.12, 1, 0.2], [Db2 * 2, 0.1, 2, -0.2], [F5, 0.012, 3, 0.5], [Bb4, 0.014, 2, -0.5]], 1600, 0.7);
