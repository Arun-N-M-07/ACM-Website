/**
 * The Events' rooms, heard: each one's installation, as it builds itself up in its four seconds (scenes/events/exhibits). What moves when is told by the room
 * itself (exhibits/heard: the numbers the picture is drawn from), so everything here falls where it is seen; and all of it is in the one key, so that a room at
 * work plays along with the score instead of over it. (The Prodigy wall has its own already: SoundDirector.)
 *
 * A score: a row for everything that happens, the time first (s).
 */
import { breath, dice, ease, finish, glide, mix, ring, room, struck, swell, take, tone, type Take } from './dsp';
import { Ab4, Ab5, Bb3, Bb4, Bb5, C5, Db4, Db5, Db6, Eb4, Eb5, Eb6, F3, F4, F5, F6, Ab3, Bb2, Bb6 } from './notes';

export type Score = readonly (readonly number[])[];

/** How long an installation takes, and how long it may ring on after. */
const LONG = 4 + 1.7;
/** Up through the key, five notes to an octave. */
const FIVE = [Bb3, Db4, Eb4, F4, Ab4, Bb4, Db5, Eb5, F5, Ab5, Bb5, Db6, Eb6, F6, Bb6];
const small = (out: Take, wet = 0.16) => room(out, { long: 1.1, dull: 4600, size: 0.7, after: 0.01, wet });

/** A bar of wood, struck with something soft. */
const bar = (out: Take, at: number, hz: number, loud: number, pan: number, falls = 0.13) => {
  ring(out, at, hz, 0.3 * loud, falls, { pan, sets: 0.0012 });
  ring(out, at, hz * 3.93, 0.07 * loud, falls * 0.28, { pan, sets: 0.0006 });
  ring(out, at, hz * 9.6, 0.018 * loud, falls * 0.09, { pan, sets: 0.0003 });
};
/** A string, plucked. */
const pluck = (out: Take, at: number, hz: number, loud: number, pan: number, falls = 0.42) => {
  for (const [k, v, f] of [[1, 1, 1], [2.002, 0.46, 0.62], [3.006, 0.24, 0.4], [4.012, 0.13, 0.28], [5.02, 0.07, 0.2]]) ring(out, at, hz * k, 0.2 * loud * v, falls * f, { pan, sets: 0.0007 });
};

/** C.O.D.E: a marker on a whiteboard — lines, boxes, a tick for every topic — four notes stuck to it, the clock of the interview; and the stamp. [at, 0 line · 1 box · 2 tick · 3 note · 4 stamp] */
export function interview(score: Score): Take {
  const roll = dice(701);
  const out = take(LONG);
  const line = (at: number, long: number, loud: number, pan: number) => {
    const hz = roll.between(1900, 2900);
    breath(out, { at, long, as: 'band', hz: (t) => hz * (1 + 0.25 * Math.sin((t / long) * 5)), q: 1.7, steep: true, loud: (t) => loud * Math.sin(Math.min(1, t / long) * Math.PI) ** 0.7 * (0.8 + 0.2 * Math.sin(t * 190)), pan, wide: 0.1, roll });
  };
  for (const [at, what, i] of score) {
    const pan = mix(-0.5, 0.5, (i % 6) / 5);
    if (what === 0) line(at, 0.2, 0.5, pan);
    else if (what === 1) for (let k = 0; k < 4; k++) line(at + k * 0.05, 0.046, 0.62, pan);
    else if (what === 2) {
      line(at, 0.025, 0.22, -0.7);
      line(at + 0.035, 0.05, 0.3, -0.66);
    } else if (what === 3) {
      breath(out, { at, long: 0.06, as: 'band', hz: 1150, q: 0.8, loud: (t) => 0.9 * struck(t, 0.0008, 0.011), pan, wide: 0.2, roll });
      ring(out, at, 208, 0.12, 0.016, { pan });
    } else {
      for (const [hz, v, falls] of [[96, 0.42, 0.05], [208, 0.24, 0.028], [412, 0.12, 0.016]]) ring(out, at, hz, v, falls, { sets: 0.0016 });
      breath(out, { at, long: 0.08, as: 'band', hz: 720, q: 0.7, loud: (t) => 0.8 * struck(t, 0.0015, 0.016), wide: 0.2, roll });
    }
  }
  for (let k = 0; k < 13; k++) ring(out, 0.4 + k * 0.26, k % 2 ? 2350 : 2790, 0.035, 0.007, { pan: 0.72 });
  return finish(small(out, 0.13), -9, { goes: 0.6 });
}

/** Tech Talks: a voice from the stage, that has no words by the time it has come through the wall and round the room. [at, how loud a syllable, whose] */
export function voices(score: Score): Take {
  const roll = dice(702);
  const out = take(LONG);
  for (const [at, loud, who] of score) {
    const low = [Bb2, F3, Db4][who] ?? Bb2;
    const [a, b] = roll.pick([[620, 1150], [480, 1750], [430, 860], [560, 1480]]);
    const long = 0.16;
    // (Heard where he stands; and an instant after, from the walls on either side.)
    for (const [late, pan, v] of [[0, 0, 1], [0.085, -0.8, 0.5], [0.13, 0.8, 0.42]]) {
      for (let h = 1; h <= 9; h++) {
        const hz = low * h;
        const mouth = 1 / (1 + ((hz - a) / 130) ** 2) + 0.6 / (1 + ((hz - b) / 200) ** 2) + 0.1 / h;
        tone(out, at + late, long, (t) => hz * (1 + 0.03 * Math.sin((t / long) * Math.PI)), (t) => 0.13 * v * loud * mouth * Math.sin(Math.min(1, t / long) * Math.PI) ** 1.4, { pan });
      }
      breath(out, { at: at + late, long, as: 'band', hz: b * 1.4, q: 2, loud: (t) => 0.05 * v * loud * Math.sin(Math.min(1, t / long) * Math.PI), pan, roll });
    }
  }
  return finish(room(out, { long: 1.9, dull: 2600, size: 1, after: 0.018, wet: 0.34 }), -12, { goes: 0.8 });
}

/** MasterClass: a slide, and the next, in a hall of wooden seats; and the first hands that go up. [at, 0 slide · 1 question, which] */
export function lectern(score: Score): Take {
  const roll = dice(703);
  const out = take(LONG);
  for (const [at, what, i] of score) {
    if (what) {
      bar(out, at, FIVE[7 + (i % 5)], 0.7, mix(-0.6, 0.6, roll()), 0.09);
      continue;
    }
    // (The carousel: let go, turned, and in its place.)
    for (const [late, v] of [[0, 0.7], [0.075, 0.4], [0.145, 1]]) {
      breath(out, { at: at + late, long: 0.03, as: 'band', hz: 2300, q: 1, loud: (t) => 0.7 * v * struck(t, 0.0004, 0.004), pan: 0.1, wide: 0.2, roll });
      for (const [hz, w, falls] of [[286, 0.4, 0.014], [640, 0.22, 0.009], [1310, 0.1, 0.005]]) ring(out, at + late, hz, w * v, falls, { pan: 0.1, sets: 0.0005 });
    }
    tone(out, at + 0.01, 0.14, 175, (t) => 0.05 * Math.sin(Math.min(1, t / 0.14) * Math.PI), { pan: 0.1, soft: 0.8 });
    // …and the light of it on the screen.
    for (const hz of [[F4, Ab4], [Ab4, C5], [Bb4, Db5], [Db5, F5]][i % 4]) tone(out, at + 0.15, 1.3, hz, (t) => 0.026 * swell(t, 0.12, 1.4, 0.32), { pan: roll.between(-0.4, 0.4) });
  }
  // Somebody shifts in his seat.
  for (let t = 0.3; t < 0.62; t += 1 / roll.between(26, 60)) ring(out, t, roll.pitch(330, 520), 0.05 * roll.size(0.2), 0.006, { pan: -0.6 });
  return finish(room(out, { long: 1.5, dull: 3600, size: 0.95, after: 0.014, wet: 0.24 }), -10, { goes: 0.7 });
}

/** Head Start: fourteen columns that sort themselves. Each that is moved sounds as high as it is tall: a tune that nobody wrote, and in the end it is a scale. [at, how tall (1 … 14), where (0 … 1)]; the last row: it is done */
export function blocks(score: Score): Take {
  const out = take(LONG);
  const done = score[score.length - 1][0];
  for (const [at, tall, where] of score.slice(0, -1)) bar(out, at, FIVE[Math.min(FIVE.length - 1, Math.round(tall) - 1)], 0.8, mix(-0.65, 0.65, where));
  for (let i = 0; i < 14; i++) bar(out, done + i * 0.032, FIVE[i], 0.6 + 0.03 * i, mix(-0.65, 0.65, i / 13), 0.16);
  return finish(small(out, 0.2), -10, { goes: 0.6 });
}

/** CodeX: contest night. For everything that is solved a balloon goes up. [at, which problem, where (0 … 1)] */
export function leaderboard(score: Score): Take {
  const roll = dice(705);
  const out = take(LONG);
  for (const [at, problem, where] of score) {
    const pan = mix(-0.7, 0.7, where);
    const hz = FIVE[3 + problem];
    // (Rubber, and then what it has let go of rises.)
    breath(out, { at, long: 0.05, as: 'band', hz: 900, q: 1.4, loud: (t) => 0.3 * struck(t, 0.002, 0.012), pan, roll });
    tone(out, at, 0.34, (t) => glide(hz, hz * 2, ease(0, 0.2, t)), (t) => 0.2 * swell(t, 0.02, 1, 0.085), { pan });
    bar(out, at + 0.19, hz * 2, 0.34, pan, 0.12);
    // The board takes it in.
    for (let k = 0; k < 3; k++) ring(out, at + 0.24 + k * 0.034, roll.pitch(1700, 2600), 0.04, 0.004, { pan: 0.55 });
  }
  return finish(small(out, 0.2), -11, { goes: 0.6 });
}

/** PatternX: four terms are read; what was scattered finds its places; a question; the fourth built from the third, piece by piece; solved, and off along it. [at, 0 read · 1 falls into place · 2 asked · 3 a piece · 4 solved · 5 a step · 6 there, i] */
export function sequence(score: Score): Take {
  const roll = dice(706);
  const out = take(LONG);
  for (const [at, what, i] of score) {
    if (what === 0) for (let k = 0; k <= i; k++) bar(out, at + k * 0.03, FIVE[4 + k], 0.7, mix(-0.5, 0.5, i / 3), 0.2);
    else if (what === 1) ring(out, at, roll.pick([Bb6, F6, Eb6, Db6]) * roll.between(0.996, 1.004), 0.05, 0.02, { pan: roll.between(-0.8, 0.8) });
    else if (what === 2) {
      bar(out, at, C5, 0.7, 0.4, 0.2);
      bar(out, at + 0.09, F5, 0.8, 0.45, 0.3);
    } else if (what === 3) {
      bar(out, at, FIVE[5 + (i % 9)], 0.75, 0.42, 0.1);
      ring(out, at, 174, 0.1, 0.012, { pan: 0.42 });
    } else if (what === 4 || what === 6) for (const [hz, v] of what === 4 ? [[Bb4, 1], [Db5, 0.8], [F5, 0.8], [Bb5, 0.5]] : [[Db5, 0.8], [Ab5, 0.8], [F5, 0.7], [Db6, 0.6]]) pluck(out, at + roll.between(0, 0.03), hz, 0.7 * v, roll.between(-0.5, 0.5), 0.6);
    else bar(out, at, FIVE[Math.min(FIVE.length - 1, 2 + i)], 0.5, mix(-0.6, 0.6, (i % 12) / 11), 0.1);
  }
  return finish(small(out, 0.22), -10, { goes: 0.7 });
}

/** Open Source: a season of work, week by week, six people to a chord; then each hands it in (a rise), it is looked through (a glint) and taken in (a seat). [at, 0 a week's work · 1 handed in · 2 all of it runs, who, how much] */
export function graph(score: Score): Take {
  const roll = dice(707);
  const out = take(LONG);
  const rows = [F5, Db5, Bb4, Ab4, F4, Db4];
  for (const [at, what, who, much = 1] of score) {
    const pan = mix(-0.6, 0.6, Math.min(1, at / 2.4));
    if (what === 0) bar(out, at, rows[who] * (much > 3 ? 2 : 1), 0.2 + 0.17 * much, pan, 0.06 + 0.02 * much);
    else if (what === 1) {
      tone(out, at, 0.16, (t) => glide(rows[5 - who], rows[5 - who] * 1.5, t / 0.1), (t) => 0.09 * swell(t, 0.07, 1.2, 0.03), { pan: 0.35 });
      ring(out, at + 0.09, [Bb5, Db6, Eb6, F6, Ab5 * 2, Bb6][who], 0.12, 0.11, { pan: 0.4, sets: 0.001 });
      for (const [hz, v, falls] of [[146, 0.4, 0.024], [332, 0.2, 0.012]]) ring(out, at + 0.18, hz, v, falls, { pan: 0.3, sets: 0.001 });
    } else {
      breath(out, { at, long: 0.8, as: 'band', hz: (t) => glide(700, 4200, t / 0.32), q: 0.7, loud: (t) => 0.13 * swell(t, 0.3, 1.6, 0.12), pan: (t) => mix(-0.7, 0.7, t / 0.35), wide: 0.4, roll });
      for (const [hz, v] of [[Db4, 1], [Ab4, 0.8], [F5, 0.7], [Db6, 0.35]]) pluck(out, at + 0.31, hz, 0.8 * v, roll.between(-0.4, 0.5), 0.7);
    }
  }
  return finish(small(out, 0.2), -10, { goes: 0.7 });
}

/** CodHer: a bridge is built over a night. Each piece is set, a side at a time, and the stay it hangs on is a string that takes the load: higher and higher. Then the banks are closed, light runs out along it, and the trophy rises. [at, 0 set · 1 hung · 2 closed · 3 lit, which from the pylon, side] */
export function tables(score: Score): Take {
  const roll = dice(708);
  const out = take(LONG);
  for (const [at, what, which, side] of score) {
    const pan = side * mix(0.12, 0.85, which / 7);
    if (what === 0) {
      for (const [hz, v, falls] of [[118, 0.4, 0.03], [377, 0.2, 0.03], [1015, 0.08, 0.04], [1690, 0.05, 0.03]]) ring(out, at, hz * roll.between(0.97, 1.03), v, falls, { pan, sets: 0.0012 });
      breath(out, { at, long: 0.05, as: 'band', hz: 1300, q: 0.8, loud: (t) => 0.22 * struck(t, 0.0008, 0.008), pan, roll });
    } else if (what === 1) pluck(out, at, FIVE[Math.min(FIVE.length - 2, which + (side > 0 ? 3 : 1))], 0.62 + 0.04 * which, pan, 0.36);
    else if (what === 2) {
      for (const s of [-0.85, 0.85]) for (const [hz, v, falls] of [[82, 0.28, 0.05], [164, 0.18, 0.034], [905, 0.05, 0.05]]) ring(out, at, hz, v, falls, { pan: s, sets: 0.002 });
    } else {
      for (const s of [-1, 1]) breath(out, { at, long: 0.9, as: 'band', hz: (t) => glide(900, 5200, t / 0.36), q: 0.6, loud: (t) => 0.11 * swell(t, 0.34, 1.5, 0.16), pan: (t) => s * Math.min(1, t / 0.36), wide: 0.3, roll });
      for (const [hz, v] of [[Bb3, 1], [F4, 0.8], [Db5, 0.7], [Ab5, 0.4], [Ab3, 0.3], [F3, 0.5]]) tone(out, at + 0.1, 1.9, hz, (t) => 0.05 * v * swell(t, 0.3, 1.6, 0.42), { pan: roll.between(-0.5, 0.5) });
    }
  }
  return finish(room(out, { long: 1.5, dull: 4600, size: 0.9, after: 0.012, wet: 0.24 }), -10, { goes: 0.7 });
}
