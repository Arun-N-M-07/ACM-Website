'use client';
/**
 * The WebGL root. Loaded client-side only (see Experience.tsx). Owns the
 * renderer settings, adaptive resolution, and mounts the camera system and
 * the chapter streamer.
 */
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { QUALITY, type QualityTier } from '@/config/quality';
import { Atmosphere } from '@/scenes/shared/Atmosphere';
import { WorldLights } from '@/scenes/shared/WorldLights';
import { UndergroundKit } from '@/scenes/underground/kit';
import { allBuilt, ask, backstage, onView, readyToAsk } from './backstage';
import { ShaderWarmup } from './ShaderWarmup';
import { experience, useExperience } from '@/store/experience';
import { CameraRig } from '@/systems/camera/CameraRig';
import { fx } from '@/systems/camera/effects';
import { PACE } from '@/systems/performance/quality';
import { AnchorProjector } from './AnchorProjector';
import { INTRO_KEYS } from '@/intro/camera';
import { PostProcessing } from '@/teams/post/PostProcessing';
import { teamsFrame } from '@/teams/state';
import { SceneDirector } from './SceneDirector';
import { TopRow, topRow } from './topRow';

let lastContextLoss = -Infinity;

/**
 * Boot sequence reported to the loader: the world built → everything it draws
 * with compiled, uploaded and drawn once (experience/backstage: nothing is
 * drawn for show before that) → ready.
 */
function Boot() {
  const [stage, setStage] = useState<'building' | 'warm' | 'done'>('building');
  const frames = useRef(0);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const waited = useRef(0);
  useFrame((_, dt) => {
    if (stage !== 'building') return;
    const st = experience();
    // Hold until the campus (OpenStreetMap data) is built, but never forever.
    waited.current += dt;
    if ((!st.campusReady || !readyToAsk()) && waited.current < 15) {
      st.setLoad(0.66, 'Surveying the campus');
      return;
    }
    frames.current++;
    if (frames.current === 1) st.setLoad(0.7, 'Compiling the red building');
    // The programs of all that is there are asked for now, to link while the rest (the story's papers) is made.
    if (frames.current === 3) void ask(gl, scene, camera).catch(() => undefined);
    if (frames.current < 3 || (!allBuilt() && waited.current < 15)) return;
    st.setLoad(0.75, 'Pouring the facility');
    setStage('warm');
  });
  const step = useCallback((k: number) => experience().setLoad(0.75 + 0.24 * k, 'Pouring the facility'), []);
  const done = useCallback(() => {
    setStage('done');
    backstage.held = false;
    const st = experience();
    st.setLoad(1, 'Ready');
    if (st.phase === 'loading') st.set({ phase: 'ready' });
  }, []);
  if (stage !== 'warm') return null;
  return (
    <UndergroundKit>
      <ShaderWarmup onStep={step} onDone={done} />
    </UndergroundKit>
  );
}

/**
 * The most pixels a frame is drawn with: a 16-inch retina laptop's own frame (1728×1117 at 2×).
 * Up to it, a tier draws at its full pixel ratio, as it always has (on a 1× screen that is
 * supersampling, which the post-processed chapters rely on for their edges); past it — large and
 * ultra-wide monitors, where 2× meant 15–20 million pixels a frame — the ratio comes down to fit.
 */
const PIXEL_BUDGET = 1728 * 1117 * 4;
const STEP = 0.25;

/** The fewest and the most pixels to one (CSS) this device is drawn at. */
function ratios(quality: QualityTier): [number, number] {
  const [least, most] = QUALITY[quality].dpr;
  const { isTouch, pace } = experience();
  // (The lowest tier with no touch screen is a computer that draws on its CPU: fewer pixels than one to one is then
  // its last step — a smooth scroll is worth more to it than a sharp frame.)
  if (quality === 'low' && !isTouch) return [0.75, 1.25];
  if (quality !== 'phone') return [least, most];
  // A phone: as many as its GPU showed itself good for, and none that its screen doesn't have.
  const good = pace === null ? 2 : pace <= PACE.quick ? most : pace <= PACE.fair ? 2 : 1.75;
  return [least, Math.max(least, Math.min(good, window.devicePixelRatio || good))];
}

/** The tier's pixel ratio on this screen, before any step down (in 0.05s, never below the tier's floor). */
function ceilingDpr(quality: QualityTier) {
  const [least, most] = ratios(quality);
  const css = Math.max(1, window.innerWidth * window.innerHeight);
  const fit = Math.floor(Math.sqrt(PIXEL_BUDGET / css) * 20) / 20;
  return Math.max(least, Math.min(most, fit));
}

/**
 * Adaptive resolution. Resolution only ever steps down, and rarely: flipping it up and down
 * mid-scroll reads as the image twitching between sharp and soft. Once it is at a pixel per CSS
 * pixel and the device still can't keep up, the runtime `degrade` level turns the cheap knobs (smog
 * march, bloom, glass); after those, a tier whose floor is lower (phones) goes below it. The tier
 * itself, which everything in the world is built at, never changes
 * mid-journey (that rebuilt and recompiled the whole resident world on the frame it happened).
 * (Steps go through R3F's setDpr from here, so the scene tree doesn't re-render for them.)
 */
function Resolution({ quality }: { quality: QualityTier }) {
  const setDpr = useThree((s) => s.setDpr);
  const steps = useRef(0);
  const lastDecline = useRef(0);
  const frameStart = useRef(0);
  /** A step to be taken before the next frame is drawn: after one, it would leave the screen empty until the next. */
  const due = useRef<number | null>(null);
  /** A decline being checked before it is acted on: the rate it was seen at, and frames timed since. */
  const check = useRef<{ fps: number; costs: number[] } | null>(null);
  const pixel = useMemo(() => new Uint8Array(4), []);
  const least = ratios(quality)[0];
  const target = useCallback(() => Math.max(least, Math.round((ceilingDpr(quality) - STEP * steps.current) * 100) / 100), [quality, least]);
  useEffect(() => {
    const apply = () => setDpr(target());
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [setDpr, target]);

  const stepDown = useCallback(() => {
    // Down to a pixel per CSS pixel first; then the cheap knobs; only then — where the floor is
    // below 1 — fewer pixels than that.
    const step = () => {
      steps.current++;
      due.current = target();
    };
    if (target() > Math.max(least, 1) + 1e-3) return step();
    const st = experience();
    if (st.degrade < 2) return st.set({ degrade: (st.degrade + 1) as 1 | 2 });
    if (target() > least + 1e-3) step();
  }, [least, target]);

  useFrame(() => {
    frameStart.current = performance.now();
    if (due.current === null) return;
    setDpr(due.current);
    due.current = null;
  }, -1000);
  // (After the frame is drawn.) A slow rate is not always a slow frame: a browser can hold the page to
  // 30 frames a second however little it draws (iOS in Low Power Mode, a battery saver), and stepping
  // down there only loses sharpness. So a decline is checked first: three frames timed whole — the
  // read waits for the GPU — and only if they take up the interval the display gives them is it the
  // drawing that holds the rate down.
  useFrame(({ gl }) => {
    const c = check.current;
    if (!c) return;
    const ctx = gl.getContext();
    ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
    c.costs.push(performance.now() - frameStart.current);
    if (c.costs.length < 3) return;
    check.current = null;
    if (Math.min(...c.costs) < 0.5 * (1000 / c.fps)) return;
    stepDown();
  }, 1000);

  return (
    <PerformanceMonitor
      ms={600}
      iterations={8}
      threshold={0.8}
      onDecline={(api) => {
        const now = performance.now();
        if (now - lastDecline.current < 6000 || check.current) return;
        lastDecline.current = now;
        const fps = api.averages.reduce((a, b) => a + b, 0) / Math.max(1, api.averages.length);
        check.current = { fps: Math.max(1, fps), costs: [] };
      }}
    />
  );
}

/**
 * The film's smog on a computer: all of it every frame, as it was made — where its GPU manages that. Most laptops' don't,
 * and it is the first thing anybody sees. One that can't keep up there is given a phone's way of drawing it (a quarter of
 * it a frame, hardly to be told from the whole: intro/prologue/quarters) within the second, before Resolution, which takes
 * its time, gives up anything that is to be seen — and that for good.
 */
function SmogWatch() {
  const at = useRef({ began: 0, slow: 0, n: 0 });
  useFrame(() => {
    const now = performance.now();
    const a = at.current;
    const took = now - a.began;
    a.began = now;
    if (!backstage.smog || backstage.quarters || !onView() || took > 250) a.n = a.slow = 0;
    else {
      a.n++;
      if (took > 24) a.slow++;
    }
    if (a.n < 24) return;
    if (a.slow > 15) backstage.quarters = true;
    a.n = a.slow = 0;
  }, -1000);
  return null;
}

/** What a frame may take of a phone's sixtieth of a second (ms), the browser's own work left out. */
const FRAME = 14;

/**
 * The journey's three pictures, as far as a phone is concerned: the film's smog, which asks twice what the rest does and
 * comes first; the Crew's glass; and all the rest. Each has its own pace, so that what one of them can't be drawn with is
 * not taken from the others. (`dpr`: pixels to one, at most; `degrade`: as in the store.)
 */
type Stage = 'smog' | 'crew' | 'world';
/** The most pixels to one that each is worth: smog and frost have nothing finer to show. */
const WORTH: Record<Stage, number> = { smog: 2, crew: 2.25, world: Infinity };
/** How long (ms) a stage must have been left before the next one's picture is taken up: not to and fro where they meet. */
const SETTLED = 350;

/**
 * A phone's pace. A finger feels a slow picture at once, so this is quicker to act than the above, and it gives
 * things up in another order. First what is hardly missed on a screen the width of a hand: the smoothing of the
 * edges, the finest of the smog and of the glass's frost (`degrade` 1). Then pixels, as many as it takes, though not
 * under one and three quarters to one; then the glow (`degrade` 2); and pixels again, to the tier's floor and never
 * past it: a blurred picture is the one thing nobody overlooks. As above, within a stage nothing goes back up, and a
 * rate that is held down by something other than the drawing (a battery saver's thirty a second) changes nothing.
 */
function PhonePace({ quality }: { quality: QualityTier }) {
  const setDpr = useThree((s) => s.setDpr);
  const [least] = ratios(quality);
  const pixel = useMemo(() => new Uint8Array(4), []);
  const at = useRef({ began: 0, sum: 0, n: 0, quiet: 0, capped: 5000 });
  /** What each stage is drawn with, what is on now, and since when another has been called for. */
  const pace = useRef<{ on: Stage; given: number; called: number } & Record<Stage, { dpr: number; degrade: 0 | 1 | 2 }>>(null!);
  pace.current ??= {
    on: 'world',
    given: ceilingDpr(quality),
    called: 0,
    smog: { dpr: Math.min(ceilingDpr(quality), WORTH.smog), degrade: 0 },
    crew: { dpr: Math.min(ceilingDpr(quality), WORTH.crew), degrade: 0 },
    world: { dpr: ceilingDpr(quality), degrade: 0 },
  };
  /** Slow: the rate it was seen at, and the frames timed since (what the page spent on each, and the GPU after it). */
  const check = useRef<{ mean: number; page: number; gpu: number; n: number } | null>(null);
  useEffect(() => {
    const apply = () => {
      const most = ceilingDpr(quality);
      for (const stage of ['smog', 'crew', 'world'] as const) pace.current[stage].dpr = Math.min(pace.current[stage].dpr, most);
    };
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [quality]);

  const ease = useCallback(
    (page: number, gpu: number) => {
      const now = pace.current[pace.current.on];
      const room = Math.max(3, FRAME - page);
      const far = page + gpu > 1.5 * FRAME;
      /** As many fewer pixels as the GPU needs — none, if it isn't the GPU that is late. */
      const fewer = (floor: number) => {
        if (gpu <= room || now.dpr <= floor + 1e-3) return false;
        now.dpr = Math.max(floor, Math.round(Math.min(now.dpr - 0.25, now.dpr * Math.sqrt(room / gpu)) * 20) / 20);
        return true;
      };
      if (now.degrade < 1) {
        now.degrade = 1;
        if (!far) return;
      }
      if (fewer(Math.max(least, 1.75)) && !far) return;
      if (now.degrade < 2) now.degrade = 2;
      else fewer(least);
    },
    [least],
  );

  // (Before the frame is drawn, never after: a canvas given another size is an empty one until it is drawn again.)
  useFrame(() => {
    const p = pace.current;
    const stage: Stage = backstage.smog ? 'smog' : teamsFrame.inside ? 'crew' : 'world';
    const now = performance.now();
    if (stage === p.on) p.called = 0;
    else if (!p.called) p.called = now;
    // (Into the smog at once: it is what can't wait.)
    if (p.called && (stage === 'smog' || now - p.called > SETTLED)) {
      p.on = stage;
      p.called = 0;
      at.current.sum = at.current.n = 0;
      check.current = null;
    }
    const { dpr, degrade } = p[p.on];
    if (experience().degrade !== degrade) experience().set({ degrade });
    if (p.given !== dpr) setDpr((p.given = dpr));
  }, -1001);

  useFrame(() => {
    const now = performance.now();
    const a = at.current;
    const took = now - a.began;
    a.began = now;
    // (A pause — something over the world, another app — is not a pace.)
    if (took > 250 || backstage.held || now < a.quiet) a.sum = a.n = 0;
    else {
      a.sum += took;
      a.n++;
    }
    if (a.n < 45) return;
    const mean = a.sum / a.n;
    a.sum = a.n = 0;
    if (mean > 20 && !check.current) check.current = { mean, page: 0, gpu: Infinity, n: 0 };
  }, -1000);
  // (After the frame is drawn: three of them timed whole — the read waits for the GPU — and the quickest believed.)
  useFrame(({ gl }) => {
    const c = check.current;
    if (!c) return;
    const a = at.current;
    const ctx = gl.getContext();
    const given = performance.now();
    ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
    const done = performance.now();
    if (done - a.began < c.page + c.gpu) {
      c.page = given - a.began;
      c.gpu = done - given;
    }
    if (++c.n < 3) return;
    check.current = null;
    if (c.page + c.gpu < 0.55 * c.mean) {
      // Not the drawing. Looked at again, but less and less often.
      a.quiet = done + a.capped;
      a.capped = Math.min(60000, a.capped * 2);
      return;
    }
    a.quiet = done + 1200;
    ease(c.page, c.gpu);
  }, 1000);
  return null;
}

/** How long what opens over the world takes to cover it (ms). */
const COVERING = 700;
/** Up to this wide, a dossier is the whole screen (journey.css). */
const DOSSIER_FILLS = 980;

/**
 * Stops the frame loop while nobody can see the world, and starts it again: asleep behind the front
 * door (store: asleep), or under what covers all of it — Explore, the text version, a dossier on a
 * small screen — once that is all the way up. Uncovered, or another size, it is drawn at once.
 */
function Rest() {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const asleep = useExperience((s) => s.asleep);
  const under = useExperience((s) => s.phase === 'cinematic' && (s.menuOpen || s.textVersionOpen || (!!s.dossier && width <= DOSSIER_FILLS)));
  const internal = useThree((s) => s.internal);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    internal.active = !asleep;
    if (asleep) return;
    invalidate();
    if (!under) return;
    const id = window.setInterval(() => {
      // (A new canvas after a lost context is built on this loop: that is seen through first.)
      if (backstage.held) return;
      internal.active = false;
      window.clearInterval(id);
    }, COVERING);
    return () => window.clearInterval(id);
  }, [asleep, under, width, height, internal, invalidate]);
  return null;
}

/** What colour the picture is along its top, for whoever wants to know (topRow): asked once it is drawn. */
function TopEdge() {
  const gl = useThree((s) => s.gl);
  const row = useRef<TopRow | null>(null);
  useEffect(
    () => () => {
      row.current?.dispose();
      row.current = null;
    },
    [gl],
  );
  useFrame(() => row.current?.read(performance.now()), -1002);
  useFrame(() => {
    if (topRow.wanted && onView() && !fx.under) (row.current ??= new TopRow(gl)).ask(performance.now());
  }, 2);
  return null;
}

export default function ExperienceCanvas() {
  const quality = useExperience((s) => s.quality);
  const touch = useExperience((s) => s.isTouch);
  const q = QUALITY[quality];
  // (Constant: R3F re-applies the prop on every render of the Canvas; steps go through setDpr.)
  const [dpr] = useState(() => {
    // A new canvas, with everything to prepare: nothing is drawn until it has been.
    backstage.held = true;
    backstage.complete = false;
    return ceilingDpr(quality);
  });
  const start = INTRO_KEYS[0];

  return (
    <Canvas
      className="experience-canvas"
      dpr={dpr}
      shadows={q.shadows ? 'soft' : false}
      gl={{ antialias: q.antialias, powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ fov: start.fov, near: 0.25, far: 3200, position: start.pos }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.outputColorSpace = SRGBColorSpace;
        const debug = (window as unknown as { __acm?: Record<string, unknown> }).__acm;
        if (debug) { debug.scene = scene; debug.renderInfo = () => gl.info.render; debug.memory = () => ({ ...gl.info.memory, programs: gl.info.programs?.length }); }
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          // GPU pressure or a driver reset: recreate the canvas once (the
          // journey's state lives outside it, so it picks up where it was);
          // a second loss soon after hands over to the printed edition.
          const now = performance.now();
          const again = now - lastContextLoss < 30000;
          lastContextLoss = now;
          // (It is lost already: taking this canvas down needn't ask for the loss again — a lost
          // context has no extensions left to ask with, and three would only warn about it.)
          gl.forceContextLoss = () => undefined;
          fx.fade = 1;
          const st = experience();
          // (Not entered yet: then it isn't ready either, until it has been built again.)
          if (st.phase === 'ready') st.set({ phase: 'loading' });
          st.set({ webgl: again ? 'failed' : 'lost', asleep: false });
        });
        experience().setLoad(0.62, 'Laying brick');
      }}
      aria-hidden="true"
    >
      {q.lens === 'single' && touch ? <PhonePace quality={quality} /> : <Resolution quality={quality} />}
      {q.lens !== 'single' && <SmogWatch />}
      <Atmosphere />
      <WorldLights />
      <CameraRig />
      <AnchorProjector />
      <SceneDirector />
      <PostProcessing />
      {touch && <TopEdge />}
      <Boot />
      <Rest />
    </Canvas>
  );
}
