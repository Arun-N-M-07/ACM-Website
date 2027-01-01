/** Existing crossing lifecycle; the journey uses its restored light-to-ink shader. */
import { KEPT, SURFACE } from './show';

export type Way = 'up' | 'down';
const host = () => document.querySelector<HTMLElement>('.mosaic');
const nameOf = (el: HTMLElement) => `${window.innerWidth}x${el.offsetHeight}`;
const world = (el: HTMLElement) => el.toggleAttribute('data-world', !!el.closest('.fx-mosaic') && !matchMedia('(prefers-reduced-motion: reduce)').matches);
let act = 0;

/** Tiny static masks, generated once per document; only layer opacity changes during the dissolve. */
let grains: string[] | null = null;
function prepare(el: HTMLElement) {
  if (el.dataset.grain !== undefined) return;
  if (!grains) {
    grains = [];
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (ctx) for (const cut of [0.25, 0.5, 0.75]) {
        const pixels = ctx.createImageData(96, 96);
        for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
          let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
          h = Math.imul(h ^ (h >>> 13), 1274126177);
          pixels.data[(y * 96 + x) * 4 + 3] = ((h ^ (h >>> 16)) >>> 0) / 4294967296 < cut ? 255 : 0;
        }
        ctx.putImageData(pixels, 0, 0);
        grains.push(canvas.toDataURL());
      }
    } catch { /* A plain soft dissolve is the fallback if canvas is unavailable. */ }
  }
  grains.forEach((url, i) => el.style.setProperty(`--grain-${i}`, `url("${url}")`));
  el.dataset.grain = '';
}

async function done(el: HTMLElement) {
  const animations = el.getAnimations({ subtree: true }).filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime));
  const remaining = Math.max(0, ...animations.map((a) => {
    const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
    const at = typeof a.currentTime === 'number' ? a.currentTime : 0;
    return (a.playbackRate < 0 ? at : end - at) / Math.abs(a.playbackRate || 1);
  }));
  // A lost animation completion signal must not hold navigation; its finite CSS presentation time still ends.
  await new Promise<void>((resolve) => {
    const finish = () => { window.clearTimeout(timer); resolve(); };
    const timer = window.setTimeout(finish, Math.ceil(remaining));
    void Promise.all(animations.map((a) => a.finished.catch(() => undefined))).then(finish);
  });
}

export const mosaic = {
  async want(_atOnce = false) {
    const el = host();
    if (!el || el.dataset.is) return;
    const size = nameOf(el);
    if (el.dataset.for === size && el.querySelector('.passage-surface')) return;
    if (!el.querySelector('.passage-surface')) el.innerHTML = SURFACE;
    prepare(el);
    el.dataset.for = size;
    try {
      sessionStorage.setItem(KEPT, el.dataset.for);
      sessionStorage.removeItem('acm-ceg-mosaic');
      sessionStorage.removeItem('acm-ceg-curtain-v1');
    } catch { /* Crossing still works when storage is unavailable. */ }
  },
  get ready() { return !!host()?.querySelector('.passage-surface'); },
  async close(way: Way) {
    await mosaic.want(true);
    const el = host();
    if (!el) return;
    window.passagePicture?.arm();
    prepare(el);
    const mine = ++act;
    world(el);
    el.dataset.way = way;
    el.dataset.is = 'closes';
    await done(el);
    if (mine === act) el.dataset.is = 'stands';
  },
  async open(way: Way) {
    const el = host();
    if (!el) return;
    prepare(el);
    const mine = ++act;
    world(el);
    el.dataset.way = way;
    el.dataset.is = 'opens';
    await done(el);
    if (mine === act) mosaic.away();
  },
  async turnBack() {
    const el = host();
    if (el?.dataset.is !== 'closes') return;
    const mine = ++act;
    const animations = el.getAnimations({ subtree: true });
    for (const a of animations) a.reverse();
    await done(el);
    if (mine === act) mosaic.away();
  },
  stand(way: Way) {
    const el = host();
    if (!el) return;
    window.passagePicture?.arm();
    act++;
    if (!el.firstChild) el.innerHTML = SURFACE;
    el.dataset.for = nameOf(el);
    el.dataset.way = way;
    el.dataset.is = 'waits';
  },
  away() {
    act++;
    window.passagePicture?.clear();
    const el = host();
    if (el) delete el.dataset.is;
  },
};
