/**
 * The mix: everything the workshop makes, and how loud it is to be heard (LUFS, in its loudest tenth of a second). Whatever is too loud or too soft on
 * the site is turned up or down here, and only here. (The soundtrack lies at about -21; three more is plainly louder, ten more is twice as loud.)
 */
export const MIX = {
  // ── under a hand ──
  ice: -30.6,
  sand: -28,
  drops: -33,
  // ── what is pressed ──
  tick: -38,
  press: -31,
  on: -30,
  open: -28,
  shut: -31,
  turn: -32,
  // ── the front door ──
  walk: -25,
  waits: -34,
  currentRed: -33,
  currentBlue: -34,
  surgeRed: -32,
  surgeBlue: -33,
  penRed: -37,
  penBlue: -36,
  takeRed: -18,
  takeBlue: -23,
  // ── the journey ──
  enter: -21,
  roomIn: -24,
  roomOut: -27,
  // (…and what each room's installation does in it: ./rooms)
  interview: -25,
  voices: -29,
  lectern: -24,
  blocks: -25,
  leaderboard: -26,
  sequence: -25,
  'contribution-graph': -25,
  'hack-tables': -24,
  sheetUp: -28,
  sheetDown: -31,
  gather: -24,
  // ── the Crew ──
  note: -31,
  tap: -25,
  into: -17.5,
  outOf: -22,
  deal: -30,
  draw: -27,
  back: -30,
  // ── between the journey and the pages ──
  closes: -24,
  opens: -29,
  arrive: -25,
  calm: -28,
  felt: -27,
} as const;
export type Sound = keyof typeof MIX;

/**
 * What each of them is made round, so long after it begins (s): there the picture has to be, too. The strike of an electric surge; the eye going through a
 * card's glass, and back out through it; through the frame of a room; the mosaic, with the first word lying in it, and with the first of its leaves in the air.
 */
export const WHEN = { into: 0.87, outOf: 0.39, roomIn: 0.8, closes: 0.76, opens: 0.1 };
/** The string the pages' music is played on (Hz: F4). */
export const FELT = 349.228;

/** As loud as this it all comes out of the workshop, and is turned down from there. */
export const MADE = -20;
export const gainOf = (name: Sound) => 10 ** ((MIX[name] - MADE) / 20);
