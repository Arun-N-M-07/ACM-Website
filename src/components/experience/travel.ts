/**
 * The journey a step at a time (Space, or the cue's own button): on to the next place it was composed to rest at — reduced
 * motion's stills — by the page's own scroll, so that everything on the way plays, at a pace to watch. Whatever the visitor
 * then does with the scroll takes it back at once.
 *
 *   the film        the next still: a line to read, a view held
 *   the matrix      on to the portal (a room is chosen, never walked into unasked)
 *   a room          its record, then a screen of it at a time; at its end the choice is the visitor's, and the keyboard is put on it
 *   the portal      through it
 *   the Crew        the next domain; with one open, the next one, open
 *   the last card   round to the beginning, through the mist
 */
import { EVENTS_TRACK, INTRO_PROGRESS_END, PORTAL_DWELL, SCROLL_LENGTH_VH, SEGMENTS } from '@/config/timeline';
import { DOMAIN_COUNT } from '@/content/teams';
import { introTimeAt } from '@/intro/controller';
import { atHub, backToFullView, RECORD_STILL, recordWall, visitCrew } from '@/scenes/events/controller';
import { eventsState } from '@/scenes/events/state';
import { experience } from '@/store/experience';
import { activeStops } from '@/systems/camera/shots';
import { progress } from '@/systems/scroll/progress';
import { headingTo, scrollSpan, scrollToProgress } from '@/systems/scroll/ScrollTimeline';
import { closeDomain, stepDomain } from '@/teams/focus';
import { teams, teamsFrame } from '@/teams/state';
import { JOURNEY_END, JOURNEY_START } from './journey';
import { END_SEAM } from './JourneyLoop';
import { enterTeamsWorld, stepStop } from './navigation';

/** When the last step was asked for: two presses closer than this are one. */
let asked = 0;
const ONE_PRESS_MS = 260;
/** Steps taken, for whoever teaches it (TravelCue). */
export const steps = { taken: 0 };

/** Close enough to a stop to be at it (progress). */
const AT = 0.0005;
/** Before the portal: from here on the way is through it. */
const PORTAL_STAND = SEGMENTS.portal.start + (SEGMENTS.portal.end - SEGMENTS.portal.start) * PORTAL_DWELL;
/** Just past the seam at the track's end: the journey comes round on the way there. */
const ROUND = END_SEAM + 0.05 * (SEGMENTS.return.end - SEGMENTS.return.start);
/** The film's pace between two stills (beats a second), and the rest's (viewport-heights). */
const FILM_PACE = 5.7;
const WALK_PACE = 95;
const within = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** Where the last step went (or is going). */
let stepped: number | null = null;
/** Being taken somewhere (from Explore, the rail, a list), rather than travelling there. */
export const carried = () => {
  const to = headingTo();
  return to !== null && to !== stepped;
};

function go(to: number, seconds?: number) {
  const from = progress.target;
  const film = from < INTRO_PROGRESS_END && to <= INTRO_PROGRESS_END;
  const s = seconds ?? (film ? within(Math.abs(introTimeAt(to) - introTimeAt(from)) / FILM_PACE, 1.1, 4.6) : within(0.9 + (Math.abs(to - from) * SCROLL_LENGTH_VH) / WALK_PACE, 1.1, 4.2));
  // (Already on the way: it goes on from there, not from rest.)
  const easing = headingTo() === null ? (t: number) => (1 - Math.cos(Math.PI * t)) / 2 : (t: number) => Math.sin((Math.PI / 2) * t);
  stepped = to;
  scrollToProgress(to, s, { easing });
}

/** An event's record is a page: read a screen at a time. */
function read(dir: 1 | -1, at: number) {
  const screen = (0.84 * window.innerHeight) / Math.max(1, scrollSpan());
  const end = recordWall();
  if (dir > 0) {
    if (at < end - AT) return go(Math.min(end, at + screen), 0.7);
    // At its end: what is next is chosen, not walked into. The next press, on the button itself, takes it.
    document.querySelector<HTMLElement>('.evx-next')?.focus({ preventScroll: true });
  } else go(at - screen < RECORD_STILL + AT ? (at > RECORD_STILL + AT ? RECORD_STILL : EVENTS_TRACK.room.end - 1 / Math.max(1, scrollSpan())) : at - screen, 0.7);
}

/** From the last card on through the mist, to the film's first frame. (The two ends of the track are joined on the way: JourneyLoop.) */
function round() {
  go(ROUND, 4.4);
  const off = progress.subscribe(() => {
    if (!teamsFrame.inside) {
      off();
      go(JOURNEY_START, 2.6);
    } else if (headingTo() !== ROUND) off(); // (The visitor has the scroll again.)
  });
}

/** One step on (or back). False: there was none to take. */
export function travelOn(dir: 1 | -1): boolean {
  const now = performance.now();
  if (now - asked < ONE_PRESS_MS) return false;
  asked = now;
  const st = experience();
  const crew = teams();
  if (st.phase !== 'cinematic' || crew.state === 'cardFocused') return false;
  steps.taken += 1;
  if (crew.state === 'domainDetail') {
    const i = (crew.selected ?? 0) + dir;
    if (i < 0 || i >= DOMAIN_COUNT) closeDomain();
    else stepDomain(dir);
    return true;
  }
  // (Stills, and a cut between them, where motion is not wanted.)
  if (st.reducedMotion) {
    stepStop(dir);
    return true;
  }
  // (From where the last step is going, if it is still on its way.)
  const at = headingTo() ?? progress.target;
  const visiting = eventsState().visiting;
  if (visiting && at >= RECORD_STILL - AT) {
    read(dir, at);
    return true;
  }
  if (visiting && dir < 0) {
    backToFullView();
    return true;
  }
  if (dir > 0 && !visiting && !teamsFrame.inside && atHub(progress.target) && atHub(at)) {
    visitCrew();
    return true;
  }
  if (dir > 0 && !visiting && !teamsFrame.inside && at >= PORTAL_STAND - AT) {
    enterTeamsWorld();
    return true;
  }
  const stops = activeStops();
  let next = dir > 0 ? stops.find((s) => s > at + AT) : [...stops].reverse().find((s) => s < at - AT);
  // (Back from the first still: the film's first frame, where the first step began.)
  if (dir < 0 && next === undefined && at > JOURNEY_START + AT) next = JOURNEY_START;
  // (A room is held a pixel short of its record, as when it is visited: controller.visitEvent.)
  if (visiting && next === EVENTS_TRACK.room.end) next -= 1 / Math.max(1, scrollSpan());
  if (dir > 0 && teamsFrame.inside && at >= JOURNEY_END - AT) {
    round();
    return true;
  }
  // (Back out of the Crew's world is through the portal, with a pull: TeamsInput. Before the film there is nothing.)
  if (next === undefined || next < progress.lock.min) return false;
  go(next);
  return true;
}
