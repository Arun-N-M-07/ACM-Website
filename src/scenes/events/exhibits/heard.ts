/**
 * What happens when in each room's installation, for whoever makes its sound (systems/audio/foley/rooms): out of the same numbers the picture is drawn from
 * (./walls, ./pieces), in seconds of the four it takes (ROOM_PLAY_S). Change one of them there, and it is still heard when it is seen.
 */
import type { RoomArtifact } from '@/content/events';
import type { Score } from '@/systems/audio/foley/rooms';
import { ARROWS, BALLOON_COLORS, BOXES, CONTRIBUTIONS, OSS_U, PX_U, SLIDES, solveAt, SORT, SPAN_U, spanPlacement, CODHER_SPAN } from './walls';
import { PHRASES, SYLLABLES, TALK_SPAN } from './talk';

/** All of an installation, once inside its room (s). */
export const PLAYS = 4;
const at = (u: number) => u * PLAYS;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const sorted = (rows: number[][]) => rows.sort((a, b) => a[0] - b[0]);

const SCORES: Partial<Record<RoomArtifact, () => number[][]>> = {
  interview: () => [
    ...ARROWS.map(([, b, u]) => [at(u), 0, b]),
    ...BOXES.map((b, i) => [at(b.at), 1, i]),
    ...range(12).map((i) => [at(0.08 + i * 0.065), 2, i]),
    ...range(4).map((i) => [at(0.62 + i * 0.05), 3, i]),
    [at(0.87), 4, 0],
  ],
  voices: () => PHRASES.flatMap((from, who) => SYLLABLES.map(([s, loud]) => [at((from + s) / TALK_SPAN), loud, who])),
  lectern: () => [...range(SLIDES).map((i) => [at(0.02 + (0.96 * i) / SLIDES), 0, i]), ...range(5).map((i) => [at(0.74 + 0.012 * i) + 0.12 * i, 1, i])],
  blocks: () => {
    const n = SORT.states.length - 1;
    const set = (s: number) => at(0.1 + (0.74 * (s + 0.9)) / n);
    return [...range(n).map((s) => [set(s), SORT.states[s + 1].a[SORT.states[s + 1].j], SORT.states[s + 1].j / 13]), [at(0.86), 0, 0]];
  },
  leaderboard: () =>
    range(6).flatMap((team) =>
      range(BALLOON_COLORS.length)
        .filter((p) => solveAt(team, p) <= 1)
        .map((p) => [at(0.02 + 0.9 * solveAt(team, p)), p, Math.floor(team / 2) / 2]),
    ),
  sequence: () => [
    ...range(4).map((i) => [at(PX_U.read + 0.035 * i), 0, i]),
    ...range(26).map((i) => [at(PX_U.align + 0.03 + 0.1 * Math.sqrt(i / 26)), 1, i]),
    [at(PX_U.ask), 2, 0],
    ...range(6).map((i) => [at(PX_U.copy + 0.012 * i), 3, i]),
    ...range(4).map((i) => [at(PX_U.add + 0.02 * i), 3, 5 + i]),
    [at(PX_U.solved), 4, 0],
    ...range(12).map((i) => [at(PX_U.lead + ((PX_U.codex - PX_U.lead) * i) / 12), 5, i]),
    [at(PX_U.codex), 6, 0],
  ],
  'contribution-graph': () => [
    ...CONTRIBUTIONS.cells.filter((c) => c.level).map((c) => [at(c.at), 0, c.r, c.level]),
    ...range(CONTRIBUTIONS.rows).map((k) => [at(OSS_U.pr(k)), 1, k]),
    [at(OSS_U.head[0]), 2, 0],
  ],
  'hack-tables': () => [
    ...range(CODHER_SPAN.segments).flatMap((j) =>
      [-1, 1].flatMap((side) => {
        const [from, to] = spanPlacement(j, side);
        // (Set at a little over half of its way; hung, and taking the load, at eight tenths.)
        return [[at(from + 0.5 * (to - from)), 0, j, side], [at(from + 0.82 * (to - from)), 1, j, side]];
      }),
    ),
    [at(SPAN_U.close), 2, 0, 0],
    [at(SPAN_U.close), 3, 0, 0],
  ],
};
/** The room's, if it has one made for it. */
export const scoreOf = (artifact: RoomArtifact): Score | null => {
  const rows = SCORES[artifact]?.();
  return rows ? (artifact === 'blocks' ? rows : sorted(rows)) : null;
};
