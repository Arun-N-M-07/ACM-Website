/**
 * What is soft at its edges and was drawn on a canvas — a glow, a mist — as a texture.
 *
 * Safari (since 26) alters a canvas's dots a little wherever they are read, so that nobody can tell a device by the way it
 * draws. A dot that is full of a colour and partly see-through can then have more of that colour than there is: taken to the
 * GPU, its number runs over and starts again from nothing, and a warm pool of light comes out strewn with teal specks. So
 * there, and only there, the dots are handed over as plain bytes, which stay in bounds: those they were made of, if the
 * maker still has them (`bytes`), or else as they are read back.
 *
 * (Lettering and whole panels have nothing to overflow: those are typeset.ts's toTexture.)
 */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, type Texture } from 'three';

let altered: boolean | null = null;
/** Whether this browser alters what is drawn on a canvas: asked once, of a small glow whose every dot has all the red there is. */
function alters() {
  if (altered !== null) return altered;
  const side = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(side / 2, side / 2, 1, side / 2, side / 2, side / 2);
  glow.addColorStop(0, 'rgba(255,240,215,1)');
  glow.addColorStop(1, 'rgba(255,225,185,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, side, side);
  const dots = ctx.getImageData(0, 0, side, side).data;
  altered = false;
  for (let i = 0; i < dots.length && !altered; i += 4) altered = dots[i + 3] > 8 && dots[i] !== 255;
  return altered;
}

/** A texture with a CanvasTexture's own settings, whichever way it is handed over. */
export function softTexture(canvas: HTMLCanvasElement, bytes?: Uint8ClampedArray): Texture {
  if (!alters()) return new CanvasTexture(canvas);
  const { width, height } = canvas;
  const dots = bytes ?? canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const texture = new DataTexture(new Uint8Array(dots.buffer as ArrayBuffer, dots.byteOffset, dots.byteLength), width, height);
  texture.flipY = true;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
