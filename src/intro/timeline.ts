/**
 * The opening's beat sheet.
 *
 * The opening is the first stretch of the journey's scroll track
 * (config/timeline.ts): the visitor's scroll is the only clock. Every beat
 * below is a position on that stretch, in "beats" — one beat normally takes
 * INTRO_VH_PER_BEAT viewport-heights of scrolling (a wheel's notch is worth
 * about three) — so the whole film is a pure function of scroll progress: stop
 * scrolling and it stops, scroll back and it plays backwards, at the
 * visitor's own speed.
 *
 *   01 Arrival    the prologue, on the ground in the mist: something rolls in
 *                 out of the fog and comes to rest; it releases a pressurised
 *                 purple gas, and the gas itself becomes "22 YEARS AGO" before
 *                 it dissolves into the mist — then the world, in mist
 *   02 The Story  four fragments of an archive, each read and burnt; after the
 *                 second ("Within CEG, a community was born."), a stone in the
 *                 mist carries the chapter's name
 *   03 CEG        the last fragment burns and the mist clears: the red
 *                 building, held; a glide over the fountain pool to hover
 *                 before the tower
 *   04 Ascent     straight up the face of the tower, over the campus, through
 *                 the cloud, out above it; levelling into a flight over the
 *                 sea of cloud, where ACM-CEG stands, huge, and is held
 *   05 Descent    straight down again through the cloud onto the glass
 *                 light-well, which opens; down its shaft into the lobby; the
 *                 EVENTS door opens; through it into the Events
 *
 * The spacing is the pacing. Moments get room in proportion to their weight
 * (a fragment is legible for about six beats, the building is held, the rise
 * and the fall are long), and the camera's own speed is keyed so that what
 * the eye sees changes at a steady rate — slow near things, faster where the
 * ground is far away.
 */

/** Viewport-heights of scrolling per beat. (What a wheel's notch is worth: systems/scroll/filmGlide.) */
export const INTRO_VH_PER_BEAT = 10;
/**
 * The fastest the opening's camera follows the page (beats per second), where the page isn't already moved at the film's own
 * pace (introPaceAt): by the browser's keys, a scrollbar, a fling that comes in from the hall. It never cuts; and it goes
 * faster by INTRO_CATCH_UP for every beat it is more than INTRO_REACH behind, so that it is never seconds behind.
 */
export const INTRO_MAX_BEATS_PER_SECOND = 16;
export const INTRO_REACH = 6;
export const INTRO_CATCH_UP = 2;

/** Where the score starts when the visitor enters with sound (s into the recording). */
export const SCORE_IN = 70.0;

export const T = {
  /**
   * Before the film: a margin of its mist, which nobody scrolls into. (The page has something of itself above
   * the film's first frame, so a pull there is no pull at the top of a page.)
   */
  mist: -55,
  // 01 Arrival — the prologue lives on the beats before 0, so every beat of the story keeps its place.
  /** The film begins: the camera almost on the ground, in the mist. */
  prologue: -44,
  /** Something rolls in out of the fog, touching down… */
  roll: -42,
  /** …slows, and comes to rest. */
  rest: -33,
  /** Pressure: the seam wakes, the canister trembles. */
  pressure: -30.5,
  /** The release: the smog floods the air, and the camera rises into it. */
  release: -28,
  /** The smog begins to take the shape of words… */
  form: -19,
  /** …readable, while the camera travels slowly through the smog towards them… */
  legible: -13,
  /** …and they loosen back into smog… */
  dissolve: -8,
  /** …gone; the smog remains (and stays, thinning, through the first two sheets). */
  mixed: -3,
  story1: 4,
  // 02 The Story
  story2: 19,
  /** The second fragment burns; the camera turns towards a stone in the mist… */
  acmTurn: 33,
  /** …it comes out of the mist… */
  acm: 36,
  /** …its uplight wakes and a light runs across the name… */
  acmLit: 41,
  /** …held… */
  acmHold: 44,
  /** …and the camera moves on past it. */
  acmOut: 50,
  acmGone: 56,
  story3: 55,
  story4: 70,
  /** The mist begins to thin behind the last fragment… */
  build: 72,
  /** …and, the last fragment burnt, clears. */
  clearing: 84,
  // 03 CEG
  reveal: 92,
  heroEnd: 103,
  /** The glide over the pool towards the building… */
  approach: 103,
  /** …hovering over the plaza before the tower. */
  hover: 116,
  // 04 Ascent
  /** Straight up. */
  rise: 120,
  /** Into the cloud's base on the way up… */
  cloudIn: 132,
  /** …out of its top. */
  cloudOut: 135.5,
  /** Above the cloud: the rise levels out into flight over the sea of cloud. */
  apex: 138,
  /** Warm cloud light preceding the name's staggered reveal. */
  goldIn: 138.6,
  /** ACM-CEG rises out of the cloud ahead… */
  acmCegIn: 139.5,
  /** …the camera slows into its composition… */
  acmCeg: 144,
  /** The final letter settles into the full composition. */
  acmCegFormed: 144.6,
  /** …and holds it (a deliberate beat), drifting in a little, until here. */
  acmCegHold: 150.5,
  // 05 Descent
  /** Tilting down; into the drop. */
  descend: 155.5,
  /** Into the cloud's top… */
  cloudTop: 158,
  /** …out of its base: the campus below, the light-well at the centre. */
  cloudBase: 163.5,
  /** Low over the light-well. */
  plaza: 172,
  /** The well's glass leaves slide open (over 2 beats). */
  wellOpen: 172,
  /** Through the ground, down the shaft. */
  shaft: 175,
  /** Level, in the lobby. */
  lobby: 182.5,
  /** The door wakes, unlocks and opens (over 6.5 beats). */
  door: 189.5,
  /** Through the door. */
  doorway: 197,
  /** The Events. */
  end: 201,
} as const;

/** Values at beats, eased from each to the next. */
export const keyed = (keys: readonly (readonly [beat: number, value: number])[]) => (beat: number) => {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= beat) i++;
  const [a, x] = keys[i];
  if (i === keys.length - 1) return x;
  const [b, y] = keys[i + 1];
  return x + (y - x) * ease(beat, a, b);
};

/**
 * The film's pace: how fast it goes at the most, moved by hand (beats a second: systems/scroll/filmGlide). It is set by the
 * eye. In a beat of the story the picture moves by one to three hundredths of the screen; where the camera turns — aside to
 * the stone, out of the cloud, down into the drop, tipping up at the foot of the shaft — by thirty to fifty. So it is
 * quickest where little moves (the building, held) and slowest in those turns, and seems the same all the way.
 */
export const introPaceAt = keyed([
  [T.prologue - 2, 6], [T.prologue, 12], [-10, 12], [T.mixed, 14], [T.story1, 12.5],
  [30, 12.5], [T.acmTurn, 9.5], [T.acm, 9.5], [39, 12],
  [T.clearing, 12.5], [T.reveal, 15.5], [114, 15.5],
  [T.rise + 2, 12], [131, 9], [134, 7.5], [T.apex - 1, 7.5], [T.acmCegIn, 12], [T.acmCegHold, 13],
  [153, 7], [157, 6.5], [161, 8.5], [T.cloudBase, 6.5], [167, 8.2], [T.plaza, 8.2], [T.shaft, 6.5], [181, 6.5],
  [184, 11.5], [T.door, 11], [192, 9], [T.doorway, 9.5], [T.end, 13],
  // (On into the hall, for what set off before the door.)
  [T.end + 5, 16],
]);

/** The track's first beat (the margin before the film — the film itself begins at T.prologue) and its last. */
export const INTRO_START = T.mist;
export const INTRO_END = T.end;
/** Preserve the previous early-only 18% reduction within the opening's authored cadence. */
const EARLY_SCROLL_SCALE = 0.82;
/** About a third less scroll from the film's first frame through shaft entry than it was authored at, not a playback-rate change. */
const OPENING_SCROLL_SCALE = 0.68;
const INTRO_SCROLL = [
  [INTRO_START, T.prologue, 1],
  [T.prologue, T.clearing, 0.94 * EARLY_SCROLL_SCALE * OPENING_SCROLL_SCALE],
  [T.clearing, T.heroEnd, EARLY_SCROLL_SCALE * OPENING_SCROLL_SCALE],
  [T.heroEnd, T.rise, 0.94 * EARLY_SCROLL_SCALE * OPENING_SCROLL_SCALE],
  [T.rise, T.wellOpen, OPENING_SCROLL_SCALE],
  // Restore the unchanged underground cadence continuously as the glass opens and we cross it.
  [T.wellOpen, T.shaft, OPENING_SCROLL_SCALE, 1],
  [T.shaft, INTRO_END, 1],
] as const;

/** Scroll distance (vh) at an authored beat. Camera, light and animation keys stay unchanged. */
export function introScrollAt(beat: number) {
  let vh = 0;
  for (const [from, to, density, endDensity = density] of INTRO_SCROLL) {
    const t = Math.max(0, Math.min(to, beat) - from);
    vh += INTRO_VH_PER_BEAT * (density * t + (endDensity - density) * t * t / (2 * (to - from)));
    if (beat <= to) break;
  }
  return vh;
}

/** Exact inverse of introScrollAt: the same mapping for forward, reverse and navigation jumps. */
export function introBeatAt(vh: number) {
  let consumed = 0;
  for (const [from, to, density, endDensity = density] of INTRO_SCROLL) {
    const span = (to - from) * INTRO_VH_PER_BEAT * (density + endDensity) / 2;
    if (vh <= consumed + span) {
      const distance = Math.max(0, vh - consumed) / INTRO_VH_PER_BEAT;
      // Stable quadratic inverse, also exact when the range's density is constant.
      const slope = (endDensity - density) / (to - from);
      return from + 2 * distance / (density + Math.sqrt(density * density + 2 * slope * distance));
    }
    consumed += span;
  }
  return INTRO_END;
}

export type IntroChapterId = 'arrival' | 'story' | 'ceg' | 'ascent' | 'descent';

export interface IntroChapter {
  id: IntroChapterId;
  number: string;
  label: string;
  from: number;
  to: number;
  /** Where "go to this chapter" lands (a composed moment, not the cut). */
  enterAt: number;
}

/** User-facing chapters (numbered so the journey's own 06–08 follow on). */
export const INTRO_CHAPTERS: IntroChapter[] = [
  { id: 'arrival', number: '01', label: 'Arrival', from: INTRO_START, to: T.story1, enterAt: T.prologue },
  { id: 'story', number: '02', label: 'The Story', from: T.story1, to: T.clearing, enterAt: 12 },
  { id: 'ceg', number: '03', label: 'CEG', from: T.clearing, to: T.rise, enterAt: T.reveal + 2 },
  { id: 'ascent', number: '04', label: 'Ascent', from: T.rise, to: T.descend, enterAt: T.rise + 0.5 },
  { id: 'descent', number: '05', label: 'Descent', from: T.descend, to: T.end, enterAt: T.descend + 0.5 },
];

export function introChapterAt(t: number): IntroChapterId {
  for (const c of INTRO_CHAPTERS) if (t < c.to) return c.id;
  return 'descent';
}

/**
 * Reduced motion: framed stills the camera cuts between instead of flying —
 * the canister come to rest, the words in the gas, each fragment legible, the
 * name, the building, the tower, the rise, ACM-CEG over the cloud, the well
 * below, the lobby, the open door.
 */
export const STILLS = [-32, -11, 13, 28, 45, 64, 79, 95, 117, 127, 147, 167, 185, 195];

// ─── helpers ──────────────────────────────────────────────────────────────────

/** 0 → 1 as the light-well's glass slides open. */
export const wellOpenAmount = (t: number) => ease(t, T.wellOpen, T.wellOpen + 2);

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 0 → 1 across [a, b] (linear, clamped). */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** Smoothstep across [a, b]. */
export const ease = (t: number, a: number, b: number) => {
  const x = span(t, a, b);
  return x * x * (3 - 2 * x);
};
/** Smootherstep across [a, b]. */
export const ease5 = (t: number, a: number, b: number) => {
  const x = span(t, a, b);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** Up across [a, b], down across [c, d]. */
export const window4 = (t: number, a: number, b: number, c: number, d: number) => ease(t, a, b) * (1 - ease(t, c, d));
