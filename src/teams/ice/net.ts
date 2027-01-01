/**
 * The net in the ice: knots all over a card, no three of them in a row, and threads that make triangles of them.
 *
 * It is the same for every card, and every time. A knot has its place in rows (each second row half a step along), so that what is known of
 * the knots is a small picture that the card's glass can read as well (glass.ts); from there each strays a little; and then they are tied
 * as near ones are: no thread is left that a shorter, better one could take the place of (Delaunay's rule, by turning one thread at a time).
 */
export interface Net {
  /** How many knots: in a row, and rows. */
  across: number;
  down: number;
  /** The first knot's place on the card, before it strayed (m from the card's middle, y up), and the step to the next, along and up. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Where every knot is: x, y. */
  at: Float32Array;
  /** The threads: from which knot to which. */
  threads: Uint16Array;
}

/** Chance that is the same every time (0..1). */
const chance = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function weave(w: number, h: number, cell: number, stray: number): Net {
  const dx = cell;
  const dy = (cell * Math.sqrt(3)) / 2;
  // (One row more all round than there is card: threads go on over its edge, and are cut there.)
  const across = Math.ceil(w / dx) + 3;
  const down = Math.ceil(h / dy) + 3;
  const x = (-(across - 1.5) * dx) / 2;
  const y = (-(down - 1) * dy) / 2;
  const n = across * down;
  const at = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / across);
    const turn = chance(i, 1) * Math.PI * 2;
    const off = Math.sqrt(chance(i, 2)) * stray * cell;
    at[i * 2] = x + ((i % across) + (row % 2) * 0.5) * dx + Math.cos(turn) * off;
    at[i * 2 + 1] = y + row * dy + Math.sin(turn) * off;
  }

  // Every thread: its two ends, and the knots over against it on either side (−1: none). It is found by its ends, in a table.
  const ends = new Int32Array(n * 6);
  const sides = new Int32Array(n * 6).fill(-1);
  let many = 0;
  const table = new Int32Array(1 << Math.ceil(Math.log2(n * 12))).fill(-1);
  const place = (a: number, b: number) => {
    const [lo, hi] = a < b ? [a, b] : [b, a];
    for (let k = (Math.imul(lo * n + hi, 0x9e3779b1) >>> 8) & (table.length - 1); ; k = (k + 1) & (table.length - 1)) {
      const t = table[k];
      if (t < 0 || (ends[t * 2] === lo && ends[t * 2 + 1] === hi)) return k;
    }
  };
  const tie = (t: number, a: number, b: number) => {
    table[place(a, b)] = t;
    ends[t * 2] = Math.min(a, b);
    ends[t * 2 + 1] = Math.max(a, b);
  };
  const face = (a: number, b: number, c: number) => {
    let t = table[place(a, b)];
    if (t < 0) tie((t = many++), a, b);
    sides[t * 2 + (sides[t * 2] < 0 ? 0 : 1)] = c;
  };
  const triangle = (a: number, b: number, c: number) => {
    face(a, b, c);
    face(b, c, a);
    face(c, a, b);
  };
  for (let j = 0; j < down - 1; j++) {
    for (let i = 0; i < across - 1; i++) {
      const a = j * across + i;
      const c = a + across;
      if (j % 2) {
        triangle(a, a + 1, c + 1);
        triangle(a, c + 1, c);
      } else {
        triangle(a, a + 1, c);
        triangle(a + 1, c + 1, c);
      }
    }
  }
  /** Is d within the circle through a, b and c? Then a–b is the wrong thread for these four, and c–d the right one. */
  const wrong = (a: number, b: number, c: number, d: number) => {
    const dx0 = at[d * 2];
    const dy0 = at[d * 2 + 1];
    const ax = at[a * 2] - dx0;
    const ay = at[a * 2 + 1] - dy0;
    const bx = at[b * 2] - dx0;
    const by = at[b * 2 + 1] - dy0;
    const cx = at[c * 2] - dx0;
    const cy = at[c * 2 + 1] - dy0;
    const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
    return ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0 ? det : -det) > 1e-12;
  };
  const instead = (a: number, b: number, was: number, is: number) => {
    const t = table[place(a, b)];
    sides[t * 2 + (sides[t * 2] === was ? 0 : 1)] = is;
  };
  for (let round = 0, turned = 1; turned && round < 8; round++) {
    turned = 0;
    for (let t = 0; t < many; t++) {
      const c = sides[t * 2];
      const d = sides[t * 2 + 1];
      if (d < 0) continue;
      const a = ends[t * 2];
      const b = ends[t * 2 + 1];
      if (!wrong(a, b, c, d)) continue;
      instead(a, c, b, d);
      instead(b, c, a, d);
      instead(a, d, b, c);
      instead(b, d, a, c);
      // (It never comes back as it was, so its old place in the table can stay.)
      tie(t, c, d);
      sides[t * 2] = a;
      sides[t * 2 + 1] = b;
      turned++;
    }
  }

  // (Those that don't touch the card at all are left out.)
  const on = (i: number) => Math.abs(at[i * 2]) < w / 2 && Math.abs(at[i * 2 + 1]) < h / 2;
  const threads: number[] = [];
  for (let t = 0; t < many; t++) if (on(ends[t * 2]) || on(ends[t * 2 + 1])) threads.push(ends[t * 2], ends[t * 2 + 1]);
  return { across, down, x, y, dx, dy, at, threads: Uint16Array.from(threads) };
}
