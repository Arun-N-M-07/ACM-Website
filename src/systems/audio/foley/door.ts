/**
 * The front door, heard (components/offer): a dark hall, somebody coming up it, and what is in the hand.
 *
 * The figure's walk was planned step by step before it was drawn, so every heel is known to the thousandth of a second, and how far away it is.
 * What tells an ear that somebody comes nearer is not only that he is louder: there is more of the shoe in it and less of the hall.
 */
import { add, breath, DARK, dice, ease, filter, finish, glide, loop, mix, ring, room, struck, swell, take, tone, through, warm, type Take } from './dsp';
import { Bb1, Bb2, Bb3, Db5, Db6, F3, F5, F6 } from './notes';

/** Every heel in the film: when it lands (s), how far from the lens (m), and which foot (−1: the one on the left of the picture). */
export const STEPS: [at: number, far: number, foot: number][] = [
  [0.25, 5.04, 1],
  [0.854, 4.39, -1],
  [1.45, 3.73, 1],
  [2.05, 3.08, -1],
  [2.655, 2.43, 1],
  [3.27, 1.8, -1],
  [3.91, 1.27, 1],
  // (The other foot, drawn up beside it: he stands.)
  [4.6, 1.35, -1],
];
export const FILM = 7.3;

/** One footfall, near: a hard heel on stone, and the rest of the foot after it. */
function footfall(out: Take, at: number, loud: number, foot: number, close: number, roll: ReturnType<typeof dice>, soft = false) {
  const pan = foot * mix(0.05, 0.2, close);
  const k = roll.between(0.94, 1.06);
  // The heel: a click, the knock of it, and the weight.
  if (!soft) breath(out, { at, long: 0.03, as: 'band', hz: 1700 * k, q: 0.9, loud: (t) => 0.75 * loud * close * struck(t, 0.0003, 0.0028), pan, roll });
  for (const [hz, v, falls] of [[174, 0.38, 0.012], [318, 0.12, 0.008]]) ring(out, at, hz * k, v * loud * (soft ? 0.4 : 1), falls, { pan, sets: soft ? 0.004 : 0.0007 });
  // The sole follows closely enough to read as one footfall.
  const ball = at + roll.between(0.035, 0.05);
  breath(out, { at: ball, long: 0.05, as: 'band', hz: 1250 * k, q: 0.8, loud: (t) => 0.32 * loud * struck(t, 0.001, 0.008), pan, roll });
  for (const [hz, v, falls] of [[236, 0.3, 0.016], [412, 0.2, 0.012]]) ring(out, ball, hz * k, v * loud, falls, { pan, sets: 0.0012 });
  // Grit under it.
  breath(out, { at: at + 0.012, long: 0.16, as: 'high', hz: 3800, loud: (t) => 0.025 * loud * close * swell(t, 0.05, 1, 0.032) * (roll() < 0.5 ? 1 : 0.2), pan, roll });
}

/** All of the film, from its first picture to its last and a little over: what is played with it, from wherever it is. */
export function walk(): Take {
  const roll = dice(22);
  const long = FILM + 0.4;
  const near = take(long);
  const hall = take(long);
  STEPS.forEach(([at, far, foot], i) => {
    const last = i === STEPS.length - 1;
    // (How near he is: 0 at the door … 1 here.)
    const close = ease(5.2, 1.2, far);
    const it = take(0.5);
    footfall(it, 0.02, 1, foot, mix(0.25, 1, close), roll, last);
    const send = take(0.5);
    add(send, it);
    // (The air between takes the high notes.)
    filter(it, 'low', mix(1500, 12000, close * close));
    add(near, it, at - 0.02, (last ? 0.34 : 1) * (1.15 / far) ** 0.95);
    add(hall, send, at - 0.02, (last ? 0.12 : 0.35) / Math.sqrt(far));
    // The coat, between one step and the next.
    const next = STEPS[i + 1];
    if (next) breath(near, { at: at + 0.1, long: 0.5, as: 'band', hz: through([0, 620], [0.25, 1250], [0.5, 760]), q: 0.6, loud: (t) => (0.034 / far ** 1.25) * Math.sin(Math.min(1, t / 0.5) * Math.PI) ** 2, pan: foot * -0.12, wide: 0.5, roll });
  });
  // Only the footsteps belong to the walk; no musical bed, sub-bass or ringing glove.
  room(hall, { long: 0.42, dull: 2200, size: 0.65, after: 0.018, wet: 0.24, dry: 0 });
  add(near, hall);
  return finish(near, -20, { comes: 0.01, goes: 0.15 });
}

/** The electricity in a pill as it stands: little more than a presence, and never a hum. Round and round. */
export function current(pill: 'red' | 'blue'): Take {
  const roll = dice(pill === 'red' ? 7 : 8);
  const out = take(4.4);
  const red = pill === 'red';
  // (Its unrest: it never burns twice alike.)
  const rough = (seed: number) => (t: number) => 0.55 + 0.3 * Math.sin(t * (6.1 + seed) + seed) + 0.15 * Math.sin(t * (17.3 + seed * 2));
  breath(out, { long: 4.4, as: 'band', hz: red ? 1500 : 3300, q: 0.7, loud: (t) => 0.035 * rough(2)(t), wide: 0.7, roll });
  for (const [hz, v] of red ? [[Bb2, 1], [F3, 0.5]] : [[F3, 1], [Bb3, 0.5]]) tone(out, 0, 4.4, hz, (t) => 0.003 * v * rough(v * 3)(t), { pan: 0.25 * (v - 0.75) });
  for (let t = 0; t < 4.36; t += -Math.log(1 - roll()) / (red ? 30 : 48)) {
    const hz = red ? roll.pitch(1500, 5200) : roll.pitch(3400, 10500);
    ring(out, t, hz, 0.16 * roll.size(0.06), roll.between(0.0004, 0.0016), { pan: roll.between(-0.4, 0.4), sets: 0.0001 });
  }
  return finish(loop(out, 0.4), -14, { comes: 0, goes: 0 });
}

/** A short, dry snap at the visible arc impact (start.ts: data-hit). */
export function surge(pill: 'red' | 'blue', which: number): Take {
  const roll = dice(100 + which * 13 + (pill === 'red' ? 0 : 50));
  const red = pill === 'red';
  const STRIKES = 0;
  const out = take(1.9);
  const pan = red ? -0.25 : 0.25;
  // The visible impact, not a rising note or a sustained electrical buzz.
  breath(out, { at: STRIKES, long: 0.055, as: 'band', hz: red ? 2200 : 3100, q: 0.55,
    loud: (t) => 0.8 * struck(t, 0.0015, 0.009), pan, wide: 0.25, roll });
  breath(out, { at: STRIKES + 0.012, long: 0.2, as: 'band', hz: (t) => glide(3600, 1500, t / 0.15), q: 0.5,
    loud: (t) => 0.15 * struck(t, 0.003, 0.028), pan, wide: 0.3, roll });
  room(out, { long: 0.25, dull: 2800, size: 0.6, after: 0.012, wet: 0.08 });
  return finish(out, -20, { goes: 0.1 });
}

/** A nib on paper: a short scratch for every stroke of the pen, as it is drawn (art.ts: when each begins, and how long it takes). */
export function pen(strokes: readonly (readonly number[])[], side: number): Take {
  const roll = dice(31 + strokes.length);
  const [first] = strokes[0];
  const end = Math.max(...strokes.map(([a, b]) => a + b));
  const out = take(end - first + 0.5);
  for (const [at, takes] of strokes) {
    const t0 = at - first + 0.02;
    const hz = roll.between(1700, 2700);
    const turns = roll.between(4, 7);
    ring(out, t0, roll.between(420, 640), 0.2, 0.005, { pan: side });
    // (As fast as the nib goes: it slows where the line turns.)
    breath(out, { at: t0, long: takes, as: 'band', hz: (t) => hz * (1 + 0.4 * Math.sin((t / takes) * turns)), q: 1.6, steep: true, loud: (t) => Math.sin(Math.min(1, t / takes) * Math.PI) * (0.35 + 0.65 * Math.abs(Math.cos((t / takes) * turns * 0.5))), pan: side, wide: 0.15, roll });
  }
  room(out, { long: 0.7, dull: 3600, size: 0.7, wet: 0.12 });
  return finish(out, -18, { goes: 0.15 });
}

/** Red, taken: it goes down, and the floor with it. */
export function takeRed(): Take {
  const roll = dice(61);
  const out = take(3.6, DARK);
  ring(out, 0, 940, 0.16, 0.004, { sets: 0.0002 });
  for (const [hz, v] of [[2890, 1], [4310, 0.5]]) ring(out, 0.001, hz, 0.07 * v, 0.022, { sets: 0.0002 });
  // Drawn in…
  breath(out, { at: 0, long: 0.42, as: 'band', hz: (t) => glide(300, 2600, t / 0.4), q: 0.7, loud: (t) => 0.34 * (t / 0.4) ** 2.4 * (1 - ease(0.38, 0.42, t)), wide: 0.8, roll });
  // …and gone.
  tone(out, 0.36, 2.6, (t) => glide(Bb1 * 2, Bb1 / 2, t / 1.5), (t) => 0.62 * struck(t, 0.012, 0.62), { soft: 0.25 });
  breath(out, { at: 0.36, long: 2.8, as: 'low', hz: (t) => glide(1500, 90, t / 1.4), loud: (t) => 0.8 * struck(t, 0.01, 0.5), brown: true, wide: 0.7, roll });
  // (Twice, a heart.)
  for (const t of [1.02, 1.3]) ring(out, t, 54, t < 1.2 ? 0.34 : 0.22, 0.07, { sets: 0.006, bends: 0.25 });
  room(out, { long: 2.8, dull: 1800, size: 1.4, after: 0.03, wet: 0.36 });
  return finish(warm(out, 1.3), -8, { goes: 0.9 });
}

/** Blue, taken: a breath in, and a page. (It has eight tenths of a second for it: then there is the page itself.) */
export function takeBlue(): Take {
  const roll = dice(62);
  const out = take(2.2);
  for (const [hz, v] of [[3020, 1], [4490, 0.55], [6380, 0.3]]) ring(out, 0, hz, 0.08 * v, 0.03, { sets: 0.0002 });
  breath(out, { at: 0, long: 0.9, as: 'band', hz: (t) => glide(500, 5200, t / 0.5), q: 0.6, loud: (t) => 0.2 * swell(t, 0.42, 1.8, 0.11), pan: (t) => mix(0.3, -0.1, t / 0.7), wide: 0.9, roll });
  for (const [hz, v, at] of [[Db5, 1, 0.08], [F5, 0.8, 0.13], [Db6, 0.4, 0.2], [F6, 0.2, 0.27]]) tone(out, at, 1.8, hz, (t) => 0.05 * v * swell(t, 0.22, 1.5, 0.4), { pan: roll.between(-0.4, 0.4) });
  room(out, { long: 1.8, dull: 6000, size: 1, after: 0.02, wet: 0.36 });
  return finish(out, -14, { goes: 0.6 });
}
