'use client';
/**
 * The journey, behind the intro: built while the film plays and kept there, undrawn, until the red pill is taken —
 * which opens onto it, with no other page and no loader in between. (How it is built without the film missing a
 * beat: experience/backstage.)
 *
 * It and the intro (start.ts) speak through the .offer element:
 *
 *   data-world   building, then ready; or none, if this browser can't show it (the pill then leads to /journey)
 *   'world'      an event, to the intro: that has changed
 *   'enter'      from it: the red pill was pressed. Inside the click, so the score can start
 *   'entered'    from it: the picture has gone dark, and the world may show. Cancelled, to say that it does
 *
 * Inside, the page is /journey in all but how it was reached: the address says so, and Back returns to the hand.
 */
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArchiveLayerControls } from '@/components/archive/ArchiveLayerControls';
import { enterJourney, startScore } from '@/components/experience/entry';
import { Experience } from '@/components/experience/Experience';
import { MUSIC } from '@/config/music';
import { isAvailable } from '@/content/media';
import { backstage } from '@/experience/backstage';
import { useExperience } from '@/store/experience';
import { music } from '@/systems/audio/music';

/** The chapter as a page, over the journey: fetched and set out when somebody asks to read it. */
const ArchiveDocument = dynamic(() => import('@/components/archive/ArchiveDocument').then((m) => m.ArchiveDocument), { ssr: false });

const PATH = '/journey';
/** How long the intro's first strikes and its handwriting take (start.ts, art.ts), in ms. */
const DRAWING = 3200;

export default function World() {
  const webgl = useExperience((s) => s.webgl);
  const built = useExperience((s) => s.phase === 'ready');
  const [inside, setInside] = useState(() => {
    // (Before the canvas mounts: nothing is drawn for nobody to see.)
    backstage.covered = true;
    return false;
  });

  const reading = useExperience((s) => s.textVersionOpen || s.webgl === 'failed');
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (reading) setRead(true);
  }, [reading]);

  const world = webgl === 'unsupported' || webgl === 'failed' ? 'none' : built && webgl === 'ok' ? 'ready' : 'building';
  useEffect(() => {
    const offer = document.querySelector<HTMLElement>('.offer');
    if (!offer || inside) return;
    offer.dataset.world = world;
    offer.dispatchEvent(new Event('world'));
  }, [world, inside]);

  // Ready, with nothing left to prepare, it sleeps until it is wanted: someone may look at the pills for a while.
  useEffect(() => {
    if (world !== 'ready' || inside) return;
    const id = window.setInterval(() => {
      const taken = document.querySelector('.offer')?.hasAttribute('data-taken');
      if (!backstage.complete || backstage.hush || taken) return;
      useExperience.getState().set({ asleep: true });
      window.clearInterval(id);
    }, 400);
    return () => window.clearInterval(id);
  }, [world, inside]);

  // While they are being drawn, nothing that can wait is begun behind them.
  useEffect(() => {
    const offer = document.querySelector<HTMLElement>('.offer');
    if (!offer) return;
    let over = 0;
    const listen = () => {
      window.clearTimeout(over);
      backstage.hush = offer.dataset.state === 'choice';
      if (backstage.hush) over = window.setTimeout(() => (backstage.hush = false), DRAWING);
    };
    const changes = new MutationObserver(listen);
    changes.observe(offer, { attributes: true, attributeFilter: ['data-state'] });
    listen();
    return () => {
      changes.disconnect();
      window.clearTimeout(over);
      backstage.hush = false;
    };
  }, []);

  useEffect(() => {
    const offer = document.querySelector<HTMLElement>('.offer');
    if (!offer) return;
    // The score starts with the press. If it can't be heard a moment later (the press came before this was here to
    // hear it, and the browser wants sound to start in a click; the file is slow), the next touch or key starts it.
    const gestures = ['touchend', 'click', 'keydown'] as const;
    const again = () => {
      gestures.forEach((g) => window.removeEventListener(g, again, true));
      if (music.wantsSound && !music.running) startScore();
    };
    let heard = 0;
    let begin = 0;
    const press = () => {
      useExperience.getState().set({ asleep: false });
      if (!isAvailable(MUSIC.src)) return;
      // (A moment after it, so that the screen answers first: setting up the sound holds the page a tenth of a second on
      // a phone. It is still the press's to start: browsers allow a second.)
      begin = window.setTimeout(startScore, 40);
      heard = window.setTimeout(() => {
        if (!music.running) gestures.forEach((g) => window.addEventListener(g, again, true));
      }, 2500);
    };
    if (offer.dataset.state === 'holding') press();
    // Back at the front door's address: that page again, at its choice (start.ts). The world goes with this one.
    const back = () => {
      if (window.location.pathname === PATH) return;
      try {
        sessionStorage.setItem('acm-ceg-intro-back', '1');
      } catch {
        // (Storage is off: the film plays again.)
      }
      window.location.reload();
    };
    const show = (e: Event) => {
      // (At once: the focus is about to go to the stage, which nothing may reach while this is inert.)
      flushSync(() => setInside(true));
      backstage.covered = false;
      enterJourney();
      window.history.pushState(null, '', PATH);
      document.title = 'The 3D journey · ACM-CEG';
      window.addEventListener('popstate', back);
      e.preventDefault();
    };
    offer.addEventListener('enter', press);
    offer.addEventListener('entered', show);
    return () => {
      window.clearTimeout(heard);
      window.clearTimeout(begin);
      gestures.forEach((g) => window.removeEventListener(g, again, true));
      offer.removeEventListener('enter', press);
      offer.removeEventListener('entered', show);
      window.removeEventListener('popstate', back);
    };
  }, []);

  return (
    <div className="offer-behind" inert={!inside}>
      {inside && (
        <a className="skip-link" href="#archive">
          Skip the 3D journey — read ACM-CEG as a page
        </a>
      )}
      <main id="journey">
        <Experience threshold={false} />
      </main>
      {/* The text version, as on /journey (app/journey/page.tsx). */}
      {inside && (
        <div id="archive" className="archive-layer" data-lenis-prevent inert>
          <ArchiveLayerControls />
          {read && <ArchiveDocument headingLevel={2} />}
        </div>
      )}
    </div>
  );
}
