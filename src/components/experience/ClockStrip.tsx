'use client';
/**
 * Behind a phone's clock. That strip is the browser's own, and no page can draw there; but the browser paints it all of one
 * colour, and takes the colour from the page: from a bar along its top edge (iPhones from iOS 26, whatever the browser), or
 * from its theme-color (before that, and Android). Left alone it was black, over the bluest sky.
 *
 * So it is given the picture's own, as it is along its top at each moment (experience/topRow), and under it the picture comes
 * out of that same colour, softly (journey.css, .clock-sky): the picture seems to go on up behind the clock. An iPhone looks
 * for the colour again only when it finds another bar there than the last time: there are two, and they take turns.
 *
 * The front door does the same for its film (components/offer/start.ts).
 */
import { useEffect, useRef } from 'react';
import { backstage } from '@/experience/backstage';
import { topRow } from '@/experience/topRow';
import { eventsFrame } from '@/scenes/events/state';
import { experience } from '@/store/experience';
import { fx } from '@/systems/camera/effects';
import { smooth, useProgressFrame } from './useProgressFrame';
import { useMedia } from './useMedia';

/** An upright phone. (On its side it shows no clock; a tablet's is in the browser's own bar.) */
const PHONE = '(hover: none) and (pointer: coarse) and (orientation: portrait) and (max-width: 600px)';

type Colour = [number, number, number];
/** The pages' dark, and an event's record; what lies over the world while something is chosen; and the threshold. */
const RECORD: Colour = [8, 8, 8];
const SHADE: Colour = [10, 10, 13];
const THRESHOLD: Colour = [8, 8, 9];
/** How the dark lifts from the journey as it is entered (ms): the threshold's (intro.css) and the front door's (offer.css). */
const LIFTS = [350, 2000] as const;
/** The bars take their turn at least this often (ms): what lay over them may have gone since. */
const AGAIN = 900;
/** …and the browser is told of the colour no more often than this (ms). */
const TOLD = 240;
/** How soon the strip follows the picture (a second); and over into the chapter's pages, and back, where that goes in less than one. */
const FOLLOWS = 9;
const GOES = 26;
/** How much of the light the vignette takes there, at full strength (.fx-vignette); and how light the strip may be: the clock on it is white. */
const VIGNETTE = 0.36;
const LIGHTEST = 142;

const mix = (a: Colour, b: Colour, k: number) => {
  for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k;
};

/** What is on the screen along its top edge just now; `up`: how far the dark over it has lifted. */
function along(out: Colour, up: number) {
  const st = experience();
  out[0] = topRow.colour[0];
  out[1] = topRow.colour[1];
  out[2] = topRow.colour[2];
  const lit = 1 - VIGNETTE * (0.55 + fx.vignette * 0.45);
  for (let i = 0; i < 3; i++) out[i] *= lit;
  if (fx.flash > 0) mix(out, [255, 250, 244], Math.min(1, fx.flash));
  mix(out, [0, 0, 0], fx.fade);
  // (The curtain covers the top of the picture last, in the near-black of components/mosaic/mosaic.css.)
  mix(out, RECORD, Math.max(fx.dusk, smooth(0.7, 1, fx.wall)));
  mix(out, RECORD, smooth(0.88, 1, eventsFrame.view.unfold));
  if (st.menuOpen || st.dossier) mix(out, SHADE, 0.6);
  if (st.textVersionOpen) mix(out, RECORD, 1);
  if (up < 1) mix(out, THRESHOLD, 1 - up);
  const light = 0.3 * out[0] + 0.59 * out[1] + 0.11 * out[2];
  if (light > LIGHTEST) for (let i = 0; i < 3; i++) out[i] *= LIGHTEST / light;
  return out;
}

function Strip() {
  const sky = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const theme = useRef<HTMLMetaElement | null>(null);
  const at = useRef({ now: [8, 8, 9] as Colour, want: [0, 0, 0] as Colour, entered: 0, painted: -1, turn: 0, last: 0, themed: 0, told: -1 });

  useEffect(() => {
    // (Before the page's own: that one is React's.)
    const meta = (theme.current = document.createElement('meta'));
    meta.name = 'theme-color';
    topRow.wanted = true;
    return () => {
      topRow.wanted = false;
      meta.remove();
    };
  }, []);

  useProgressFrame((_, dt) => {
    // (The front door is over it, with a strip of its own.)
    if (backstage.covered) return;
    const a = at.current;
    const t = performance.now();
    const { phase } = experience();
    if (phase === 'loading' || phase === 'ready') a.entered = 0;
    else a.entered ||= t;
    along(a.want, a.entered ? smooth(LIFTS[0], LIFTS[1], t - a.entered) : 0);
    // (A breath of difference is only the picture's own grain: not worth a coat of paint.)
    const off = Math.max(Math.abs(a.want[0] - a.now[0]), Math.abs(a.want[1] - a.now[1]), Math.abs(a.want[2] - a.now[2]));
    const over = fx.wall > 0 || fx.dusk > 0;
    if (off > (over ? 0.4 : 1.2)) mix(a.now, a.want, 1 - Math.exp(-dt * (over ? GOES : FOLLOWS)));
    if (t - a.last < 32) return;
    const rgb = (Math.round(a.now[0]) << 16) | (Math.round(a.now[1]) << 8) | Math.round(a.now[2]);
    const c = `rgb(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255})`;
    // (The browser's own bar is told less often; and once more when it has come to rest, or is about to be left.)
    if (theme.current && a.told !== rgb && (t - a.themed >= TOLD || fx.dusk >= 1 || fx.wall >= 1)) {
      a.themed = t;
      a.told = rgb;
      theme.current.content = c;
      if (!theme.current.isConnected) document.head.prepend(theme.current);
    }
    if (rgb === a.painted && t - a.last < AGAIN) return;
    a.painted = rgb;
    a.last = t;
    a.turn = 1 - a.turn;
    const next = bars.current[a.turn];
    const was = bars.current[1 - a.turn];
    if (!sky.current || !next || !was) return;
    sky.current.style.backgroundColor = next.style.backgroundColor = c;
    next.hidden = false;
    was.hidden = true;
  });

  return (
    <>
      <div ref={sky} className="clock-sky" aria-hidden="true" />
      {[0, 1].map((i) => (
        <i key={i} ref={(el) => void (bars.current[i] = el)} className="clock-bar" aria-hidden="true" hidden />
      ))}
    </>
  );
}

export function ClockStrip() {
  return useMedia(PHONE) ? <Strip /> : null;
}
