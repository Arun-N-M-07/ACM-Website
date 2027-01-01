/**
 * Test hooks for the visual/interaction QA harness (exposed as
 * window.__acm.teams in dev builds or with ?debug).
 */
import { lenses } from '@/experience/lens';
import { experience } from '@/store/experience';
import { jumpToProgress } from '@/systems/scroll/ScrollTimeline';
import { closeDomain, hopTo, resetFocus, selectDomain } from './focus';
import { carouselAt, progressForCarousel, progressForDomain } from './layout';
import { teams, teamsFrame } from './state';
import { enterTeams, exitTeams, placeInside } from './travel';
import { cameraSnapshot, cardPick, cardScreenPoint, qa } from './controller';
import { beadsQa } from './beads/qa';
import { activeImpulses, dustQa } from './dust';
import { iceGlass } from './ice/glass';
import { iceSound } from './ice/sound';

export const teamsDebug = {
  /** Snapshot of the Teams state (for assertions). */
  snapshot() {
    const f = teamsFrame;
    const s = teams();
    return {
      state: s.state,
      phase: experience().phase,
      inside: f.inside,
      armed: f.armed,
      holding: f.holding,
      hold: +f.hold.toFixed(4),
      travelT: +f.travel.t.toFixed(4),
      arrival: +f.arrival.toFixed(4),
      c: +f.c.toFixed(4),
      cVel: +f.cVel.toFixed(4),
      cV: +f.cV.toFixed(4),
      cardVel: +f.cardVel.toFixed(4),
      spineVel: +f.spineVel.toFixed(4),
      focus: +f.focus.toFixed(4),
      focusK: +f.focusK.toFixed(4),
      current: s.current,
      selected: s.selected,
      hover: f.hover,
      pull: Math.round(f.pull),
      pressure: +f.pressure.toFixed(3),
      cardRect: { ...f.cardRect },
      picks: cardPick.map((p) => p.live),
    };
  },
  /** Go through the portal now (as if the hold completed). */
  enter: () => enterTeams({ reduced: experience().reducedMotion }),
  exit: () => exitTeams({ reduced: experience().reducedMotion }),
  /** Put the camera inside the world at orbit coordinate c (no travel). */
  at(c: number) {
    resetFocus();
    const p = placeInside(progressForCarousel(c));
    jumpToProgress(p);
    return carouselAt(p);
  },
  domain(i: number) {
    resetFocus();
    const p = placeInside(progressForDomain(i));
    jumpToProgress(p);
  },
  cardScreen: (i: number) => cardScreenPoint(i),
  /** Hold the camera still (no parallax, no breathing) so a pointer's effect on the dust can be isolated. */
  still: (on = true) => void (qa.still = on),
  /** The dust's live forces, and (QA) a gain on its response. */
  dust: () => activeImpulses(),
  dustGain: (k = 1) => void (dustQa.gain = k),
  /** The people's cards as their beads' canvas has them, although they are whole (to be held against the page's own). */
  beads: (show = true) => void (beadsQa.show = show),
  /** Whether those of the open domain are had ready. */
  beadsReady: () => beadsQa.ready,
  /** What a frame costs the graphics chip as the world is now (ms): the same one drawn `n` times over, and waited for. */
  frameCost(n = 40) {
    const gl = document.querySelector<HTMLCanvasElement>('.experience-canvas canvas')?.getContext('webgl2');
    if (!gl || !lenses.teams) return null;
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    lenses.teams.render(0);
    wait();
    const from = performance.now();
    for (let i = 0; i < n; i++) lenses.teams.render(0);
    wait();
    return +((performance.now() - from) / n).toFixed(3);
  },
  /** How long each frame of them takes, waited for, from here on (ms); and what has been put down since. */
  beadTimes: () => {
    const was = beadsQa.times ?? [];
    beadsQa.times = [];
    return was;
  },
  /**
   * The ice of the glass cards: how loud it is, and of each card (null: not touched yet, or none) whether anything of it is awake, how bright its
   * brightest knot is and how much of its frost is gone where most is (0..1).
   */
  ice: () => ({
    level: +iceSound.level.toFixed(4),
    cards: iceGlass.map((g) => {
      const bytes = (g?.tIce.value?.image as { data: Uint8Array } | undefined)?.data;
      if (!g || !bytes) return null;
      let [light, bare] = [0, 0];
      for (let i = 0; i < bytes.length; i += 4) {
        light = Math.max(light, bytes[i + 1], bytes[i + 2]);
        bare = Math.max(bare, bytes[i + 3]);
      }
      return { awake: g.uIce.value > 0, light: +(light / 255).toFixed(3), bare: +(bare / 255).toFixed(3) };
    }),
  }),
  /** The camera as last placed (for motion traces). */
  camera: () => cameraSnapshot(),
  select: (i: number) => selectDomain(i),
  /** Hold the entry into card i at a given focus (0..1) — for inspecting the path frame by frame. */
  pose(i: number, focus: number) {
    resetFocus();
    teamsFrame.focusK = i;
    teamsFrame.commit = 1;
    teamsFrame.focus = focus;
    teams().set({ state: focus > 0.999 ? 'domainDetail' : 'cardFocused', selected: i, focusDir: 'in' });
    teamsFrame.commit = 1;
  },
  hop: (i: number) => hopTo(i),
  close: () => closeDomain(),
};
