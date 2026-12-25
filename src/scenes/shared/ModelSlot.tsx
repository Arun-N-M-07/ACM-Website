'use client';
/**
 * Renders the GLB for a model slot when it exists, otherwise the procedural
 * stand-in. Loading is lazy (only when the slot mounts, and the loaders
 * themselves only where there is a file to load) and failures fall back
 * silently, so a missing or broken model never breaks the journey.
 */
import { lazy, Suspense, type ReactNode } from 'react';
import { MODEL_SLOTS, type ModelSlotId } from '@/config/assets';
import { isAvailable } from '@/content/media';
import { SafeBoundary } from './SafeBoundary';

const LoadedModel = lazy(() => import('./LoadedModel'));

export function ModelSlot({ id, children }: { id: ModelSlotId; children: ReactNode }) {
  if (!isAvailable(MODEL_SLOTS[id].path)) return <>{children}</>;
  return (
    <SafeBoundary name={`model:${id}`} fallback={children}>
      <Suspense fallback={children}>
        <LoadedModel id={id} />
      </Suspense>
    </SafeBoundary>
  );
}
