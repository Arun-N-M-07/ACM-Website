'use client';
/**
 * The film's lens: bloom where light is bright enough to bloom (lamps in the
 * mist, the sun, embers, the name's chrome, the door's light), and a grade
 * that follows the colour script — colour arriving with the light.
 *
 * Built from three's own passes, like the Teams world's (no new dependency):
 *   RenderPass → UnrealBloomPass → OutputPass (tone mapping + sRGB) →
 *   GradePass (saturation, lift / gain, contrast, vignette)
 *
 * It draws the frame while the film is on screen and the Teams world's chain
 * doesn't (experience/lens: one chain draws each frame). Built once and kept —
 * warmed on the frame it is made, behind the loader — so crossing the handoff
 * or coming round the loop never rebuilds it; while unused it gives its render
 * targets back. The grade is exactly neutral at the handoff, so the Events
 * open on an ungraded frame with no step. On phones it is the same bloom and
 * grade through a lens of one pass (experience/phoneLens).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Color, HalfFloatType, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { QUALITY } from '@/config/quality';
import { onStage, passesOf } from '@/experience/backstage';
import { LENS_IDLE_RELEASE, type Lens, lenses } from '@/experience/lens';
import { DEVELOP, developUniforms, phoneLens } from '@/experience/phoneLens';
import { experience, useExperience } from '@/store/experience';
import { useDisposable } from '@/systems/performance/useDisposable';
import { look } from '../look';
import { introFrame } from '../state';

const gradeUniforms = () => ({
  uSaturation: { value: 1 },
  uContrast: { value: 1 },
  uLift: { value: new Vector3() },
  uGain: { value: new Vector3(1, 1, 1) },
  uVignette: { value: 0 },
  uAspect: { value: 1 },
  uMix: { value: 1 },
});
const VERTEX = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;
const GRADE = /* glsl */ `
    uniform float uSaturation, uContrast, uVignette, uAspect, uMix;
    uniform vec3 uLift, uGain;
    varying vec2 vUv;
    vec3 grade(vec3 src) {
      vec3 c = src;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Colour lives in the lights: bright pixels (lamps, embers, the sun)
      // keep theirs while the misted world is drained of it.
      float keep = smoothstep(0.5, 0.95, max(c.r, max(c.g, c.b)));
      c = mix(vec3(l), c, mix(uSaturation, max(uSaturation, 1.0), keep));
      c = c * uGain + uLift * (1.0 - c);
      c = (c - 0.5) * uContrast + 0.5;
      vec2 d = vUv - 0.5;
      d.x *= uAspect;
      c *= 1.0 - uVignette * smoothstep(0.3, 1.0, length(d) * 1.25);
      return mix(src, clamp(c, 0.0, 1.0), uMix);
    }
  `;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, ...gradeUniforms() },
  vertexShader: VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    ${GRADE}
    void main() { gl_FragColor = vec4(grade(texture2D(tDiffuse, vUv).rgb), 1.0); }
  `,
};
/** The bloom of the film's light (its strength is the colour script's). */
const GLOW = { radius: 0.62, threshold: 0.92 };

const _c = new Color();

/** The colour script's grade at this moment, `blend` of it. */
function setGrade(u: ReturnType<typeof gradeUniforms>, aspect: number, blend: number) {
  const g = look.grade;
  u.uSaturation.value = g.saturation;
  u.uContrast.value = g.contrast;
  g.lift.getRGB(_c, SRGBColorSpace);
  u.uLift.value.set(_c.r, _c.g, _c.b);
  g.gain.getRGB(_c, SRGBColorSpace);
  u.uGain.value.set(_c.r, _c.g, _c.b);
  u.uVignette.value = g.vignette;
  u.uAspect.value = aspect;
  u.uMix.value = blend;
}

/** The film is what's on screen (the threshold counts: the world is behind it). */
export const introOnScreen = () => {
  const ph = experience().phase;
  return introFrame.active || ph === 'loading' || ph === 'ready';
};

function Composer() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  // (It follows the canvas's pixel ratio as that steps down, without being rebuilt.)
  const dpr = useThree((s) => s.viewport.dpr);

  const res = useMemo(() => {
    const target = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.3, GLOW.radius, GLOW.threshold);
    composer.addPass(bloom);
    const output = new OutputPass();
    composer.addPass(output);
    const grade = new ShaderPass(GradeShader);
    composer.addPass(grade);
    return { composer, target, bloom, output, grade };
  }, [gl, scene, camera]);

  const live = useRef({ allocated: false, idle: 0, blend: 0 });
  const fit = useCallback(() => {
    res.composer.setPixelRatio(dpr);
    res.composer.setSize(size.width, size.height);
    live.current.allocated = true;
  }, [res, size.width, size.height, dpr]);
  useEffect(() => {
    if (live.current.allocated) fit();
  }, [fit]);

  useEffect(
    () => () => {
      res.composer.dispose();
      res.target.dispose();
      res.bloom.dispose();
      res.output.dispose();
      res.grade.dispose();
    },
    [res],
  );

  // Ramp in from nothing when the chain comes on (no pop); it resets whenever the film is off screen.
  useFrame((_, dt) => {
    const L = live.current;
    L.blend = introOnScreen() ? Math.min(1, L.blend + dt * 2) : 0;
  });

  const fitRef = useRef(fit);
  fitRef.current = fit;
  const aspect = useRef(1);
  aspect.current = size.width / Math.max(1, size.height);
  useEffect(() => {
    const L = live.current;
    // Warm: one pass through the whole chain (bloom included) behind the loader, so its programs are
    // linked there, not on the first frame of the film.
    const off = onStage({
      roots: () => passesOf(gl, res.composer),
      draw: () => {
        fitRef.current();
        res.composer.render(0);
      },
    });
    const lens: Lens = {
      wants: introOnScreen,
      render(dt) {
        if (!L.allocated) fitRef.current();
        L.idle = 0;
        const g = look.grade;
        setGrade(res.grade.material.uniforms as ReturnType<typeof gradeUniforms>, aspect.current, L.blend);
        // (Bloom is the first thing a struggling device gives up: experience.degrade.)
        res.bloom.enabled = g.bloom > 0.005 && experience().degrade < 2;
        res.bloom.strength = g.bloom * L.blend;
        res.composer.render(dt);
      },
      idle(dt) {
        if (!L.allocated) return;
        L.idle += dt;
        if (L.idle < LENS_IDLE_RELEASE) return;
        res.composer.setSize(1, 1);
        L.allocated = false;
      },
    };
    lenses.intro = lens;
    return () => {
      off();
      if (lenses.intro === lens) lenses.intro = null;
    };
  }, [gl, res]);

  return null;
}

/** On phones: the same light and grade through the lens of one pass (experience/phoneLens). */
function Single() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const quality = useExperience((s) => s.quality);
  const pass = useDisposable(
    () =>
      new ShaderMaterial({
        uniforms: { ...developUniforms(), ...gradeUniforms() },
        vertexShader: VERTEX,
        fragmentShader: `${DEVELOP}${GRADE} void main() { gl_FragColor = vec4(steady(grade(developed(vUv))), 1.0); }`,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );
  const aspect = useRef(1);
  aspect.current = size.width / Math.max(1, size.height);
  // (In from nothing when the film comes on, as the chain above.)
  const blend = useRef(0);
  useFrame((_, dt) => {
    blend.current = introOnScreen() ? Math.min(1, blend.current + dt * 2) : 0;
  });
  useEffect(() => {
    const single = phoneLens(gl, QUALITY[quality]);
    const draw = (k: number) => {
      setGrade(pass.uniforms as ReturnType<typeof gradeUniforms>, aspect.current, k);
      single.draw(scene, camera, { ...GLOW, strength: experience().degrade < 2 ? look.grade.bloom * k : 0 }, pass);
    };
    // (Once behind the loader, with everything it can use: its programs are linked there.)
    const off = onStage({ roots: () => single.roots(pass), draw: () => draw(1) });
    const lens: Lens = {
      wants: introOnScreen,
      render: () => draw(blend.current),
      idle: () => undefined,
    };
    lenses.intro = lens;
    return () => {
      off();
      if (lenses.intro === lens) lenses.intro = null;
    };
  }, [gl, scene, camera, quality, pass]);
  return null;
}

export function IntroPost() {
  const quality = useExperience((s) => s.quality);
  return QUALITY[quality].lens === 'single' ? <Single /> : <Composer />;
}
