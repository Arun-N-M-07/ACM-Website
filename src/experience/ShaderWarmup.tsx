'use client';
/**
 * Compile every material variant the journey uses while the loader is still
 * up, against the real light rig, so shaders never compile mid-scroll (which
 * would show as a hitch when the descent reaches the facility or the door
 * opens onto the team). This puts the variants the world will only take on
 * later into the scene, beside the world itself; how it is all compiled,
 * uploaded and drawn for the first time is experience/backstage's.
 */
import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  type Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';
import { useKit } from '@/scenes/underground/kit';
import { prepare } from './backstage';

export function ShaderWarmup({ onStep, onDone }: { onStep: (k: number) => void; onDone: () => void }) {
  const kit = useKit();
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const group = useRef<Group>(null);

  const extras = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 4;
    const tex = new CanvasTexture(canvas);
    const white = new Color('#ffffff');
    return {
      tex,
      mats: [
        new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: white, roughness: 0.85 }),
        new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: white, roughness: 0.85, transparent: true }),
        new MeshBasicMaterial({ map: tex }),
        new MeshBasicMaterial({ map: tex, transparent: true }),
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
        new MeshBasicMaterial({ vertexColors: true }),
        new MeshStandardMaterial({ color: '#888', emissive: white, emissiveIntensity: 0.5 }),
        new MeshStandardMaterial({ map: tex, roughness: 0.9 }),
      ] as Material[],
      line: new LineBasicMaterial({ color: '#fff' }),
      geo: new BoxGeometry(0.01, 0.01, 0.01),
    };
  }, []);

  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    const kitMaterials = Object.values(kit as Record<string, unknown>).filter((m): m is Material => (m as Material | null)?.isMaterial === true);
    const all = [...kitMaterials, ...extras.mats];
    all.forEach((m) => {
      const mesh = new Mesh(extras.geo, m);
      mesh.frustumCulled = false;
      g.add(mesh);
    });
    const inst = new InstancedMesh(extras.geo, extras.mats[6], 1);
    inst.frustumCulled = false;
    g.add(inst, new LineSegments(extras.geo, extras.line));
  }, [kit, extras]);

  useEffect(() => {
    let alive = true;
    // (Warm-up is an optimisation; never block entry on it.)
    const id = requestAnimationFrame(() => {
      void prepare(gl, scene, camera, onStep, () => alive)
        .catch(() => undefined)
        .then(() => alive && onDone());
    });
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [gl, scene, camera, onStep, onDone]);

  // (The variant materials are kept, not disposed, when this unmounts: disposing the last material
  // that uses a program deletes the program — and these exist to hold the variants that the journey's
  // own materials only take on later, when a room streams in or a panel first draws. They are a
  // handful of tiny materials, freed with the canvas.)

  return <group ref={group} position={[0, -1000, 0]} />;
}
