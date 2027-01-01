'use client';
/** A model from a file (GLB), for ModelSlot — which fetches this, and the loaders it needs, only where there is such a file. */
import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import type { Mesh, Object3D } from 'three';
import { MODEL_SLOTS, type ModelSlotId } from '@/config/assets';

export default function LoadedModel({ id }: { id: ModelSlotId }) {
  const def = MODEL_SLOTS[id];
  const { scene } = useGLTF(def.path);
  const object = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o: Object3D) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = !!def.castShadow;
        m.receiveShadow = true;
      }
    });
    return clone;
  }, [scene, def.castShadow]);
  return <primitive object={object} position={def.position ?? [0, 0, 0]} rotation={def.rotation ?? [0, 0, 0]} scale={def.scale ?? 1} />;
}
