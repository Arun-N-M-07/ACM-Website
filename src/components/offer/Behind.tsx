'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { SafeBoundary } from '@/scenes/shared/SafeBoundary';

const World = dynamic(() => import('./World'), { ssr: false });

/** The film comes first on the line: it is all here, or playing well clear of its end; or there is none to wait for. */
function filmIsSafe(offer: HTMLElement) {
  if (offer.dataset.state !== 'film') return offer.dataset.state !== 'wait';
  const film = offer.querySelector('video');
  if (!film || !film.duration || film.currentTime < 0.1) return false;
  const here = film.buffered.length ? film.buffered.end(film.buffered.length - 1) : 0;
  return here >= film.duration - 0.25 || (film.readyState === 4 && film.currentTime > 1);
}

/** Its code never came (the connection dropped, a new version of the site went up), or it broke: the intro goes on without it. */
function without() {
  const offer = document.querySelector<HTMLElement>('.offer');
  if (!offer) return;
  // (Someone was in it: the address is /journey, and that page starts afresh.)
  if (offer.dataset.state === 'gone') return window.location.reload();
  offer.dataset.world = 'none';
  offer.dispatchEvent(new Event('world'));
}

/**
 * What the walk is for: while it plays, the journey is loaded and built behind it (World.tsx). Where that would be
 * too much to ask (start.ts), the red pill leads to /journey and its own loader instead.
 */
export function Behind() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      const offer = document.querySelector<HTMLElement>('.offer');
      if (!offer || offer.dataset.world === 'none') return window.clearInterval(id);
      if (!filmIsSafe(offer)) return;
      window.clearInterval(id);
      setOn(true);
    }, 100);
    return () => window.clearInterval(id);
  }, []);
  if (!on) return null;
  return (
    <SafeBoundary name="journey" fallback={null} onError={without}>
      <World />
    </SafeBoundary>
  );
}
