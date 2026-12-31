/**
 * Device quality tiers. Chosen once at start-up (see systems/performance/quality)
 * and lowered at runtime if the frame rate can't keep up.
 *
 *   high     a laptop or a desktop
 *   medium   one that is weaker, or a tablet
 *   phone    a phone of the last few years: the same world, light and glow as `high`, drawn the way a
 *            phone's GPU likes it (one pass for the lens instead of four, far trees with fewer sides,
 *            no lettering finer than the screen can show)
 *   low      an older or a slow phone, and a browser that draws on the CPU: without the glow and the
 *            shadows; still lit, and still with something for metal and stone to reflect
 */
export type QualityTier = 'high' | 'medium' | 'phone' | 'low';

export interface QualitySettings {
  dpr: [number, number];
  /** The canvas smooths the edges of what is drawn straight to it. (Through the single lens nothing is: lensSamples.) */
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  /** Campus trees (instanced), and whether those far from the camera's path are drawn with fewer sides. */
  trees: number;
  farTrees: boolean;
  /** Canvas texture scale (signage, posters, brick). */
  textureScale: number;
  /** Max dynamic point lights that follow the camera underground. */
  pointLights: number;
  /** The size of the room that is reflected (px a face); 0: nothing to reflect. */
  environmentMap: number;
  /**
   * How the film and the Crew's world are put on the screen: through three's own passes, each a whole frame
   * (intro/post, teams/post), or the same in as few as can be, the Events with them (experience/phoneLens: `single`).
   */
  lens: 'full' | 'single';
  /** Of that single lens: its glow, and how many samples smooth the edges of its picture. */
  glow: boolean;
  lensSamples: number;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: {
    dpr: [1, 2],
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    trees: 3400,
    farTrees: false,
    textureScale: 1,
    pointLights: 4,
    environmentMap: 256,
    lens: 'full',
    glow: true,
    lensSamples: 0,
  },
  medium: {
    dpr: [1, 1.5],
    antialias: true,
    shadows: false,
    shadowMapSize: 1024,
    trees: 1900,
    farTrees: false,
    textureScale: 0.75,
    pointLights: 3,
    environmentMap: 256,
    lens: 'full',
    glow: true,
    lensSamples: 0,
  },
  phone: {
    // (Of a phone's three pixels to one: how many of them is measured, systems/performance/quality. Under
    // about one and a quarter the picture is plainly blurred: everything else is given up before that.)
    dpr: [1.25, 2.5],
    antialias: false,
    shadows: true,
    shadowMapSize: 1024,
    trees: 3400,
    farTrees: true,
    textureScale: 1,
    pointLights: 3,
    environmentMap: 128,
    lens: 'single',
    glow: true,
    lensSamples: 2,
  },
  low: {
    // (The floor is a phone's too. A browser that draws on the CPU may go below it: ExperienceCanvas.)
    dpr: [1.25, 1.5],
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    trees: 1200,
    farTrees: true,
    textureScale: 0.75,
    pointLights: 2,
    environmentMap: 64,
    lens: 'single',
    glow: false,
    lensSamples: 0,
  },
};
