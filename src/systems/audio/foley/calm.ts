/**
 * The pages' music. It is nobody's recording, and no piece that comes round: under it lies one long chord (./site: calm), and over that a soft string is
 * struck now and then, one note or two or three, whichever chance has out of the four harmonies they go through. So it is never the same, and never in the way
 * of somebody reading.
 */
import { about, play, round } from './index';

/** In half tones from the string's own note (F4): every one of them is in D flat major. */
const HARMONIES = [
  // D flat, with its ninth
  [-4, 3, 7, 8, 10, 12, 15],
  // B flat minor
  [-7, 0, 3, 5, 7, 12, 15],
  // G flat, open
  [-11, -4, 5, 8, 10, 12, 15],
  // A flat, waiting
  [-9, -2, 3, 5, 7, 10, 15],
];
/** So long each of them stays (s); so long between one thing said and the next. */
const STAYS = 22;
const RESTS = [2.6, 7.5];

const between = (a: number, b: number) => a + (b - a) * Math.random();

/** From now on, until what it returns is called (`soon`: how soon it is gone, s: a third of the way). */
export function calm() {
  let id = 0;
  let last = 99;
  const began = performance.now();
  // (Asked for again and again: a browser may not let it be heard before the first press.)
  const chord = () => document.hidden || round('calm', 1);
  const under = window.setInterval(chord, 900);
  const say = () => {
    id = window.setTimeout(say, between(RESTS[0], RESTS[1]) * 1000);
    if (document.hidden) return;
    const all = HARMONIES[Math.floor((performance.now() - began) / 1000 / STAYS) % HARMONIES.length];
    const many = Math.random() < 0.45 ? 1 : Math.random() < 0.65 ? 2 : 3;
    // (One after another, and mostly on up: a line, not a scatter. Never the same one twice running.)
    const from = Math.floor(Math.random() * (all.length - many));
    let delay = 0;
    for (const note of all.slice(from, from + many + 1).filter((n) => n !== last).slice(0, many)) {
      last = note;
      play('felt', { rate: 2 ** (note / 12) * about(0.0006), level: between(0.45, 1) * (note > 9 ? 0.7 : 1), pan: between(-0.55, 0.55), delay });
      delay += between(0.28, 0.9);
    }
  };
  chord();
  id = window.setTimeout(say, 1800);
  return (soon?: number) => {
    window.clearTimeout(id);
    window.clearInterval(under);
    round('calm', 0, undefined, soon);
  };
}
