/**
 * The journey's last picture, and what becomes of it (components/experience/passage): from the foot of the screen up it lets go,
 * grain by grain, and is carried off as dust with its own light in it; some of that light turns back, and writes who made it —
 * “Website by Arun N M” (components/sign) — in the dark the chapter's pages come out of. The other way it is the same,
 * backwards: the writing goes up in light, and the light falls together into the world.
 *
 * The saved shaders and pen strokes, before the later card/portrait/mosaic additions. One value, `fx.dust` (0 the world … 1 the writing),
 * now comes from the current crossing controller: cancellation and return reverse it without accumulating anything. It is
 * drawn over the finished frame, whichever way that was drawn:
 *
 *   its light     the frame, tiny and soft: what the air over the edge and the dust glow with
 *   the picture   one fullscreen pass over a copy of the frame. The air over the edge stirs it first; then it goes, as fine as the
 *                 screen can show, and what light there was hangs along the edge for a moment
 *   the dust      a point for every few pixels of it, from where it was, in its colour there
 *   the ink       points that leave the edge as it passes, and come to rest on the letters in the order a pen would. The letters
 *                 themselves are the page's (Sign, drawn as these arrive): sharp, and the same in the next document
 *
 * The copy of the frame is made only while it shows, and given back a few seconds after. Once nothing of the picture is left, the last
 * copy does (fx.still): the world isn't drawn any more, and a phone has little else to do.
 */
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, FramebufferTexture, LinearFilter, Mesh, NoBlending, OneFactor, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Texture, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { HALVES } from '@/components/sign/strokes';

/** So far gone that nothing is to be seen of the world: it can stand still (fx.still). */
export const SEEN_FROM = 0.76;
/** The writing: from here to here of the way, the pen is at it. */
export const WRITES: readonly [number, number] = [0.37, 0.93];

const COMMON = /* glsl */ `
  uniform sampler2D tFrame, tSoft;
  uniform float uAmount, uDpr, uTime;
  /** The picture's size, in the page's pixels. */
  uniform vec2 uSize;

  float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float field(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y);
  }
  // (Each finer one turned: nothing of the squares it is made on is to be seen in it.)
  const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
  float cloud(vec2 p) { return 0.55 * field(p) + 0.29 * field(TURN * p * 2.03 + 7.1) + 0.16 * field(TURN * TURN * p * 4.1 + 3.7); }
  /** A draught without a source: it turns and winds, and never gathers anything in one place. */
  vec2 draught(vec2 p) {
    const float e = 0.09;
    return vec2(cloud(p + vec2(0.0, e)) - cloud(p - vec2(0.0, e)), cloud(p - vec2(e, 0.0)) - cloud(p + vec2(e, 0.0))) / (2.0 * e);
  }
  /** When the picture lets go at a place (from its top left): the foot of it first, unevenly, as paper burns; by how much, at the most, unevenly. */
  const float UNEVEN = 0.13;
  float byHeight(vec2 at) { return 0.565 - 0.45 * at.y / uSize.y; }
  float leaves(vec2 at) { return byHeight(at) + (cloud(at / uSize.y * 2.2 + 4.0) - 0.5) * 2.0 * UNEVEN; }
  float light(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
  /** (The copy is the screen's own: from the bottom.) */
  vec2 inFrame(vec2 at) { return vec2(at.x, uSize.y - at.y) / uSize; }
  vec4 place(vec2 at) { return vec4(at / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0); }
  /**
   * The way of a grain that turns back (a of it done) to where it belongs. It leaves the edge where that is as it sets out, somewhere
   * over the place it is for; up with the dust first, and then down to it.
   */
  vec2 leftFrom(vec2 rest, vec2 r, float sets) {
    float edge = uSize.y * clamp((0.565 - sets) / 0.45, 0.02, 1.0);
    return vec2(rest.x + (r.x - 0.5) * uSize.x * 0.62 + (uSize.x * 0.5 - rest.x) * 0.25, edge + (r.y - 0.5) * uSize.y * 0.22);
  }
  vec2 turnsBack(vec2 from, vec2 rest, vec2 r, float a) {
    float e = 1.0 - pow(1.0 - a, 2.6);
    vec2 over = mix(from, rest, 0.45) + vec2((r.y - 0.5) * 0.3, -0.2 - 0.12 * r.x) * uSize.y;
    vec2 at = mix(mix(from, over, e), mix(over, rest, e), e);
    at += draught(from / uSize.y * 2.2 + a * 0.8) * uSize.y * 0.06 * sin(3.14159 * a) * (1.0 - a * 0.6);
    return at + vec2(sin(uTime * 0.9 + r.x * 6.28), cos(uTime * 0.7 + r.y * 6.28)) * uSize.y * 0.006 * (1.0 - a);
  }
`;

/** The frame's light: each of its few points the mean of sixteen looks at what is under it. */
const SOFT = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tFrame;
    uniform vec2 uPoint;
    void main() {
      vec3 sum = vec3(0.0);
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) sum += textureLod(tFrame, vUv + (vec2(float(i), float(j)) - 1.5) * 0.36 * uPoint, 0.0).rgb;
      gl_FragColor = vec4(sum / 16.0, 1.0);
    }
  `,
};
/** How many points of it there are along the longer side. */
const LIGHT = 112;

const PICTURE = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    ${COMMON}
    const vec3 DARK = vec3(0.0314);
    void main() {
      vec2 at = vec2(vUv.x, 1.0 - vUv.y) * uSize;
      // (Far from the edge, on either side of it, there is nothing to work out: not even where it is. The picture itself is asked for
      // outright, not by how fast its place changes: at the edges of these there is no telling.)
      float a = uAmount - byHeight(at);
      if (a > -0.1 - UNEVEN && a < 0.27 + UNEVEN) a = uAmount - leaves(at);
      if (a < -0.1) { gl_FragColor = vec4(textureLod(tFrame, vUv, 0.0).rgb, 1.0); return; }
      if (a > 0.27) { gl_FragColor = vec4(DARK, 1.0); return; }
      vec2 unit = at / uSize.y;
      float stir = smoothstep(-0.1, 0.09, a) * smoothstep(0.0, 0.06, uAmount);
      vec2 blown = at + (draught(unit * 2.4 + vec2(0.0, uAmount * 0.8 - uTime * 0.05)) * vec2(0.3, 0.16) + vec2(0.0, 0.9)) * stir * stir * uSize.y * 0.034;
      vec3 seen = textureLod(tFrame, inFrame(blown), 0.0).rgb;
      float grain = h1(floor(at * uDpr) * 1.7);
      float here = clamp((0.045 - a) / 0.13 + 0.5 + (grain - 0.5) * 0.9 * smoothstep(-0.07, 0.0, a), 0.0, 1.0);
      here *= here * (3.0 - 2.0 * here);
      // (Four looks at it, half a point apart: its points are not to be seen.)
      vec2 half1 = 0.5 / vec2(textureSize(tSoft, 0)), half2 = half1 * vec2(1.0, -1.0);
      vec3 near = 0.25 * (textureLod(tSoft, vUv + half1, 0.0).rgb + textureLod(tSoft, vUv - half1, 0.0).rgb + textureLod(tSoft, vUv + half2, 0.0).rgb + textureLod(tSoft, vUv - half2, 0.0).rgb);
      float lit = light(near);
      float hangs = exp(-pow((a - 0.035) / 0.06, 2.0)) * smoothstep(0.0, 0.05, uAmount) * (0.7 + 0.6 * cloud(unit * 4.5 + vec2(uTime * 0.07, uAmount * 3.0 + uTime * 0.05)));
      vec3 warm = mix(near, vec3(1.0, 0.8, 0.76) * (lit * 1.2 + 0.015), 0.5);
      gl_FragColor = vec4(DARK * (1.0 - here) + seen * here + warm * hangs * 0.5, 1.0);
    }
  `,
};

const DUST = {
  vertexShader: /* glsl */ `
    uniform float uCell;
    varying vec3 vColour;
    ${COMMON}
    void main() {
      vec2 r = h2(position.xy * 1.37 + 3.0), s = h2(position.xy * 2.11 + 5.0);
      vec2 from = (position.xy + 0.5 + (s - 0.5) * 1.6) * uCell;
      float a = clamp((uAmount - leaves(from) + 0.01 - 0.05 * r.x) / (0.22 + 0.36 * r.y * r.y), 0.0, 1.0);
      vec3 own = textureLod(tFrame, inFrame(from), 0.0).rgb, near = textureLod(tSoft, inFrame(from), 0.0).rgb;
      float lit = light(own), about = light(near);
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vColour = vec3(0.0);
      // (Where it was dark there is nothing to carry off.)
      if (a <= 0.0 || a >= 1.0 || lit + about < 0.02) return;
      vec2 unit = from / uSize.y;
      vec2 wide = draught(unit * 2.4 + vec2(0.0, -a * 0.5)), fine = draught(unit * 7.0 + vec2(3.0, -a * 1.4));
      vec2 at = from + (vec2(wide.x * 0.19, -0.16 - 0.2 * r.x + wide.y * 0.11) + fine * 0.02) * uSize.y * a * (1.15 - 0.15 * a);
      at += vec2(sin(uTime * 0.8 + r.x * 6.28), cos(uTime * 0.63 + r.y * 6.28)) * uSize.y * 0.007 * a;
      float spark = step(0.8, s.x);
      float shown = smoothstep(0.0, 0.06, a) * pow(1.0 - a, 1.5) * mix(0.55, 1.5, spark) * (0.84 + 0.34 * sin(uAmount * 58.0 + uTime * 2.3 + r.x * 40.0) * spark);
      vColour = mix(own * 1.1 + near * 0.35, vec3(1.0, 0.85, 0.79) * (about * 1.5 + lit * 0.5 + 0.012), 0.35 + 0.45 * smoothstep(0.0, 0.5, a)) * shown;
      gl_Position = place(at);
      gl_PointSize = mix(1.35, 2.5, s.y) * mix(1.0, 1.25, spark) * mix(1.15, 0.75, a) * uDpr;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColour;
    void main() { gl_FragColor = vec4(vColour * smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)), 1.0); }
  `,
};

const INK = {
  vertexShader: /* glsl */ `
    /** Where on the letters (the drawing's units), which half of them, and when in the writing. */
    attribute vec4 to;
    /** The two halves on the screen: where their origin is, and how large a unit (the page's pixels). */
    uniform vec3 uHalf[2];
    uniform vec2 uWrites;
    varying vec3 vColour;
    varying float vSoft;
    ${COMMON}
    void main() {
      vec2 r = position.xy;
      vec3 h = to.z < 0.5 ? uHalf[0] : uHalf[1];
      vec2 rest = h.xy + to.xy * h.z;
      float lands = mix(uWrites.x, uWrites.y, to.w) + 0.012 * r.x;
      float sets = max(0.03, lands - 0.2 - 0.16 * r.y);
      float a = clamp((uAmount - sets) / (lands - sets), 0.0, 1.0), since = uAmount - lands;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vColour = vec3(0.0);
      vSoft = 1.0;
      if (a <= 0.0 || since > 0.07) return;
      vec2 from = leftFrom(rest, r, sets), at = turnsBack(from, rest, r, a);
      vec3 own = textureLod(tSoft, inFrame(clamp(from, vec2(0.0), uSize)), 0.0).rgb;
      float land = smoothstep(0.85, 1.0, a);
      vec3 flying = mix(own * 1.4 + vec3(0.16, 0.13, 0.13), vec3(1.0, 0.84, 0.8), 0.45) * 0.85;
      vColour = mix(flying, vec3(1.0, 0.93, 0.88) * 0.8, land) * smoothstep(0.0, 0.18, a) * (1.0 - smoothstep(0.0, 0.07, since));
      vSoft = 1.0 - 0.6 * land;
      gl_Position = place(at);
      gl_PointSize = mix(2.5, 1.7, land) * uDpr * (1.0 + 0.5 * land * (1.0 - smoothstep(0.0, 0.04, since)));
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColour;
    varying float vSoft;
    void main() { gl_FragColor = vec4(vColour * smoothstep(0.5, mix(0.3, 0.05, vSoft), length(gl_PointCoord - 0.5)), 1.0); }
  `,
};

/** A grain for every so many of the page's pixels, across and down: no more of them, on a very large screen, than this. */
const CELL = 4;
const MOST = 90000;
/** The ink: so many points to a hundred units of line. */
const DENSE = 200;

/** A stroke of the drawing (one move, then curves from where each other ends) as a line of short steps: x, y, and how far along it. */
function along(d: string) {
  const [x0, y0, ...by] = d.match(/-?\d*\.?\d+/g)!.map(Number);
  const line = [[x0, y0, 0]];
  let [x, y] = [x0, y0];
  for (let i = 0; i < by.length; i += 6) {
    const [ax, ay, bx, by1, cx, cy] = by.slice(i, i + 6);
    for (let s = 1; s <= 12; s++) {
      const t = s / 12;
      const u = 1 - t;
      const px = x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * cx;
      const py = y + 3 * u * u * t * ay + 3 * u * t * t * by1 + t * t * t * cy;
      const [qx, qy, far] = line[line.length - 1];
      line.push([px, py, far + Math.hypot(px - qx, py - qy)]);
    }
    x += cx;
    y += cy;
  }
  return line;
}
/** The writing as points, evenly along its strokes, in the order it is written. */
function letters() {
  const to: number[] = [];
  const own: number[] = [];
  let seed = 7;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  HALVES.forEach(({ pen }, half) => {
    for (const [d, at, takes] of pen) {
      const line = along(d);
      const long = line[line.length - 1][2];
      const n = Math.max(6, Math.round((long * DENSE) / 100));
      for (let i = 0, j = 1; i < n; i++) {
        const far = (long * i) / n;
        while (j < line.length - 1 && line[j][2] < far) j++;
        const [a, b] = [line[j - 1], line[j]];
        const t = b[2] > a[2] ? (far - a[2]) / (b[2] - a[2]) : 0;
        to.push(a[0] + (b[0] - a[0]) * t + (any() + any() - 1) * 1.2, a[1] + (b[1] - a[1]) * t + (any() + any() - 1) * 1.2, half, at + (takes * i) / n);
        own.push(any(), any(), 0);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(own), 3));
  g.setAttribute('to', new BufferAttribute(new Float32Array(to), 4));
  return g;
}

export class DustStage {
  private scene = new Scene();
  private camera = new OrthographicCamera();
  private uniforms = {
    tFrame: { value: null as FramebufferTexture | null },
    tSoft: { value: null as Texture | null },
    uPoint: { value: new Vector2(1, 1) },
    uAmount: { value: 0 },
    uDpr: { value: 1 },
    uTime: { value: 0 },
    uSize: { value: new Vector2(1, 1) },
    uCell: { value: CELL },
    uHalf: { value: [new Vector3(), new Vector3()] },
    uWrites: { value: new Vector2(...WRITES) },
  };
  private dust: Points | null = null;
  private ink: Points | null = null;
  private frame: FramebufferTexture | null = null;
  private soft: WebGLRenderTarget | null = null;
  private softly = new Scene();
  private idleFor = 0;
  private grid = '';
  private readonly size = new Vector2();

  /** What it draws, to ask the driver for its programs ahead (backstage). */
  roots() {
    if (!this.dust) this.make();
    return [this.scene, this.softly];
  }

  /** Everything it is made of. */
  private make() {
    const flat = { depthTest: false, depthWrite: false, toneMapped: false } as const;
    const over = { ...flat, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor } as const;
    const sheet = new PlaneGeometry(2, 2);
    const picture = new Mesh(sheet, new ShaderMaterial({ ...PICTURE, ...flat, uniforms: this.uniforms, blending: NoBlending }));
    const light = new Mesh(sheet, new ShaderMaterial({ ...SOFT, ...flat, uniforms: this.uniforms, blending: NoBlending }));
    light.frustumCulled = false;
    this.softly.add(light);
    this.dust = new Points(new BufferGeometry(), new ShaderMaterial({ ...DUST, ...over, uniforms: this.uniforms }));
    this.ink = new Points(letters(), new ShaderMaterial({ ...INK, ...over, uniforms: this.uniforms }));
    [picture, this.dust, this.ink].forEach((o, i) => {
      o.frustumCulled = false;
      o.renderOrder = i;
      this.scene.add(o);
    });
  }

  /** As many grains as the picture has room for. */
  private strew(w: number, h: number) {
    const cell = Math.max(CELL, Math.sqrt((w * h) / MOST));
    const across = Math.ceil(w / cell);
    const down = Math.ceil(h / cell);
    if (this.grid === `${across} ${down}` || !this.dust) return;
    this.grid = `${across} ${down}`;
    const at = new Float32Array(across * down * 3);
    for (let j = 0, k = 0; j < down; j++) for (let i = 0; i < across; i++, k += 3) {
      at[k] = i;
      at[k + 1] = j;
    }
    this.dust.geometry.dispose();
    this.dust.geometry = new BufferGeometry();
    this.dust.geometry.setAttribute('position', new BufferAttribute(at, 3));
    this.uniforms.uCell.value = cell;
  }

  /**
   * Where the page has the letters: the ink comes to rest just there. (Looked up as it is drawn: a phone's bars move, and Safari, come
   * back to a page it had kept, has them somewhere else for a moment.)
   */
  private find() {
    const halves = document.querySelectorAll('.mosaic .sign svg');
    HALVES.forEach(({ box }, i) => {
      const r = halves[i]?.getBoundingClientRect();
      if (!r?.width) return;
      const [x, y, w] = box.split(' ').map(Number);
      const unit = r.width / w;
      this.uniforms.uHalf.value[i].set(r.left - x * unit, r.top - y * unit, unit);
    });

  }

  /** Whether there is a copy already, as large as the canvas is now. */
  has(gl: WebGLRenderer) {
    gl.getDrawingBufferSize(this.size);
    return !!this.frame && this.frame.image.width === Math.floor(this.size.x) && this.frame.image.height === Math.floor(this.size.y);
  }

  /** Redraw the frame just drawn (on the screen) — or the one there is a copy of (`again`) — `amount` of the way gone. The canvas's size in the page's pixels: `w`, `h`. */
  draw(gl: WebGLRenderer, amount: number, w: number, h: number, again = false) {
    if (!this.dust) this.make();
    const fresh = !this.has(gl);
    if (fresh) {
      this.frame?.dispose();
      this.frame = new FramebufferTexture(Math.max(1, Math.floor(this.size.x)), Math.max(1, Math.floor(this.size.y)));
      this.frame.magFilter = this.frame.minFilter = LinearFilter;
      const long = Math.max(w, h);
      this.soft?.dispose();
      this.soft = new WebGLRenderTarget(Math.round((LIGHT * w) / long), Math.round((LIGHT * h) / long), { depthBuffer: false });
      this.uniforms.uPoint.value.set(1 / this.soft.width, 1 / this.soft.height);
    }
    this.strew(w, h);
    this.find();
    this.idleFor = 0;
    const prev = gl.getRenderTarget();
    const auto = gl.autoClear;
    const u = this.uniforms;
    u.tFrame.value = this.frame;
    u.tSoft.value = this.soft!.texture;
    gl.setRenderTarget(null);
    if (!again || fresh) {
      gl.copyFramebufferToTexture(this.frame!);
      gl.setRenderTarget(this.soft);
      gl.render(this.softly, this.camera);
      gl.setRenderTarget(null);
    }
    u.uAmount.value = amount;
    // (Round every hour: a phone's sums are not exact enough for the time of day.)
    u.uTime.value = (performance.now() / 1000) % 3600;
    u.uSize.value.set(w, h);
    u.uDpr.value = this.size.x / Math.max(1, w);
    gl.autoClear = false;
    gl.render(this.scene, this.camera);
    gl.autoClear = auto;
    gl.setRenderTarget(prev);
  }

  /** On frames without it: the copy of the frame is given back after a while. */
  idle(dt: number, release: number) {
    if (!this.frame) return;
    this.idleFor += dt;
    if (this.idleFor < release) return;
    this.letGo();
  }

  private letGo() {
    this.frame?.dispose();
    this.soft?.dispose();
    this.frame = this.soft = null;
  }

  dispose() {
    this.letGo();
    for (const scene of [this.scene, this.softly]) {
      scene.traverse((o) => {
        if (!(o instanceof Mesh || o instanceof Points)) return;
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      });
      scene.clear();
    }
    this.dust = this.ink = null;
    this.grid = '';
  }
}
