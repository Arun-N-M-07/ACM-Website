'use client';
/**
 * Fog, background and environment lighting that blend continuously from the
 * dusk campus to the underground facility as the camera goes below ground.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { Color, FogExp2, PMREMGenerator, type Texture } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PALETTE } from '@/config/palette';
import { QUALITY } from '@/config/quality';
import { building, linkedFor } from '@/experience/backstage';
import { lerp, smoothstep } from '@/systems/camera/pose';
import { useExperience } from '@/store/experience';
import { teamsFrame } from '@/teams/state';
import { look } from '@/intro/look';
import { world } from './blend';

const portalHaze = new Color('#1b2233');

const campusFog = new Color('#b98a6c');
const undergroundFog = new Color(PALETTE.undergroundFog);
const campusBg = new Color(PALETTE.skyHorizon);
const undergroundBg = new Color(PALETTE.underground);
/** The Teams world: near-black, a breath of blue-violet. */
const teamsFog = new Color('#07080d');
const teamsBg = new Color('#040508');

export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const quality = useExperience((s) => s.quality);
  const fog = useMemo(() => new FogExp2(campusFog.getHex(), 0.0021), []);
  const bg = useMemo(() => campusBg.clone(), []);

  useEffect(() => {
    scene.fog = fog;
    scene.background = bg;
    return () => {
      scene.fog = null;
      scene.background = null;
    };
  }, [scene, fog, bg]);

  // A cheap procedural environment map for believable steel / glass / floor reflections. (The room it is
  // taken from is drawn once its programs are linked: waiting for them there and then froze a first visit for
  // a third of a second. Every other material's program depends on whether there is one, so they wait for it.)
  useLayoutEffect(() => {
    const size = QUALITY[quality].environmentMap;
    if (!size) return;
    let alive = true;
    let env: Texture | null = null;
    const made = building('first');
    const room = new RoomEnvironment();
    const pmrem = new PMREMGenerator(gl);
    void linkedFor(gl, room).then(() => {
      if (alive) scene.environment = env = pmrem.fromScene(room, 0.04, 0.1, 100, { size }).texture;
      room.dispose();
      pmrem.dispose();
      made();
    });
    return () => {
      alive = false;
      made();
      scene.environment = null;
      env?.dispose();
    };
  }, [gl, scene, quality]);

  useFrame(({ camera, clock }) => {
    world.time = clock.elapsedTime;
    const u = smoothstep(3, -16, camera.position.y);
    world.underground = u;
    fog.color.copy(campusFog).lerp(undergroundFog, u);
    fog.density = lerp(0.0021, 0.028, u);
    bg.copy(campusBg).lerp(undergroundBg, u);
    scene.environmentIntensity = lerp(0.35, 0.45, u);
    // Holding the portal thickens the air and cools it towards the ring's light.
    const h = teamsFrame.hold;
    if (h > 0 && world.teams < 0.5) {
      fog.density += 0.02 * smoothstep(0.5, 1, h);
      fog.color.lerp(portalHaze, 0.5 * smoothstep(0.5, 1, h));
    }
    // The opening film sets its own air above ground (its colour script,
    // src/intro/look.ts); below ground the facility's air takes over.
    const k = world.intro * (1 - u);
    if (k > 0) {
      fog.color.lerp(look.fogColor, k);
      fog.density = lerp(fog.density, look.fogDensity, k);
      bg.lerp(look.fogColor, k);
      scene.environmentIntensity = lerp(scene.environmentIntensity, 0.12 + 0.3 * Math.min(1, look.sky.intensity), k);
    }
    // The Teams world has its own air (its materials carry their own reflections).
    if (world.teams > 0) {
      fog.color.lerp(teamsFog, world.teams);
      fog.density = lerp(fog.density, 0.016, world.teams);
      bg.lerp(teamsBg, world.teams);
      scene.environmentIntensity = lerp(scene.environmentIntensity, 0.15, world.teams);
    }
  });

  return null;
}
