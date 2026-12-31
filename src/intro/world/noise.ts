/**
 * Procedural textures for the film's air (no image files are downloaded):
 * a tileable value-noise FBM, and a soft round glow.
 */
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping } from 'three';
import { softTexture } from '@/systems/textures/soft';

/** Deterministic hash → 0..1. */
export const hash = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Tileable FBM, packed as RGBA: each channel an independent field at a
 * different base frequency (R coarse … A fine), so a shader can build soft,
 * non-repeating billows from one texture.
 */
export function noiseTexture(size = 256) {
  const { canvas, data } = noiseCanvas(size);
  const tex = softTexture(canvas, data);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.colorSpace = NoColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * The noise itself, drawn once per size and shared: the mist, the cloud and the story all ask for
 * the same field (each gets its own texture over it, to own and dispose), and drawing it is a
 * quarter of a million pixels of octaves on the main thread. (With its numbers as they were made: textures/soft.)
 */
const drawn = new Map<number, { canvas: HTMLCanvasElement; data: Uint8ClampedArray }>();
function noiseCanvas(size: number) {
  const cached = drawn.get(size);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  // Value noise on a lattice that repeats, four octaves to a channel. Every lattice, and where each pixel falls between its
  // points (the same across as down), is worked out once, not again for every pixel.
  const sum = new Float64Array(size * size);
  const from = new Uint16Array(size);
  const to = new Uint16Array(size);
  const ease = new Float64Array(size);
  [4, 8, 16, 32].forEach((base, ch) => {
    sum.fill(0);
    let amp = 0.5;
    let norm = 0;
    let per = base;
    for (let oct = 0; oct < 4; oct++) {
      const seed = ch * 13 + oct * 7;
      const lattice = new Float64Array(per * per);
      for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) lattice[j * per + i] = hash(i, j, seed);
      for (let i = 0; i < size; i++) {
        const f = (i / size) * per;
        const at = Math.floor(f);
        const t = f - at;
        from[i] = at % per;
        to[i] = (at + 1) % per;
        ease[i] = t * t * (3 - 2 * t);
      }
      for (let y = 0, k = 0; y < size; y++) {
        const top = from[y] * per;
        const bottom = to[y] * per;
        const sy = ease[y];
        for (let x = 0; x < size; x++, k++) {
          const a = lattice[top + from[x]];
          const b = lattice[top + to[x]];
          const c = lattice[bottom + from[x]];
          const d = lattice[bottom + to[x]];
          const sx = ease[x];
          sum[k] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
        }
      }
      norm += amp;
      amp *= 0.5;
      per *= 2;
    }
    for (let k = 0; k < sum.length; k++) img.data[k * 4 + ch] = Math.round((sum[k] / norm) * 255);
  });
  ctx.putImageData(img, 0, 0);
  const made = { canvas, data: img.data };
  drawn.set(size, made);
  return made;
}

/** A soft round glow (for lights seen through mist). */
export function glowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.08, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = softTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
