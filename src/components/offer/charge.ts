/**
 * The charge in the two pills: electricity that breaks out of the glass, forks, goes to ground on the hand and feels its
 * way to the words. Red is heavy and angular; blue is finer, whiter and more restless.
 *
 * It is grown on the spot for the shape of the screen, from a few numbers (sent as paths, it would weigh more than the
 * rest of the page): a way that is broken at uneven points, scale after scale, and forks forward as it goes, each fork
 * thinner, shorter and dimmer. A pill has three strikes, picked by eye out of many, so that its arc can jump from one to
 * the next: change `strikes` for others.
 *
 * Like start.ts, this function is also sent as text inside the page (OfferStart) and runs before the site's JavaScript
 * arrives. So it uses nothing from outside itself, and no syntax the oldest supported browsers lack. How it flickers and
 * surges is in offer.css; when, in start.ts.
 */
import type { Pill, View } from './art';

type Point = [x: number, y: number];
type Line = Point[];

interface Source {
  /** The round end of the capsule: its middle, its radius, and which way it points (degrees: 0 right, 90 down). */
  mid: Point;
  radius: number;
  axis: number;
  /** The way its main arc is steered, from the glass to the words. */
  way: Line;
  /** Its great forks: how far along that way, at what angle to it, how long. */
  forks: [at: number, angle: number, long: number][];
  /** Where it jumps to the skin beside it. */
  ground: Line;
  strikes: number[];
}

export function drawCharge(view: View, pill: Pill): string {
  const tall = view === 'tall';
  /** What the picture covers of the drawing: x, y, width, height, in its units. The tall picture's are finer, so there everything is drawn a little larger. */
  const frame = tall ? [0, -256, 720, 1536] : [0, 0, 1280, 720];
  const scale = tall ? 1.3 : 1;

  const sources: Record<Pill, Source> = tall
    ? {
        red: {
          mid: [292, 391], radius: 29, axis: 191.8,
          way: [[263.6, 388], [220, 462], [240, 556], [202, 640], [232, 716], [210, 786]],
          forks: [[0.12, 34, 120], [0.42, -34, 130], [0.66, 36, 90]],
          ground: [[272, 412], [276, 470], [292, 520]],
          strikes: [8, 20, 5],
        },
        blue: {
          mid: [463, 406], radius: 29, axis: -31.8,
          way: [[488, 391], [552, 428], [590, 505], [562, 600], [610, 690], [584, 786], [596, 864], [510, 957]],
          forks: [[0.12, -50, 112], [0.44, 38, 150], [0.62, -36, 96]],
          ground: [[482, 414], [512, 452], [548, 486]],
          strikes: [23, 6, 14],
        },
      }
    : {
        red: {
          mid: [583, 364], radius: 23.5, axis: 192.9,
          way: [[560.6, 360], [518, 334], [468, 346], [418, 298], [364, 322], [330, 352], [290, 372]],
          forks: [[0.36, 44, 205], [0.62, 36, 120], [0.2, -40, 110]],
          ground: [[566, 380], [540, 412], [520, 452]],
          strikes: [11, 13, 15],
        },
        blue: {
          mid: [720, 379], radius: 24, axis: -33.5,
          way: [[740.5, 366], [776, 328], [824, 344], [870, 306], [918, 338], [967, 351]],
          forks: [[0.2, -50, 185], [0.42, 42, 140], [0.66, -40, 80]],
          ground: [[735, 398], [757, 432], [770, 470]],
          strikes: [6, 14, 9],
        },
      };
  const { mid, radius, axis, way, forks, ground, strikes } = sources[pill];

  /** How each behaves: how far a break strays (of its piece's length); the shortest and the longest piece left whole; small forks, twigs to a fork, hairs; the width of its main arc. */
  const { stray, piece, small, twigs, hairs, width } = {
    red: { stray: 0.205, piece: [4.5, 12], small: 4, twigs: 1, hairs: 9, width: 2.9 },
    blue: { stray: 0.175, piece: [2.6, 6.5], small: 6, twigs: 1.5, hairs: 18, width: 2.3 },
  }[pill];
  /** Their light: in the air, close to the arc, at its far ends, the arc itself, and its bright middle from the glass outwards. */
  const { air, near, far, arc, core } = {
    red: { air: '#7d000c', near: '#c4000a', far: '#960808', arc: '#ea1711', core: ['#ffd2c8', '#ff7f6b', '#fa2c1f'] },
    blue: { air: '#0636d8', near: '#1a5cff', far: '#2a63e8', arc: '#4f97ff', core: ['#ffffff', '#d4e6ff', '#86b6ff'] },
  }[pill];

  // ── Growing it ───────────────────────────────────────────────────────────

  const rad = Math.PI / 180;
  /** Chance, but the same every time for the same number. */
  const dice = (seed: number) => {
    let a = seed;
    const roll = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      roll,
      between: (from: number, to: number) => from + (to - from) * roll(),
      /** Mostly near 0, seldom beyond ±2. */
      bell: () => (roll() + roll() + roll() + roll() - 2) * 1.73,
    };
  };
  const from = (p: Point, turn: number, long: number): Point => [p[0] + Math.cos(turn) * long, p[1] + Math.sin(turn) * long];
  const reach = (line: Line) => Math.hypot(line[line.length - 1][0] - line[0][0], line[line.length - 1][1] - line[0][1]);

  const grow = (seed: number) => {
    const { roll, between, bell } = dice(seed * 977 + (pill === 'red' ? 0 : 61));

    /** Carries a line on to a point, and breaks the way there, and each piece of it, again and again. */
    const crack = (line: Line, to: Point, wild: number, fine: number[]) => {
      const a = line[line.length - 1];
      const [dx, dy] = [to[0] - a[0], to[1] - a[1]];
      const long = Math.hypot(dx, dy);
      if (long < between(fine[0], fine[1])) {
        line.push(to);
        return;
      }
      const t = between(0.32, 0.68);
      const off = Math.max(-0.42, Math.min(0.42, bell() * wild)) * (long > 90 ? 0.75 : 1);
      crack(line, [a[0] + dx * t - dy * off, a[1] + dy * t + dx * off], wild, fine);
      crack(line, to, wild, fine);
    };
    const through = (points: Line, wild = stray, fine = piece) => {
      const line: Line = [points[0]];
      for (let i = 1; i < points.length; i++) crack(line, points[i], wild, fine);
      return line;
    };
    /** Off a line: forwards at an angle, bending back towards the way the line is going. */
    const fork = (line: Line, at: number, angle: number, long: number, wild = stray, fine = piece) => {
      const i = Math.max(1, Math.min(line.length - 2, Math.round(at * (line.length - 1))));
      const [a, b] = [line[Math.max(0, i - 7)], line[Math.min(line.length - 1, i + 7)]];
      const along = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const m = from(line[i], along + angle * rad, long * 0.45);
      return through([line[i], m, from(m, along + angle * rad * 0.55, long * 0.55)], wild, fine);
    };

    const sway = 9 * scale;
    const main = through(way.map((p, i): Point => (i && i < way.length - 1 ? [p[0] + bell() * sway, p[1] + bell() * sway] : p)));
    const span = reach(way);

    // Its great forks, always; a few small ones; and one that goes to ground on the hand.
    const arms = forks.map(([at, angle, long]) => fork(main, at + bell() * 0.03, angle + bell() * 7, long * between(0.82, 1.12)));
    let side = roll() < 0.5 ? -1 : 1;
    for (let i = 0; i < small; i++) {
      side = roll() < 0.75 ? -side : side;
      const at = 0.1 + (0.8 * (i + between(0.1, 0.9))) / small;
      arms.push(fork(main, at, side * between(18, 48), span * between(0.12, 0.3) * (1 - at * 0.4)));
    }
    arms.push(through(ground));

    // Twigs on those, twigs on the twigs, and hairs everywhere.
    const twig: Line[] = [];
    const hair: Line[] = [];
    arms.forEach((arm) => {
      const long = reach(arm);
      let turn = roll() < 0.5 ? -1 : 1;
      for (let i = Math.min(5, Math.round((long / 46) * between(0.7, 1.3) * twigs)); i > 0; i--) {
        turn = -turn;
        const t = fork(arm, between(0.15, 0.9), turn * between(20, 55), long * between(0.18, 0.42), stray * 1.1, [piece[0] * 0.8, piece[1] * 0.8]);
        twig.push(t);
        if (roll() < 0.5) hair.push(fork(t, between(0.3, 0.8), -turn * between(25, 60), reach(t) * between(0.3, 0.6), stray * 1.1, [2, 4.5]));
      }
    });
    for (let i = 0; i < hairs; i++) {
      const host = roll() < 0.6 ? main : arms[Math.floor(roll() * arms.length)];
      hair.push(fork(host, between(0.06, 0.97), (roll() < 0.5 ? -1 : 1) * between(28, 80), between(5, 20) * scale, 0.24, [2, 4]));
    }
    // It feels for the words with a few fine tips…
    const [tip, before] = [main[main.length - 1], main[main.length - 9]];
    const heading = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
    [-46, -12, 34].forEach((a) => {
      const end = from(tip, heading + (a + bell() * 9) * rad, between(10, 24) * scale);
      hair.push(through([main[main.length - 1 - Math.floor(between(0, 5))], end], 0.22, [2, 5]));
    });
    // …and leaves the glass at several places, which run together.
    const roots = [[-64, 0.13], [-30, 0.07], [34, 0.08], [66, 0.15]]
      .filter(() => roll() < 0.86)
      .map(([angle, at]) => {
        const a = from(mid, (axis + angle + between(-8, 8)) * rad, radius);
        const b = main[Math.round(at * between(0.7, 1.2) * main.length)];
        return through([a, from([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], (axis + angle) * rad, 9 * scale), b], 0.17, [2.2, 6]);
      });
    // And a few sparks fly off.
    const sparks = [0, 1, 2, 3, 4, 5, 6].map(() => ({ at: from(mid, (axis + bell() * 52) * rad, radius + between(8, 58) * scale), size: between(0.45, 1.05) * scale, light: between(0.5, 1) }));
    return { main, arms, twig, hair, roots, sparks, span };
  };

  // ── Lighting it ──────────────────────────────────────────────────────────

  const units = (n: number) => +n.toFixed(3);
  const short = (n: number) => Math.round(n * 10) / 10;
  /** A line as a path; or only the first part of it, or only every nth point. */
  const path = (line: Line, part = 1, nth = 1) => {
    const end = Math.max(2, Math.round(line.length * part)) - 1;
    let d = `M${short(line[0][0])} ${short(line[0][1])}`;
    for (let i = nth; i < end; i += nth) d += `L${short(line[i][0])} ${short(line[i][1])}`;
    return d + `L${short(line[end][0])} ${short(line[end][1])}`;
  };
  const paths = (lines: Line[], part = 1) => lines.map((line) => path(line, part)).join('');
  const stroke = (d: string, ink: string, width: number, light: number, more = '') =>
    `<path d="${d}" stroke="${ink}" stroke-width="${units(width * scale)}" stroke-opacity="${light}"${more}/>`;
  /** A piece of the drawing (x, y, width, height), as a picture of its own laid over the same place. */
  const lay = (kind: string, n: number, box: number[], inside: string) =>
    `<svg class="${kind}" data-n="${n}" viewBox="${box.map(short).join(' ')}" style="left:${units(((box[0] - frame[0]) / frame[2]) * 100)}%;top:${units(((box[1] - frame[1]) / frame[3]) * 100)}%;width:${units((box[2] / frame[2]) * 100)}%;height:${units((box[3] / frame[3]) * 100)}%">${inside}</svg>`;
  /** The least of it that holds these lines, with room for their glow. */
  const around = (lines: Line[], room: number) => {
    let [l, t, r, b] = [1e9, 1e9, -1e9, -1e9];
    lines.forEach((line) =>
      line.forEach(([x, y]) => {
        l = Math.min(l, x);
        t = Math.min(t, y);
        r = Math.max(r, x);
        b = Math.max(b, y);
      }),
    );
    return [l - room, t - room, r - l + 2 * room, b - t + 2 * room];
  };
  /** Wide, faint strokes over one another make its glow, so that no blur has to be worked out for it. [width, how strong] */
  const glow = {
    main: [[47, 0.026], [33, 0.032], [23, 0.04], [16.5, 0.05], [12, 0.064], [8.8, 0.082], [6.6, 0.11], [5, 0.15], [3.8, 0.2]],
    arms: [[17, 0.026], [11, 0.036], [7, 0.055], [4.4, 0.09], [2.8, 0.13]],
    roots: [[9, 0.05], [5, 0.09], [2.8, 0.16]],
  };

  const strike = (seed: number, n: number) => {
    const { main, arms, twig, hair, roots, sparks, span } = grow(seed);
    const [x, y] = main[0];
    /** Every colour weakens with its distance from the pill: [how far, colour, how strong]. */
    const fading = (name: string, stops: [number, string, number][]) =>
      `<radialGradient id="offer-${pill}-${n}-${name}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${Math.round(span * 1.08)}">` +
      stops.map(([at, colour, light]) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${light}"/>`).join('') +
      '</radialGradient>';
    const lit = (name: string) => `url(#offer-${pill}-${n}-${name})`;
    const [whole, half, root] = [paths(arms), paths(arms, 0.5), paths(roots)];
    const box = around([main].concat(arms, twig, hair, roots), 20 * scale);

    const arcs =
      '<defs>' +
      fading('air', [[0, air, 1], [0.6, air, 0.75], [1, air, 0.12]]) +
      fading('near', [[0, near, 1], [0.6, near, 0.8], [1, near, 0.25]]) +
      fading('arc', [[0, arc, 1], [0.5, arc, 0.96], [1, far, 0.85]]) +
      fading('thin', [[0, arc, 0.9], [0.5, far, 0.85], [1, far, 0.45]]) +
      fading('core', [[0, core[0], 1], [0.35, core[1], 0.95], [0.75, core[2], 0.85], [1, core[2], 0.45]]) +
      '</defs>' +
      // (The wider the glow, the fewer kinks it need follow.)
      glow.main.map(([w, light]) => stroke(path(main, 1, w > 20 ? 5 : w > 9 ? 3 : w > 6 ? 2 : 1), lit(w > 9 ? 'air' : 'near'), w, light)).join('') +
      glow.arms.map(([w, light]) => stroke(whole, lit('near'), w, light)).join('') +
      glow.roots.map(([w, light]) => stroke(root, lit('near'), w, light)).join('') +
      stroke(paths(hair), lit('thin'), 0.45, 0.75) +
      stroke(paths(twig), lit('thin'), 0.6, 0.9) +
      stroke(whole, lit('thin'), 0.85, 1) +
      stroke(half, lit('arc'), 1.3, 1) +
      stroke(half, lit('core'), 0.5, 0.6) +
      stroke(root, lit('arc'), 0.95, 0.95) +
      stroke(root, lit('core'), 0.42, 0.9) +
      // The main arc: thinner after every stretch, and brightest in the middle.
      [[1, 0.42], [0.8, 0.58], [0.58, 0.74], [0.36, 0.9], [0.18, 1.1]].map(([part, w]) => stroke(path(main, part), lit('arc'), width * w, 1)).join('') +
      [[1, 0.2, 0.9], [0.62, 0.3, 0.9], [0.32, 0.44, 0.95]].map(([part, w, light]) => stroke(path(main, part), lit('core'), width * w, light)).join('');

    /**
     * A pulse: a piece of light sent along the main arc, and on into its great forks as it passes them. Its way is laid
     * in short stretches, each taking the light over from the last: iPhones begin a dash anew every hundred corners or so
     * of a longer line, and one pulse becomes three. [colour, width, how strong, how long (of the whole way)]
     */
    const sent = (line: Line, at: number, takes: number, light: [string, number, number, number][]) => {
      const steps = line.map((p, i) => (i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0));
      const sum = (some: number[]) => some.reduce((a, b) => a + b, 0);
      const all = sum(steps);
      let [d, gone] = ['', 0];
      for (let i = 0; i < line.length - 1; i += 40) {
        const some = sum(steps.slice(i + 1, i + 41)) / all;
        light.forEach(([ink, w, strong, long]) => {
          const own = long / some;
          d += stroke(path(line.slice(i, i + 41)), ink, w, strong, ` stroke-linecap="${w > 3 ? 'butt' : 'round'}" pathLength="1" style="--at:${units(at + gone * takes)};--takes:${units(some * takes)};--for:${units(some * takes * (1 + own))};--long:${units(own)};--from:${units(own + 0.01)}"`);
        });
        gone += some;
      }
      return d;
    };
    const pulse =
      sent(main, 0, 1, [[near, 11, 0.16, 0.08], [arc, 4.4, 0.45, 0.14], [core[1], 2.1, 0.95, 0.2], [core[0], 1.2, 1, 0.1]]) +
      forks.map(([at], i) => sent(arms[i], at, Math.max(0.35, reach(arms[i]) / span), [[near, 5, 0.18, 0.3], [core[1], 1.1, 0.85, 0.4]])).join('');

    const flying = sparks
      .map(({ at, size, light }, i) => `<circle cx="${short(at[0])}" cy="${short(at[1])}" r="${units(size * 3)}" fill="${near}" fill-opacity=".18"/><circle cx="${short(at[0])}" cy="${short(at[1])}" r="${units(size)}" fill="${i % 2 ? core[1] : arc}" fill-opacity="${units(light)}"/>`)
      .join('');
    const wide = radius + 70 * scale;

    return lay('arc', n, box, arcs) + lay('pulse', n, box, pulse) + lay('sparks', n, [mid[0] - wide, mid[1] - wide, wide * 2, wide * 2], flying);
  };

  const wide = 130 * scale;
  const place = `left:${units(((way[0][0] - wide - frame[0]) / frame[2]) * 100)}%;top:${units(((way[0][1] - wide - frame[1]) / frame[3]) * 100)}%;width:${units(((wide * 2) / frame[2]) * 100)}%;height:${units(((wide * 2) / frame[3]) * 100)}%`;
  return `<div class="offer-charge" data-pill="${pill}"><i class="glow" style="${place}"></i><div class="live">${strikes.map(strike).join('')}</div></div>`;
}
