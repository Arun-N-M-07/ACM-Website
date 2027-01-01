/**
 * The colour of the picture along its top edge, for the strip behind a phone's clock (components/experience/ClockStrip).
 *
 * It is asked of the GPU a few times a second, once a frame has been drawn, and read as a later frame begins, when the
 * answer has long been there: nothing waits for it.
 */
import type { WebGLRenderer } from 'three';

/** How many points along the top are looked at; how often; and how long the answer is left before it is read (ms). */
const POINTS = 8;
const EVERY = 150;
const SURELY = 90;

export const topRow = {
  /** Somebody wants to know. */
  wanted: false,
  /** Red, green and blue (0 to 255), as the picture has them on the screen. */
  colour: [11, 11, 12] as [number, number, number],
};

export class TopRow {
  private readonly ctx: WebGL2RenderingContext;
  private readonly small: WebGLFramebuffer;
  private readonly store: WebGLRenderbuffer;
  private readonly answer: WebGLBuffer;
  private readonly bytes = new Uint8Array(POINTS * 4);
  private asked = 0;
  private waiting = false;

  /** (Made between two frames, as it is used: what is bound then is the screen, and is again when this has done.) */
  constructor(gl: WebGLRenderer) {
    const c = (this.ctx = gl.getContext() as WebGL2RenderingContext);
    this.store = c.createRenderbuffer();
    c.bindRenderbuffer(c.RENDERBUFFER, this.store);
    c.renderbufferStorage(c.RENDERBUFFER, c.RGBA8, POINTS, 1);
    c.bindRenderbuffer(c.RENDERBUFFER, null);
    this.small = c.createFramebuffer();
    c.bindFramebuffer(c.FRAMEBUFFER, this.small);
    c.framebufferRenderbuffer(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.RENDERBUFFER, this.store);
    c.bindFramebuffer(c.FRAMEBUFFER, null);
    this.answer = c.createBuffer();
    c.bindBuffer(c.PIXEL_PACK_BUFFER, this.answer);
    c.bufferData(c.PIXEL_PACK_BUFFER, this.bytes.length, c.STREAM_READ);
    c.bindBuffer(c.PIXEL_PACK_BUFFER, null);
  }

  /** A frame is on the screen: what is along the top of it? */
  ask(now: number) {
    if (this.waiting || now - this.asked < EVERY) return;
    const c = this.ctx;
    const w = c.drawingBufferWidth;
    const h = c.drawingBufferHeight;
    c.bindFramebuffer(c.DRAW_FRAMEBUFFER, this.small);
    c.blitFramebuffer(0, h - Math.max(2, Math.round(h * 0.008)), w, h, 0, 0, POINTS, 1, c.COLOR_BUFFER_BIT, c.LINEAR);
    c.bindFramebuffer(c.READ_FRAMEBUFFER, this.small);
    c.bindBuffer(c.PIXEL_PACK_BUFFER, this.answer);
    c.readPixels(0, 0, POINTS, 1, c.RGBA, c.UNSIGNED_BYTE, 0);
    c.bindBuffer(c.PIXEL_PACK_BUFFER, null);
    c.bindFramebuffer(c.FRAMEBUFFER, null);
    this.asked = now;
    this.waiting = true;
  }

  /** Before the next is begun: the answer, if one is due. */
  read(now: number) {
    if (!this.waiting || now - this.asked < SURELY) return;
    this.waiting = false;
    const c = this.ctx;
    c.bindBuffer(c.PIXEL_PACK_BUFFER, this.answer);
    c.getBufferSubData(c.PIXEL_PACK_BUFFER, 0, this.bytes);
    c.bindBuffer(c.PIXEL_PACK_BUFFER, null);
    for (let k = 0; k < 3; k++) {
      let sum = 0;
      for (let i = 0; i < POINTS; i++) sum += this.bytes[i * 4 + k];
      topRow.colour[k] = sum / POINTS;
    }
  }

  dispose() {
    this.ctx.deleteFramebuffer(this.small);
    this.ctx.deleteRenderbuffer(this.store);
    this.ctx.deleteBuffer(this.answer);
  }
}
