import type { QualityTier } from '@/config/quality';

export interface DeviceProfile {
  tier: QualityTier;
  isTouch: boolean;
  /** Small touch screens get the guided (non-WASD) team tour. */
  guided: boolean;
  /** How long this phone's GPU takes over a known piece of work (ms: gpuPace), if it is a phone and could be asked. */
  pace: number | null;
}

/** Best-effort device classification. `?quality=low|phone|medium|high` overrides. */
export function detectDevice(): DeviceProfile {
  if (typeof window === 'undefined') return { tier: 'medium', isTouch: false, guided: false, pace: null };
  const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const memory = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  const shortSide = Math.min(window.screen.width, window.screen.height);
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

  const small = isTouch && shortSide < 820;
  const phone = small && !hasFinePointer;
  const gpu = readGpu(phone);
  let tier: QualityTier = 'high';
  // (What a phone says of itself settles little: an iPhone's GPU is "Apple GPU" whichever it is, it gives no
  // memory, and some browsers make the number of cores up. So it is asked to draw something, and timed.)
  if (phone) tier = memory <= 2 || (gpu.pace ?? 0) > PACE.slow ? 'low' : 'phone';
  else if (small) tier = 'low';
  else if (isTouch || memory <= 4 || cores <= 4) tier = 'medium';
  // …and no higher than the GPU can hold (decided once, here: the tier never changes mid-journey).
  const cap = gpuCap(gpu.name);
  if (cap && RANK[cap] < RANK[tier]) tier = cap;

  const override = new URLSearchParams(window.location.search).get('quality');
  if (override && override in RANK) tier = override as QualityTier;

  return { tier, isTouch, guided: isTouch && !hasFinePointer, pace: gpu.pace };
}

const RANK: Record<QualityTier, number> = { low: 0, phone: 1, medium: 2, high: 3 };

/** The GPU's name where the browser gives it, and (asked for: a phone) its pace. In a context of its own, given back at once. */
function readGpu(time: boolean): { name: string; pace: number | null } {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGL2RenderingContext | null;
    if (!gl) return { name: '', pace: null };
    const name = gpuName(gl);
    let pace: number | null = null;
    try {
      if (time) pace = gpuPace(gl);
    } catch {
      // (Not to be had: taken for a phone like any other, and the frame's own pace does the rest.)
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { name, pace };
  } catch {
    return { name: '', pace: null };
  }
}

/**
 * The GPU's name — '' where the browser doesn't give it (some withhold or generalise it; then the CPU and
 * memory hints alone decide). Firefox gives it as the plain RENDERER (and warns about the debug extension),
 * Chrome and Safari only through the debug extension.
 */
function gpuName(gl: WebGLRenderingContext) {
  const name = String(gl.getParameter(gl.RENDERER) ?? '');
  if (name && !/^webkit webgl$/i.test(name)) return name;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? '') : '';
}

/**
 * What a time of gpuPace means (ms). An M3 Max takes 0.4; going by what each can do, an iPhone 16 Pro or 17
 * should take about 2, a 13 or 14 about 3, a 12 about 5, an XR 8. A GPU that has been asleep starts slowly, so
 * the lines are drawn generously: a phone given too much is seen to be slow at once, and given less
 * (ExperienceCanvas); one given too little would never get more.
 */
export const PACE = {
  /** As quick as this, a phone draws two and a half pixels to one. */
  quick: 3,
  /** As quick as this, two. */
  fair: 8,
  /** Slower than this, it isn't given the lens and the shadows at all. */
  slow: 16,
};

/**
 * How long the GPU takes to go once over a small square with a shader about as heavy as the world's own: the
 * least of a few goes (the first of them wakes it up), all of them within a tenth of a second.
 */
function gpuPace(gl: WebGL2RenderingContext): number | null {
  if (!('createVertexArray' in gl)) return null;
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform float uSeed;
out vec4 color;
void main() {
  vec3 p = vec3(gl_FragCoord.xy * 0.013, uSeed), n = vec3(0.0);
  for (int i = 0; i < 96; i++) {
    p = p.yzx * 1.03 + sin(p * 1.7 + float(i) * 0.11);
    vec3 h = normalize(p + vec3(0.3, 0.5, 0.7));
    n += pow(max(dot(h, normalize(p.zxy)), 0.0), 8.0) * h / (1.0 + dot(p, p));
  }
  color = vec4(n * 0.01, 1.0);
}`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const SIDE = 512;
  const target = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, target);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, SIDE, SIDE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, target);
  gl.viewport(0, 0, SIDE, SIDE);
  gl.useProgram(program);
  // (Each laid over the last: a phone's GPU doesn't draw what will be covered.)
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const seed = gl.getUniformLocation(program, 'uSeed');
  const pixel = new Uint8Array(4);
  /** Draws it so many times, and waits until it is there (a pixel read back). */
  const go = (times: number, from: number) => {
    const t0 = performance.now();
    for (let k = 0; k < times; k++) {
      gl.uniform1f(seed, from + k);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - t0;
  };
  const began = performance.now();
  go(1, 0);
  let least = Infinity;
  for (let k = 0; k < 5; k++) {
    // (Safari's clock goes by whole milliseconds: enough at a time that one more or less doesn't matter.)
    const times = least === Infinity ? 1 : Math.max(1, Math.min(40, Math.round(12 / least)));
    least = Math.min(least, Math.max(0.05, go(times, 1 + k * 16) / times));
    if (performance.now() - began > 60) break;
  }
  return least;
}

/**
 * The most a GPU is started at: a software renderer draws on the CPU (low); an older integrated chip
 * (Intel HD / UHD Graphics — not Iris Xe or Arc) can't hold the high tier's frame (medium). Anything
 * else — and anything unknown — keeps the tier the device earns; the frame's own pace (ExperienceCanvas)
 * does the rest.
 */
export function gpuCap(name: string): QualityTier | null {
  if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(name)) return 'low';
  if (/intel/i.test(name) && /\bu?hd graphics\b/i.test(name) && !/iris|arc/i.test(name)) return 'medium';
  return null;
}

export function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ok = !!gl;
    (gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
