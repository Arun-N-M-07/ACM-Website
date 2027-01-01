/**
 * How far along the journey a place on its track is — what the rail, the line at the top and the percentage all show, so
 * that they cannot disagree. Its chapters count alike, as the rail's ticks do.
 *
 * It is the journey that is measured, not the track: it begins at the film's first frame, and is whole when the last of the
 * Crew is reached (what the track has before the one and after the other is only room); and an event's room, which most go
 * past, is no distance at all, or going by it would count as a quarter of the way.
 */
import { CHAPTERS, EVENTS_TRACK, SEGMENTS } from '@/config/timeline';
import { DOMAIN_COUNT } from '@/content/teams';
import { progressAtIntroTime } from '@/intro/controller';
import { T } from '@/intro/timeline';
import { progressForDomain } from '@/teams/layout';

/** The film's first frame, and the last card: where the journey begins and is whole. (There its scroll ends, too: past it is the way out, which goes by itself: passage.) */
export const JOURNEY_START = progressAtIntroTime(T.prologue);
export const JOURNEY_END = progressForDomain(DOMAIN_COUNT - 1);

const ROOMS = EVENTS_TRACK.branch;
/** A place on the way itself, the rooms left out. */
const along = (p: number) => {
  const at = Math.min(JOURNEY_END, Math.max(JOURNEY_START, p));
  return at <= ROOMS.start ? at : at < ROOMS.end ? ROOMS.start : at - (ROOMS.end - ROOMS.start);
};
const SPANS = CHAPTERS.map((c) => {
  const parts = c.segments.map((id) => SEGMENTS[id]);
  return { from: along(Math.min(...parts.map((s) => s.start))), to: along(Math.max(...parts.map((s) => s.end))) };
});

/** The journey at progress `p`, 0 … 1. (Each chapter an equal part of it, and even within its own.) */
export function journeyAt(p: number) {
  const at = along(p);
  const i = SPANS.findIndex((s) => at < s.to);
  if (i < 0) return 1;
  return (i + Math.max(0, at - SPANS[i].from) / (SPANS[i].to - SPANS[i].from)) / SPANS.length;
}
