'use client';
/**
 * The story's artefacts. Every sheet is drawn and uploaded to the GPU while
 * the world loads (behind the threshold), so none of them is made, uploaded
 * or compiled while the visitor scrolls. The four are more than a second's
 * drawing: they are drawn a few milliseconds at a time, and the rest of the
 * world's preparations wait for them (experience/backstage).
 */
import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Texture } from 'three';
import { QUALITY } from '@/config/quality';
import { building, unhurried } from '@/experience/backstage';
import { useExperience } from '@/store/experience';
import { disposeDeep } from '@/systems/performance/useDisposable';
import { noiseTexture } from '../world/noise';
import { FRAGMENTS } from './fragments';
import { Parchment } from './Parchment';
import { drawParchment, type ParchmentArt } from './parchmentTexture';

export function Story() {
  const quality = useExperience((s) => s.quality);
  const scale = QUALITY[quality].textureScale;
  const small = QUALITY[quality].lens === 'single';
  const [art, setArt] = useState<{ noise: Texture; sheets: ParchmentArt[] } | null>(null);
  const placed = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    let alive = true;
    const made: { noise: Texture; sheets: ParchmentArt[] } = { noise: noiseTexture(quality === 'low' ? 128 : 256), sheets: [] };
    placed.current = building();
    void (async () => {
      // (On a phone a sheet is at most 1100 of its pixels wide, whatever the tier.)
      const px = 1080 * (small ? 0.62 : Math.max(0.6, scale));
      const ash = quality === 'high' ? 1700 : quality === 'low' ? 520 : 1100;
      for (const f of FRAGMENTS) {
        const sheet = await unhurried(drawParchment(f, px, ash, small ? 5 : 1));
        if (!alive) return disposeDeep(sheet);
        made.sheets.push(sheet);
      }
      setArt(made);
    })();
    return () => {
      alive = false;
      placed.current();
      setArt(null);
      disposeDeep(made);
    };
  }, [quality, scale, small]);

  // Upload now (a 2k sheet with its mipmaps is a visible hitch if it waits for its first frame).
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (!art) return;
    let next = 0;
    const sheets = [...art.sheets.map((s) => s.texture), art.noise];
    const id = window.setInterval(() => {
      const texture = sheets[next++];
      if (texture) return gl.initTexture(texture);
      window.clearInterval(id);
      placed.current();
    }, 0);
    return () => window.clearInterval(id);
  }, [gl, art]);

  if (!art) return null;
  return (
    <group name="intro-story">
      {FRAGMENTS.map((f, i) => (
        <Parchment key={f.id} fragment={f} art={art.sheets[i]} noise={art.noise} />
      ))}
    </group>
  );
}
