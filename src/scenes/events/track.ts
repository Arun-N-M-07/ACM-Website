/**
 * The Events' camera: a pure function of scroll progress (and the screen's
 * shape, and which event the room part of the track shows), so it plays the
 * same forwards and backwards and stops where the scroll stops.
 *
 *   arrival   from the lobby's door across the hall until the whole matrix stands
 *             in the picture — short: going on from the doorway at its pace
 *   hub       the whole matrix, still (the pointer leans it: controller.ts)
 *   enter     towards the selected bay, at the scroll's position, then
 *             chosen bay, then straight in through its frame — one curve,
 *             never a stop half-way, with the gallery's lens held throughout
 *   room      holds the terminal entrance view; the installation has its own clock
 *   unfold…   held there while the room gives way to its record
 *   rejoin    the whole matrix again
 *
 * Every room is framed as it was built to be seen (its viewpoint at the
 * threshold, looking in at the back wall), at the scale it stands at in its
 * bay: the camera goes into the room as it is. Every pose here is composed for
 * the screen's shape (systems/camera/screen), so the rig's own widening stays
 * out of the Events: an upright phone goes further in, before the middle of
 * the back wall, where the room is laid out for it (EventRoom); one on its
 * side, a few steps in.
 */
import { CAMERA_STATES as S, level, tallLens as uprightLens } from '@/config/camera';
import { EVENTS_TRACK as K, EVENTS_VH, eventsAt } from '@/config/timeline';
import { introCameraAt } from '@/intro/camera';
import { INTRO_VH_PER_BEAT, T } from '@/intro/timeline';
import { EVENT_ROOMS, EVENTS_HALL, EYE_HEIGHT, FLOOR_Y, MATRIX, type RoomLayout } from '@/config/world';
import { clamp01, copyPose, easeInOutSine, emptyPose, lerpPose, lookPose, smoothstep, type CameraPose } from '@/systems/camera/pose';
import { isShort, isTall, reach, tanHalf } from '@/systems/camera/screen';
import { eventsFrame } from './state';

/** The seams (controller.ts): where the hub's scroll goes on — past the room part — from the rejoin. */
export const HUB_SEAM = eventsAt('hub', 0.55);
export const REJOIN_SEAM = eventsAt('rejoin', 0.5);
/** The whole matrix, where the index and "back to full view" stand. */
export const HUB_REST = eventsAt('hub', 0.3);

// ─── The whole matrix ────────────────────────────────────────────────────────

const LOOK_Y = FLOOR_Y + MATRIX.height / 2 + 0.25;
const EYE = FLOOR_Y + 3.9;
/** Half the height framed, and half the width (a tall screen: the matrix and a hand's breadth). */
const HALF_H = MATRIX.height / 2 + 2.6;
const HALF_W = MATRIX.width / 2 + 3.4;
const HALF_W_TALL = MATRIX.width / 2 + 0.45;
/**
 * A phone's whole matrix. Upright, its nine bays are as wide as the screen, with as much either side of them as there is
 * between them (the case's own sides go off it); on its side, they are as high as leaves room for the bar over them and the
 * way on under them. How much of the world that is, and where in the picture's height the matrix stands.
 */
const BAYS = (MATRIX.cols * MATRIX.bay.w + (MATRIX.cols - 1) * MATRIX.mullion) / 2 + MATRIX.mullion * 0.9;
const MIDDLE = FLOOR_Y + MATRIX.height / 2;
const UPRIGHT = { eye: FLOOR_Y + 4.2, at: 0.43 };
const SIDEWAYS = { eye: FLOOR_Y + 3.9, at: 0.442, height: MATRIX.height / 0.736 };

/** The furthest the whole matrix is framed from: inside the hall, short of the lobby's passage. */
const HUB_ROOM = EVENTS_HALL.south - 0.6 - MATRIX.face;

/** The opening's final physical lens: on an upright screen, the one the film itself has opened to there. */
function doorwayLens(aspect: number) {
  return isTall(aspect) ? uprightLens(aspect) : S.facilityEnd.fov;
}

/** One lens through the gallery. Coverage changes by travelling, not a dolly-zoom. */
export function galleryLens(aspect: number) {
  const fit = isTall(aspect) ? BAYS / (HUB_ROOM * aspect) : Math.max(HALF_H / HUB_ROOM, (aspect < 1 ? HALF_W_TALL : HALF_W) / (HUB_ROOM * aspect));
  return Math.max(doorwayLens(aspect), (2 * Math.atan(fit) * 180) / Math.PI);
}

/** Match the existing opening's actual final pose, not a second generic portrait widening. */
function doorwayPose(aspect: number, out: CameraPose) {
  copyPose(S.facilityEnd, out);
  out.fov = doorwayLens(aspect);
  return out;
}

/**
 * The whole matrix (a tall screen with a wider lens) — from no further back than the hall allows: a
 * screen that would need to stand further off takes it in with a wider lens instead.
 */
export function hubPose(aspect: number, out: CameraPose) {
  const fov = galleryLens(aspect);
  if (isTall(aspect)) {
    const d = BAYS / reach(fov, aspect);
    return copyPose(level(0, UPRIGHT.eye, MATRIX.face + d, fov, MIDDLE, d, UPRIGHT.at), out);
  }
  if (isShort(aspect)) {
    const d = SIDEWAYS.height / (2 * tanHalf(fov));
    return copyPose(level(0, SIDEWAYS.eye, MATRIX.face + d, fov, MIDDLE, d, SIDEWAYS.at), out);
  }
  const halfW = aspect < 1 ? HALF_W_TALL : HALF_W;
  const fit = (f: number) => Math.max(HALF_H / tanHalf(f), halfW / (tanHalf(f) * aspect));
  const d = fit(fov);
  return copyPose(lookPose([0, EYE, MATRIX.face + d], [0, LOOK_Y, MATRIX.face], fov), out);
}

// ─── A bay, and its room ─────────────────────────────────────────────────────

/** Before bay i: the bay filling the picture with its frame round it, looking straight in. */
export function bayPose(r: RoomLayout, aspect: number, out: CameraPose) {
  // (A tall screen already on its way to a room's wider lens.)
  const fov = galleryLens(aspect);
  const t = tanHalf(fov);
  const halfW = MATRIX.bay.w / 2 + MATRIX.mullion;
  const halfH = MATRIX.bay.h / 2 + MATRIX.transom;
  const d = Math.max(halfH / t, halfW / (t * aspect));
  const cy = FLOOR_Y + r.baySill + MATRIX.bay.h / 2;
  return copyPose(lookPose([r.bayX, cy, MATRIX.face + d], [r.bayX, cy - 0.05, MATRIX.face - 4], fov), out);
}

/** A point in room r's own frame (as built: its floor's centre, its opening towards +z), in the world. */
function roomPoint(r: RoomLayout, x: number, y: number, z: number): [number, number, number] {
  return [r.center[0] + x * r.scale, r.center[1] + y * r.scale, r.center[2] + z * r.scale];
}

/** How large a room is built, to a regular one (whose back wall's projection is 5.4 m high). */
export const roomSize = (height: number) => (height - 0.2) / 5.4;
/**
 * What a phone sees of a room, in metres of a regular one (a flagship, built larger, is seen from as much further off: the
 * same picture). Upright: this much of the back wall's width, from this height, the wall's top this far down the picture — or
 * a little lower, on a screen so long that there would be much more floor than ceiling. On its side: this much of its height.
 * (What stands in that picture: EventRoom.)
 */
const SEEN = { width: 7, eye: 2.1, top: 0.145, most: 0.66 };
/** How wide a wall is laid out for an upright phone, in a room this high: what is seen of it, and a hand's breadth (EventRoom). */
export const seenAcross = (height: number) => (SEEN.width + 0.35) * roomSize(height);
const SEEN_SIDEWAYS = { height: 8.6, top: 0.15 };

/**
 * One terminal composition at the room threshold. The installation can continue playing while
 * the camera stays here, including the entire room/read interval.
 */
export function roomPose(r: RoomLayout, aspect: number, out: CameraPose) {
  const flag = !!r.event.flagship;
  if (isTall(aspect) || isShort(aspect)) {
    const fov = galleryLens(aspect);
    const k = roomSize(r.height);
    const tall = isTall(aspect);
    const d = tall ? Math.max(SEEN.width / 2 / reach(fov, aspect), (r.height / k) / SEEN.most / (2 * tanHalf(fov))) : SEEN_SIDEWAYS.height / (2 * tanHalf(fov));
    const share = r.height / k / (2 * d * tanHalf(fov));
    const [x, y, z] = roomPoint(r, 0, tall ? SEEN.eye * k : EYE_HEIGHT * k, -r.depth / 2 + d * k);
    return copyPose(level(x, y, z, fov, r.center[1] + r.height * r.scale, d * k * r.scale, tall ? Math.max(SEEN.top, (1 - share) * 0.3) : SEEN_SIDEWAYS.top), out);
  }
  const eye = EYE_HEIGHT + (flag ? 0.2 : 0);
  // The room is small because its whole geometry is scaled, not because the camera is outside it.
  const from = roomPoint(r, 0, eye, r.depth / 2 + 0.4);
  const to = roomPoint(r, 0, EYE_HEIGHT + (flag ? 0.45 : -0.05), -r.depth / 2);
  return copyPose(lookPose(from, to, galleryLens(aspect)), out);
}

// ─── Along the track ─────────────────────────────────────────────────────────

const _a = emptyPose();
const _b = emptyPose();
const _c = emptyPose();
const _d = emptyPose();
const _e = emptyPose();
const _f = emptyPose();
const _g = emptyPose();

/** A quadratic Bézier through a control pose: one curve, its velocity never zero on the way. */
function curve(a: CameraPose, c: CameraPose, b: CameraPose, t: number, out: CameraPose) {
  const q = (x: number, y: number, z: number) => (1 - t) * (1 - t) * x + 2 * (1 - t) * t * y + t * t * z;
  out.x = q(a.x, c.x, b.x);
  out.y = q(a.y, c.y, b.y);
  out.z = q(a.z, c.z, b.z);
  out.yaw = q(a.yaw, c.yaw, b.yaw);
  out.pitch = q(a.pitch, c.pitch, b.pitch);
  out.roll = 0;
  out.fov = q(a.fov, c.fov, b.fov);
  out.shift = q(a.shift, c.shift, b.shift);
  return out;
}

const part = (p: number, r: { start: number; end: number }) => clamp01((p - r.start) / (r.end - r.start));

/** Navigation only: no frame time, velocity, installation playback or accumulated state. */
export function eventsNavigation(p: number, index: number) {
  const entry = eventsFrame.entry;
  if (index >= 0 && entry && (entry.rejoin || p < K.rejoin.start)) {
    // Native scroll positions are whole CSS pixels. Arrival is the same state on either side of
    // that rounding boundary; the room clock must not wait forever for a fractional pixel.
    const enter = Math.abs(p - entry.to) <= entry.pixel ? 1 : clamp01((p - entry.from) / (entry.to - entry.from));
    return { enter, room: enter === 1 ? 1 : 0 };
  }
  if (index < 0 || p < K.enter.start || p >= K.rejoin.start) return { enter: 0, room: 0 };
  return { enter: part(p, K.enter), room: part(p, K.room) };
}

/**
 * A room chosen while the open door is still part of the Intro uses the same Events shot. (From a few pixels before where it
 * was chosen: the page can only stand on a whole one, the camera's own place may be a frame behind it, and a way from one room
 * into the next begins there, standing — for two frames the camera was then the matrix's own, without the lean it had to the
 * pointer, and jumped back.)
 */
export function eventEntryActive(p: number) {
  const entry = eventsFrame.entry;
  return !!entry && (entry.rejoin || (p >= entry.from - 2.5 * entry.pixel && p < K.rejoin.start));
}

/**
 * The arrival's pace (0..1 → 0..1): it leaves the door at the speed the opening's camera comes through
 * the doorway at its end, and comes to rest before the matrix — a cubic with that slope at its start
 * and none at its end.
 */
const ARRIVAL_M = (() => {
  const doorway = (introCameraAt(T.end - 0.5).pos.z - introCameraAt(T.end).pos.z) / (0.5 * INTRO_VH_PER_BEAT); // m per vh
  const run = S.facilityEnd.z - hubPose(16 / 9, emptyPose()).z; // m
  return Math.max(0, Math.min(1.5, (doorway * EVENTS_VH.arrival) / run));
})();
const arrivalEase = (u: number) => (u * u * u - 2 * u * u + u) * ARRIVAL_M + (3 - 2 * u) * u * u;

export interface EventsShot {
  /** How far the pose is composed for the screen's shape (1: the rig's generic widening stays out). */
  composed: number;
  /** The scale of the space the camera is in (1 the hall; a room's own inside it). */
  scale: number;
}

/**
 * Where the scroll has the camera with no room chosen: from the lobby's door (the opening's last pose)
 * across the hall — going on at the pace it came through the doorway, settling before the matrix —
 * and then the whole matrix.
 */
function hallPose(p: number, aspect: number, out: CameraPose) {
  if (p >= K.arrival.end) return hubPose(aspect, out);
  return lerpPose(doorwayPose(aspect, _a), hubPose(aspect, _b), arrivalEase(part(p, K.arrival)), out);
}

/**
 * Where a visit set off from. A phone turned round since then is by now looking at the matrix from
 * another place: the visit sets off from there, as far from it as it was from the one it was held at.
 */
function sourcePose(entry: NonNullable<typeof eventsFrame.entry>, aspect: number, out: CameraPose) {
  copyPose(entry.pose, out);
  if (aspect === entry.aspect) return out;
  if (!isTall(aspect) && !isTall(entry.aspect)) {
    // (A window drawn wider or narrower: it stays where it was, through the lens of the shape it has now.)
    out.fov *= galleryLens(aspect) / galleryLens(entry.aspect);
    return out;
  }
  hallPose(entry.from, aspect, _e);
  hallPose(entry.from, entry.aspect, _f);
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'shift'] as const) out[k] += _e[k] - _f[k];
  return out;
}

/**
 * The camera along the Events segment, with room `index` in its room part (-1: none chosen — the
 * first stands in, though the track keeps the scroll out of that part then: controller.ts).
 */
export function eventsCamera(p: number, index: number, aspect: number, out: CameraPose, shot: EventsShot) {
  // The Events owns its full projection from the first frame. Generic rig
  // widening/back-stepping here used to fight this path on portrait devices.
  shot.composed = 1;
  shot.scale = 1;
  const base = hallPose(p, aspect, _d);
  // Both directions use the same geometric path and easing at the same scroll position. The
  // installation's playback clock never changes the camera (controller.ts).
  const navigation = eventsNavigation(p, index);
  const e = navigation.enter;
  if (index < 0) return copyPose(base, out);
  if (e <= 0) return eventEntryActive(p) ? sourcePose(eventsFrame.entry!, aspect, out) : copyPose(base, out);
  const r = EVENT_ROOMS[index];
  if (e < 1) {
    // Towards the bay and in through its frame: one curve (hub → the bay, as control → the threshold).
    const t = easeInOutSine(e);
    const entry = eventsFrame.entry;
    const source = entry ? sourcePose(entry, aspect, _g) : base;
    const room = roomPose(r, aspect, _b);
    const bay = bayPose(r, aspect, _c);
    bay.shift = room.shift;
    curve(source, bay, room, t, out);
    shot.scale = 1 + (r.scale - 1) * smoothstep(0.5, 0.95, t);
    return out;
  }
  // Inside: held while the installation plays and the record unfolds.
  shot.scale = r.scale;
  return roomPose(r, aspect, out);
}
