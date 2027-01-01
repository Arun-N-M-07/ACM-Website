'use client';
/**
 * The Events' interface: the page over the hall (EventsHall), moved by
 * eventsFrame once a frame — only a hover's entrance and the door's brief
 * instructional veil have presentation timing of their own.
 *
 *   the whole matrix  a hit area over each bay, where the world puts it. The
 *                     pointer on one (or the keyboard's focus) lights it: the
 *                     bay hatched and its corners marked (EventsHall), and the
 *                     way in — "[Visit PatternX]" — with the pointer, kept
 *                     inside that room's opening. A click, Enter,
 *                     or a single tap on a touch screen, goes in
 *                     (controller.visitEvent). At the matrix's foot, the way
 *                     on: "Meet the Crew". And it is so wherever they are seen
 *                     from: on the way out of a room, as soon as another is in
 *                     sight, all that are answer and can be gone into.
 *   an event's record after the room threshold, the scroll unfolds it — the
 *                     room going down under it — into an editorial page: its
 *                     number, kind and cadence; its name, large; what it is;
 *                     the record's own words; its facts; how it runs; its
 *                     programme; registration where the record has a real
 *                     link. At its end, the choice — nothing goes on to another
 *                     event unasked: [ Back to full view ] or [ Visit … → ].
 *                     Under a finger it lies in the page itself, and the browser
 *                     scrolls it (`own`, below; ScrollTimeline.layInPage). In
 *                     every room a word at the foot of the screen says it is there.
 *
 * All of it is real text in the page — read by assistive technology, reached
 * by the keyboard (Esc goes back to the full view) — and nothing is invented:
 * every word is the event's record (content/events.ts) or its dossier
 * (content/dossiers.ts).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { OutArrow } from '@/components/OutArrow';
import { Photo } from '@/components/editorial/Photo';
import { essenceOf } from '@/components/experience/Dossier';
import { useMedia } from '@/components/experience/useMedia';
import { DOSSIERS, restatesFacts, type DossierFlow } from '@/content/dossiers';
import { EVENTS, linksOf, type EventRecord } from '@/content/events';
import { photographsOf } from '@/content/gallery';
import { SEGMENTS } from '@/config/timeline';
import { MATRIX } from '@/config/world';
import { progressAtIntroTime } from '@/intro/controller';
import { T } from '@/intro/timeline';
import { GATE, LOBBY, PASSAGE } from '@/intro/world/lobbyLayout';
import { experience, useExperience } from '@/store/experience';
import { anchorAt, onProjected, stage, toNdc } from '@/systems/anchors/anchors';
import { fx } from '@/systems/camera/effects';
import { progress } from '@/systems/scroll/progress';
import { cancelScrollMotion, measurePage, trackScreen } from '@/systems/scroll/ScrollTimeline';
import { atHub, backToFullView, canVisitEvent, goingIn, goingOn, readRecord, visitCrew, visitEvent, visitNextEvent } from './controller';
import { eventsFrame, eventsState, useEvents } from './state';

const N = EVENTS.length;
const pad2 = (n: number) => String(n).padStart(2, '0');
const TOTAL = pad2(N);
const DOOR_START = progressAtIntroTime(T.door);
const DOOR_CROSSING = progressAtIntroTime(T.doorway);
/** How long a room is stood in before it is said that there is more to read (ms). */
const SAY_AFTER = 550;
/** Outside a room again: the camera this far before the matrix's face (m); and another room in sight: this much of it (px). */
const OUTSIDE = 0.25;
const SEEN = 6;
/** The matrix opening onto the Crew: its rooms are there to be chosen till it is this far open. */
const APART = 0.5;
/** Clear the inner face of the doorway by its own wall thickness, not a viewport offset. */
const HINT_INSIDE_Z = PASSAGE.z0 - LOBBY.wall;
/** A record's registration links: the ones it calls so (never one it doesn't have). */
const isRegistration = (label: string) => /regist/i.test(label);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The last value written to each element's style or attribute (a write that changes nothing still costs a style pass). */
const written = new WeakMap<Element, Record<string, string>>();
function put(el: HTMLElement, key: string, value: string) {
  let w = written.get(el);
  if (!w) written.set(el, (w = {}));
  if (w[key] === value) return;
  w[key] = value;
  if (key.startsWith('--')) el.style.setProperty(key, value);
  else if (key === 'inert') el.toggleAttribute('inert', value === 'true');
  else if (key.startsWith('data-') || key.startsWith('aria-')) el.setAttribute(key, value);
  else (el.style as unknown as Record<string, string>)[key] = value;
}

/**
 * Where something with words on it is put (px). On a phone, on a whole dot of the screen (`dots` of them to a pixel): between
 * two, every letter is smeared over both. (0: to a tenth of a pixel.)
 */
const onDots = (y: number, dots: number) => (dots ? Math.round(y * dots) / dots : +y.toFixed(1));

// ─── An event's record ───────────────────────────────────────────────────────

/** A small screen, as the stylesheet has it (events.css: its last part); and one that is scrolled with a finger. */
const SMALL = '(max-width: 1000px)';
const FINGER = '(hover: none) and (pointer: coarse)';

/**
 * Things in a row, as the record writes them: on a small screen a line may end with the dot between two of them, never begin
 * with it. (On a wide one they are left as written: another kind of space, or a tag round one, moves the letters by a hair.)
 */
const inRow = (said: string, small: boolean) => (small ? said.replaceAll(' · ', '\u00a0· ') : said);

/** A flow of the dossier's: its label on the left — and whether it is the exhibition's reading — its steps on the right. */
function Flow({ flow, id, small }: { flow: DossierFlow; id: string; small: boolean }) {
  const List = flow.kind === 'sequence' ? 'ol' : 'ul';
  return (
    <section className="evx-split" data-reveal aria-labelledby={id}>
      <h3 className="evx-cap evx-side" id={id}>
        {flow.label}
        {flow.reading ? <span className="evx-cap-note">The exhibition’s reading</span> : null}
      </h3>
      <List className={`evx-rows evx-steps evx-steps-${flow.kind}`}>
        {flow.steps.map((st) => (
          <li key={st.title}>
            <span className="evx-step-title">{st.title}</span>
            {st.note ? <span className="evx-step-note">{inRow(st.note, small)}</span> : null}
          </li>
        ))}
      </List>
    </section>
  );
}

/**
 * An event's record: a black sheet the scroll moves up over its room, px for px, and on up the screen
 * to its end — one story, told in the order it is understood:
 *
 *   what it is        its small index first, then a dominant name and the record's introduction;
 *                     the wider title column lets long names wrap without shrinking their voice
 *   what kind         its category; then about it, in the record's own words where they say more;
 *                     how it runs; its programme
 *   the details       one later layer, ruled: kind, cadence, the record's facts, its links
 *   the room          the exhibition's reading of it, in a line (and labelled so)
 *   what it joins     the programmes the record connects it to — where the story hasn't said so
 *   the choice        back to the full view, or on to the next event — never taken unasked
 *
 * On a small screen it is the event's own page (app/(page)/events/[slug]) over again, in that page's order: its name and,
 * quietly, its kind; what it is; its links and facts; then the rest, one thing under another. (events.css, at its end.)
 *
 * Every word is the event's record (content/events.ts) or its dossier (content/dossiers.ts).
 */
function Record({ index }: { index: number }) {
  const small = useMedia(SMALL);
  const e: EventRecord = EVENTS[index];
  const d = DOSSIERS[e.slug];
  const { essence, record } = essenceOf(e);
  const told = d?.flows.filter((f) => !f.reading && !restatesFacts(f, e)) ?? [];
  const readings = d?.flows.filter((f) => f.reading) ?? [];
  // (A connection the opening already makes — "a precursor to CodeX" — isn't made again.)
  const joins = (d?.related ?? []).filter((r) => {
    const other = EVENTS.find((x) => x.slug === r.slug);
    return !other || !essence.includes(other.title);
  });
  const register = e.links.filter((l) => isRegistration(l.label));
  const more = linksOf(e).filter((l) => !isRegistration(l.label));
  const next = index + 1 < N ? EVENTS[index + 1] : null;
  const kinds = [e.kind, e.cadence, ...(e.flagship ? ['Flagship'] : [])];
  const [what, at] = next ? ['Next event', ` — ${pad2(index + 2)} / ${TOTAL}`] : ['Next chapter', ''];
  /** On a small screen, read out but not shown. */
  const aside = (words: string) => (small && words ? <span className="evx-aside">{words}</span> : words);
  const photo = photographsOf(e)[0];
  /**
   * A name's words are never broken. How wide its longest is, in ems, as the letters really are: the stylesheet sets the name as
   * large as every other, or as large as leaves that word whole.
   */
  const name = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    let on = true;
    const measure = () => {
      const h = name.current;
      const text = h?.firstChild;
      if (!on || !h || !text?.textContent) return;
      const word = document.createRange();
      let widest = 0;
      for (const { index: at, 0: letters } of text.textContent.matchAll(/\S+/g)) {
        word.setStart(text, at);
        word.setEnd(text, at + letters.length);
        widest = Math.max(widest, word.getBoundingClientRect().width);
      }
      h.style.setProperty('--word', (widest / parseFloat(getComputedStyle(h).fontSize)).toFixed(3));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => void (on = false);
  }, [index]);
  return (
    <>
      <header className="evx-intro">
        <div className="evx-meta">
          <span className="evx-meta-at">Event {pad2(index + 1)} / {TOTAL}</span>
          <button type="button" className="evx-toplink" onClick={() => backToFullView()}>
            <span aria-hidden="true">←</span> Back to full view
          </button>
        </div>
        <div className="evx-name">
          <span className="evx-number" aria-hidden="true">{pad2(index + 1)}</span>
          <h2 ref={name} className="evx-title" id="evx-title" tabIndex={-1}>
            {e.title}
          </h2>
        </div>
        <div className="evx-opening">
          <p className="evx-lede">{essence}</p>
          {d?.character ? <p className="evx-lede-2">{d.character}</p> : null}
        </div>
      </header>

      <section className="evx-split evx-kind" data-reveal aria-labelledby={`evx-kind-${index}`}>
        <h3 className="evx-cap evx-side" id={`evx-kind-${index}`}>
          Category
        </h3>
        <p className="evx-kindlist">
          {kinds.map((k, j) => (
            <span key={k}>
              {j > 0 ? <span className="evx-dot">{inRow(' · ', small)}</span> : null}
              {k}
            </span>
          ))}
        </p>
      </section>

      {record || photo ? (
        <section className={`evx-split evx-about ${photo ? 'evx-media-row' : ''}`} data-reveal aria-labelledby={`evx-about-${index}`}>
          <h3 className="evx-cap evx-side" id={`evx-about-${index}`}>
            About
          </h3>
          {photo && <figure className="evx-photograph">
            <Photo src={photo.src} alt={photo.alt} shown={[[599, 90], [1000, 62], [0, 33]]} />
            {photo.caption && <figcaption>{photo.caption}</figcaption>}
          </figure>}
          <p className="evx-text evx-said">{record || e.description}</p>
        </section>
      ) : null}

      {told.map((flow, k) => (
        <Flow key={flow.label} flow={flow} id={`evx-flow-${index}-${k}`} small={small} />
      ))}

      {e.programme ? (
        <section className="evx-split" data-reveal aria-labelledby={`evx-prog-${index}`}>
          <h3 className="evx-cap evx-side" id={`evx-prog-${index}`}>
            The programme
          </h3>
          <ul className="evx-rows evx-prog">
            {e.programme.map((p) => (
              <li key={p.title}>
                <span className="evx-step-title">{p.title}</span>
                <span className="evx-step-note">{p.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="evx-split evx-details-part" data-reveal aria-labelledby={`evx-details-${index}`}>
        <h3 className="evx-cap evx-side" id={`evx-details-${index}`}>
          Details
        </h3>
        <div className="evx-details">
          <dl className="evx-rows evx-facts">
            <div className="evx-fact-kind">
              <dt>Kind</dt>
              <dd>{e.kind}</dd>
            </div>
            <div className="evx-fact-kind">
              <dt>Cadence</dt>
              <dd>{e.cadence}</dd>
            </div>
            {e.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{inRow(f.value, small)}</dd>
              </div>
            ))}
            {d?.with?.length && !e.facts.some((f) => f.label === 'With') ? (
              <div>
                <dt>With</dt>
                <dd>{inRow(d.with.join(' · '), small)}</dd>
              </div>
            ) : null}
          </dl>
          {register.length > 0 ? (
            <ul className="evx-rows evx-register" aria-label="Registration">
              {register.map((l) => (
                <li key={l.href}>
                  <a className="evx-rowlink" href={l.href} target="_blank" rel="noopener noreferrer">
                    <span>{l.label}</span>
                    <span className="evx-rowlink-go">
                      <OutArrow />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {more.length > 0 ? (
            <ul className="evx-rows evx-more" aria-label="Links">
              {more.map((l) => (
                <li key={l.href}>
                  <a className="evx-rowlink" href={l.href} target="_blank" rel="noopener noreferrer">
                    <span>{l.label}</span>
                    <span className="evx-rowlink-go">
                      <OutArrow />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      {readings.length ? (
        <section className="evx-split evx-room" data-reveal aria-labelledby={`evx-room-${index}`}>
          <h3 className="evx-cap evx-side" id={`evx-room-${index}`}>
            In the room
            <span className="evx-cap-note">The exhibition’s reading</span>
          </h3>
          <div>
            {readings.map((flow) => (
              <ol key={flow.label} className="evx-path" aria-label={flow.label}>
                {flow.steps.map((st, j) => (
                  <li key={st.title}>
                    {j > 0 ? (
                      <span className="evx-path-to" aria-hidden="true">
                        →{' '}
                      </span>
                    ) : null}
                    {st.title}
                  </li>
                ))}
              </ol>
            ))}
          </div>
        </section>
      ) : null}

      {joins.length ? (
        <section className="evx-split" data-reveal aria-labelledby={`evx-related-${index}`}>
          <h3 className="evx-cap evx-side" id={`evx-related-${index}`}>
            Connects to
          </h3>
          <ul className="evx-rows evx-related">
            {joins.map((r) => (
              <li key={r.slug}>
                <span className="evx-step-title">{EVENTS.find((x) => x.slug === r.slug)?.title}</span>
                <span className="evx-related-note">{r.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="evx-decide" aria-label="Where next" data-reveal>
        <p className="evx-cap evx-decide-note">Where next is yours</p>
        <button type="button" className="evx-choice evx-back" onClick={() => backToFullView()}>
          <span className="evx-choice-k evx-aside">Return</span>
          <span className="evx-choice-t">
            <span className="evx-arrow" aria-hidden="true">
              ←
            </span>{' '}
            Back to full view
          </span>
        </button>
        <button type="button" className="evx-choice evx-next" onClick={() => visitNextEvent()}>
          <span className="evx-choice-k">{small ? <>{what}{aside(at)}</> : what + at}</span>
          <span className="evx-choice-t evx-choice-big">{next ? next.title : 'The Crew'}</span>
          <span className="evx-choice-go">
            {aside(next ? `Visit ${next.title}` : 'Next, let’s meet the Crew')}{' '}
            <span className="evx-arrow" aria-hidden="true">
              →
            </span>
          </span>
        </button>
      </nav>
    </>
  );
}

// ─── The interface ───────────────────────────────────────────────────────────

export function EventsUI() {
  const phase = useExperience((s) => s.phase);
  const reduced = useExperience((s) => s.reducedMotion);
  const touch = useExperience((s) => s.isTouch);
  /** The record lies in the page itself, and the browser moves it. (With reduced motion it scrolls inside its own box instead.) */
  const own = useMedia(FINGER) && !reduced;
  const selected = useEvents((s) => s.selected);
  const visiting = useEvents((s) => s.visiting);
  const [shown, setShown] = useState(-1);
  const [focusBay, setFocusBay] = useState(-1);
  const [announce, setAnnounce] = useState('');

  const root = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const bays = useRef<(HTMLButtonElement | null)[]>([]);
  const label = useRef<HTMLDivElement>(null);
  const labelSize = useRef({ w: 0, h: 0 });
  const crew = useRef<HTMLDivElement>(null);
  /** What is said at the door, and the way into the room that has the keyboard. */
  const said = useRef<HTMLParagraphElement>(null);
  const wayIn = useRef<HTMLDivElement>(null);
  /**
   * What stands on the floor under the matrix: how high it is, its safe-area padding with it (measured on layout changes, never
   * in the frame loop), and what puts it in the middle. The invitation always does; on a small screen the other two do too.
   */
  const standing = useRef(new Map<HTMLElement, { height: number; across: string }>());
  const record = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const inPage = useRef<HTMLDivElement>(null);
  /** The word in a room that there is more to read; and since when all has been still there. */
  const cue = useRef<HTMLButtonElement>(null);
  const settled = useRef(0);
  const shownRef = useRef(-1);
  /** The screen the record is read on (px), its parts' places in it, and (on a small screen) its way back, which stays. */
  const measure = useRef({ parts: [] as { el: HTMLElement; top: number }[], vh: 0, bar: null as HTMLElement | null });
  /** On a small screen, how many of the screen's own dots make a pixel (0: a wide one). */
  const dots = useRef(0);
  /** Remember the initiating input so keyboard focus returns to its original bay. */
  const pressedWith = useRef<'mouse' | 'touch' | 'pen' | 'key'>('key');
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  /** The bay an event was visited from, and the keyboard's way back to it once the matrix is there again. */
  const openedFrom = useRef(-1);
  const focusBack = useRef(-1);

  // Once a frame, after the camera is placed and the world projected.
  useEffect(
    () =>
      onProjected(() => {
        const el = root.current;
        if (!el) return;
        const F = eventsFrame;
        const v = F.view;
        const ex = experience();
        const overlay = ex.menuOpen || !!ex.dossier || ex.textVersionOpen;
        const on = ex.phase === 'cinematic';
        put(el, '--hub', (on ? v.hub : 0).toFixed(3));
        put(el, '--unfold', (on ? v.unfold : 0).toFixed(4));
        put(el, '--decide', v.decide.toFixed(3));
        put(el, '--covered', smooth(0.9, 1, v.unfold).toFixed(3));
        put(el, 'data-tall', stage.w / Math.max(1, stage.h) < 0.95 ? 'true' : 'false');

        // One instruction per physical door entrance. Wall/room returns do not re-arm it.
        // Read the camera AFTER portrait/reduced-motion composition, not an assumed beat pose.
        const instruction = F.entryHint;
        const outside = !on || progress.value < DOOR_START || progress.value >= SEGMENTS.portal.start;
        if (outside) {
          instruction.shown = false;
          if (!on || progress.value >= SEGMENTS.portal.start) instruction.armed = false;
          else if (!overlay && !progress.pending && fx.fade < 0.01 && progress.target < DOOR_START && F.camera.pose.z >= GATE.z) instruction.armed = true;
        }
        // Chapter/deep-link cuts into the wall are not entrances through the door.
        if (progress.cut || progress.pending) instruction.armed = false;
        // An early room selection already demonstrates the interaction; never teach it on return.
        if (eventsState().visiting) { instruction.armed = false; instruction.shown = true; }
        const available = on && !overlay && F.camera.ready && !eventsState().visiting && !progress.pending && fx.fade < 0.01;
        if (available && !instruction.shown && progress.value < DOOR_CROSSING && progress.target < DOOR_CROSSING && F.camera.pose.z >= GATE.z) instruction.armed = true;
        if (hint.current) {
          if (outside || !available || progress.cut) {
            put(hint.current, 'data-on', 'false');
            put(hint.current, 'aria-hidden', 'true');
          } else if (instruction.armed && !instruction.shown && F.camera.pose.z <= HINT_INSIDE_Z) {
            instruction.shown = true;
            instruction.armed = false;
            put(hint.current, 'data-on', 'true');
            put(hint.current, 'aria-hidden', 'false');
          }
        }

        // The whole matrix: its bays' hit areas where the world puts them.
        const h = hub.current;
        if (h) {
          // Between a room and the matrix, the camera outside it: every room there is something of on the screen can be chosen, from
          // the first of the others that is. (Not while the one that was chosen is being flown into: they only go by.)
          const st = eventsState();
          // (So it is while the matrix opens onto the Crew, or comes together again, unless the visitor is being taken there.)
          const leaving = st.visiting && v.enter < 1 && v.page === 0 && F.camera.pose.z > MATRIX.face + OUTSIDE && !goingIn();
          const opening = !st.visiting && v.split > 0 && v.split < APART && !goingOn();
          const between = on && !overlay && !ex.reducedMotion && F.camera.ready && (leaving || opening);
          let another = false;
          if (v.hub > 0.01 || between) {
            for (let i = 0; i < N; i++) {
              const b = bays.current[i];
              const a = anchorAt(`events:bay:${i}:a`);
              const c = anchorAt(`events:bay:${i}:b`);
              const d = anchorAt(`events:bay:${i}:c`);
              const e = anchorAt(`events:bay:${i}:d`);
              if (!b || !a || !c || !d || !e) continue;
              const corners = [a, d, c, e];
              const x = Math.min(...corners.map((p) => p.x)), y = Math.min(...corners.map((p) => p.y));
              const width = Math.max(...corners.map((p) => p.x)) - x;
              const height = Math.max(...corners.map((p) => p.y)) - y;
              const across = Math.min(stage.w, x + width) - Math.max(0, x), down = Math.min(stage.h, y + height) - Math.max(0, y);
              if (i !== st.selected && across >= SEEN && down >= SEEN) another = true;
              // (From close by, a bay can be all of the picture, and every corner of it off the screen.)
              put(b, 'visibility', (between ? across > 0 && down > 0 : corners.some((p) => p.visible)) && width > 0 && height > 0 ? 'visible' : 'hidden');
              put(b, 'transform', `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
              put(b, 'width', `${width.toFixed(1)}px`);
              put(b, 'height', `${height.toFixed(1)}px`);
              // Perspective makes the opening a quadrilateral. Clip to its four real projected
              // corners so the hit region never bleeds into a frame or neighbouring room.
              put(b, 'clip-path', `polygon(${corners.map((p) => `${((p.x - x) / width * 100).toFixed(2)}% ${((p.y - y) / height * 100).toFixed(2)}%`).join(',')})`);
            }
          }
          F.open = between && another;
          const live = on && !overlay && (v.hub > 0 || F.open) && canVisitEvent();
          put(h, 'data-live', live ? 'true' : 'false');
          put(h, 'inert', live ? 'false' : 'true');
          put(h, 'visibility', on && (v.hub > 0.01 || F.open) ? 'visible' : 'hidden');
          // (What stands at the matrix's foot belongs to the whole of it.)
          put(h, 'data-whole', v.hub > 0.01 ? 'true' : 'false');
          if (!live && !overlay && F.hover >= 0) {
            F.hover = -1;
          }
          // One hit test after updating all nine polygons, including a wall moving beneath a
          // stationary mouse. Keyboard focus keeps control until the mouse moves again.
          if (live && (v.hub > 0.01 || F.open) && F.pointer.active && !touch && !press.current) {
            const hit = bays.current.indexOf(document.elementFromPoint(F.pointer.px, F.pointer.py) as HTMLButtonElement);
            if (F.hover !== hit) { F.hover = hit; setFocusBay(hit); }
          }
          // The label: the lit room's name and its way in, with the pointer — a little below and right of
          // it, and kept inside the room's own opening (never over another's). From the keyboard, at the
          // opening's foot.
          const q = label.current;
          const lit = F.hover;
          if (q) {
            put(q, 'data-on', live && lit >= 0 && !touch ? 'true' : 'false');
            put(q, '--seen', (F.open ? 1 : on ? v.hub : 0).toFixed(3));
            if (lit >= 0) {
              const a = anchorAt(`events:bay:${lit}:a`);
              const c = anchorAt(`events:bay:${lit}:b`);
              if (a && c) {
                const { w, h: lh } = labelSize.current;
                const P = F.pointer;
                const inBay = P.active && P.px >= a.x && P.px <= c.x && P.py >= a.y && P.py <= c.y;
                // (Of a room that is partly off the screen, in what there is of it.)
                const x0 = Math.min(Math.max(0, a.x) + 12, stage.w - w - 12);
                const y0 = Math.min(Math.max(0, a.y) + 10, stage.h - lh - 10);
                const x1 = Math.max(x0, Math.min(stage.w, c.x) - w - 12);
                const y1 = Math.max(y0, Math.min(stage.h, c.y) - lh - 10);
                const x = inBay ? Math.min(x1, Math.max(x0, P.px + 16)) : x0;
                const y = inBay ? Math.min(y1, Math.max(y0, P.py + 18)) : y1;
                put(q, 'transform', `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
              }
            }
          }
          // Back from a room: the keyboard to the bay it was visited from, once it can be chosen again.
          if (live && focusBack.current >= 0) {
            bays.current[focusBack.current]?.focus({ preventScroll: true });
            focusBack.current = -1;
          }
          // The way on, at the matrix's foot. (On a small screen it waits until the visitor stands before the matrix, and what
          // was said at the door has gone: from there it was in the middle of the picture, under those words. events.css)
          const saying = hint.current?.dataset.on === 'true';
          if (crew.current) put(crew.current, 'data-near', atHub(progress.value) && !saying ? 'true' : 'false');
          const foot = anchorAt('events:foot');
          if (foot && (v.hub > 0 || saying)) {
            for (const [el, { height, across }] of standing.current) {
              if (height > 0) put(el, 'transform', `translate3d(${across}, ${onDots(Math.min(foot.y + 16, stage.h - height), dots.current)}px, 0)`);
            }
          }
        }

        // An event's record.
        const i = v.index;
        if (i >= 0 && i !== shownRef.current) {
          shownRef.current = i;
          setShown(i);
        }
        const r = record.current;
        if (r) {
          // (In the page itself it is there from half-way to the room on, a screen below the foot of this one: the finger brings
          // it up without waiting for a frame of ours.)
          const present = on && (own ? eventsState().visiting && !F.entry?.rejoin && v.enter > 0.5 : v.unfold > 0.002);
          put(r, 'data-on', present ? 'true' : 'false');
          put(r, 'inert', present && v.unfold > 0.6 && !overlay ? 'false' : 'true');
          put(r, 'aria-hidden', present ? 'false' : 'true');
        }
        // The scroll moves the record as a page, px for px: its edge up from the foot of the screen over
        // the room, then the record on up the screen to its end — each part coming in as it rises into
        // view. (Reduced motion: all of it at once, and it scrolls itself.)
        const pg = page.current;
        if (pg && r && !own) {
          const m = measure.current;
          if (ex.reducedMotion) {
            put(pg, 'transform', 'none');
            if (m.bar) put(m.bar, 'transform', 'none');
            for (const pt of m.parts) put(pt.el, '--in', '1');
          } else {
            const y = m.vh - v.page;
            const at = onDots(y, dots.current);
            put(pg, 'transform', `translate3d(0, ${at}px, 0)`);
            if (m.bar) put(m.bar, 'transform', `translate3d(0, ${Math.max(0, -at)}px, 0)`);
            for (const pt of m.parts) {
              const top = pt.top + y;
              put(pt.el, '--in', smooth(m.vh * 0.98, m.vh * 0.8, top).toFixed(3));
            }
          }
        }
        // In the room, all of it still and nothing read yet: there is more, and this is how to come to it.
        if (cue.current) {
          const waiting = on && !overlay && eventsState().visiting && !F.entry?.rejoin && v.enter === 1 && v.page < 6 && Math.abs(progress.target - progress.value) < 1e-6;
          const now = performance.now();
          if (!waiting) settled.current = 0;
          else if (!settled.current) settled.current = now;
          const say = waiting && now - settled.current > SAY_AFTER;
          put(cue.current, 'data-on', say ? 'true' : 'false');
          put(cue.current, 'inert', say ? 'false' : 'true');
        }
      }),
    [touch, own],
  );

  // The record's measure: its length and the screen's (for the scroll's wall at its end: controller),
  // and where its parts stand in it.
  useLayoutEffect(() => {
    const pg = page.current;
    const r = record.current;
    if (!pg || !r) return;
    eventsFrame.record.inPage = inPage.current;
    const run = () => {
      if (own) {
        // (All of it counts, its round top edge too: it has come all the way up when that is off the top of the screen.)
        eventsFrame.record.height = r.offsetHeight;
        eventsFrame.record.screen = trackScreen() + pg.offsetTop;
        measurePage();
        return;
      }
      const vh = r.clientHeight || window.innerHeight;
      const parts = [...pg.querySelectorAll<HTMLElement>('[data-reveal]')].map((el) => ({ el, top: el.offsetTop }));
      // (Whether the way back stays is the stylesheet's to say.)
      const meta = pg.querySelector<HTMLElement>('.evx-meta');
      const bar = meta && getComputedStyle(meta).position === 'sticky' ? meta : null;
      if (measure.current.bar && !bar) put(measure.current.bar, 'transform', 'none');
      measure.current = { parts, vh, bar };
      eventsFrame.record.height = pg.offsetHeight;
      eventsFrame.record.screen = vh;
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(pg);
    ro.observe(r);
    if (own) window.addEventListener('resize', run);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', run);
      eventsFrame.record.inPage = null;
    };
  }, [shown, own]);

  // The label's size, when what it says changes (not read back every frame).
  useLayoutEffect(() => {
    const q = label.current;
    if (q) labelSize.current = { w: q.offsetWidth, h: q.offsetHeight };
  }, [focusBay]);

  // The invitation can wrap, compact into one row, or gain hardware safe-area padding. Its actual
  // height is the viewport constraint; a fixed 104px reserve pushed it over the last room row on
  // short landscape screens. Observe display/size changes rather than forcing frame-time layout.
  // (Which of the others stand there as well is the stylesheet's to say: --across.)
  useLayoutEffect(() => {
    const run = () => {
      dots.current = window.matchMedia(SMALL).matches ? window.devicePixelRatio || 1 : 0;
      for (const el of [crew.current, said.current, wayIn.current]) {
        if (!el) continue;
        const across = getComputedStyle(el).getPropertyValue('--across').trim() || (el === crew.current ? '-50%' : '');
        if (across) standing.current.set(el, { height: el.offsetHeight, across });
        else if (standing.current.delete(el)) put(el, 'transform', '');
      }
    };
    run();
    const ro = new ResizeObserver(run);
    for (const el of [root.current, crew.current, said.current, wayIn.current]) if (el) ro.observe(el, { box: 'border-box' });
    return () => {
      ro.disconnect();
      standing.current.clear();
    };
  }, [touch]);

  // Said as it happens (for assistive technology): going in, and back.
  useEffect(() => {
    if (visiting && selected >= 0) setAnnounce(`Entering ${EVENTS[selected].title}, event ${selected + 1} of ${N}. Scroll at any time to control the approach; continue scrolling to read its record.`);
    else if (!visiting && selected < 0 && announce.startsWith('Entering')) setAnnounce('Back at the full view of the events.');
    if (!visiting && openedFrom.current >= 0) {
      const from = openedFrom.current;
      openedFrom.current = -1;
      const a = document.activeElement;
      if (!a || a === document.body || record.current?.contains(a)) focusBack.current = from;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiting, selected]);

  // Keys: Esc goes back to the full view from a room or its record.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const ex = experience();
      if (e.key !== 'Escape' || ex.menuOpen || ex.dossier || ex.textVersionOpen || ex.phase !== 'cinematic') return;
      if (!eventsState().visiting) return;
      e.preventDefault();
      backToFullView();
    };
    // (The capture phase: read before any overlay's own Escape has closed it.)
    window.addEventListener('keydown', key, { capture: true });
    // The pointer (a mouse): the matrix's lean.
    const move = (e: PointerEvent) => {
      const P = eventsFrame.pointer;
      if (e.pointerType !== 'mouse') {
        P.active = false;
        return;
      }
      const p = toNdc(e.clientX, e.clientY);
      P.x = p.x;
      P.y = p.y;
      P.px = e.clientX;
      P.py = e.clientY;
      P.active = true;
    };
    const leave = () => {
      eventsFrame.pointer.active = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('keydown', key, { capture: true });
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, []);

  const light = (i: number) => {
    eventsFrame.hover = i;
    setFocusBay(i);
  };
  const unlight = (i: number) => {
    if (eventsFrame.hover !== i) return;
    eventsFrame.hover = -1;
    setFocusBay(-1);
  };
  const go = (i: number) => {
    if (!canVisitEvent()) return;
    // (The keyboard is brought back to the bay only if it went in from the keyboard: a pointer or a
    // finger went in by itself, and a bay focused under a finger would light it again.)
    openedFrom.current = pressedWith.current === 'key' ? i : -1;
    setFocusBay(-1);
    // Retire the hit layer synchronously. A second click before the next projected frame must not
    // restart the flight or pick another room while the camera already approaches the first.
    if (hub.current) {
      put(hub.current, 'data-live', 'false');
      put(hub.current, 'inert', 'true');
    }
    visitEvent(i);
  };
  const choose = (i: number) => {
    // A bay is a real button on every input device. One tap must do the same
    // thing as one click/Enter, rather than silently arming a second action.
    go(i);
  };

  const ev = focusBay >= 0 ? EVENTS[focusBay] : null;
  const sheet = (
    <section ref={record} className="evx-record" aria-labelledby="evx-title" data-on="false" aria-hidden="true" inert>
      <div ref={page} className="evx-page evx-sheet">
        {shown >= 0 && <Record index={shown} />}
      </div>
    </section>
  );
  return (
    <>
      <div ref={root} className="evx" data-phase={phase} data-reduced={reduced ? 'true' : 'false'} data-touch={touch ? 'true' : 'false'}>
        <p className="evx-hidden" aria-live="polite">
          {announce}
        </p>
        <section ref={hub} className="evx-hub" aria-labelledby="evx-hub-heading" data-live="false" inert>
          <h2 id="evx-hub-heading" className="evx-hidden">
            Events — {N} rooms, in this year’s order. Choose one to visit it.
          </h2>
          <ol className="evx-bays">
            {EVENTS.map((e, i) => (
              <li key={e.slug}>
                <button
                  ref={(b) => void (bays.current[i] = b)}
                  className="evx-bay"
                  type="button"
                  aria-label={`Visit ${e.title} — event ${i + 1} of ${N}, ${e.kind}${e.flagship ? ', flagship' : ''}`}
                  onPointerDown={(p) => {
                    if (p.button !== 0 || !p.isPrimary || !canVisitEvent()) return;
                    pressedWith.current = p.pointerType === 'touch' ? 'touch' : p.pointerType === 'pen' ? 'pen' : 'mouse';
                    press.current = { id: p.pointerId, x: p.clientX, y: p.clientY, moved: false };
                    // The physical bay/hit rectangle can move under a stationary pointer. Keep the
                    // release on the button that was actually pressed, without selecting on down.
                    p.currentTarget.setPointerCapture(p.pointerId);
                    cancelScrollMotion();
                  }}
                  onPointerCancel={() => void (press.current = null)}
                  onKeyDown={() => { pressedWith.current = 'key'; press.current = null; eventsFrame.pointer.active = false; }}
                  // (Lit by a mouse moving over it — not by the browser's own enter when the page changes
                  // under a pointer left still, as a touch screen's is.)
                  onPointerMove={(p) => {
                    const down = press.current;
                    if (down && down.id === p.pointerId && Math.hypot(p.clientX - down.x, p.clientY - down.y) > 10) down.moved = true;
                    if (p.pointerType === 'mouse' && eventsFrame.hover !== i) light(i);
                  }}
                  onPointerLeave={(p) => p.pointerType === 'mouse' && unlight(i)}
                  onFocus={() => eventsFrame.hover !== i && light(i)}
                  onBlur={() => unlight(i)}
                  onClick={(e) => {
                    const dragged = e.detail > 0 && press.current?.moved;
                    press.current = null;
                    if (!dragged) choose(i);
                  }}
                />
              </li>
            ))}
          </ol>
          {touch && (
            <div ref={wayIn} className="evx-focusbar" data-on={ev ? 'true' : 'false'}>
              {ev && (
                <>
                  <p className="evx-focusbar-name">
                    <span className="evx-label-num">{pad2(focusBay + 1)}</span> <span className="evx-focusbar-title">{ev.title}</span>
                    <span className="evx-focusbar-kind">{ev.kind}</span>
                  </p>
                  <button type="button" className="evx-focusbar-visit" onClick={() => go(focusBay)}>
                    <span className="evx-br">[</span> Visit {ev.title} <span className="evx-arrow">→</span> <span className="evx-br">]</span>
                  </button>
                </>
              )}
            </div>
          )}
          <div ref={crew} className="evx-crew" data-away={touch && ev ? 'true' : 'false'}>
            <p className="evx-crew-hint">{visiting && selected >= 0 && !touch ? `Entering ${EVENTS[selected].title}. Scroll to control the approach` : `${touch ? 'Tap' : 'Click'} a room to enter, or go on`}</p>
            <button type="button" className="hud-btn glass evx-crew-btn" onClick={() => visitCrew()}>
              Meet the Crew
              <kbd className="only-keys" aria-hidden="true">Space</kbd>
              <svg viewBox="0 0 16 10" width="14" height="9" aria-hidden="true">
                <path d="M2 2l6 6 6-6" />
              </svg>
            </button>
          </div>
        </section>

        <div ref={label} className="evx-label" aria-hidden="true" data-on="false">
          {ev && <span className="evx-label-text">[Visit {ev.title}]</span>}
        </div>

        <div ref={hint} className="evx-room-hint" data-on="false" aria-hidden="true" role="status" aria-live="polite" aria-atomic="true"
          onAnimationEnd={(e) => {
            if (e.target !== e.currentTarget) return;
            // Presentation completion retires only this veil; it never navigates.
            put(e.currentTarget, 'data-on', 'false');
            put(e.currentTarget, 'aria-hidden', 'true');
          }}>
          <p ref={said}>{touch ? 'Tap a room to explore more' : 'Hover over the rooms to explore more'}</p>
        </div>

        <button
          ref={cue}
          type="button"
          className="hud-btn glass evx-cue"
          data-on="false"
          inert
          onClick={(e) => {
            readRecord();
            // (Pressed without a finger or a mouse — read aloud, or from a keyboard: on with the record's name, once it is up.)
            if (!e.detail) window.setTimeout(() => record.current?.querySelector<HTMLElement>('.evx-title')?.focus({ preventScroll: true }), 1300);
          }}
        >
          <span>Scroll down for more info</span>
          <svg viewBox="0 0 16 10" width="14" height="9" aria-hidden="true">
            <path d="M2 2l6 6 6-6" />
          </svg>
        </button>
        {!own && sheet}
      </div>
      {own && (
        <div ref={inPage} className="evx evx-own" data-phase={phase}>
          {sheet}
        </div>
      )}
    </>
  );
}
