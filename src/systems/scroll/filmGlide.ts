/**
 * How the film is moved by hand.
 *
 * After it, the page goes where the wheel or the finger sends it. The film can't: the same movement of the hand hardly moves
 * the picture in the story, and in the flight throws all of it past the eye. So there the hand asks, and the page glides to
 * where it was asked: it sets off gently, goes no faster than that place can be watched at (intro/timeline: introPaceAt), and
 * comes gently to rest. An ordinary swipe is about a scene, on a trackpad or a phone, however hard it is.
 *
 * What is asked for beyond a moment of that (ahead) is let go, not kept to be played out when the hand has stopped. Turned
 * round, it turns at once.
 *
 * It is a critically damped spring with a cruising speed, in the page's own pixels: nothing else moves the page meanwhile
 * (ScrollTimeline puts it there every frame), so the scroll is still the film's only clock.
 */
import { introBeatAt, introPaceAt, introScrollAt, INTRO_VH_PER_BEAT, keyed, T } from '@/intro/timeline';

/** What a wheel's pixel is worth: more where little moves. (From the Events' door on exactly one, as in the hall beyond it.) */
const WHEEL = keyed([[T.mist, 0.8], [T.prologue - 2, 0.8], [T.prologue + 8, 1.25], [T.clearing, 1.25], [94, 1.4], [114, 1.4], [T.cloudIn, 1.1], [T.shaft, 1.05], [T.door, 1]]);
/** How far ahead a wheel or a trackpad may ask (seconds of the pace). At the door all that is asked is kept: the hall is walked pixel for pixel. */
const WHEEL_AHEAD = keyed([[T.mist, 0.5], [T.lobby, 0.5], [T.door, 1.1]]);
/** A finger's pixel; how long its flick would carry it (s); and how far ahead that may ask. */
const FINGER = 1.15;
const FLICK = 0.5;
const FLICK_AHEAD = 1.5;
/** How gently it sets off and comes to rest (s); and how gently what comes in faster, out of the hall, slows to the film's pace. */
const SOFT = 0.2;
const SLOWING = 0.35;

/** The page's measure of the track: where it begins, one viewport-height of it, and how far up it may be scrolled (px). */
const track = { top: 0, vh: 1, floor: 0 };
/** (Past the film's last beat it goes on into the hall at the film's own measure.) */
const beatAt = (y: number) => {
  const vh = (y - track.top) / track.vh;
  const end = introScrollAt(T.end);
  return vh > end ? T.end + (vh - end) / INTRO_VH_PER_BEAT : introBeatAt(vh);
};
const placeOf = (beat: number) => track.top + track.vh * (introScrollAt(Math.min(beat, T.end)) + Math.max(0, beat - T.end) * INTRO_VH_PER_BEAT);

/** (`over`: the speed it came in at, dying away: the most it may go meanwhile.) */
const glide = { on: false, y: 0, v: 0, want: 0, over: 0 };
/** The finger on the glass: `mine` once it is known to be a swipe of the film's; its speed (px/s). */
const finger = { mine: false, decided: false, v: 0, at: 0 };

/** Ask for `dy` px more, as far as `ahead` seconds at this place's pace. */
function ask(dy: number, ahead: number) {
  const g = glide;
  if (dy * (g.want - g.y) < 0) g.want = g.y;
  const beat = beatAt(g.y);
  const most = placeOf(beat + Math.sign(dy) * introPaceAt(beat) * ahead);
  g.want = Math.max(track.floor, dy > 0 ? Math.min(g.want + dy, Math.max(g.want, most)) : Math.max(g.want + dy, Math.min(g.want, most)));
}

export const filmGlide = {
  get on() {
    return glide.on;
  },
  /** How much of what was asked is still to come (px): no more than its speed would coast for `seconds`. */
  rest(seconds: number) {
    const left = glide.want - glide.y;
    return Math.sign(left) * Math.min(Math.abs(left), Math.abs(glide.v) * seconds);
  },
  /** Takes the page over where it is (`y`, going at `v` px/s), with `owed` px still to go, and nothing above `floor` to go to. */
  begin(y: number, v: number, top: number, vh: number, floor: number, owed = 0) {
    Object.assign(track, { top, vh, floor });
    Object.assign(glide, { on: true, y, v, want: y, over: Math.abs(v) });
    if (owed) ask(owed, WHEEL_AHEAD(beatAt(y)));
  },
  stop() {
    glide.on = false;
    finger.mine = false;
  },
  /** A wheel's or a trackpad's movement (px). */
  wheel(dy: number) {
    const beat = beatAt(glide.y);
    ask(dy * WHEEL(beat), WHEEL_AHEAD(beat));
  },
  /** Where the page is after `dt` seconds more. */
  step(dt: number) {
    const g = glide;
    const beat = beatAt(g.y);
    g.over *= Math.exp(-dt / SLOWING);
    const cruise = Math.max(g.over, introPaceAt(beat) * ((placeOf(beat + 0.05) - placeOf(beat - 0.05)) / 0.1));
    const w = 2 / SOFT;
    const x = w * dt;
    const k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const reach = cruise * SOFT;
    const off = Math.min(reach, Math.max(-reach, g.y - g.want));
    const pull = (g.v + w * off) * dt;
    g.v = (g.v - w * pull) * k;
    g.y = Math.max(track.floor, g.y - off + (off + pull) * k);
    // (There, or just past it: at rest.)
    if (Math.abs(g.want - g.y) < 0.3 && Math.abs(g.v) < 6) {
      g.y = g.want;
      g.v = 0;
      if (!finger.mine) g.on = false;
    }
    return g.y;
  },
  /** A finger put down: whatever was still going comes to rest under it. */
  fingerDown() {
    Object.assign(finger, { mine: false, decided: false, v: 0, at: performance.now() });
    if (glide.on) glide.want = Math.max(track.floor, glide.y + glide.v * SOFT * 0.5);
  },
  /** Whether this movement (px) is a swipe of the film's: up or down, more than across. Decided once for each touch. */
  isSwipe(dx: number, dy: number) {
    if (!finger.decided && (dx || dy)) Object.assign(finger, { decided: true, mine: Math.abs(dy) >= Math.abs(dx) });
    return finger.mine;
  },
  fingerMove(dy: number) {
    const now = performance.now();
    const dt = Math.max(1, now - finger.at) / 1000;
    finger.at = now;
    finger.v += (dy / dt - finger.v) * (1 - Math.exp(-dt / 0.04));
    ask(dy * FINGER, FLICK_AHEAD);
  },
  /** Let go: carried on as far as a flick goes, if it was one. (False: it wasn't the film's.) */
  fingerUp() {
    const mine = finger.mine;
    finger.mine = false;
    if (mine && performance.now() - finger.at < 80 && Math.abs(finger.v) > 120) ask(finger.v * FLICK, FLICK_AHEAD);
    return mine;
  },
};
