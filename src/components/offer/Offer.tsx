import type { CSSProperties, ReactNode } from 'react';
import { CHAPTER } from '@/content/chapter';
import { WORDS, type Pill } from './art';
import { OfferStart } from './OfferStart';
import './offer.css';

/**
 * The front door. A figure walks out of a lit doorway, stops, and holds out two pills; the charge in each breaks out of
 * it, and where it strikes is written what it leads to. Red: the 3D journey. Blue: the chapter as a page.
 *
 * It is a short film, three stills and a drawing; the film was rendered beforehand, once wide and once tall
 * (public/offer), and start.ts runs it. What the walk is for: the journey is loaded and built behind it meanwhile
 * (Behind.tsx, World.tsx), so that the red pill opens straight into it.
 */
const WAYS: Record<Pill, { href: string; title: string; about: string }> = {
  red: { href: '/journey', title: 'Experience the 3D World', about: 'the interactive 3D website' },
  blue: { href: '/archive', title: 'Read the Story', about: 'the same content, page by page' },
};
const PILLS: Pill[] = ['red', 'blue'];

/** The pen's width, in the drawing's units. */
const PEN = 2.4;

const seconds = (n: number) => `${+n.toFixed(3)}s`;

/** One stroke, drawn from its first point to its last (offer.css) at its moment. */
function Stroke({ d, at, takes }: { d: string; at: number; takes: number }) {
  return <path pathLength={1} d={d} style={{ '--at': seconds(at), '--takes': seconds(takes) } as CSSProperties} />;
}

/** A broad nib held at a slant: the same strokes twice, a hair apart, so they are thick one way and thin the other. */
function Nib({ children }: { children: ReactNode }) {
  return (
    <>
      <g transform="translate(-0.64 0.48)">{children}</g>
      <g transform="translate(0.64 -0.48)">{children}</g>
    </>
  );
}

function Handwriting({ pill }: { pill: Pill }) {
  const { box, pen, underline } = WORDS[pill];
  return (
    <svg viewBox={box} aria-hidden="true" focusable="false">
      <g strokeWidth={PEN}>
        <Nib>
          {pen.map(([d, at, takes]) => (
            <Stroke key={at} d={d} at={at} takes={takes} />
          ))}
        </Nib>
      </g>
      <g className="offer-underline" strokeWidth={2.6}>
        <Nib>
          <path pathLength={1} d={underline} />
        </Nib>
      </g>
    </svg>
  );
}

/** `sections`: every #name the journey can be opened at (start.ts passes old addresses on). */
export function Offer({ sections }: { sections: string[] }) {
  // (suppressHydrationWarning: start.ts has been at work on these by the time React arrives.)
  return (
    <main className="offer" data-state="wait" suppressHydrationWarning>
      <a className="skip-link" href="/archive">
        Skip the intro — read ACM-CEG as a page
      </a>
      <h1 className="sr-only">
        {CHAPTER.name}, {CHAPTER.institution}
      </h1>
      <div className="offer-film">
        <video muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden="true" suppressHydrationWarning />
        {['rest', ...PILLS].map((kind) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={kind} className="offer-still" data-still={kind} alt="" suppressHydrationWarning />
        ))}
        <div className="offer-edge" />
      </div>
      <div className="offer-grain" />
      <div className="offer-sky" aria-hidden="true" suppressHydrationWarning />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="offer-logo" src="/offer/logo.webp" width={243} height={132} alt={CHAPTER.name} fetchPriority="low" />

      <div className="offer-ink">
        {/* (Electricity, grown by start.ts for the shape of the screen: charge.ts.) */}
        <div className="offer-charges" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
        {PILLS.map((pill) => (
          <a key={pill} className="offer-way" data-pill={pill} data-heard="" href={WAYS[pill].href} aria-label={`${WAYS[pill].title}: ${WAYS[pill].about}`}>
            <span className="offer-pill" />
            <span className="offer-word">
              <Handwriting pill={pill} />
            </span>
          </a>
        ))}
      </div>
      <div className="offer-tools">
        <button className="offer-skip" type="button" suppressHydrationWarning>
          Skip intro
        </button>
      </div>

      {/* The dark it leaves into; and a word, seen only if what comes next is slow to. */}
      <div className="offer-next" aria-hidden="true" />
      <p className="offer-wait" role="status" suppressHydrationWarning />
      {/* (The film's colour along its top, for the strip behind a phone's clock: start.ts.) */}
      <i className="offer-bar" aria-hidden="true" suppressHydrationWarning />
      <i className="offer-bar" aria-hidden="true" suppressHydrationWarning />
      {/* The same two ways as plain words, for a browser that can't run the script. */}
      <p className="offer-plain">
        {PILLS.map((pill) => (
          <a key={pill} href={WAYS[pill].href}>
            {WAYS[pill].title}
          </a>
        ))}
      </p>
      <OfferStart setup={{ journey: WAYS.red.href, archive: WAYS.blue.href, sections }} />
    </main>
  );
}
