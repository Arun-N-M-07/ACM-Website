/** The Crew, heard: what its people's cards are made of, and how the cards themselves come and go (teams/). */
import { breath, DARK, dice, ease, finish, glide, loop, ring, room, struck, swell, take, tone, warm, type Take } from './dsp';
import { WHEN } from './mix';
import { Bb0, Bb1, Bb3, Bb4, Bb6, Bb7, Db4, Db7, F2, F3, F6, F7, F8 } from './notes';

/**
 * Beads, poured: hundreds of them a second, each a tiny knock of its own, and the bed they roll on. Round and round, only turned up and down
 * (teams/beads/sound): as loud as the hand is fast.
 */
export function sand(): Take {
  const roll = dice(404);
  const out = take(3.6);
  for (let t = 0; t < 3.58; t += -Math.log(1 - roll()) / 760) ring(out, t, roll.pitch(2300, 8800), 0.3 * roll.size(0.13), roll.between(0.0005, 0.0021), { pan: roll.between(-0.75, 0.75), turn: roll() * 6, sets: 0.0001 });
  breath(out, { long: 3.6, as: 'band', hz: 5200, q: 0.55, loud: 0.05, wide: 1, roll });
  breath(out, { long: 3.6, as: 'band', hz: (t) => 330 + 60 * Math.sin(t * 5.2), q: 0.9, loud: (t) => 0.012 + 0.004 * Math.sin(t * 8.7), brown: true, wide: 0.6, roll });
  return finish(loop(out, 0.5), -8, { comes: 0, goes: 0 });
}

/** The last of them, one by one, coming home: glass on glass, never two alike. */
export function drops(): Take {
  const roll = dice(405);
  const out = take(4.4);
  for (let t = 0; t < 4.34; t += -Math.log(1 - roll()) / 21) {
    const pan = roll.between(-0.8, 0.8);
    const hz = roll.pitch(2100, 5600);
    const loud = 0.4 * roll.size(0.12);
    // (Most of them bounce, once or twice, the quicker the lower.)
    let [at, gap, v] = [t, roll.between(0.02, 0.055), loud];
    for (let b = 0; b < 4 && v > 0.012; b++) {
      ring(out, at, hz, v, roll.between(0.0022, 0.0065), { pan, sets: 0.0002 });
      ring(out, at, hz * 1.593, v * 0.45, 0.0019, { pan, sets: 0.0002 });
      ring(out, at, hz * 0.41, v * 0.3, 0.0016, { pan, sets: 0.0003 });
      at += gap;
      gap *= 0.62;
      v *= roll.between(0.3, 0.55);
    }
  }
  return finish(loop(out, 0.3), -8, { comes: 0, goes: 0 });
}

/** A finger on a pane of glass, and the pane answering: from one side to the other, a few times. */
export function tap(): Take {
  const roll = dice(410);
  const out = take(1.5);
  for (let i = 0; i < 5; i++) {
    const [at, v, pan] = [i * 0.047, 0.44 ** i, i % 2 ? 0.55 * (i > 2 ? 1 : 0.7) : i ? -0.6 : 0];
    for (const [hz, loud, falls] of [[F6, 0.3, 0.16], [Db7, 0.34, 0.11], [Bb7, 0.26, 0.07], [F8, 0.16, 0.035], [Bb7 * 2.03, 0.08, 0.018]]) ring(out, at, hz * (1 + 0.0012 * i), loud * v, falls, { pan, turn: roll() * 6, sets: 0.0002 });
    breath(out, { at, long: 0.02, as: 'high', hz: 5200, loud: (t) => 0.5 * v * struck(t, 0.0001, 0.0018), pan, roll });
  }
  ring(out, 0, 196, 0.42, 0.016, { sets: 0.0008 });
  room(out, { long: 1.3, dull: 7000, size: 0.8, after: 0.014, wet: 0.16 });
  return finish(out, -10, { goes: 0.3 });
}

/** Into a card: the dark gathers, opens at the very moment the eye goes through the glass, and settles behind it. */
export function into(): Take {
  const roll = dice(411);
  const out = take(3, DARK);
  const P = WHEN.into;
  breath(out, { long: 2.9, as: 'low', hz: (t) => (t < P ? glide(110, 5200, (t / P) ** 1.7) : glide(5200, 150, (t - P) / 1.25)), loud: (t) => 0.34 * swell(t, P, 2.8, 0.36), wide: 0.85, roll });
  breath(out, { long: 2.9, as: 'low', hz: 130, loud: (t) => 1.1 * swell(t, P, 2.2, 0.5), brown: true, wide: 0.4, roll });
  tone(out, 0, 2.8, (t) => (t < P ? glide(Bb0 * 1.2, Bb1, t / P) : glide(Bb1, Bb0 * 1.5, (t - P) / 1.6)), (t) => 0.5 * swell(t, P, 2.4, 0.42), { soft: 0.2 });
  for (const [hz, v] of [[F2, 0.5], [Bb3, 0.3], [Db4, 0.22], [F3, 0.3]]) tone(out, 0, 2.9, (t) => hz * (1 + 0.0015 * Math.sin(t * 5 + hz)), (t) => 0.075 * v * swell(t, P + 0.08, 2.2, 0.5), { pan: roll.between(-0.5, 0.5) });
  // The glass parts.
  for (let i = 0; i < 15; i++) ring(out, P - 0.05 + 0.34 * roll() ** 1.6, roll.pick([F6, Bb6, Db7, F7, Bb7, F8]) * roll.between(0.997, 1.003), 0.034 * roll.size(0.3), roll.between(0.05, 0.22), { pan: roll.between(-0.9, 0.9), sets: 0.0004 });
  room(out, { long: 2.2, dull: 3400, size: 1.2, after: 0.02, wet: 0.24 });
  return finish(warm(out, 1.2), -8, { comes: 0.02, goes: 0.7 });
}

/** …and out of it again: drawn back through the glass, and the dark is wide there. */
export function outOf(): Take {
  const roll = dice(412);
  const out = take(2.4, DARK);
  const P = WHEN.outOf;
  breath(out, { long: 2.3, as: 'band', hz: (t) => (t < P ? glide(700, 4300, t / P) : glide(4300, 190, (t - P) / 0.8)), q: 0.55, loud: (t) => 0.42 * swell(t, P, 1.5, 0.24), wide: 0.9, roll });
  for (let i = 0; i < 9; i++) ring(out, P - 0.05 + 0.18 * roll(), roll.pick([Bb6, Db7, F7, Bb7]), 0.024 * roll.size(0.3), roll.between(0.05, 0.16), { pan: roll.between(-0.9, 0.9), sets: 0.0005 });
  tone(out, 0, 2.2, (t) => glide(F3, Bb1, t / 0.9), (t) => 0.3 * swell(t, P + 0.12, 1.6, 0.34), { soft: 0.15 });
  room(out, { long: 1.9, dull: 3400, size: 1.2, after: 0.02, wet: 0.26 });
  return finish(out, -12, { comes: 0.01, goes: 0.6 });
}

/** One card dealt: it slides off the others, and lies down. */
export function deal(): Take {
  const roll = dice(413);
  const out = take(0.42);
  breath(out, { long: 0.16, as: 'band', hz: (t) => glide(1300, 3900, t / 0.09), q: 0.9, loud: (t) => 0.5 * swell(t, 0.07, 1.4, 0.016), wide: 0.4, roll });
  const down = 0.098;
  breath(out, { at: down, long: 0.05, as: 'band', hz: 1500, q: 0.7, loud: (t) => 0.8 * struck(t, 0.0006, 0.006), wide: 0.2, roll });
  for (const [hz, v, falls] of [[148, 0.55, 0.02], [331, 0.3, 0.012], [742, 0.14, 0.007]]) ring(out, down, hz, v, falls, { sets: 0.001 });
  room(out, { long: 0.7, dull: 4200, size: 0.6, wet: 0.14 });
  return finish(out, -12, { goes: 0.1 });
}

/** One of them taken out of the hand, to be looked at. */
export function draw(): Take {
  const roll = dice(414);
  const out = take(1.1);
  breath(out, { long: 0.42, as: 'band', hz: (t) => glide(760, 3300, t / 0.24), q: 0.8, loud: (t) => 0.42 * swell(t, 0.2, 1.7, 0.05), pan: (t) => -0.25 + t, wide: 0.5, roll });
  breath(out, { at: 0.23, long: 0.05, as: 'band', hz: 1200, q: 0.7, loud: (t) => 0.4 * struck(t, 0.0008, 0.007), roll });
  ring(out, 0.23, 132, 0.4, 0.024, { sets: 0.0015 });
  for (const [hz, v] of [[Bb4 * 2, 1], [F6, 0.6]]) ring(out, 0.23, hz, 0.05 * v, 0.16, { pan: 0.15, sets: 0.003 });
  room(out, { long: 1, dull: 5000, size: 0.8, wet: 0.18 });
  return finish(out, -14, { goes: 0.3 });
}
/** …and put back. */
export function back(): Take {
  const roll = dice(415);
  const out = take(0.8);
  breath(out, { long: 0.3, as: 'band', hz: (t) => glide(2900, 700, t / 0.18), q: 0.8, loud: (t) => 0.4 * swell(t, 0.09, 1.2, 0.05), pan: (t) => 0.2 - t, wide: 0.5, roll });
  breath(out, { at: 0.19, long: 0.05, as: 'band', hz: 980, q: 0.7, loud: (t) => 0.5 * struck(t, 0.0008, 0.007), roll });
  ring(out, 0.19, 118, 0.5, 0.022, { sets: 0.0015 });
  room(out, { long: 0.8, dull: 4200, size: 0.7, wet: 0.15 });
  return finish(out, -15, { goes: 0.2 });
}

/** A note on glass, hardly touched: each card of the spine has its own (it is played faster for the higher ones). */
export function note(): Take {
  const out = take(1.7, DARK);
  for (const [k, v, falls] of [[1, 1, 0.34], [2.004, 0.24, 0.2], [2.76, 0.13, 0.11], [5.4, 0.05, 0.035]]) ring(out, 0, Bb4 * k, 0.3 * v, falls, { sets: 0.004, pan: (k - 2) * 0.08 });
  room(out, { long: 1.9, dull: 5200, size: 1.1, after: 0.018, wet: 0.34 });
  return finish(out, -14, { goes: 0.4 });
}

/** The portal, gathering: played the faster and louder the longer it is held. Round and round. */
export function gather(): Take {
  const roll = dice(416);
  const out = take(4.6, DARK);
  for (const [hz, v, q] of [[Bb1 * 2, 1, 26], [F3, 0.7, 30], [Bb3, 0.55, 34], [F3 * 2, 0.32, 36], [Bb4, 0.2, 40]]) breath(out, { long: 4.6, as: 'band', hz, q, loud: (t) => 1.6 * v * (0.75 + 0.25 * Math.sin(t * (2.1 + v) + hz)), wide: 1, roll });
  breath(out, { long: 4.6, as: 'low', hz: 210, loud: 0.5, brown: true, wide: 0.7, roll });
  breath(out, { long: 4.6, as: 'band', hz: 2600, q: 0.5, loud: (t) => 0.03 * ease(-1, 1, Math.sin(t * 7.3)), wide: 1, roll });
  return finish(loop(out, 0.6), -10, { comes: 0, goes: 0 });
}
