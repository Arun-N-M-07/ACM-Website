/**
 * The smog, a quarter of its dots a frame.
 *
 * It is by far the dearest thing in the journey: every dot of it is a ray of some sixty steps through smoke, each step lit and
 * shadowed. But it drifts slowly, and has no edges. So where it is more than a GPU can do in a frame — every phone's, and a
 * computer's that has shown it (experience/ExperienceCanvas: SmogWatch) — one dot of every four is marched, each of the
 * four in turn, and the other three are kept from the frames before: moved to where they are seen now, as if all of the
 * smog were at one distance, and, as far as anything has moved, held within what is new round about them, so that nothing
 * trails. While nothing moves a dot is evened out over its rounds, each begun elsewhere along the ray: smoother than
 * the whole of it marched at once.
 */
import {
  type Camera,
  HalfFloatType,
  Matrix4,
  Mesh,
  NoBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

const JOIN_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const JOIN_FRAG = /* glsl */ `
uniform sampler2D uNew, uKept;
uniform vec2 uSize, uTurn;
uniform mat4 uBack;
uniform float uFar, uMoved, uFresh;
varying vec2 vUv;
void main() {
  vec2 at = floor(gl_FragCoord.xy);
  vec2 cell = floor(at * 0.5);
  bool turn = all(equal(at - cell * 2.0, uTurn));
  // This frame's own dots, seen from here; and where what is here was on the last one.
  vec2 uv = (at - uTurn + 1.0) / uSize;
  vec4 near = texture2D(uNew, uv);
  vec4 was = uBack * vec4(vUv * 2.0 - 1.0, uFar, 1.0);
  vec2 there = was.xy / was.w * 0.5 + 0.5;
  if (uFresh > 0.5 || any(lessThan(there, vec2(0.0))) || any(greaterThan(there, vec2(1.0)))) { gl_FragColor = near; return; }
  vec4 kept = texture2D(uKept, there);
  if (uMoved > 0.0) {
    vec2 e = 2.0 / uSize;
    vec4 a = texture2D(uNew, uv + vec2(e.x, 0.0)), b = texture2D(uNew, uv - vec2(e.x, 0.0)), c = texture2D(uNew, uv + vec2(0.0, e.y)), d = texture2D(uNew, uv - vec2(0.0, e.y));
    kept = mix(kept, clamp(kept, min(near, min(min(a, b), min(c, d))), max(near, max(max(a, b), max(c, d)))), uMoved);
  }
  gl_FragColor = turn ? mix(kept, texelFetch(uNew, ivec2(cell), 0), mix(0.34, 0.6, uMoved)) : kept;
}`;

/** Whose turn it is: each of four dots, the furthest from the last first. */
const TURNS = [[0, 0], [1, 1], [1, 0], [0, 1]] as const;
/** The distance the smog is moved as if it were all at (m): the words', and thereabouts. */
const DISTANCE = 5;

const _now = new Matrix4();
const _at = new Vector3();

export class Quarters {
  private readonly part: WebGLRenderTarget;
  private kept: WebGLRenderTarget;
  private next: WebGLRenderTarget;
  private readonly sheet = new PlaneGeometry(2, 2);
  private readonly join: ShaderMaterial;
  /** What joins them (for the warm-up: its program is asked for with the world's). */
  readonly scene = new Scene();
  private readonly eye = new PerspectiveCamera();
  /** From the world to the last frame's screen; the film's time then; and whose turn it was. */
  private readonly seen = new Matrix4();
  private t = 0;
  private turn = 0;
  /** Nothing is kept yet (or it is from another moment). */
  fresh = true;

  constructor() {
    const picture = () => new WebGLRenderTarget(2, 2, { type: HalfFloatType, depthBuffer: false });
    this.part = picture();
    this.kept = picture();
    this.next = picture();
    this.join = new ShaderMaterial({
      vertexShader: JOIN_VERT,
      fragmentShader: JOIN_FRAG,
      uniforms: {
        uNew: { value: this.part.texture },
        uKept: { value: null },
        uSize: { value: new Vector2(2, 2) },
        uTurn: { value: new Vector2() },
        uBack: { value: new Matrix4() },
        uFar: { value: 1 },
        uMoved: { value: 0 },
        uFresh: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
    });
    const mesh = new Mesh(this.sheet, this.join);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
  }

  /** The whole's size (of which a quarter is marched). */
  resize(width: number, height: number) {
    const w = Math.max(1, Math.round(width / 2));
    const h = Math.max(1, Math.round(height / 2));
    if (this.part.width === w && this.part.height === h) return;
    this.part.setSize(w, h);
    this.kept.setSize(2 * w, 2 * h);
    this.next.setSize(2 * w, 2 * h);
    (this.join.uniforms.uSize.value as Vector2).set(2 * w, 2 * h);
    this.fresh = true;
  }

  /**
   * Marches this turn's dots of `smog` as `camera` sees them at the film's time `t`, joins them to those kept, and gives the
   * whole. (`dots`, `round`: the march's own uniforms, which say which dot of the whole a ray is for, and where it begins.)
   */
  draw(gl: WebGLRenderer, smog: Scene, camera: Camera, t: number, dots: { value: Vector3 }, round: { value: number }): Texture {
    const { eye, join } = this;
    const { width: w, height: h } = this.next;
    const u = join.uniforms;
    this.turn = (this.turn + 1) % 4;
    if (this.turn === 0) round.value = (round.value + 0.618034) % 1;
    const [x, y] = TURNS[this.turn];
    // The picture, set over by as much as these dots lie beside the middle of their four.
    eye.matrixWorld.copy(camera.matrixWorld);
    eye.matrixWorldInverse.copy(camera.matrixWorldInverse);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrix.elements[8] += ((x - 0.5) * 2) / w;
    eye.projectionMatrix.elements[9] += ((y - 0.5) * 2) / h;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    dots.value.set(2, x, y);
    (u.uTurn.value as Vector2).set(x, y);
    // From where a thing is seen now to where it was seen last; how far that is (in dots), and how much later it is.
    _now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    (u.uBack.value as Matrix4).copy(_now).invert().premultiply(this.seen);
    u.uFar.value = _at.set(0, 0, -DISTANCE).applyMatrix4(camera.projectionMatrix).z;
    _at.set(0, 0, u.uFar.value).applyMatrix4(u.uBack.value as Matrix4);
    const far = Math.hypot(_at.x * w, _at.y * h) / 2;
    const since = Math.abs(t - this.t);
    u.uFresh.value = this.fresh || since > 0.6 || !(far < 0.2 * w) ? 1 : 0;
    u.uMoved.value = Math.min(1, far * 1.5 + since * 25);
    this.seen.copy(_now);
    this.t = t;
    this.fresh = false;

    gl.setRenderTarget(this.part);
    gl.clear(true, false, false);
    gl.render(smog, eye);
    u.uKept.value = this.kept.texture;
    gl.setRenderTarget(this.next);
    gl.render(this.scene, eye);
    [this.kept, this.next] = [this.next, this.kept];
    return this.kept.texture;
  }

  dispose() {
    for (const o of [this.part, this.kept, this.next, this.sheet, this.join]) o.dispose();
  }
}
