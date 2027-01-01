'use client';
import { useCallback, useSyncExternalStore } from 'react';

/** Whether a media query holds, for what is laid out differently rather than only styled so. (On the server, no.) */
export function useMedia(query: string) {
  const watch = useCallback(
    (changed: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', changed);
      return () => mq.removeEventListener('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(watch, () => window.matchMedia(query).matches, () => false);
}
