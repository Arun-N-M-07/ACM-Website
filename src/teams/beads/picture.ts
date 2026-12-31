/**
 * A person's card as a picture: what its beads carry away with them, a little of it each (beads/matter).
 *
 * The card is the page's own (MemberHand, MemberCards), and it is what is seen until somebody's cursor goes through it. The picture has
 * to be that card to the pixel, or the change from one to the other would show; so nothing about it is worked out here a second time.
 * Every word is read off the page where the page has set it (on a copy of the card that lies flat and unseen for a moment), and only the
 * coat, which can't be read, is painted from the same numbers as the style sheet's (cards.css: change one, change the other).
 *
 *   coat    the ground, the portrait and the hairline: always the same
 *   words   how much of a word covers each point. How strongly they stand out follows the card (lifted, drawn), so it is the beads' to say
 */
import { makeCanvas } from '@/systems/textures/canvas';

export interface CardPicture {
  coat: HTMLCanvasElement;
  words: HTMLCanvasElement;
  /** How far down the card its office ends, and its name: after that comes its foot (0..1 of its height). */
  bands: [number, number];
}

type Rgba = [number, number, number, number];
const css = ([r, g, b, a]: Rgba) => `rgba(${r}, ${g}, ${b}, ${a})`;
const hex = (c: string, a: number): Rgba => {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255, a];
};

/** A CSS linear-gradient over w × h. */
function along(ctx: CanvasRenderingContext2D, w: number, h: number, degrees: number, stops: [number, Rgba][]) {
  const a = (degrees * Math.PI) / 180;
  const half = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2;
  const [x, y] = [Math.sin(a) * half, -Math.cos(a) * half];
  const g = ctx.createLinearGradient(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y);
  for (const [at, c] of stops) g.addColorStop(at, css(c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** A CSS radial-gradient over w × h: an ellipse (rx × ry about cx, cy) of one colour, gone at `out` of the way. */
function round(ctx: CanvasRenderingContext2D, w: number, h: number, [cx, cy, rx, ry]: number[], colour: Rgba, out: number) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, css(colour));
  g.addColorStop(out, css([colour[0], colour[1], colour[2], 0]));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  ctx.fillStyle = g;
  ctx.fillRect(-cx / rx, -cy / ry, w / rx, h / ry);
  ctx.restore();
}

/**
 * Sets an element's words as the page has: word by word, each where it stands on the copy. (Its baselines are asked for too, by something
 * without a height put before the first word: how far a face's letters stand from the top of their line is the browser's own affair.)
 */
function set(ctx: CanvasRenderingContext2D, el: Element, from: DOMRect) {
  const cs = getComputedStyle(el);
  const mark = document.createElement('span');
  mark.style.cssText = 'display:inline-block;width:0;height:0';
  el.prepend(mark);
  const base = mark.getBoundingClientRect().bottom;
  const line = parseFloat(cs.lineHeight) || 1.2 * parseFloat(cs.fontSize);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  const tracking = parseFloat(cs.letterSpacing) || 0;
  const own = spaced.letterSpacing !== undefined;
  if (own) spaced.letterSpacing = `${tracking}px`;
  const range = document.createRange();
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let first: number | null = null;
  while (texts.nextNode()) {
    const node = texts.currentNode as Text;
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      first ??= r.top;
      // (A line of type stands on a whole pixel, wherever it works out to.)
      const y = Math.round(base + Math.round((r.top - first) / line) * line - from.top);
      const word = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0];
      let x = r.left - from.left;
      if (own || !tracking) ctx.fillText(word, x, y);
      else
        for (const ch of word) {
          ctx.fillText(ch, x, y);
          x += ctx.measureText(ch).width + tracking;
        }
    }
  }
}

/** The copy: a card laid flat, where nobody sees it, for as long as `read` takes. */
function flat<T>(card: HTMLElement, read: (copy: HTMLElement) => T): T {
  const copy = card.cloneNode(true) as HTMLElement;
  copy.style.cssText += ';transform:none;opacity:1;visibility:hidden;left:0;top:0;pointer-events:none;transition:none';
  copy.setAttribute('aria-hidden', 'true');
  card.parentElement!.append(copy);
  try {
    return read(copy);
  } finally {
    copy.remove();
  }
}

/** One of the laptop's cards (`.hand-slot`), u × h px, `scale` of the picture's points to a pixel. */
export function pictureOfHand(slot: HTMLElement, u: number, h: number, tone: string, scale: number): CardPicture {
  const { canvas: coat, ctx } = makeCanvas(u * scale, h * scale);
  const { canvas: words, ctx: ink } = makeCanvas(u * scale, h * scale);
  ctx.scale(coat.width / u, coat.height / h);
  ink.scale(words.width / u, words.height / h);

  // The body behind the coat, the coat, the tone over it.
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, u, h);
  along(ctx, u, h, 168, [
    [0, [46, 45, 52, 0.9]],
    [0.52, [24, 24, 29, 0.93]],
    [1, [13, 13, 16, 0.95]],
  ]);
  round(ctx, u, h, [0.12 * u, 0, 1.2 * u, 0.7 * h], hex(tone, 0.16), 0.62);

  const bands = flat(slot, (copy) => {
    const at = copy.getBoundingClientRect();
    const box = (sel: string) => copy.querySelector(sel)?.getBoundingClientRect() ?? null;

    // The portrait, giving way to the foot as its mask has it.
    const img = slot.querySelector<HTMLImageElement>('.hand-card__print img');
    const print = box('.hand-card__print');
    if (img?.complete && img.naturalWidth && print) {
      const yields = u * (parseFloat(getComputedStyle(copy).getPropertyValue('--foot-top') || '1.28') - parseFloat(getComputedStyle(copy).getPropertyValue('--print-top') || '0.4'));
      const { canvas, ctx: own } = makeCanvas(print.width * scale, print.height * scale);
      own.scale(canvas.width / print.width, canvas.height / print.height);
      own.imageSmoothingQuality = 'high';
      own.drawImage(img, 0, 0, print.width, print.height);
      const fade = own.createLinearGradient(0, yields - 0.17 * u, 0, yields - 0.02 * u);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      own.globalCompositeOperation = 'destination-in';
      own.fillStyle = fade;
      own.fillRect(0, 0, print.width, print.height);
      // (On whole pixels, as a browser puts a picture.)
      const [x, y] = [Math.round(print.left - at.left), Math.round(print.top - at.top)];
      ctx.drawImage(canvas, x, y, Math.round(print.right - at.left) - x, Math.round(print.bottom - at.top) - y);
    }
    const rule = box('.hand-card__rule');
    if (rule) {
      ctx.fillStyle = 'rgba(239, 233, 223, 0.42)';
      ctx.fillRect(rule.left - at.left, Math.round(rule.top - at.top), rule.width, 1);
    }

    // The words. (Their canvas goes into the copy, so that they are drawn as the page draws its own: a browser takes how it smooths
    // letters from where the canvas stands.)
    ink.canvas.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px';
    copy.querySelector('.hand-card')?.append(ink.canvas);
    ink.fillStyle = '#000';
    ink.fillRect(0, 0, u, h);
    ink.fillStyle = '#fff';
    const role = copy.querySelector('.hand-card__role');
    const name = copy.querySelector('.hand-card__name');
    if (role) set(ink, role, at);
    if (name) set(ink, name, at);
    copy.querySelectorAll('.hand-card__foot > span').forEach((el) => set(ink, el, at));
    ink.canvas.remove();
    const end = (el: Element | null) => (el ? (el.getBoundingClientRect().bottom - at.top) / h : 0);
    const roleEnds = end(role);
    const nameStarts = name ? (name.getBoundingClientRect().top - at.top) / h : roleEnds;
    const foot = box('.hand-card__foot');
    return [(roleEnds + nameStarts) / 2, foot ? (end(name) + (foot.top - at.top) / h) / 2 : 1] as [number, number];
  });
  return { coat, words, bands };
}

/** One of a small screen's (`.deal-face`, at rest or the larger one of a card that is pressed), w × h px. (Its words are always the same: they are in the coat.) */
export function pictureOfDeal(face: HTMLElement, w: number, h: number, tone: string, scale: number): CardPicture {
  const { canvas: coat, ctx } = makeCanvas(w * scale, h * scale);
  const { canvas: words, ctx: none } = makeCanvas(2, 2);
  none.fillRect(0, 0, 2, 2);
  ctx.scale(coat.width / w, coat.height / h);
  along(ctx, w, h, 172, [
    [0, [35, 34, 40, 1]],
    [0.32, [23, 23, 27, 1]],
    [1, [18, 18, 21, 1]],
  ]);
  round(ctx, w, h, [0.08 * w, -0.1 * h, 1.1 * w, 0.58 * h], hex(tone, 0.26), 0.7);
  flat(face, (copy) => {
    const at = copy.getBoundingClientRect();
    const img = face.querySelector<HTMLImageElement>('.hand-card__print img');
    const print = copy.querySelector('.hand-card__print')?.getBoundingClientRect();
    if (img?.complete && img.naturalWidth && print) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, print.left - at.left, print.top - at.top, print.width, print.height);
    }
    coat.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px';
    copy.append(coat);
    for (const el of copy.querySelectorAll('.hand-card__role, .hand-card__name, .deal-domain')) {
      ctx.fillStyle = getComputedStyle(el).color;
      set(ctx, el, at);
    }
    coat.remove();
    coat.removeAttribute('style');
    // (What puts it back: its mark, on a disc.)
    const shut = copy.querySelector('.deal-shut');
    const mark = shut?.querySelector('svg');
    if (shut && mark) {
      const r = shut.getBoundingClientRect();
      ctx.fillStyle = getComputedStyle(shut).backgroundColor;
      ctx.beginPath();
      ctx.arc(r.left - at.left + r.width / 2, r.top - at.top + r.height / 2, r.width / 2, 0, 2 * Math.PI);
      ctx.fill();
      const m = mark.getBoundingClientRect();
      const [x, y, side] = (mark.getAttribute('viewBox') ?? '0 0 24 24').split(' ').map(Number);
      const drawn = getComputedStyle(mark);
      ctx.save();
      ctx.translate(m.left - at.left, m.top - at.top);
      ctx.scale(m.width / side, m.width / side);
      ctx.translate(-x, -y);
      ctx.strokeStyle = getComputedStyle(shut).color;
      ctx.lineWidth = parseFloat(drawn.strokeWidth) || 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      mark.querySelectorAll('path').forEach((p) => ctx.stroke(new Path2D(p.getAttribute('d') ?? '')));
      ctx.restore();
    }
  });
  return { coat, words, bands: [0, 0] };
}
