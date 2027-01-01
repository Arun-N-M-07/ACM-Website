'use client';
/**
 * The portal's prompt and hit target.
 *
 * The target is a real <button> laid exactly over the ring's projected disc
 * (so the whole portal is the thing you press), with the prompt beneath it:
 * touch and hold (beside it, on a phone lying on its side: there is no room under it there). It accepts
 * mouse, touch and pen through pointer events (with
 * pointer capture, so a pointer that drifts off the ring doesn't cancel; a
 * finger that sets off on a swipe scrolls instead, and lets go), and the
 * keyboard: hold Space or Enter.
 *
 * Nothing here animates through React: the prompt's stages are written to
 * the DOM from the per-frame channel.
 */
import { useEffect, useRef } from 'react';
import { anchorAt, onProjected } from '@/systems/anchors/anchors';
import { teamsFrame, useTeams } from '../state';
import { SIDEWAYS, SMALL } from './small';

export function PortalHold() {
  const state = useTeams((s) => s.state);
  const visible = state === 'portalIdle' || state === 'portalHolding';
  const btn = useRef<HTMLButtonElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  // Follow the ring on screen; stage the prompt from the hold.
  useEffect(() => {
    if (!visible) return;
    // (The screen, and the prompt's own size on it, read when they change and not on every frame.)
    const on = { small: false, aside: false, w: 0, h: 0 };
    let ring = '';
    const look = () => {
      on.small = window.matchMedia(SMALL).matches;
      on.aside = window.matchMedia(SIDEWAYS).matches;
      const l = label.current;
      if (!l) return;
      if (on.small) l.style.left = l.style.letterSpacing = '';
      on.w = l.offsetWidth;
      on.h = l.offsetHeight;
    };
    look();
    window.addEventListener('resize', look);
    const off = onProjected(() => {
      const c = anchorAt('portal');
      const top = anchorAt('portalTop');
      const base = anchorAt('portalBase');
      const b = btn.current;
      const l = label.current;
      if (!c || !top || !b || !l) return;
      const r = Math.max(60, Math.hypot(top.x - c.x, top.y - c.y));
      b.style.transform = `translate3d(${(c.x - r).toFixed(1)}px, ${(c.y - r).toFixed(1)}px, 0)`;
      const across = `${(2 * r).toFixed(1)}px`;
      if (across !== ring) b.style.width = b.style.height = ring = across;
      const ly = Math.min(window.innerHeight - 96, base?.visible ? base.y : c.y + r + 24);
      const h = teamsFrame.hold;
      if (on.small) {
        // On whole pixels of the screen, and in one setting: type that lies between two pixels, or is set again
        // on every frame of the hold, is soft on a phone (and the setting takes the frame's time).
        const px = (v: number) => Math.round(v * window.devicePixelRatio) / window.devicePixelRatio;
        const x = on.aside ? Math.min(c.x + r + 26, window.innerWidth - on.w - 16) : c.x - on.w / 2;
        l.style.transform = `translate3d(${px(x)}px, ${px(on.aside ? c.y - on.h / 2 : ly)}px, 0)`;
      } else {
        l.style.transform = `translate3d(-50%, ${ly.toFixed(1)}px, 0)`;
        l.style.left = `${c.x.toFixed(1)}px`;
        l.style.letterSpacing = `${(h * 0.09 - 0.012).toFixed(3)}em`;
      }
      l.dataset.stage = h <= 0.001 ? (teamsFrame.pressure > 0.2 ? 'nudge' : 'idle') : h < 0.85 ? 'holding' : 'going';
      l.style.opacity = String(Math.max(0, 1 - Math.max(0, h - 0.7) / 0.25));
      if (bar.current) bar.current.style.transform = `scaleX(${h.toFixed(3)})`;
    });
    return () => {
      off();
      window.removeEventListener('resize', look);
    };
  }, [visible]);

  // Never leave a hold stuck on.
  useEffect(() => {
    if (!visible) teamsFrame.holding = false;
    const release = () => {
      teamsFrame.holding = false;
    };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="portal-hold" data-ui>
      <button
        ref={btn}
        className="portal-target"
        aria-label="Touch and hold to enter the Crew"
        aria-describedby="portal-hold-hint"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          teamsFrame.holding = true;
        }}
        onPointerUp={() => {
          teamsFrame.holding = false;
        }}
        onPointerCancel={() => {
          teamsFrame.holding = false;
        }}
        onLostPointerCapture={() => {
          teamsFrame.holding = false;
        }}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            teamsFrame.holding = true;
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') teamsFrame.holding = false;
        }}
        onBlur={() => {
          teamsFrame.holding = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="sr-only" id="portal-hold-hint">
          Press and hold Space or Enter, or touch and hold, for two seconds.
        </span>
      </button>
      <div ref={label} className="portal-label glass" aria-hidden="true" data-stage="idle">
        <span className="portal-label-main">Touch and hold</span>
        <span className="portal-label-bar">
          <span ref={bar} />
        </span>
        <span className="portal-label-sub">
          <span className="only-keys">
            or press <kbd>Space</kbd>{' '}
          </span>
          to enter the Crew
        </span>
      </div>
    </div>
  );
}
