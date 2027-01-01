/**
 * The shapes of screen the journey is composed for.
 *
 *   wide    a laptop, a monitor, a tablet on its side: the pictures as they were first composed. Nothing here touches them.
 *   tall    a phone held upright, and any window as narrow: pictures of its own. The width is what there is little of, so each
 *           is as wide as what matters in it, taken from as near as that allows, through one lens from the film's lobby to the
 *           portal — never the wide picture seen through a wider lens, small in the middle of the dark.
 *   short   a phone on its side: the wide pictures, nearer, and set lower or smaller so that what is to be read stands clear
 *           of a bar that takes a sixth of so low a screen.
 *
 * (A window between wide and tall, nearly square, has the wide pictures through a wider lens: CameraRig.)
 */
import { stage } from '@/systems/anchors/anchors';

export const isTall = (aspect: number) => aspect < 0.9;

/** The longest a phone's shorter side is (CSS px; events.css and journey.css set a short screen by the same height). */
const PHONE = 520;
/** The shape of a picture this wide and high (CSS px). */
export const shapeOf = (w: number, h: number): 'wide' | 'tall' | 'short' => (isTall(w / Math.max(1, h)) ? 'tall' : w > h && h > 0 && h <= PHONE ? 'short' : 'wide');
/**
 * On its side, a phone is as wide as a monitor: only its size tells them apart. (The canvas's, the shorter way across: the same
 * however it is held, so that it is right from the first frame after it is turned. Not measured yet, it is not a phone.)
 */
export const isShort = (aspect: number) => {
  const side = Math.min(stage.w, stage.h);
  return aspect > 1 && side > 0 && side <= PHONE;
};

export const tanHalf = (fov: number) => Math.tan((fov * Math.PI) / 360);
export const lensOf = (tan: number) => (2 * Math.atan(tan) * 180) / Math.PI;

/** How far an upright screen opens the film's lenses: enough to keep the moment, not all of the wide picture's width. */
export const portraitOpen = (aspect: number) => (isTall(aspect) ? Math.min(1.9, 1 + (0.9 / aspect - 1) * 0.72) : 1);
/** Half the width a lens takes in, a metre away. */
export const reach = (fov: number, aspect: number) => tanHalf(fov) * aspect;
