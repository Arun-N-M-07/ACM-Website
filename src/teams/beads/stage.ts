/**
 * Where a hand of cards comes apart, and together again: a canvas over it, for as long as any of its beads are awake.
 *
 * The cards are the page's (MemberHand; on a small screen, MemberCards), and as long as no cursor and no finger goes through one of them,
 * that is all there is: no canvas is shown and nothing is worked out. When one does, this draws the whole hand in the page's stead, each
 * card its own picture (./picture) in exactly the place and the light the page has it, and the one that is touched with holes where its
 * beads have left it (./matter). When the last of them is home, the page's own cards are there again.
 *
 * (All of the hand, not the one card: they lie over one another, and through a hole in one the next is seen.)
 */
import { AddEquation, BufferGeometry, CanvasTexture, CustomBlending, DoubleSide, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, NoColorSpace, type Object3D, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Points, RawShaderMaterial, RedFormat, RGBAFormat, Scene, type Texture, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from 'three';
import { aHand, AWAKE, Beads, BEADS_GLSL, Follower, type Grid, HOME_BY, LIT, pressed, STATE, theMover } from './matter';
import type { CardPicture } from './picture';
import { beadsQa } from './qa';
import { stir } from './sound';

/** A card as it stands: where, how turned, in what light (as MemberHand writes it on the page's own). */
export interface CardStance {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  opacity: number;
  /** Where the light lies on it (0..1 across and down), and how strongly. */
  lx: number;
  ly: number;
  lit: number;
  lift: number;
  drawn: number;
}

/** What a card is made of: from one bead to the next (px, the card at rest), so many deep; and whether those in flight light the air. */
export interface Matter {
  pitch: number;
  deep: number;
  haze: boolean;
}

/** Where the hand is held (CSS px). */
export interface HandPlace {
  /** The card's size, and how round its corners are. */
  u: number;
  h: number;
  round: number;
  /** What the beads measure by (./matter): how far they go, and how much a stroke takes along. */
  unit: number;
  /** …and how far round what stirs them that is felt, in that measure. */
  reach: number;
  /** The light its edge has: all round, along its top, and what is caught by the edge as it is lifted (0..1). */
  rims: readonly [number, number, number];
  /** The hand's middle, and how far off the eye is. */
  cx: number;
  cy: number;
  eye: number;
}

/** Everything a card's face is, at a point `q` of it (px from its middle, at rest, y down): as cards.css has it. */
const FACE = /* glsl */ `
  uniform sampler2D tCoat, tWords;
  /** The card's width and height (px at rest), and how round its corners are. */
  uniform vec3 uCard;
  /** Where its office ends and its name does; and how strongly those stand out, and its number, and its domain. */
  uniform vec2 uBands;
  uniform vec4 uInk;
  /** The light on it: where (px from its middle), how strong. And how far it is lifted. */
  uniform vec4 uLight;
  uniform vec3 uRims;
  const vec3 BONE = vec3(0.9373, 0.9137, 0.8745);

  float outside(vec2 q) { vec2 d = abs(q) - 0.5 * uCard.xy + uCard.z; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - uCard.z; }
  vec3 face(vec2 q, float edge) {
    vec2 uv = q / uCard.xy + 0.5;
    vec3 c = texture(tCoat, uv).rgb;
    float rim = clamp(edge + 1.5, 0.0, 1.0);
    c = mix(c, BONE, uRims.x * rim);
    c = mix(c, vec3(1.0, 0.98, 0.949), uRims.y * clamp(1.5 - uv.y * uCard.y, 0.0, 1.0));
    float ink = uv.y < uBands.x ? uInk.x : uv.y < uBands.y ? uInk.y : uv.x < 0.36 ? uInk.z : uInk.w;
    c = mix(c, BONE, ink * texture(tWords, uv).r);
    // The light sliding over the coat (its reach: to the corner farthest from it), and the edge it catches.
    float far = length(max(abs(uLight.xy + 0.5 * uCard.xy), abs(uLight.xy - 0.5 * uCard.xy)));
    float r = length(q - uLight.xy) / far;
    float sheen = r < 0.36 ? mix(0.14, 0.035, r / 0.36) : mix(0.035, 0.0, min((r - 0.36) / 0.28, 1.0));
    c = mix(c, vec3(1.0, 0.98, 0.949), sheen * uLight.z);
    return mix(c, BONE, uRims.z * rim * mix(1.0, 0.18, min(uv.y / 0.6, 1.0)) * (0.4 + 0.6 * uLight.w));
  }
`;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
`;

/** The card itself, where it is whole. */
const CARD = {
  vertexShader: /* glsl */ `
    ${HEAD}
    in vec3 position;
    uniform mat4 uStance;
    uniform vec3 uCard;
    out vec2 vAt;
    void main() {
      vAt = position.xy * (0.5 * uCard.xy + 1.0);
      gl_Position = uStance * vec4(vAt, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    ${HEAD}
    in vec2 vAt;
    uniform sampler2D tWhere;
    uniform float uOpacity, uUnit;
    uniform bool uWhole;
    ${BEADS_GLSL}
    ${AWAKE}
    ${FACE}
    out vec4 colour;
    void main() {
      if (!uWhole && awakeAt(tWhere, vAt / uUnit) > 0.0) discard;
      float edge = outside(vAt);
      float there = clamp(0.5 - edge / max(fwidth(edge), 1e-4), 0.0, 1.0) * uOpacity;
      if (there <= 0.0) discard;
      colour = vec4(face(vAt, edge) * there, there);
    }
  `,
};

/** The shadow it throws on what is under it. */
const SHADE = {
  vertexShader: /* glsl */ `
    ${HEAD}
    in vec3 position;
    uniform mat4 uStance;
    uniform vec3 uCard;
    out vec2 vAt;
    void main() {
      vAt = position.xy * (0.5 * uCard.xy + 0.42 * uCard.x) + vec2(0.0, 0.14 * uCard.x);
      gl_Position = uStance * vec4(vAt, -6.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    ${HEAD}
    in vec2 vAt;
    uniform vec3 uCard;
    uniform vec4 uLight;
    uniform float uOpacity;
    out vec4 colour;
    /** (A blur of 0.26 of the card is a bell half as wide.) */
    vec2 under(vec2 x) { vec2 z = x / (0.13 * uCard.x * 1.4142); return sign(z) * sqrt(1.0 - exp(-1.2732 * z * z)); }
    void main() {
      // (The page's: 3% in from the card's sides and top, a twentieth of its width smaller all round, and 0.14 of it lower.)
      vec2 half1 = vec2(0.47, 0.485) * uCard.xy - 0.05 * uCard.x, q = vAt - vec2(0.0, 0.015 * uCard.y + 0.14 * uCard.x);
      vec2 s = 0.5 * (under(q + half1) - under(q - half1));
      colour = vec4(0.0, 0.0, 0.0, 0.82 * s.x * s.y * (0.5 + 0.5 * uLight.w) * uOpacity);
    }
  `,
};

/** Its beads, wherever they are. */
const BEAD = {
  vertexShader: /* glsl */ `
    ${HEAD}
    uniform sampler2D tWhere, tHow;
    uniform mat4 uStance;
    /** The page's pixels to the beads' measure; the canvas's, straight on; and what as much towards the eye is of the depth there is. */
    uniform float uUnit, uPixels, uDeep;
    ${BEADS_GLSL}
    ${STATE}
    ${FACE}
    flat out vec3 vColour;
    flat out vec2 vMiddle;
    /** How much of a ball it is, how it shines of itself, its size (px of the card), how far it has left the card behind. */
    flat out vec4 vIs;
    /** How much nearer its foremost point is than its middle (of the depth there is), and how high over the card it flies. */
    flat out vec2 vRise;
    void main() {
      int i = gl_VertexID;
      ivec3 c = ivec3(i % uMany.x, (i / uMany.x) % uMany.y, i / (uMany.x * uMany.y));
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColour = vec3(0.0);
      vMiddle = vec2(0.0);
      vIs = vec4(0.0);
      vRise = vec2(0.0);
      vec4 a = texelFetch(tWhere, inState(c), 0);
      // (Those further in are only seen once those over them have woken.)
      if (a.w <= (c.z == 0 ? 0.0 : 0.45)) return;
      vec4 own = chance(c);
      vec2 home = placeOf(c, own), q = home * uUnit;
      float edge = outside(q);
      if (edge > 0.0) return;
      vec4 b = texelFetch(tHow, inState(c), 0);
      float ball = smoothstep(0.1, 0.8, a.w), size = sizeOf(own, ball), out1 = length(a.xyz);
      vec3 p = vec3(home + a.xy, a.z + layerOf(c, own, ball));
      gl_Position = uStance * vec4(p * uUnit, 1.0);
      gl_PointSize = max(1.0, size * uPixels / gl_Position.w);
      vMiddle = q;
      vColour = face(q, edge);
      vIs = vec4(ball, shinesOf(own, out1, length(b.xyz)), size * uUnit, leftOf(out1, b.w));
      vColour *= 1.0 - 0.3 * float(c.z);
      vRise = vec2(ball * 0.5 * size * uDeep / (gl_Position.w * gl_Position.w), smoothstep(-0.02, 0.2, a.z));
    }
  `,
  fragmentShader: /* glsl */ `
    ${HEAD}
    flat in vec3 vColour;
    flat in vec2 vMiddle;
    flat in vec4 vIs;
    flat in vec2 vRise;
    uniform float uOpacity;
    uniform vec3 uTone;
    ${FACE}
    ${LIT}
    out vec4 colour;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float rr = dot(q, q), ball = vIs.x;
      if (rr > 1.0 || (ball > 0.0 && frayed(rr, ball, gl_FragCoord.xy))) discard;
      // Asleep: the card as it is at this very point.
      vec3 c = vColour;
      if (ball < 1.0) {
        vec2 at = vMiddle + q * 0.5 * vIs.z;
        float edge = outside(at);
        if (edge > 0.0 && ball < 0.02) discard;
        c = mix(face(at, edge), vColour, ball);
      }
      gl_FragDepth = gl_FragCoord.z - vRise.x * sqrt(1.0 - rr);
      colour = vec4(mix(c, lit(c, q, vIs.y, vIs.w, vRise.y, uTone), ball), 1.0) * uOpacity;
    }
  `,
};

/**
 * The light the fastest of them throw on the air about them: one in four of them, large and faint. (All of it on a small picture of its
 * own, a point of that for every eight of the canvas each way, laid over the rest: it is only a haze, and at its full size it would cost
 * more than everything else here together.)
 */
const HAZE = 8;
const GLOW = {
  vertexShader: /* glsl */ `
    ${HEAD}
    uniform sampler2D tWhere, tHow;
    uniform mat4 uStance;
    uniform float uUnit, uPixels;
    ${BEADS_GLSL}
    flat out float vShines;
    void main() {
      int i = gl_VertexID * 4 + gl_VertexID % 3;
      ivec3 c = ivec3(i % uMany.x, (i / uMany.x) % uMany.y, i / (uMany.x * uMany.y));
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vShines = 0.0;
      vec4 a = texelFetch(tWhere, inState(c), 0);
      if (dot(a.xyz, a.xyz) <= 1e-6) return;
      vec4 own = chance(c);
      float speed = length(texelFetch(tHow, inState(c), 0).xyz);
      vShines = smoothstep(0.5, 2.6, speed * 0.62 + min(length(a.xyz), 0.5) * 1.5);
      if (vShines <= 0.0) return;
      gl_Position = uStance * vec4(vec3(placeOf(c, own) + a.xy, a.z) * uUnit, 1.0);
      gl_PointSize = 0.13 * uPixels / gl_Position.w / ${HAZE}.0;
    }
  `,
  fragmentShader: /* glsl */ `
    ${HEAD}
    flat in float vShines;
    uniform float uOpacity;
    uniform vec3 uTone;
    out vec4 colour;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float soft = max(0.0, 1.0 - dot(q, q));
      colour = vec4(mix(vec3(0.72, 0.85, 1.0), uTone, 0.25) * soft * soft * vShines * 0.03 * uOpacity, 0.0);
    }
  `,
};

const LAID = {
  vertexShader: /* glsl */ `
    ${HEAD}
    in vec3 position;
    out vec2 vUv;
    void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    ${HEAD}
    in vec2 vUv;
    uniform sampler2D tHaze;
    out vec4 colour;
    void main() { colour = vec4(texture(tHaze, vUv).rgb, 0.0); }
  `,
};

/** One card of the hand: what is drawn of it, and with what. */
interface Card {
  beads: Beads | null;
  uniforms: Record<string, { value: unknown }>;
  shade: Mesh;
  body: Mesh;
  balls: Points;
  glow: Points;
  /** Awake until (ms). */
  until: number;
  coat: Texture | null;
  words: Texture | null;
  stance: Matrix4;
}

// (Both sides: the page's y goes down, which to the GPU turns every card its back to us.)
const over = { side: DoubleSide, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor } as const;

export class BeadStage {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderer;
  private scene = new Scene();
  /** The haze: what gives it, the small picture it is on, and the sheet that lays that over the rest. */
  private shining = new Scene();
  private haze: WebGLRenderTarget | null = null;
  private laid: Mesh<PlaneGeometry, RawShaderMaterial> | null = null;
  private camera = new OrthographicCamera();
  /** (Kept from one hand to the next: a program let go of has to be built again.) */
  private pool: Card[] = [];
  private cards: Card[] = [];
  private quad = new PlaneGeometry(2, 2);
  private place: HandPlace = { u: 1, h: 1, round: 0, unit: 1, reach: 0.2, rims: [0, 0, 0], cx: 0, cy: 0, eye: 1600 };
  private box = { x: 0, y: 0, w: 1, h: 1 };
  private dpr = 1;
  private view = new Matrix4();
  private grid: Grid = { across: 1, down: 1, deep: 1 };
  private measure = new Vector2(1, 1);
  private hand = aHand();
  private last: { x: number; y: number; i: number } | null = null;
  private shown = false;
  private warmed = false;
  private eased = 0;
  private gone = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hand-beads';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.hidden = true;
    this.gl = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    this.gl.setClearColor(0, 0);
    this.gl.autoClear = false;
    this.canvas.addEventListener('webglcontextlost', () => {
      if (this.gone) return;
      this.gone = true;
      this.hide();
      this.onLost?.();
    });
    const c = this.gl.getContext();
    if (!c.getExtension('EXT_color_buffer_half_float') && !c.getExtension('EXT_color_buffer_float')) {
      this.dispose();
      throw new Error('no beads: this GPU can’t draw to half floats');
    }
  }

  /** The GPU took its canvas away. (There is nothing to be done with it any more but to forget it.) */
  onLost: (() => void) | null = null;

  /** The hand as it is laid out now: how many cards, how large and where; what they are made of; and the box of the screen it all takes. */
  lay(n: number, place: HandPlace, box: { x: number; y: number; w: number; h: number }, dpr: number, { pitch, deep, haze }: Matter) {
    this.place = place;
    this.hand.reach = place.reach;
    this.box = box;
    this.dpr = dpr;
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(box.w, box.h, false);
    Object.assign(this.canvas.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    this.haze?.dispose();
    this.haze = haze ? new WebGLRenderTarget(Math.ceil((box.w * dpr) / HAZE), Math.ceil((box.h * dpr) / HAZE), { type: HalfFloatType, depthBuffer: false }) : null;
    if (haze && !this.laid) {
      this.laid = new Mesh(this.quad, new RawShaderMaterial({ ...LAID, glslVersion: GLSL3, uniforms: { tHaze: { value: null } }, ...over, depthTest: false, depthWrite: false }));
      this.laid.frustumCulled = false;
      this.laid.renderOrder = 1000;
      this.scene.add(this.laid);
    }
    const { eye, cx, cy } = place;
    // The page's own perspective, as a matrix: x and y from the hand's middle, z towards the eye.
    const A = (2 * (cx - box.x)) / box.w - 1;
    const B = 1 - (2 * (cy - box.y)) / box.h;
    this.view.set(2 / box.w, 0, -A / eye, A, 0, -2 / box.h, -B / eye, B, 0, 0, -1.5 / eye, 0.5625, 0, 0, -1 / eye, 1);
    const grid = { across: Math.max(8, Math.round(place.u / pitch)), down: Math.max(8, Math.round(place.h / pitch)), deep };
    const other = grid.across !== this.grid.across || grid.down !== this.grid.down || grid.deep !== this.grid.deep;
    this.grid = grid;
    const wide = new Vector2(place.u / place.unit, place.h / place.unit);
    const same = !other && wide.equals(this.measure);
    this.measure = wide;
    while (this.pool.length < n) this.pool.push(this.make());
    this.cards = this.pool.slice(0, n);
    this.pool.forEach((c, i) => {
      c.until = 0;
      this.unpaint(c);
      if (!same) {
        c.beads?.dispose();
        c.beads = null;
      }
      [c.shade, c.body, c.balls, c.glow].forEach((o) => void (o.visible = i < n));
      (c.uniforms.uCard.value as Vector3).set(place.u, place.h, place.round);
      (c.uniforms.uMany.value as Vector3).set(grid.across, grid.down, grid.deep);
      (c.uniforms.uRims.value as Vector3).set(...place.rims);
      c.uniforms.uUnit.value = place.unit;
      c.uniforms.uSize.value = this.measure;
    });
    this.spare();
  }

  /** How many of them are drawn: those furthest in, and the haze, are what a machine that can't keep up does without. */
  private spare() {
    const { across, down, deep } = this.grid;
    const drawn = across * down * (this.eased > 1 ? 1 : deep);
    for (const c of this.pool) {
      c.balls.geometry.setDrawRange(0, drawn);
      c.glow.geometry.setDrawRange(0, Math.floor((drawn - 3) / 4));
    }
  }

  /** The page can't keep up with it: a little less of it, from now on. (Returns whether there was anything left to spare.) */
  ease() {
    if (this.eased > 1) return false;
    this.eased++;
    this.spare();
    return true;
  }

  private unpaint(c: Card) {
    c.coat?.dispose();
    c.words?.dispose();
    c.coat = c.words = c.uniforms.tCoat.value = c.uniforms.tWords.value = null;
  }

  private make(): Card {
    const uniforms: Card['uniforms'] = {
      uStance: { value: new Matrix4() },
      uCard: { value: new Vector3(1, 1, 0) },
      uBands: { value: new Vector2(0, 1) },
      uInk: { value: new Vector4() },
      uLight: { value: new Vector4() },
      uOpacity: { value: 1 },
      uTone: { value: new Vector3(1, 1, 1) },
      uRims: { value: new Vector3() },
      uUnit: { value: 1 },
      uPixels: { value: 1 },
      uDeep: { value: 0 },
      uWhole: { value: true },
      uMany: { value: new Vector3(1, 1, 1) },
      uSize: { value: this.measure },
      tCoat: { value: null },
      tWords: { value: null },
      tWhere: { value: null },
      tHow: { value: null },
    };
    const flat = { glslVersion: GLSL3, uniforms, ...over } as const;
    const shade = new Mesh(this.quad, new RawShaderMaterial({ ...SHADE, ...flat, depthWrite: false }));
    const body = new Mesh(this.quad, new RawShaderMaterial({ ...CARD, ...flat }));
    const balls = new Points(new BufferGeometry(), new RawShaderMaterial({ ...BEAD, ...flat }));
    const glow = new Points(new BufferGeometry(), new RawShaderMaterial({ ...GLOW, ...flat, depthTest: false, depthWrite: false }));
    for (const o of [shade, body, balls, glow]) {
      o.frustumCulled = false;
      (o === glow ? this.shining : this.scene).add(o);
    }
    return { beads: null, uniforms, shade, body, balls, glow, until: 0, coat: null, words: null, stance: new Matrix4() };
  }

  /** What card `i` looks like. */
  paint(i: number, picture: CardPicture, tone: string) {
    const c = this.cards[i];
    if (!c) return;
    this.unpaint(c);
    const as = (canvas: HTMLCanvasElement, format: typeof RedFormat | typeof RGBAFormat) => {
      const t = new CanvasTexture(canvas);
      t.format = format;
      t.colorSpace = NoColorSpace;
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = LinearFilter;
      return t;
    };
    c.coat = as(picture.coat, RGBAFormat);
    c.words = as(picture.words, RedFormat);
    c.uniforms.tCoat.value = c.coat;
    c.uniforms.tWords.value = c.words;
    (c.uniforms.uBands.value as Vector2).set(...picture.bands);
    const n = parseInt(tone.slice(1), 16);
    (c.uniforms.uTone.value as Vector3).set((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    this.gl.initTexture(c.coat);
    this.gl.initTexture(c.words);
  }

  /**
   * Everything it needs of the GPU, had ahead: its programs asked for (they are built beside the page, not in its way), and once they are
   * there a frame of it drawn that nobody sees.
   */
  async warm() {
    if (this.warmed) return;
    this.warmed = true;
    for (const c of this.cards) for (const o of [c.shade, c.body, c.balls, c.glow]) o.visible = true;
    const mover = theMover();
    const asked: Object3D[] = this.haze ? [this.scene, mover, this.shining] : [this.scene, mover];
    await Promise.all(asked.map((o) => this.gl.compileAsync(o, this.camera))).catch(() => undefined);
    const c = this.cards[0];
    if (this.gone || this.shown || !c) return;
    c.beads ??= new Beads(this.grid, this.measure);
    c.beads.step(this.gl, 0, 0, null);
    c.uniforms.tWhere.value = c.beads.where;
    c.uniforms.tHow.value = c.beads.how;
    this.draw();
  }

  /** Something to follow the cursor with. */
  cursor() {
    return new Follower();
  }

  /** Whether every card has its picture. */
  get ready() {
    return this.cards.length > 0 && this.cards.every((c) => c.coat);
  }

  /** Where on card `i` a point of the screen is (from its middle, in the beads' measure). */
  private on(i: number, x: number, y: number, out: Vector2) {
    const e = this.cards[i].stance.elements;
    const nx = ((x - this.box.x) / this.box.w) * 2 - 1;
    const ny = 1 - ((y - this.box.y) / this.box.h) * 2;
    const a = e[0] - nx * e[3];
    const b = e[4] - nx * e[7];
    const c = e[1] - ny * e[3];
    const d = e[5] - ny * e[7];
    const p = nx * e[15] - e[12];
    const q = ny * e[15] - e[13];
    const det = a * d - b * c || 1e-9;
    return out.set((p * d - b * q) / det, (a * q - c * p) / det).divideScalar(this.place.unit);
  }

  /**
   * A frame. `at`: the cursor (px of the screen), its speed (px a second), and the card it is on (−1: none).
   * Returns whether the hand is being drawn here: then the page's own is not to be seen.
   */
  frame(now: number, dt: number, stances: CardStance[], at: { x: number; y: number; vx: number; vy: number; card: number } | null) {
    if (this.gone || !this.ready || stances.length !== this.cards.length) return false;
    const { u, unit } = this.place;
    this.cards.forEach((c, i) => {
      const s = stances[i];
      const rad = Math.PI / 180;
      c.stance.copy(this.view);
      c.stance.multiply(m1.makeTranslation(s.x, s.y, s.z)).multiply(m1.makeRotationX(s.rx * rad)).multiply(m1.makeRotationY(s.ry * rad)).multiply(m1.makeRotationZ(s.rz * rad)).multiply(m1.makeScale(s.scale, s.scale, s.scale));
    });

    // The hand on the card it is on.
    let touched = -1;
    if (at && at.card >= 0) {
      const i = at.card;
      const s = stances[i];
      const px = (unit * s.scale) / (1 - s.z / this.place.eye);
      const h = this.hand;
      this.on(i, at.x, at.y, h.to);
      const same = this.last?.i === i;
      if (same) this.on(i, this.last!.x, this.last!.y, h.from);
      else h.from.copy(h.to);
      const a = (-s.rz * Math.PI) / 180;
      h.push.set(at.vx / px, at.vy / px).rotateAround(ZERO, a);
      this.last = { x: at.x, y: at.y, i };
      if (pressed(h)) touched = i;
      if (touched >= 0) stir(h.force, (at.x / Math.max(1, window.innerWidth)) * 2 - 1);
    } else this.last = null;
    if (touched >= 0) {
      const c = this.cards[touched];
      if (c.until <= now) c.beads?.still();
      c.beads ??= new Beads(this.grid, this.measure);
      c.until = now + HOME_BY;
    }
    if (!beadsQa.show && !this.cards.some((c) => c.until > now)) {
      this.hide(true);
      return false;
    }

    const gl = this.gl;
    const began = beadsQa.times ? this.wait() : 0;
    const time = (now / 1000) % 600;
    // The nearest last.
    const order = stances.map((s, i) => [s.z, i]).sort((a, b) => a[0] - b[0]);
    order.forEach(([, i], k) => {
      const c = this.cards[i];
      const s = stances[i];
      const v = c.uniforms;
      const awake = c.until > now && !!c.beads;
      if (awake) {
        c.beads!.step(gl, dt, time, touched === i ? this.hand : null);
        v.tWhere.value = c.beads!.where;
        v.tHow.value = c.beads!.how;
      }
      v.uWhole.value = !awake;
      (v.uStance.value as Matrix4).copy(c.stance);
      v.uOpacity.value = s.opacity;
      v.uPixels.value = unit * s.scale * this.dpr;
      // (The view's own: how fast its depth runs, a pixel towards the eye.)
      v.uDeep.value = (0.46875 / this.place.eye) * unit * s.scale;
      (v.uLight.value as Vector4).set((s.lx - 0.5) * u, (s.ly - 0.5) * this.place.h, s.lit, s.lift);
      (v.uInk.value as Vector4).set(0.56 + 0.2 * s.lift, 0.86 + 0.14 * s.lift, 0.38, 0.38 * s.drawn);
      [c.shade, c.body, c.balls].forEach((o, j) => void (o.renderOrder = k * 3 + j));
      c.balls.visible = c.glow.visible = awake;
      c.shade.visible = c.body.visible = s.opacity > 0.002;
    });
    this.draw();
    beadsQa.times?.push(this.wait() - began);
    if (!this.shown) {
      this.shown = true;
      this.canvas.getAnimations().forEach((a) => a.cancel());
      this.canvas.hidden = false;
    }
    return true;
  }

  private draw() {
    const { gl, haze, laid } = this;
    if (laid) laid.visible = !!haze && !this.eased;
    if (haze && laid?.visible) {
      laid.material.uniforms.tHaze.value = haze.texture;
      gl.setRenderTarget(haze);
      gl.clear(true, false, false);
      gl.render(this.shining, this.camera);
    }
    gl.setRenderTarget(null);
    gl.clear(true, true, false);
    gl.render(this.scene, this.camera);
  }

  /** (Tests.) Once the GPU has done all it was asked: the time. */
  private wait() {
    const c = this.gl.getContext();
    c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now();
  }

  /** Not to be seen any more: at once, or (`melts`) gone into the page's own cards under it. */
  hide(melts = false) {
    if (!this.shown) return;
    this.shown = false;
    const off = () => void (this.shown || (this.canvas.hidden = true));
    if (melts) this.canvas.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out', fill: 'forwards' }).finished.then(off, () => undefined);
    else off();
  }

  private clear() {
    for (const c of this.pool) {
      c.beads?.dispose();
      this.unpaint(c);
      for (const o of [c.shade, c.body, c.balls, c.glow]) {
        (o.material as RawShaderMaterial).dispose();
        o.removeFromParent();
      }
      c.balls.geometry.dispose();
      c.glow.geometry.dispose();
    }
    this.pool = [];
    this.cards = [];
    this.warmed = false;
  }

  dispose() {
    this.gone = true;
    this.clear();
    this.haze?.dispose();
    this.laid?.material.dispose();
    this.quad.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.canvas.remove();
  }
}

const m1 = new Matrix4();
const ZERO = new Vector2();
