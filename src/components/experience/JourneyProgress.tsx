'use client';
/**
 * How far along the journey is, twice: a line along the top of every screen, all the way (JourneyLine), and beside it,
 * where there is room, the chapter rail — a track with a tick per chapter, the active one named, and the percentage; each
 * tick is the way to its chapter. Both are drawn from the one measure (journey.ts) of the one damped progress the camera
 * itself follows, so neither can disagree with the scene, or with the other.
 *
 * The rail's ticks are evenly spaced but the chapters are not (the opening is long, the portal short): within chapter i the
 * fill runs from tick i to the next in proportion to how far through that chapter the journey is — it always meets the
 * active chapter's tick — and past the last tick, to the percentage, through the Crew.
 */
import { useRef } from 'react';
import { CHAPTERS, isIntroChapter } from '@/config/timeline';
import { useExperience } from '@/store/experience';
import { journeyAt } from './journey';
import { goToChapter } from './navigation';
import { useProgressFrame } from './useProgressFrame';

const percent = (whole: number) => Math.round(whole * 100);

/** The line along the top: a part for each chapter, filling as the journey goes. */
export function JourneyLine() {
  const phase = useExperience((s) => s.phase);
  const chapter = useExperience((s) => s.chapter);
  const line = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  // (Written only when they change: an unchanged style or attribute still costs a style pass, every frame.)
  const shown = useRef({ fill: '', now: '' });
  useProgressFrame((p) => {
    const whole = journeyAt(p);
    const scale = `scaleX(${whole.toFixed(4)})`;
    if (fill.current && scale !== shown.current.fill) fill.current.style.transform = shown.current.fill = scale;
    const now = String(percent(whole));
    if (line.current && now !== shown.current.now) line.current.setAttribute('aria-valuenow', (shown.current.now = now));
  });
  if (phase === 'loading' || phase === 'ready') return null;
  const at = CHAPTERS.find((c) => c.id === chapter);
  return (
    <div ref={line} className="journey-line" role="progressbar" aria-label="The journey" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} aria-valuetext={at ? `Chapter ${at.number}, ${at.label}` : undefined}
      style={{ ['--parts' as string]: CHAPTERS.length }}>
      <span ref={fill} />
    </div>
  );
}

export function ChapterRail() {
  const chapter = useExperience((s) => s.chapter);
  const phase = useExperience((s) => s.phase);
  const fill = useRef<HTMLSpanElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const shown = useRef({ fill: '', count: '' });

  useProgressFrame((p) => {
    const was = shown.current;
    const whole = journeyAt(p);
    const scale = `scaleY(${whole.toFixed(4)})`;
    if (fill.current && scale !== was.fill) fill.current.style.transform = was.fill = scale;
    const count = `${String(percent(whole)).padStart(2, '0')}%`;
    if (counter.current && count !== was.count) counter.current.textContent = was.count = count;
  });

  if (phase === 'loading' || phase === 'ready') return null;
  return (
    <nav className="rail" aria-label="Chapters" data-film={isIntroChapter(chapter) ? 'true' : 'false'}>
      <ol>
        {CHAPTERS.map((c, i) => (
          <li key={c.id} className={c.id === chapter ? 'active' : ''}>
            <button
              onClick={(e) => {
                goToChapter(c.id);
                // Hand focus back to the page so Space scrolls instead of re-pressing this.
                if (e.detail > 0) {
                  e.currentTarget.blur();
                  document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true });
                }
              }}
              aria-current={c.id === chapter ? 'step' : undefined}
              aria-label={`${c.number} ${c.label}`}
            >
              <span className="label" aria-hidden="true">
                {c.label}
              </span>
              <span className="num" aria-hidden="true">
                {c.number}
              </span>
              <span className="tick" aria-hidden="true" />
            </button>
            {i === 0 && (
              <span className="rail-track" aria-hidden="true">
                <span ref={fill} className="rail-fill" />
              </span>
            )}
          </li>
        ))}
      </ol>
      <span ref={counter} className="rail-percent" aria-hidden="true">
        00%
      </span>
    </nav>
  );
}
