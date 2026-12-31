/**
 * What is heard of the beads (systems/audio/foley/crew: sand, drops; PlaceSounds plays them). Those on their way run like sand that is poured, as loud as the
 * hand is quick, and die away as they slow down. And each is heard as it comes home: after a light touch in half a second, after a full stroke most of
 * them after a second and a third (it was counted, by the rule they move by: ./matter). There is one sound of each kind for all the cards, always the same,
 * and only this turns it up and down: so nothing can pile up, however wildly a hand goes over them.
 */

/** What comes home when: so much of it in each of the next pieces of time, this long (s). */
const PIECE = 0.05;
const due = new Float32Array(44);
let now = 0;
let part = 0;
/** What the hand does in this frame (0..1), and where on the screen (−1 left … 1 right). */
let hard = 0;
let side = 0;

/** How loud each is just now (0..1), where, and how high the sand runs (1: as it was made). */
export const beadSound = { sand: 0, drops: 0, pan: 0, rate: 1 };

/** A hand goes through one of the cards: this hard, there. (Beads/stage tells of it, frame by frame.) */
export function stir(force: number, x: number) {
  hard = Math.max(hard, force);
  side = x;
}

/** How many come home so long after they were taken along (pieces), and how that spreads. */
const HOME = [9, 27];
const SPREAD = [6, 7];

/** A frame on. */
export function hearBeads(dt: number) {
  const s = beadSound;
  const force = hard;
  hard = 0;
  // The sand: there with the hand, and slower to settle than the hand is to leave.
  s.sand += (force - s.sand) * (1 - Math.exp(-dt / (force > s.sand ? 0.07 : 0.42)));
  if (!force && s.sand < 1e-3) s.sand = 0;
  s.rate = 0.9 + 0.2 * s.sand;
  if (force) {
    s.pan += (side * 0.6 - s.pan) * (1 - Math.exp(-dt / 0.12));
    // (A light touch leaves them near; a full one sends them far, and only some are soon back.)
    for (const [i, share] of [[0, 1 - 0.65 * force], [1, 0.65 * force]] as const) {
      const from = HOME[i] - SPREAD[i];
      for (let k = from; k <= HOME[i] + SPREAD[i]; k++) due[(now + k) % due.length] += (force * share * dt * (1 - Math.abs(k - HOME[i]) / (SPREAD[i] + 1))) / SPREAD[i];
    }
  }
  part += dt;
  while (part >= PIECE) {
    part -= PIECE;
    due[now] = 0;
    now = (now + 1) % due.length;
  }
  // (All of a stroke that lasts half a second, home within as long: that is as many as there ever are.)
  const lands = Math.min(1, due[now] / 0.036);
  s.drops += (lands - s.drops) * (1 - Math.exp(-dt / 0.06));
  if (!lands && s.drops < 1e-3) s.drops = 0;
}
