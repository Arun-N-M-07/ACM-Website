/**
 * A phone's lens: everything it draws goes through here, in as few whole frames as it can be done in.
 *
 * On a laptop the film and the Crew's world each go through a row of three's own passes (intro/post, teams/post) —
 * the world, the glow laid over it, the tone mapping, the grade — and every one of them reads and writes the whole
 * picture. A phone's GPU draws in tiles, in a small fast memory of its own, and each such pass is carried out to
 * the slow memory and back: four of them cost it more than the world does. Here the world is drawn once, with its
 * edges smoothed; the glow is made from it, small; and all the rest — glow, tone, grade, and a breath of noise so
 * that a dark gradient doesn't show its steps — is one pass, on the way to the screen.
 *
 * The look is the chains' own, to the eye: the glow is three's, the tone mapping three's, the grade and the Crew's
 * last pass the same code. The Events, which a laptop draws straight to its screen, come through here too (`plain`):
 * tone mapped and encoded as they are drawn, as on the screen itself, which is how their see-through things are
 * meant to add up. So there is one picture with smoothed edges to keep in memory, not that and the canvas's own.
 */
import { type Camera, HalfFloatType, type Material, Mesh, NoColorSpace, type Object3D, PlaneGeometry, type Scene, ShaderMaterial, SRGBColorSpace, type Texture, Vector2, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { backstage } from './backstage';

const STEADY = /* glsl */ `
uniform sampler2D tWorld;
vec3 steady(vec3 c) {
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  return c + (n - 0.5) / 255.0;
}
`;
/**
 * For a pass that develops the picture (a ShaderMaterial drawn to the screen): `developed(uv)`, the world at a
 * point with its glow, through the film's tone curve, as the screen wants it; and `steady(color)`, that noise.
 */
export const DEVELOP = /* glsl */ `${STEADY}
uniform sampler2D tGlow;
uniform float uGlowOn;
vec3 developed(vec2 uv) {
  vec3 c = texture2D(tWorld, uv).rgb;
  if (uGlowOn > 0.5) c += texture2D(tGlow, uv).rgb;
  #ifdef TONE_MAPPING
    c = toneMapping(c);
  #endif
  return linearToOutputTexel(vec4(c, 1.0)).rgb;
}
`;
export const developUniforms = () => ({ tWorld: { value: null as Texture | null }, tGlow: { value: null as Texture | null }, uGlowOn: { value: 0 } });

/** What a frame's glow is (UnrealBloomPass's own measures). */
export interface GlowSpec {
  strength: number;
  radius: number;
  threshold: number;
}

/** three's glow, left in a small picture of its own instead of laid over the whole one. */
class Glow extends UnrealBloomPass {
  private quad = new FullScreenQuad();
  constructor() {
    super(new Vector2(256, 256), 1, 0, 1);
    // (Nothing in a glow stands before anything else. Kept all the same, the depth of its eleven pictures would take as much room as two of them.)
    for (const picture of [this.renderTargetBright, ...this.renderTargetsHorizontal, ...this.renderTargetsVertical]) picture.depthBuffer = false;
  }
  make(gl: WebGLRenderer, from: Texture, { strength, radius, threshold }: GlowSpec) {
    const draw = (material: Material, to: WebGLRenderTarget) => {
      this.quad.material = material;
      gl.setRenderTarget(to);
      this.quad.render(gl);
    };
    const bright = this.materialHighPassFilter.uniforms;
    bright.tDiffuse.value = from;
    bright.luminosityThreshold.value = threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let last = this.renderTargetBright;
    this.separableBlurMaterials.forEach((blur, i) => {
      blur.uniforms.colorTexture.value = last.texture;
      blur.uniforms.direction.value = ACROSS;
      draw(blur, this.renderTargetsHorizontal[i]);
      blur.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      blur.uniforms.direction.value = DOWN;
      draw(blur, this.renderTargetsVertical[i]);
      last = this.renderTargetsVertical[i];
    });
    this.compositeMaterial.uniforms.bloomStrength.value = strength;
    this.compositeMaterial.uniforms.bloomRadius.value = radius;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    return this.renderTargetsHorizontal[0].texture;
  }
  get materials(): Material[] {
    return [this.materialHighPassFilter, ...this.separableBlurMaterials, this.compositeMaterial];
  }
}
const ACROSS = new Vector2(1, 0);
const DOWN = new Vector2(0, 1);

const sheet = new PlaneGeometry(2, 2);
/** three's own word for a target that stands for the screen: what is drawn to it is finished as for the screen (it is there for headsets). */
type Finished = WebGLRenderTarget & { isXRRenderTarget?: boolean };
/** What is drawn to it: finished, or left as light. */
function finish(t: Finished, finished: boolean) {
  t.isXRRenderTarget = finished;
  t.texture.colorSpace = finished ? SRGBColorSpace : NoColorSpace;
  return t;
}
type Develop = Material & { uniforms: Record<string, { value: unknown }> };

export class PhoneLens {
  private readonly world: Finished;
  private readonly glow: Glow | null;
  private readonly quad = new FullScreenQuad();
  private readonly at = new Vector2(0, 0);
  private taking = false;
  private readonly want = new Vector2();
  private readonly copy = new ShaderMaterial({
    uniforms: { tWorld: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `${STEADY} varying vec2 vUv; void main() { gl_FragColor = vec4(steady(texture2D(tWorld, vUv).rgb), 1.0); }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  constructor(
    private readonly gl: WebGLRenderer,
    glow: boolean,
    private readonly samples: number,
  ) {
    const picture = (side: number, finished: boolean): Finished => {
      const t: Finished = new WebGLRenderTarget(side, side, { type: HalfFloatType, samples, resolveDepthBuffer: false, resolveStencilBuffer: false });
      return finish(t, finished);
    };
    this.world = picture(2, false);
    // Once the world is drawn nobody asks again what stands before what. Said before its edges are smoothed (three does that,
    // on its own, at the end of the drawing), it is never written out to the phone's slow memory: twice the picture's own size.
    const ctx = gl.getContext() as WebGL2RenderingContext;
    const smooth = ctx.blitFramebuffer.bind(ctx);
    ctx.blitFramebuffer = (...of: Parameters<typeof smooth>) => {
      if (this.taking) ctx.invalidateFramebuffer(ctx.READ_FRAMEBUFFER, [ctx.DEPTH_ATTACHMENT]);
      smooth(...of);
    };
    this.glow = glow ? new Glow() : null;
    backstage.standIns = () => [picture(8, false), picture(8, true)];
  }

  /** What it draws besides the world, to ask programs for (experience/backstage), with the passes that develop its picture. */
  roots(...develop: Material[]): Object3D[] {
    return [...(this.glow?.materials ?? []), this.copy, ...develop].map((m) => new Mesh(sheet, m));
  }

  /** Smoothed edges, or not: the first thing a phone that can't keep up goes without. */
  smooth(on: boolean) {
    const samples = on ? this.samples : 0;
    if (this.world.samples === samples) return;
    this.world.dispose();
    this.world.samples = samples;
  }

  /** The world as `camera` sees it, into the lens's own picture: finished as for the screen, or as light, for a pass to develop. */
  private take(scene: Scene, camera: Camera, finished: boolean) {
    const { gl, world } = this;
    gl.getDrawingBufferSize(this.want);
    if (!this.want.equals(this.at)) {
      this.at.copy(this.want);
      world.setSize(this.at.x, this.at.y);
      this.glow?.setSize(this.at.x, this.at.y);
    }
    gl.setRenderTarget(finish(world, finished));
    this.taking = true;
    gl.render(scene, camera);
    this.taking = false;
    if (world.samples === 0) {
      const ctx = gl.getContext() as WebGL2RenderingContext;
      ctx.invalidateFramebuffer(ctx.FRAMEBUFFER, [ctx.DEPTH_ATTACHMENT]);
    }
  }

  private show(pass: Material) {
    this.gl.setRenderTarget(null);
    this.quad.material = pass;
    this.quad.render(this.gl);
  }

  /** Draws the world, its glow, and — developed by `pass` — the picture, on the screen. */
  draw(scene: Scene, camera: Camera, glow: GlowSpec | null, pass: Develop) {
    this.take(scene, camera, false);
    const lit = this.glow && glow && glow.strength > 0 ? this.glow.make(this.gl, this.world.texture, glow) : null;
    const u = pass.uniforms;
    u.tWorld.value = this.world.texture;
    u.tGlow.value = lit;
    u.uGlowOn.value = lit ? 1 : 0;
    this.show(pass);
  }

  /** Draws the world as it is, on the screen. */
  plain(scene: Scene, camera: Camera) {
    this.take(scene, camera, true);
    this.copy.uniforms.tWorld.value = this.world.texture;
    this.show(this.copy);
  }
}

/** One lens for a renderer, made the first time it is asked for and kept as long as it. */
const lenses = new WeakMap<WebGLRenderer, PhoneLens>();
export function phoneLens(gl: WebGLRenderer, { glow, lensSamples }: { glow: boolean; lensSamples: number }) {
  let lens = lenses.get(gl);
  if (!lens) lenses.set(gl, (lens = new PhoneLens(gl, glow, lensSamples)));
  return lens;
}
