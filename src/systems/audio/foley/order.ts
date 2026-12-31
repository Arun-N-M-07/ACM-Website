/** An order, made: every sound as loud as every other (./mix turns each down to its place). */
import { db, loudness } from './dsp';
import { MAKE, type Order } from './make';
import { MADE, type Sound } from './mix';

/** What goes back: so many moments a second, for the left ear and the right (none: one and the same). */
export interface Made {
  name: Sound;
  rate: number;
  l: Float32Array<ArrayBuffer>;
  r: Float32Array<ArrayBuffer> | null;
}

export function make({ name, score = [] }: Order): Made {
  const out = MAKE[name](score);
  const one = out.r === out.l;
  const k = db(MADE - loudness(out));
  for (const d of one ? [out.l] : [out.l, out.r]) for (let i = 0; i < d.length; i++) d[i] *= k;
  return { name, rate: out.rate, l: out.l, r: one ? null : out.r };
}
