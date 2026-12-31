'use client';
/**
 * A domain's people on a small screen: a phone either way up, a tablet held upright.
 *
 * They are dealt out of the domain's card as the eye comes through it, and back into it as it closes, as the laptop's hand
 * is (MemberHand); but where that is fanned for a wide screen and a pointer, these lie side by side, square to the eye, each
 * as large as the screen allows: every face and every name whole, and nobody under anybody else. On a card the person comes
 * up out of the coat, as on the laptop's, with their name and office under them at reading size.
 *
 *   pressed   the card comes to the middle, as large as the screen takes, and the others step back with the domain's name
 *             (it is on the card, then). Pressed again, or beside it, it goes back: TeamsInput, as for the hand.
 *
 * Nothing is enlarged. A pressed card is a second face, laid out at its own size and brought up over the first from where
 * that lies: its type and its portrait are drawn for the size they are seen at, at rest and pressed. (One face scaled up
 * three times over is what made these cards a blur.) And nothing is worked out frame by frame: where everything goes is
 * written on opening and when the screen changes (place), and the way there is the compositor's, transitions of transform
 * and opacity (cards.css), which keep their pace however busy the picture behind keeps the page.
 */
import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PRINT_BAND, PRINT_FACE } from '@/content/crewPortraits';
import { DOMAIN_COUNT, domainTitle, type TeamDomain } from '@/content/teams';
import { CROSS, Icon } from '@/components/experience/exploreIcons';
import { useProgressFrame } from '@/components/experience/useProgressFrame';
import { useExperience } from '@/store/experience';
import { fontsReady } from '@/systems/textures/typeset';
import { stage as screen } from '@/systems/anchors/anchors';
import type { CardStance } from '../beads/stage';
import { useBeads, useFinger } from '../beads/useBeads';
import { teams, teamsFrame } from '../state';
import { countOf, type Person, peopleOf, Print } from './people';
import { SIDEWAYS } from './small';

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * What the beads of a small screen's cards measure by (px), and how far round a finger that is felt (beads/matter): a finger is broader
 * than a cursor, and goes slower and not so far.
 */
const UNIT = 210;
const REACH = 0.27;
/** A card has come to the middle, or gone back, by then (ms: cards.css, 0.46 s). */
const THERE = 520;

/** From here in the entry (teamsFrame.focus) the people come out; before it the card's own surface is still in the way. */
const DEAL_FROM = 0.66;
/** Over and under the cards (px). */
const AIR = 14;

/** Where the people go on this screen, between `top` and `foot`: a card's size, and its own place for each. */
function arrange(n: number, W: number, edge: number, top: number, foot: number, sideways: boolean) {
  const across = sideways ? n : Math.min(n, 2);
  const rows = Math.ceil(n / across);
  const gap = W < 345 || (sideways && W < 640) ? 8 : 12;
  const room = foot - top - 2 * AIR;
  const most = (room - gap * (rows - 1)) / rows;
  // As wide as they go side by side; one alone as wide as a card is that is held up to be looked at.
  let u = Math.min((W - 2 * edge - gap * (across - 1)) / across, across === 1 ? 296 : 300);
  let h = Math.min(most, u * (across === 1 || rows > 1 ? 1.42 : 1.8));
  // (Never wider than they are high: a person is not.)
  u = Math.floor(Math.min(u, h / 1.06));
  h = Math.floor(h);
  const left = (W - (u * across + gap * (across - 1))) / 2;
  const high = top + AIR + (room - (h * rows + gap * (rows - 1))) / 2;
  return { u, h, at: Array.from({ length: n }, (_, i) => ({ x: Math.round(left + (i % across) * (u + gap)), y: Math.round(high + Math.floor(i / across) * (h + gap)) })) };
}

/** Where a head is on its print, hair and all (print widths from its top): a little over the face's own middle. */
const HEAD = PRINT_FACE.y - PRINT_BAND.top - 0.08;
/** How far a print may be enlarged past its own pixels: finer than the eye tells apart on a screen of three to one. */
const ENLARGE = 1.6;
/** The print in its part of a card (w × h px): the head in the middle of it, the shoulders run out where the words begin. */
function portraitIn(w: number, h: number, sharp: number) {
  const size = Math.min(clamp(1.25 * h, 0.98 * w, 1.5 * w), sharp);
  return { size, x: (w - size) / 2, y: 0.47 * h - HEAD * size };
}

/** A name's words, an initial kept with the word before it: no line is left to an initial, and no word is broken. */
const inWords = (name: string) =>
  name.split(' ').reduce<string[]>((parts, word) => {
    if (parts.length && word.replace(/[^\p{L}]/gu, '').length <= 2) parts[parts.length - 1] += ` ${word}`;
    else parts.push(word);
    return parts;
  }, []);

/** One face of a card: the person, and under them (or beside them, on a pressed card sideways) who they are. */
function Face({ person, of }: { person: Person; of?: TeamDomain }) {
  return (
    <span className={of ? 'deal-face deal-large' : 'deal-face'} aria-hidden={of ? true : undefined}>
      {person.portrait && <Print portrait={person.portrait} />}
      <span className="deal-words">
        <span className="hand-card__role">{domainTitle(person.role)}</span>
        <span className="hand-card__name">
          {inWords(person.name).map((part, i) => (
            <Fragment key={part}>
              {i > 0 && ' '}
              <span>{part}</span>
            </Fragment>
          ))}
        </span>
        {of && <span className="deal-domain">{domainTitle(of.name)}</span>}
      </span>
      {/* (The whole card puts it back, being the button it is: this says so.) */}
      {of && (
        <span className="deal-shut">
          <Icon d={CROSS} />
        </span>
      )}
    </span>
  );
}

export function MemberCards({ domain, index, open }: { domain: TeamDomain; index: number; open: boolean }) {
  const people = useMemo(() => peopleOf(domain), [domain]);
  const n = people.length;
  const still = useExperience((s) => s.reducedMotion);
  const stage = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** Out of the domain's card, or in it; and which of them is pressed (−1: none). */
  const [dealt, deal] = useState(false);
  const [drawn, draw] = useState(-1);
  const now = useRef({ dealt: false, drawn: -1 });
  /** When they came out, and the card a press began on. */
  const cameOut = useRef(0);
  const pressed = useRef(-1);
  /** What the cards come apart into under a finger; where each stands, for that, and how large they are. */
  const beads = useBeads(stage, domain.tone, open);
  const finger = useFinger(open);
  const stand = useRef<{ stances: CardStance[]; u: number; h: number }>({ stances: [], u: 0, h: 0 });

  useEffect(() => {
    teamsFrame.member = -1;
  }, []);
  useLayoutEffect(() => {
    if (open) cameOut.current = performance.now();
  }, [open]);
  useEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true });
  }, [open]);

  useProgressFrame((_, dt) => {
    const t = teams();
    const out = !(t.state === 'cardFocused' && t.focusDir === 'out') && teamsFrame.focus > DEAL_FROM;
    const card = open && out ? teamsFrame.member : -1;
    if (out !== now.current.dealt) deal((now.current.dealt = out));
    if (card !== now.current.drawn) draw((now.current.drawn = card));
    // The card under the finger, or next to it.
    const { stances, u, h } = stand.current;
    const p = teamsFrame.pointer;
    const by = finger.on || !p.active ? finger : { x: (p.x + 1) * 0.5 * screen.w, y: (1 - p.y) * 0.5 * screen.h, on: true, finger: false };
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const off = (s: CardStance) => Math.max(Math.abs(by.x - cx - s.x) - u / 2, Math.abs(by.y - cy - s.y) - h / 2);
    const near = open && !still && stances.length ? stances.reduce((a, s, i) => (off(s) < off(stances[a]) ? i : a), 0) : -1;
    beads.frame(performance.now(), Math.min(0.05, dt), stances, by, near >= 0 && off(stances[near]) < 40 ? near : -1);
  });

  // What they are made of, had ready: for the cards side by side, and for the one that is pressed, each at the size it is seen at.
  useEffect(() => {
    if (!dealt || !open) return;
    const lay = () => {
      const el = stage.current;
      const faces = [...(el?.querySelectorAll<HTMLElement>(drawn >= 0 ? '.deal-slot[data-drawn="true"] .deal-large' : '.deal-face:not(.deal-large)') ?? [])];
      if (!faces.length) return;
      const at = faces.map((f) => f.getBoundingClientRect());
      const [u, h] = [at[0].width, at[0].height];
      const [cx, cy] = [window.innerWidth / 2, window.innerHeight / 2];
      stand.current = {
        u,
        h,
        stances: at.map((r) => ({ x: r.left + u / 2 - cx, y: r.top + h / 2 - cy, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, opacity: 1, lx: 0.3, ly: 0.18, lit: 0, lift: 0, drawn: 0 })),
      };
      beads.lay({
        n: faces.length,
        u,
        h,
        round: parseFloat(getComputedStyle(faces[0]).borderTopLeftRadius) || 22,
        unit: UNIT,
        reach: REACH,
        rims: [0.07, 0.14, 0],
        cx,
        cy,
        eye: 1600,
        box: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
        most: 1,
        picture: (i, { pictureOfDeal }, scale) => pictureOfDeal(faces[i], u, h, domain.tone, scale),
      });
    };
    let alive = true;
    let id = 0;
    const soon = () => void (alive && (id = window.setTimeout(lay, THERE)));
    void fontsReady().then(soon);
    const again = () => {
      beads.end();
      window.clearTimeout(id);
      soon();
    };
    window.addEventListener('resize', again);
    return () => {
      alive = false;
      window.clearTimeout(id);
      window.removeEventListener('resize', again);
      // (Pressed, or put back: what is in the air goes into the page's own card, which is on its way already.)
      beads.end(true);
    };
  }, [beads, dealt, drawn, open, domain.tone]);

  // Where everything goes. Read once and written once: on opening, when the screen changes, and when the type has come.
  useLayoutEffect(() => {
    const el = stage.current;
    const root = el?.parentElement;
    if (!el || !root) return;
    const all = (sel: string) => [...el.querySelectorAll<HTMLElement>(sel)];
    const px = (to: HTMLElement, values: Record<string, number>) => {
      for (const [k, v] of Object.entries(values)) to.style.setProperty(`--${k}`, `${Math.round(v * 100) / 100}px`);
    };
    /** The largest a name can be set at, of `want`, with the longest of its words in one piece within `width`. */
    const nameAt = (parts: HTMLElement[], set: string, want: number, least: number, width: number) => {
      px(el, { [set]: want });
      const longest = Math.max(1, ...parts.map((p) => p.offsetWidth));
      px(el, { [set]: clamp((want * width) / longest, least, want) });
    };
    const place = () => {
      const W = window.innerWidth;
      const sideways = window.matchMedia(SIDEWAYS).matches;
      const ident = el.querySelector<HTMLElement>('.deal-ident');
      const bar = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
      const foot = root.querySelector<HTMLElement>('.domain-controls')?.offsetTop ?? window.innerHeight;
      const edge = parseFloat(getComputedStyle(el).paddingLeft);
      const top = sideways || !ident ? bar : ident.offsetTop + ident.offsetHeight;
      const { u, h, at } = arrange(n, W, edge, top, foot, sideways);
      const sharp = (ENLARGE * (people.find((p) => p.portrait)?.portrait?.width ?? 0)) / Math.max(1, window.devicePixelRatio);

      // Pressed: upright, the person over their name; sideways, beside it.
      const room = foot - bar - 2 * AIR;
      const U = Math.floor(sideways ? Math.min(2.06 * room, W - 2 * edge) : Math.min(W - 2 * Math.max(edge, 24), 360, room / 1.2));
      const H = Math.floor(sideways ? room : Math.min(1.42 * U, room));
      const midX = Math.round(W / 2);
      const midY = Math.round(bar + AIR + room / 2);
      const side = sideways ? Math.round(0.47 * U) : 0;
      el.style.setProperty('--from', sideways ? '0.9' : Math.min(u / U, h / H).toFixed(3));
      el.style.setProperty('--grow', Math.min(U / u, H / h).toFixed(3));
      px(el, { u, h, 'large-u': U, 'large-h': H, side });

      const slots = all('.deal-slot');
      slots.forEach((slot, i) => {
        const { x, y } = at[i];
        // (In the domain's card: the middle of the screen, one on another.)
        px(slot, { x, y, 'in-x': midX - x - u / 2, 'in-y': midY - y - h / 2, 'to-x': midX - x - u / 2, 'to-y': midY - y - h / 2 });
      });
      const words = all('.deal-face:not(.deal-large) .deal-words');
      const pad = 2 * parseFloat(getComputedStyle(words[0]).paddingLeft);
      nameAt(all('.deal-face:not(.deal-large) .hand-card__name > span'), 'name', clamp(0.094 * u, 15, 19), 13, u - pad);
      const large = all('.deal-large .deal-words');
      const largePad = parseFloat(getComputedStyle(large[0]).paddingLeft) + parseFloat(getComputedStyle(large[0]).paddingRight);
      nameAt(all('.deal-large .hand-card__name > span'), 'large-name', sideways ? 26 : clamp(0.082 * U, 24, 30), 20, U - side - largePad);

      // The words' own height is what they leave the portraits; the names of one domain begin on one line.
      px(el, { words: 0 });
      const most = Math.max(...words.map((w) => w.offsetHeight));
      const pic = portraitIn(u, h - most, sharp);
      px(el, { words: most });
      px(el, { 'pic-w': pic.size, 'pic-x': pic.x, 'pic-y': pic.y });
      slots.forEach((slot, i) => {
        const p = sideways ? portraitIn(side, H, sharp) : portraitIn(U, H - large[i].offsetHeight, sharp);
        px(slot, { 'large-pic-w': p.size, 'large-pic-x': p.x, 'large-pic-y': p.y });
      });
    };
    let alive = true;
    place();
    void fontsReady().then(() => alive && place());
    window.addEventListener('resize', place);
    return () => {
      alive = false;
      window.removeEventListener('resize', place);
    };
  }, [people, n]);

  return (
    <div ref={stage} className="deal" data-dealt={dealt} data-drawn={drawn >= 0} data-still={still || undefined} style={{ '--tone': domain.tone } as CSSProperties}>
      <header className="deal-ident">
        <p className="hand-index">{index + 1} of {DOMAIN_COUNT}</p>
        <h2 id="domain-detail-title" ref={heading} tabIndex={-1} className="hand-title">
          {domainTitle(domain.name)}
        </h2>
        <p className="hand-count">{countOf(domain, n)}</p>
      </header>
      <ul className="deal-cards" aria-labelledby="domain-detail-title">
        {people.map((person, i) => (
          <li key={person.name} className="deal-slot" data-drawn={drawn === i} style={{ '--i': i, '--turn': `${[-7, 5, -4, 8][i % 4]}deg` } as CSSProperties}>
            <button
              type="button"
              className="hand-card"
              data-heard=""
              aria-pressed={drawn === i}
              disabled={!open}
              onPointerDown={() => void (pressed.current = i)}
              onClick={(e) => {
                // (The tap that opened the domain ends in a click as well, and with reduced motion they are there to take it:
                // a card just dealt is pressed only by a press that began on it. A key's click has no detail.)
                const own = e.detail === 0 || pressed.current === i || performance.now() - cameOut.current > 500;
                pressed.current = -1;
                if (own) teamsFrame.member = teamsFrame.member === i ? -1 : i;
              }}
            >
              <Face person={person} />
              <Face person={person} of={domain} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
