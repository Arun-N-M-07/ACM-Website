'use client';
/**
 * Screen-space effects: canvas blur (CSS filter), vignette and
 * fades for cuts, plus a fine film grain. Values come from the camera system
 * (systems/camera/effects) and are applied once per rendered frame.
 *
 * Last, over everything, what lies between the journey and the chapter's pages (passage): from its end a stationary granular dissolve (components/mosaic), and from
 * anywhere else the dark those pages have (fx.dusk).
 */
import { useRef } from 'react';
import { Mosaic } from '@/components/mosaic/Mosaic';
import { useExperience } from '@/store/experience';
import { fx } from '@/systems/camera/effects';
import { useProgressFrame } from './useProgressFrame';

export function ScreenFx() {
  const vignette = useRef<HTMLDivElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const dusk = useRef<HTMLDivElement>(null);
  const last = useRef({ blur: -1, dusk: 0, vignette: '', fade: '', flash: '', under: false });
  const grain = useRef<HTMLDivElement>(null);
  const canvasEl = useRef<HTMLCanvasElement | null>(null);
  const covered = useExperience((s) => s.menuOpen || s.textVersionOpen);

  useProgressFrame(() => {
    // (Found once, and again only if the canvas is replaced; styles are written only when they change —
    // an unchanged write still costs the page a style pass every frame.)
    if (!canvasEl.current?.isConnected) canvasEl.current = document.querySelector<HTMLCanvasElement>('.experience-canvas canvas');
    const canvas = canvasEl.current;
    const was = last.current;
    const blur = Math.round(fx.blur * 10) / 10;
    if (canvas && blur !== was.blur) {
      canvas.style.filter = blur > 0.05 ? `blur(${blur}px)` : '';
      was.blur = blur;
    }
    const vig = String(0.55 + fx.vignette * 0.45);
    if (vignette.current && vig !== was.vignette) {
      vignette.current.style.opacity = vig;
      was.vignette = vig;
    }
    const fd = String(fx.fade);
    if (fade.current && fd !== was.fade) {
      fade.current.style.opacity = fd;
      was.fade = fd;
    }
    const fl = String(Math.round(fx.flash * 100) / 100);
    if (flash.current && fl !== was.flash) {
      flash.current.style.opacity = fl;
      was.flash = fl;
    }
    // (The grain is a sheet the size of the screen, blended over the world: it stands still while something covers both.)
    if (grain.current && fx.under !== was.under) {
      grain.current.style.animationPlayState = fx.under ? 'paused' : '';
      was.under = fx.under;
    }
    if (dusk.current && fx.dusk !== was.dusk) {
      dusk.current.style.opacity = String(fx.dusk);
      dusk.current.style.visibility = fx.dusk > 0 ? 'visible' : 'hidden';
      was.dusk = fx.dusk;
    }
  });

  return (
    <>
      <div className="fx-vignette" ref={vignette} aria-hidden="true" />
      <div className="fx-grain" ref={grain} data-still={covered || undefined} aria-hidden="true" />
      <div className="fx-fade" ref={fade} aria-hidden="true" />
      <div className="fx-flash" ref={flash} aria-hidden="true" />
      <div className="fx-dusk" ref={dusk} aria-hidden="true" />
      <div className="fx-mosaic">
        <Mosaic />
      </div>
      {/* Only visible if the next document takes longer to arrive. */}
      <p className="fx-late" aria-hidden="true">
        Opening<span> the pages</span>…
      </p>
    </>
  );
}
