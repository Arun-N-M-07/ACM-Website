/**
 * Named camera states for the scroll journey. Every cinematic shot
 * interpolates between these, so the journey can be re-framed from this file.
 * (The opening cinematic's camera is authored in src/intro/camera.ts; it ends
 * exactly on `facilityEnd`, where the journey's scroll begins.)
 */
import { EYE_Y, FLOOR_Y, PORTAL, UNDERGROUND } from './world';
import { lookPose, makePose, type CameraPose } from '@/systems/camera/pose';
import { isShort, isTall, lensOf, portraitOpen, reach, tanHalf } from '@/systems/camera/screen';

export const CAMERA_STATES = {
  /** The corridor mouth, looking north into the Events hall: the handoff from the intro. */
  facilityEnd: makePose([0, EYE_Y, UNDERGROUND.hall.north + 2.5], 0, 0, 54),

  // Down the passage behind the Events matrix towards the portal, then standing square on to it.
  portalApproach: lookPose([0, EYE_Y, PORTAL.z + 17], [0, PORTAL.y + 0.6, PORTAL.z], 54),
  portalStand: lookPose([0, EYE_Y + 0.1, PORTAL.z + 8.8], [0, PORTAL.y - 0.15, PORTAL.z], 50),
} as const;

/** An upright phone's one lens, from the film's lobby through the Events to the portal: the lens there, opened as the film's are. */
export const tallLens = (aspect: number) => lensOf(tanHalf(CAMERA_STATES.facilityEnd.fov) * portraitOpen(aspect));

/** A picture taken level, with what is at height `y`, `d` in front of the camera, set at `at` of the picture's height (0 its top). */
export function level(x: number, eye: number, z: number, fov: number, y: number, d: number, at: number): CameraPose {
  const pose = makePose([x, eye, z], 0, 0, fov);
  pose.shift = 0.5 - at - (y - eye) / (2 * d * tanHalf(fov));
  return pose;
}

/**
 * The passage and the portal, for this shape of screen. Upright, the ring is four fifths of the width, the words over it and
 * the prompt under it with it in the middle of the picture; on a phone's side, as large as leaves room for both.
 */
const RING = PORTAL.radius + PORTAL.tube;
const portals = new Map<string, { approach: CameraPose; stand: CameraPose }>();
export function portalStates(aspect: number): { approach: CameraPose; stand: CameraPose } {
  const tall = isTall(aspect);
  if (!tall && !isShort(aspect)) return { approach: CAMERA_STATES.portalApproach, stand: CAMERA_STATES.portalStand };
  const key = `${tall}${aspect.toFixed(4)}`;
  let set = portals.get(key);
  if (!set) {
    const fov = tall ? tallLens(aspect) : CAMERA_STATES.portalStand.fov;
    const d = tall ? RING / 0.8 / reach(fov, aspect) : RING / 0.282 / (2 * tanHalf(fov));
    set = {
      approach: tall ? level(0, FLOOR_Y + 2.1, PORTAL.z + 17, fov, PORTAL.y, 17, 0.47) : CAMERA_STATES.portalApproach,
      stand: tall ? level(0, FLOOR_Y + 2.4, PORTAL.z + d, fov, PORTAL.y, d, 0.47) : level(0, EYE_Y + 0.1, PORTAL.z + d, fov, PORTAL.y, d, 0.436),
    };
    // (A phone has two shapes; a window being drawn out has hundreds.)
    if (portals.size > 8) portals.clear();
    portals.set(key, set);
  }
  return set;
}

/** Tuning for the scroll → camera response. */
export const CAMERA_RESPONSE = {
  /** Exponential damping rate applied to scroll progress before sampling shots. */
  progressDamping: 14,
  /** Gentle hand-held drift in cinematic mode (radians / metres). Disabled with reduced motion. */
  driftAngle: 0.0035,
  driftPosition: 0.02,
  near: 0.1,
  far: 2600,
} as const;
