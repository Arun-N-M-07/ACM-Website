'use client';
/**
 * How far along the journey is. On a small screen, a line along its top (JourneyLine). Where there is room, in the bar beside
 * the mark, the chapter's name and a part for each chapter, which fills as it is travelled (ChapterBar) — and each part is
 * the way to its chapter: pointed at, it says which. Nothing of either stands over the picture.
 *
 * Both are drawn from the one measure (journey.ts) of the one damped progress the camera itself follows, so neither can
 * disagree with the scene, or with the other.
 */
import { useRef, useState } from 'react';
import { CHAPTERS, type ChapterId } from '@/config/timeline';
import { useExperience } from '@/store/experience';
import { journeyAt } from './journey';
import { goToChapter } from './navigation';
import { useProgressFrame } from './useProgressFrame';

const PARTS = CHAPTERS.length;

/** The line along the top: a part for each chapter, filling as the journey goes. (Where the bar has them, it is only read out.) */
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
    const now = String(Math.round(whole * 100));
    if (line.current && now !== shown.current.now) line.current.setAttribute('aria-valuenow', (shown.current.now = now));
  });
  if (phase === 'loading' || phase === 'ready') return null;
  return (
    <div ref={line} className="journey-line" role="progressbar" aria-label="The journey" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}
      aria-valuetext={CHAPTERS.find((c) => c.id === chapter)?.label} style={{ ['--parts' as string]: PARTS }}>
      <span ref={fill} />
    </div>
  );
}

/** The chapter's name and the way there is, in the bar. */
export function ChapterBar() {
  const chapter = useExperience((s) => s.chapter);
  /** The part pointed at, or reached by the keyboard: the name is its chapter's meanwhile. */
  const [over, setOver] = useState<ChapterId | null>(null);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const shown = useRef<string[]>([]);

  useProgressFrame((p) => {
    const at = journeyAt(p) * PARTS;
    for (let i = 0; i < PARTS; i++) {
      const scale = `scaleX(${Math.min(1, Math.max(0, at - i)).toFixed(3)})`;
      const el = fills.current[i];
      if (el && shown.current[i] !== scale) el.style.transform = shown.current[i] = scale;
    }
  });

  return (
    <nav className="way" aria-label="Chapters">
      <p className="way-name" data-over={over !== null && over !== chapter} aria-hidden="true">
        {CHAPTERS.find((c) => c.id === (over ?? chapter))?.label}
      </p>
      <p className="sr-only" aria-live="polite">{CHAPTERS.find((c) => c.id === chapter)?.label}</p>
      <ol>
        {CHAPTERS.map((c, i) => (
          <li key={c.id} className={c.id === chapter ? 'active' : ''}>
            <button
              type="button"
              aria-current={c.id === chapter ? 'step' : undefined}
              aria-label={c.label}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(c.id)}
              onPointerLeave={() => setOver(null)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOver(c.id)}
              onBlur={() => setOver(null)}
              onClick={(e) => {
                goToChapter(c.id);
                // Hand focus back to the page so Space travels on instead of pressing this again.
                if (e.detail > 0) {
                  e.currentTarget.blur();
                  document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true });
                }
              }}
            >
              <span className="way-part">
                <span ref={(el) => { fills.current[i] = el; }} />
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
