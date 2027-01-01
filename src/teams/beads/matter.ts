/**
 * What a card of the Crew is made of, once a hand goes through it: beads, a few deep, each with its own small piece of the card.
 *
 * Every bead has a place in the card, and is one point of two small textures the GPU keeps for it: how far from its place it is and how
 * wide awake, and how fast it goes and how lately it was taken along. One pass moves them all (`Beads.step`):
 *
 *   carried   what the hand passes over goes with it, as water does with an oar: most in the middle of the stroke, and hardly at all when
 *             it is slow. (Somebody pointing at a name isn't tearing it up.)
 *   adrift    for half a second or so nothing calls it back: it slows, and turns in an air that winds
 *   home      then its place draws it, harder and harder, and it comes to rest there without a bounce
 *
 * Awake, it is a ball in the light. Asleep it is flat, and exactly as the card is under it: where a card becomes beads and where beads
 * become a card there is nothing to see. A place whose bead is awake is a hole in the card itself (`AWAKE`): what is seen through it is
 * what is behind the card.
 */
import { GLSL3, HalfFloatType, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RGBAFormat, type Texture, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';

export interface Grid {
  across: number;
  down: number;
  deep: number;
}

/** What every shader here agrees on: which bead is which, where it belongs, and what is its own about it. */
export const BEADS_GLSL = /* glsl */ `
  /** How many: across, down, deep. */
  uniform ivec3 uMany;
  /**
   * How wide the card is, and how high. (The measure of everything here is the width of the card: that is 1. From its middle, y down.)
   */
  uniform vec2 uSize;

  vec4 chance(ivec3 c) {
    vec4 p = fract(vec4(c.x, c.y, c.z * 7 + 3, c.x) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
    p += dot(p, p.wzxy + 33.33);
    return fract((p.xxyz + p.yzzw) * p.zywx);
  }
  /** From one bead to the next. */
  vec2 apart() { return uSize / vec2(uMany.xy); }
  /** (Not in rows: each a little off its square, and every layer over the gaps of the last.) */
  vec2 placeOf(ivec3 c, vec4 own) {
    return (vec2(c.xy) + 0.5 + (own.xy - 0.5) * 0.7 + float(c.z) * vec2(0.5, 0.37)) * apart() - 0.5 * uSize;
  }
  ivec2 inState(ivec3 c) { return ivec2(c.x + c.z * uMany.x, c.y); }
`;

/** How wide awake the bead is that has the card's place `q`. (The card's very rim goes with the beads next to it.) */
export const AWAKE = /* glsl */ `
  float awakeAt(sampler2D where, vec2 q) {
    ivec2 at = clamp(ivec2(floor((q + 0.5 * uSize) / apart())), ivec2(0), uMany.xy - 1);
    return texelFetch(where, at, 0).w;
  }
`;

/**
 * An awake bead in the light, which comes from over the left shoulder, as a screen shows it. `c`: its own piece of the card; `q`: where on
 * it (−1..1); how it shines of itself, how far it has left the card behind, how high over it it flies (0..1); and its domain's tone.
 */
export const LIT = /* glsl */ `
  vec3 lit(vec3 c, vec2 q, float shines, float left, float high, vec3 tone) {
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
    float day = 0.5 + 0.5 * dot(n, normalize(vec3(-0.42, -0.78, 0.62)));
    // (Towards its own edge it turns away from the light and into its neighbours' shade: that is what tells one from the next.)
    float turned = mix(0.34, 1.0, smoothstep(0.0, 0.72, n.z));
    // In its place it is the card's own colour still; away from it, stone; and as it flies, ice.
    vec3 here = c * mix(0.45, 1.5, day * day) + vec3(0.9, 0.95, 1.0) * 0.1 * pow(day, 7.0);
    vec3 stone = (c * 0.7 + mix(vec3(0.36, 0.40, 0.50), tone, 0.25) * (0.3 + 0.35 * dot(c, vec3(0.3, 0.59, 0.11)))) * mix(0.2, 1.6, day * day);
    vec3 ice = mix(vec3(0.83, 0.92, 1.0), tone, 0.14) * mix(0.5, 1.22, day) * mix(0.6, 1.08, high);
    return mix(mix(here, stone, left), ice, shines) * turned;
  }
  /** Its edge, smoothed by leaving out every so many of its points, not by thinning them: what is half there would hide what is behind. */
  bool frayed(float rr, float ball, vec2 at) {
    return smoothstep(1.0, 1.0 - 0.2 * ball, rr) < fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715))));
  }
`;

/** How it stands with a bead that is this far from its place, this fast, and was carried this lately. */
export const STATE = /* glsl */ `
  /** The faster it goes and the further out it is the more it shines; and no two alike. */
  float shinesOf(vec4 own, float out1, float speed) { return smoothstep(0.08 + 0.5 * own.x * own.x, 1.1 + 1.1 * own.x, speed * 0.62 + min(out1, 0.5) * 1.5); }
  float leftOf(float out1, float lately) { return max(lately, smoothstep(0.0, 0.12, out1)); }
  /** A ball's size (asleep it is as large as its place and more: nothing of the card is missing between them), and how high it lies in its own layer. */
  float sizeOf(vec4 own, float ball) { return apart().x * mix(2.45, mix(1.2, 1.75, own.z), ball); }
  float layerOf(ivec3 c, vec4 own, float ball) { return ball * apart().x * ((own.w - 0.5) * 0.7 - 0.9 * float(c.z)); }
`;

const STEP = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  uniform sampler2D tWhere, tHow;
  uniform float uDt, uTime;
  /** They have only just been made: there is nothing yet to go on from. */
  uniform bool uFresh;
  /** The hand: from where to where on the card since the last step, how fast, how much of a stroke it is, how much it wakes, and its reach. */
  uniform vec2 uFrom, uTo, uPush;
  uniform float uForce, uWake, uReach;
  ${BEADS_GLSL}
  layout(location = 0) out vec4 oWhere;
  layout(location = 1) out vec4 oHow;

  float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  /** A field of soft hills, and which way each point of it slopes. */
  vec3 hills(vec2 p) {
    vec2 i = floor(p), f = p - i;
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    float a = h1(i), b = h1(i + vec2(1.0, 0.0)), c = h1(i + vec2(0.0, 1.0)), d = h1(i + 1.0);
    float k = a - b - c + d;
    return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * (vec2(b - a, c - a) + k * u.yx));
  }
  /** An air that winds and never gathers anything in one place: along the hills, not down them. And up and down, by a third of them. */
  vec3 air(vec2 p, float t) {
    vec3 a = hills(p * 2.3 + vec2(0.0, -t * 0.35)), b = hills(mat2(0.8, 0.6, -0.6, 0.8) * p * 5.1 + vec2(t * 0.5, 9.0));
    return vec3(a.z * 0.62 + (0.8 * b.z + 0.6 * b.y) * 0.3, -a.y * 0.62 - (0.8 * b.y - 0.6 * b.z) * 0.3, (hills(p * 3.1 + vec2(5.0, t * 0.4)).x - 0.5) * 2.0);
  }

  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    ivec3 c = ivec3(at.x % uMany.x, at.y, at.x / uMany.x);
    vec4 own = chance(c);
    vec4 a = uFresh ? vec4(0.0) : texelFetch(tWhere, at, 0), b = uFresh ? vec4(0.0) : texelFetch(tHow, at, 0);
    vec3 off = a.xyz, v = b.xyz;
    float awake = a.w, lately = b.w;
    vec2 p = placeOf(c, own) + off.xy;

    // How far off the hand's way it is.
    vec2 way = uTo - uFrom, d = p - uFrom;
    d -= way * clamp(dot(d, way) / max(dot(way, way), 1e-7), 0.0, 1.0);
    float far = dot(d, d) / (uReach * uReach);
    float grip = exp(-far * 1.7) * uForce;

    // Carried. (No two alike: some go with it at once, some are heavier, and a few hardly to be moved. So it is beads that go, not a cloth.)
    float light = mix(0.3, 1.2, own.z) * (own.w > 0.94 ? 0.25 : 1.0);
    float speed = length(uPush);
    vec3 along = vec3(uPush * light * 0.72 + (own.xy - 0.5) * speed * 0.42 + d / uReach * speed * 0.14, speed * (0.06 + 0.4 * own.w * own.w));
    float take = 1.0 - exp(-grip * 26.0 * uDt);
    v += (along - v) * take;
    lately = max(lately * exp(-uDt / mix(0.3, 0.62, own.x)), min(1.0, grip * 1.6));

    // Adrift, and drawn home: harder and harder, and the last of the way as if by a magnet.
    float out1 = length(off), loose = 1.0 - lately, draws = loose * loose;
    float k = mix(1.2, 32.0 + 110.0 * smoothstep(0.1, 0.0, out1), draws) * (1.0 + 3.0 * smoothstep(0.6, 1.2, out1));
    float slows = mix(2.1, 1.86 * sqrt(k), draws);
    vec3 pull = -off * k + air(p, uTime + own.y * 0.5) * (8.0 * lately * smoothstep(0.0, 0.05, out1) + 6.0 * min(out1, 0.7) * loose);
    v = (v + pull * uDt) / (1.0 + slows * uDt);
    off += v * uDt;
    // (Under the card there is nothing to come from.)
    off.z = max(off.z, -0.02);

    // There.
    if (lately < 0.06 && dot(off, off) < 3.6e-6 && dot(v, v) < 1.5e-3) off = v = vec3(0.0);
    float asked = dot(off, off) > 0.0 ? 1.0 : smoothstep(0.3, 0.62, exp(-far * 0.8) * uWake * mix(0.5, 1.5, own.y));
    awake = asked > awake ? awake + (asked - awake) * (1.0 - exp(-uDt * 18.0)) : max(asked, awake - uDt * mix(2.2, 4.2, own.x));
    if (awake < 0.004) awake = 0.0;
    oWhere = vec4(off, awake);
    oHow = vec4(v, lately);
  }
`;

/**
 * The cursor as a small weight on a spring: it is where the cursor is a twentieth of a second later, and goes as evenly as a hand does
 * (px, or whatever it is given in; and that a second).
 */
export class Follower {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  private on = false;
  follow(x: number, y: number, on: boolean, dt: number) {
    if (!on || !this.on) {
      this.x = x;
      this.y = y;
      this.vx = this.vy = 0;
    } else {
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.vx += ((x - this.x) * FOLLOWS * FOLLOWS - 2 * FOLLOWS * this.vx) * h;
        this.vy += ((y - this.y) * FOLLOWS * FOLLOWS - 2 * FOLLOWS * this.vy) * h;
        this.x += this.vx * h;
        this.y += this.vy * h;
      }
    }
    this.on = on;
  }
}
const FOLLOWS = 42;

/** How long after the last touch every bead is home (ms). */
export const HOME_BY = 3400;
/** How slowly a cursor can go without moving anything, how fast it goes in a full stroke, and no bead is taken along faster than this (a second). */
const SLOW = 0.35;
const STROKE = 2.6;
const FASTEST = 5;

/** What a hand going at `push` does. */
export function pressed(h: Hand) {
  const speed = h.push.length();
  h.force = ease(SLOW, STROKE, speed);
  h.wake = ease(0.04, 0.5, speed);
  if (speed > FASTEST) h.push.multiplyScalar(FASTEST / speed);
  return h.wake > 0.01;
}
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A hand on a card (from its middle, y down; and that a second). */
export interface Hand {
  from: Vector2;
  to: Vector2;
  push: Vector2;
  /** How far round it it is felt. */
  reach: number;
  /** How much of a stroke it is (0..1), and how much it wakes what it passes (0..1). */
  force: number;
  wake: number;
}
export const aHand = (reach = 0.2): Hand => ({ from: new Vector2(), to: new Vector2(), push: new Vector2(), reach, force: 0, wake: 0 });

const sheet = new PlaneGeometry(2, 2);
const eye = new OrthographicCamera();
let mover: Mesh<PlaneGeometry, RawShaderMaterial> | null = null;
/** (One for all of them: only what it is given is each card's own.) */
export function theMover() {
  mover ??= new Mesh(
    sheet,
    new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: STEP,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      uniforms: {
        tWhere: { value: null },
        tHow: { value: null },
        uDt: { value: 0 },
        uFresh: { value: false },
        uTime: { value: 0 },
        uFrom: { value: new Vector2() },
        uTo: { value: new Vector2() },
        uPush: { value: new Vector2() },
        uForce: { value: 0 },
        uWake: { value: 0 },
        uReach: { value: 0.2 },
        uMany: { value: new Vector3() },
        uSize: { value: new Vector2(1, 1) },
      },
    }),
  );
  mover.frustumCulled = false;
  return mover;
}

/** The longest step they are moved by at once (s): a slow frame takes more than one. */
const STRIDE = 1 / 50;

/** The beads of one card. */
export class Beads {
  private now: WebGLRenderTarget;
  private next: WebGLRenderTarget;
  private fresh = true;
  readonly many: Vector3;

  constructor(
    readonly grid: Grid,
    readonly size: Vector2,
  ) {
    const make = () =>
      new WebGLRenderTarget(grid.across * grid.deep, grid.down, { count: 2, type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false, generateMipmaps: false });
    this.now = make();
    this.next = make();
    this.many = new Vector3(grid.across, grid.down, grid.deep);
  }

  /** How far each is from its place, and how wide awake. */
  get where(): Texture {
    return this.now.textures[0];
  }
  /** How fast each goes, and how lately it was carried. */
  get how(): Texture {
    return this.now.textures[1];
  }

  step(gl: WebGLRenderer, dt: number, time: number, hand: Hand | null) {
    const m = theMover();
    const u = m.material.uniforms;
    const back = gl.getRenderTarget();
    const auto = gl.autoClear;
    gl.autoClear = false;
    u.uMany.value = this.many;
    u.uSize.value = this.size;
    u.uForce.value = hand?.force ?? 0;
    u.uWake.value = hand?.wake ?? 0;
    if (hand) {
      u.uPush.value.copy(hand.push);
      u.uReach.value = hand.reach;
    }
    const times = Math.max(1, Math.min(3, Math.ceil(dt / STRIDE)));
    for (let i = 0; i < times; i++) {
      if (hand) {
        u.uFrom.value.lerpVectors(hand.from, hand.to, i / times);
        u.uTo.value.lerpVectors(hand.from, hand.to, (i + 1) / times);
      }
      u.uFresh.value = this.fresh;
      this.fresh = false;
      u.uDt.value = Math.min(dt / times, STRIDE * 1.5);
      u.uTime.value = time + (dt * i) / times;
      u.tWhere.value = this.where;
      u.tHow.value = this.how;
      gl.setRenderTarget(this.next);
      gl.render(m, eye);
      [this.now, this.next] = [this.next, this.now];
    }
    gl.setRenderTarget(back);
    gl.autoClear = auto;
  }

  /** All of them back in their places, at once. */
  still() {
    this.fresh = true;
  }

  dispose() {
    this.now.dispose();
    this.next.dispose();
  }
}
