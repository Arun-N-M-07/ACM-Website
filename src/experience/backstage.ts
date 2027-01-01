/**
 * Backstage: the world between being built and being seen.
 *
 * Asking the driver for a shader program costs next to nothing; waiting for one costs a great deal. Asked for one
 * at a time, each as something first drew with it, a first visit's programs stood the page still for ten seconds
 * in all. So while the world is being built nothing is drawn (`held`), and once it is there:
 *
 *   ask      every program it will ever draw with is asked for together: the driver links them side by side
 *   meet     when they are linked, each is looked over once (what three does at a program's first use)
 *   upload   every texture goes to the GPU
 *   draw     the world is drawn for the first time in small helpings, the next only when the GPU has finished
 *            the last
 *
 * — all of it in pieces of a few milliseconds, so that whatever is on screen meanwhile (the loader's count, or
 * the film at the site's front door: components/offer) never misses a beat.
 *
 * Used by ExperienceCanvas (Boot) and ShaderWarmup; the parts that draw apart from the world's own scene (the post
 * chains, the smog) come in through `onStage`.
 */
import { ACESFilmicToneMapping, HalfFloatType, type Camera, type Material, Mesh, type Object3D, PerspectiveCamera, PlaneGeometry, type Scene, SRGBColorSpace, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { fx } from '@/systems/camera/effects';

export const backstage = {
  /** Nothing is drawn yet: the world is still being prepared. */
  held: true,
  /** Nobody can see it (the front door's film is over it): prepared or not, no frame is drawn for them. */
  covered: false,
  /** Something on screen is being drawn by hand just now (the front door's electricity and handwriting): nothing that can wait is begun. */
  hush: false,
  /** The film's smog is being drawn (intro/prologue/GasVolume): by far the most a phone is asked for, and the first thing (ExperienceCanvas: PhonePace). */
  smog: false,
  /** …and it is marched a quarter at a time, though this is no phone: its GPU was seen not to manage the whole (ExperienceCanvas: SmogWatch). */
  quarters: false,
  /** Nothing is left to prepare: the Teams world, which comes last (scenes behind the threshold), is ready too. */
  complete: false,
  /**
   * Small stand-ins for what the world is drawn to, where that isn't the screen and a plain target: a phone's lens
   * (experience/phoneLens). A GPU finishes a program again for every kind of picture it draws to.
   */
  standIns: null as (() => WebGLRenderTarget[]) | null,
};

/** Is a frame worth drawing? (Not under the mosaic, nor in the whole dark before the pages: the page that is coming has the machine to itself.) */
export const onView = () => !backstage.held && !backstage.covered && fx.dusk < 1 && !fx.still;

// ─── taking time ─────────────────────────────────────────────────────────────

/** The longest any piece of this work should hold the page (ms). */
const PIECE = 8;
/** How many new programs are asked for at a time. */
const FEW = 4;
const pause = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));
const waiting: (() => void)[] = [];
let bell: MessageChannel | null = null;
/** Gives the page its turn. (By a message, not a timer: timers one after another are each held back 4 ms, which here came to more than a second.) */
const turn = () =>
  new Promise<void>((done) => {
    if (!bell) {
      bell = new MessageChannel();
      bell.port1.onmessage = () => waiting.shift()?.();
    }
    waiting.push(done);
    bell.port2.postMessage(0);
  });

/** Lets the page breathe whenever a piece's worth of work has been done since it last did. */
function pacer() {
  let from = performance.now();
  return async () => {
    if (performance.now() - from < PIECE) return;
    await turn();
    from = performance.now();
  };
}

/** Does work that has been cut into steps (a generator: it yields wherever it may be put down) a piece at a time. */
export async function unhurried<T>(work: Generator<unknown, T>): Promise<T> {
  const breathe = pacer();
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
    await breathe();
  }
}

const unbuilt = { first: 0, rest: 0 };
/**
 * Something in the world that takes its time to make: the preparations wait for it. Call what it returns once it is in
 * place. (`first`: what other things' programs depend on — nothing is asked for before it either.)
 */
export function building(when: keyof typeof unbuilt = 'rest') {
  unbuilt[when]++;
  let over = false;
  return () => {
    if (!over) unbuilt[when]--;
    over = true;
  };
}
export const readyToAsk = () => unbuilt.first === 0;
export const allBuilt = () => unbuilt.first === 0 && unbuilt.rest === 0;

// ─── the parts that draw apart ───────────────────────────────────────────────

interface Part {
  /** What it draws, to ask programs for. */
  roots: () => Object3D[];
  /** Its first draw. */
  draw: () => void;
}
const parts = new Set<Part>();

/**
 * A part that draws apart from the world's scene: its programs are asked for with the world's, and it is drawn once,
 * in its turn, before anyone sees it. (Rebuilt later, in the middle of the journey, it is drawn at once.) Returns
 * the cleanup.
 */
export function onStage(part: Part) {
  if (backstage.held) parts.add(part);
  else part.draw();
  return () => {
    parts.delete(part);
  };
}

const sheet = new PlaneGeometry(2, 2);
/** A post chain's full-screen passes, as things to ask programs for. */
export function passesOf(gl: WebGLRenderer, composer: EffectComposer): Object3D[] {
  return composer.passes.flatMap((pass) => {
    // (three's OutputPass settles what its shader is only as it first draws, which would make that draw wait for it:
    // settled here, as it would be there.)
    if (pass instanceof OutputPass && gl.toneMapping === ACESFilmicToneMapping && gl.outputColorSpace === SRGBColorSpace) {
      Object.assign(pass, { _outputColorSpace: gl.outputColorSpace, _toneMapping: gl.toneMapping });
      pass.material.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
      pass.material.needsUpdate = true;
    }
    return Object.values(pass)
      .flat()
      .filter((v): v is Material => (v as Material | null)?.isMaterial === true)
      .map((material) => new Mesh(sheet, material));
  });
}

// ─── the preparations ────────────────────────────────────────────────────────

/** Runs `fn` with everything in the scene shown, and puts it back. (Much of the world is hidden until the scroll reaches it.) */
function allShown(scene: Scene, fn: () => void) {
  const hidden: Object3D[] = [];
  scene.traverse((o) => {
    if (o.visible) return;
    hidden.push(o);
    o.visible = true;
  });
  try {
    fn();
  } finally {
    hidden.forEach((o) => (o.visible = false));
  }
}

type Thing = Mesh & { isLight?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; instanceColor?: unknown };
/** Everything in the scene that is drawn, and everything that lights it. */
function thingsIn(scene: Scene) {
  const things: Thing[] = [];
  const lights: Object3D[] = [];
  scene.traverse((o) => {
    const t = o as Thing;
    if (t.isLight) lights.push(o);
    else if (t.isMesh || t.isPoints || t.isLine || t.isSprite) things.push(t);
  });
  return { things, lights };
}
/** What a thing's program depends on: things of one kind share theirs. */
const kindOf = (t: Thing) =>
  [[t.material].flat().map((m) => m?.uuid), Object.keys(t.geometry?.attributes ?? {}), t.isInstancedMesh, !!t.instanceColor, t.receiveShadow, t.type].join();

/** The programs three holds, with the two methods its types leave out. */
type Program = { isReady?: () => boolean; getUniforms: () => unknown; getAttributes: () => unknown };
const programs = (gl: WebGLRenderer) => (gl.info.programs ?? []) as unknown as Program[];

/**
 * Asks for every program the world draws with, for both places it draws to: the screen, and a target of its own
 * (three links one apiece — tone mapping and sRGB are only for the way to the screen). Nothing waits here, so it can
 * be done as soon as there is something to ask for, and again when there is more.
 */
export async function ask(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const breathe = pacer();
  let known = programs(gl).length;
  const compile = async (to: WebGLRenderTarget | null, root: Object3D, lights?: Scene) => {
    const before = gl.getRenderTarget();
    gl.setRenderTarget(to);
    gl.compile(root, camera, lights);
    gl.setRenderTarget(before);
    // (A few at a time: the browser draws its own frames where these are taken in, and must get its turn.)
    if (programs(gl).length - known < FEW) return breathe();
    known = programs(gl).length;
    await finished(gl);
  };
  for (const to of [null, target]) {
    const asked = new Set<string>();
    for (const thing of thingsIn(scene).things) {
      const kind = kindOf(thing);
      if (asked.has(kind)) continue;
      asked.add(kind);
      await compile(to, thing, scene);
    }
    for (const root of [...parts].flatMap((p) => p.roots())) await compile(to, root);
  }
  target.dispose();
}

/** Until every program asked for is linked (or it has taken so long that drawing may as well wait for the rest). */
async function linked(gl: WebGLRenderer) {
  const until = performance.now() + 20000;
  while (programs(gl).some((p) => p.isReady?.() === false) && performance.now() < until) await pause(16);
}

/** Asks for the programs of a little scene of its own (a room for reflections), and waits until it can be drawn without waiting. */
export async function linkedFor(gl: WebGLRenderer, room: Scene) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const before = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.compile(room, new PerspectiveCamera());
  gl.setRenderTarget(before);
  target.dispose();
  await linked(gl);
}

/** Until the GPU has got through everything it has been given. */
async function finished(gl: WebGLRenderer) {
  const c = gl.getContext() as WebGL2RenderingContext;
  const fence = c.fenceSync?.(c.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return turn();
  c.flush();
  const until = performance.now() + 4000;
  do await pause(1);
  while (c.clientWaitSync(fence, 0, 0) === c.TIMEOUT_EXPIRED && performance.now() < until);
  c.deleteSync(fence);
}

function texturesOf(scene: Scene) {
  const found = new Set<Texture>();
  const take = (v: unknown) => {
    const t = v as (Texture & { isRenderTargetTexture?: boolean }) | null;
    if (t?.isTexture && !t.isRenderTargetTexture) found.add(t);
  };
  scene.traverse((o) => {
    const mats = (o as Mesh).material;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      for (const v of Object.values(m as unknown as Record<string, unknown>)) take(v);
      const uniforms = (m as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
      if (uniforms) for (const u of Object.values(uniforms)) take(u?.value);
    }
  });
  return [...found];
}

/** A layer nothing in the world is on: the helping being drawn is put on it, with the lights. */
const HELPING = 31;

/**
 * Draws the whole world once, a helping at a time: everything shown and nothing culled, into a small target and then to
 * the canvas itself (a phone: into stand-ins for its lens's picture) — a program is only really finished the first time it draws, for each kind of place it draws to, and a
 * geometry only uploaded then. How much is in a helping follows from how long the last one took.
 */
async function drawOnce(gl: WebGLRenderer, scene: Scene, camera: Camera, step: (k: number) => void, alive: () => boolean) {
  const { things, lights } = thingsIn(scene);
  const targets = backstage.standIns?.() ?? [new WebGLRenderTarget(8, 8, { type: HalfFloatType })];
  const places = backstage.standIns ? targets : [...targets, null];
  let size = 4;
  for (let i = 0; i < things.length && alive(); ) {
    const helping = things.slice(i, i + size);
    const from = performance.now();
    const seen = camera.layers.mask;
    const culled = helping.filter((o) => o.frustumCulled);
    const before = gl.getRenderTarget();
    camera.layers.set(HELPING);
    [...lights, ...helping].forEach((o) => o.layers.enable(HELPING));
    culled.forEach((o) => (o.frustumCulled = false));
    try {
      allShown(scene, () => {
        for (const to of places) {
          gl.setRenderTarget(to);
          gl.shadowMap.needsUpdate = true;
          gl.render(scene, camera);
        }
      });
    } finally {
      gl.setRenderTarget(before);
      culled.forEach((o) => (o.frustumCulled = true));
      [...lights, ...helping].forEach((o) => o.layers.disable(HELPING));
      camera.layers.mask = seen;
    }
    await finished(gl);
    i += helping.length;
    step(i / things.length);
    const took = performance.now() - from;
    size = Math.max(1, Math.min(64, Math.round(size * Math.min(2, Math.max(0.5, (PIECE * 2) / took)))));
  }
  targets.forEach((t) => t.dispose());
}

/** All of it, in order. `step` reports how far along it is (0 → 1); `alive` says whether anyone still wants it. */
export async function prepare(gl: WebGLRenderer, scene: Scene, camera: Camera, step: (k: number) => void, alive: () => boolean) {
  await ask(gl, scene, camera);
  await linked(gl);
  step(0.3);
  const breathe = pacer();
  for (const p of [...programs(gl)]) {
    if (!alive()) return;
    // (Something that came late may have taken its material's place since.)
    if (!programs(gl).includes(p)) continue;
    p.getUniforms();
    p.getAttributes();
    await breathe();
  }
  for (const t of texturesOf(scene)) {
    if (!alive()) return;
    gl.initTexture(t);
    await breathe();
  }
  step(0.45);
  await drawOnce(gl, scene, camera, (k) => step(0.45 + 0.5 * k), alive);
  // The parts that draw apart come last: most of them draw the world again, which by now holds nothing up.
  for (const part of [...parts]) {
    if (!alive()) return;
    part.draw();
    await finished(gl);
  }
  // (The shadows were last drawn for the last helping only.)
  gl.shadowMap.needsUpdate = true;
}
