/** The workshop's order book: what is asked for by name, and who makes it. */
import * as crew from './crew';
import * as door from './door';
import type { Take } from './dsp';
import { ice } from './ice';
import type { Sound } from './mix';
import * as rooms from './rooms';
import * as site from './site';

/** What happens when in it, for whatever is made to a picture: a row for each, the time first (s). (For a pen: when a stroke begins, and how long it takes.) */
export type Score = rooms.Score;
/** A sound that is wanted. */
export interface Order {
  name: Sound;
  score?: Score;
}

const { graph, tables, ...others } = rooms;
export const MAKE: Record<Sound, (score: Score) => Take> = {
  ...crew,
  ...site,
  ...others,
  'contribution-graph': graph,
  'hack-tables': tables,
  ice,
  walk: door.walk,
  currentRed: () => door.current('red'),
  currentBlue: () => door.current('blue'),
  surgeRed: () => door.surge('red', 0),
  surgeBlue: () => door.surge('blue', 0),
  penRed: (strokes) => door.pen(strokes, -0.3),
  penBlue: (strokes) => door.pen(strokes, 0.3),
  takeRed: door.takeRed,
  takeBlue: door.takeBlue,
};
