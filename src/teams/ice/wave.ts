/**
 * What a cursor does to the ice of one card: a wave runs out from its way, lights the net as it goes through it, takes the frost off the
 * glass, and is gone; behind it the net glows on for a moment, and the frost comes back.
 *
 * Every knot is told when the front will be with it, as the cursor goes by: the time from the nearest point of its way (`stroke`). So there is
 * nothing to work out for the air between, it is the same at any frame rate, and a knot that two waves are on their way to has the first of
 * them, or the stronger. A front is where there is suddenly more: where one has only just been the next is duller, and a cursor that goes on
 * and on has one front, however slow it is.
 *
 * Numbers in, bytes out (`bytes`: a small picture, a point a knot), and nothing here knows of a screen. Asleep it is not asked for anything.
 */
import { ICE } from './config';
import type { Net } from './net';

const NEVER = Infinity;
/** Under this there is nothing to see of a wave. */
const FAINT = 0.08;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** So much more than it had just now has to be there before a knot flashes again. */
const MORE = 0.06;
/** How much of the frost a wave of this strength takes with it. */
const bares = (strength: number) => ease(FAINT, 0.2, strength);

/** A field of soft hills (0..1): where a front runs ahead and where it hangs back. */
function hills(x: number, y: number) {
  return 0.5 + 0.25 * (Math.sin(x * 2.9 + 1.3 * Math.sin(y * 2.1)) + Math.sin(y * 3.7 + 1.7 * Math.sin(x * 1.9 + 2)));
}

/** How long a front takes to each knot (s a metre): the same for every card's. */
const paces = new WeakMap<Net, Float32Array>();
function paceOf(net: Net) {
  let slow = paces.get(net);
  if (!slow) {
    const { pace, uneven } = ICE.wave;
    slow = new Float32Array(net.across * net.down);
    for (let i = 0; i < slow.length; i++) slow[i] = (1 + uneven * 2 * (hills(net.at[i * 2], net.at[i * 2 + 1]) - 0.5)) / pace;
    paces.set(net, slow);
  }
  return slow;
}

/** How long ago the front was with a knot is told from this long before (less than nothing) to this long after (s), in one byte. */
export const AGES = [-0.15, 0.35] as const;
const [EARLY, LATE] = AGES;

export class Wave {
  /**
   * Four bytes a knot: how long ago the front was there (AGES: it may be on its way still), how bright that is, how bright what is left of
   * the light is (both as a screen shows them), and how much of the frost is gone.
   */
  readonly bytes: Uint8Array;
  /** Something of it is still to be seen, or to come. */
  awake = false;
  private now = 0;
  private readonly n: number;
  private readonly slow: Float32Array;
  /** For each knot: when the next front is due and how strong, when the last was there and how strong; the glow left of it, how spent it is; its frost, and how much longer that stays away. */
  private readonly due: Float64Array;
  private readonly force: Float32Array;
  private readonly was: Float64Array;
  private readonly strong: Float32Array;
  private readonly glow: Float32Array;
  private readonly spent: Float32Array;
  private readonly bare: Float32Array;
  private readonly away: Float32Array;

  constructor(private readonly net: Net) {
    const n = (this.n = net.across * net.down);
    this.bytes = new Uint8Array(n * 4);
    this.slow = paceOf(net);
    this.due = new Float64Array(n).fill(NEVER);
    this.force = new Float32Array(n);
    this.was = new Float64Array(n).fill(-NEVER);
    this.strong = new Float32Array(n);
    this.glow = new Float32Array(n);
    this.spent = new Float32Array(n);
    this.bare = new Float32Array(n);
    this.away = new Float32Array(n);
  }

  /** The cursor has gone from one point of the card to another in the last `took` seconds (m from its middle, y up), this hard (0..1). */
  stroke(x0: number, y0: number, x1: number, y1: number, took: number, hard: number) {
    if (hard < FAINT) return;
    const { n, slow, due, force, glow, spent, away, now } = this;
    const { at } = this.net;
    const { fade, pace, uneven, rested } = ICE.wave;
    const { left } = ICE.light;
    const wx = x1 - x0;
    const wy = y1 - y0;
    const ww = wx * wx + wy * wy;
    const { broad } = ICE.hand;
    const reach = broad + (Math.log(hard / FAINT) * fade * pace) / (1 - uneven);
    for (let i = 0; i < n; i++) {
      const px = at[i * 2] - x0;
      const py = at[i * 2 + 1] - y0;
      const k = ww > 0 ? Math.min(1, Math.max(0, (px * wx + py * wy) / ww)) : 1;
      const dx = px - wx * k;
      const dy = py - wy * k;
      const dd = dx * dx + dy * dy;
      if (dd > reach * reach) continue;
      const late = Math.max(0, Math.sqrt(dd) - broad) * slow[i];
      const is = hard * Math.exp(-late / fade);
      if (is < FAINT) continue;
      const when = now - took * (1 - k) + late;
      if (spent[i] > 0 && is - spent[i] * Math.exp(Math.min(0, now - when) / rested) < MORE) {
        // (Nothing new there: what is left of the last one is kept up.)
        glow[i] = Math.max(glow[i], is * left);
        away[i] = Math.max(away[i], ICE.frost.away * is);
        continue;
      }
      // (One that is on its way already is only given up for one that is sooner and not much weaker, or plainly stronger.)
      if (due[i] !== NEVER && is < force[i] * (when < due[i] ? 0.6 : 1.3)) continue;
      due[i] = when;
      force[i] = is;
    }
    this.awake = true;
  }

  /** On by `dt` seconds. */
  step(dt: number) {
    const { n, due, force, was, strong, glow, spent, bare, away, bytes } = this;
    const { light, frost, wave } = ICE;
    const now = (this.now += dt);
    const glows = Math.exp(-dt / light.leftFor);
    const rests = Math.exp(-dt / wave.rested);
    /** The time a front takes from knot to knot: so long before it is with one, that one's frost begins to go. */
    const cross = this.net.dx / wave.pace;
    let any = false;
    for (let i = 0; i < n; i++) {
      glow[i] *= glows;
      spent[i] *= rests;
      if (away[i] > 0) away[i] -= dt;
      else if (bare[i] > 0) bare[i] = Math.max(0, bare[i] - dt / frost.back);
      let to = due[i] - now;
      if (to <= 0) {
        // It is there.
        const is = Math.max(0, force[i] - spent[i]);
        was[i] = due[i];
        strong[i] = is;
        away[i] = frost.away;
        glow[i] = Math.max(glow[i], force[i] * light.left);
        spent[i] = Math.max(spent[i], force[i]);
        bare[i] = Math.max(bare[i], bares(force[i]));
        due[i] = to = NEVER;
      } else if (to < cross) bare[i] = Math.max(bare[i], bares(force[i]) * (1 - to / cross));
      // Told of the front that is almost there, or else of the last.
      const next = to < -EARLY;
      const ago = next ? -to : Math.min(LATE, now - was[i]);
      const lit = next ? Math.max(0, force[i] - spent[i]) : ago < LATE ? strong[i] : 0;
      const k = i * 4;
      bytes[k] = ((ago - EARLY) / (LATE - EARLY)) * 255;
      bytes[k + 1] = lit * 255;
      bytes[k + 2] = glow[i] * 255;
      bytes[k + 3] = bare[i] * 255;
      if (lit > 0 || glow[i] > 0.004 || bare[i] > 0 || due[i] !== NEVER) any = true;
    }
    if (!any) this.still();
  }

  /** At rest, at once. */
  still() {
    this.due.fill(NEVER);
    this.was.fill(-NEVER);
    for (const a of [this.strong, this.glow, this.spent, this.bare, this.away, this.bytes]) a.fill(0);
    this.now = 0;
    this.awake = false;
  }
}
