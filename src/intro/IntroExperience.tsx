'use client';
/**
 * The opening's layer of the page — the very little interface it allows
 * itself. It takes no input: the page's own scroll (Lenis, as everywhere in
 * the journey) moves the opening, and nothing here intercepts it.
 *
 *   – "Skip intro", bottom right; and opposite it, the sound (the top bar,
 *     with its own, waits for the Events)
 *   – the story's words (and the chapter's name) for assistive technology,
 *     announced as each becomes legible
 *
 * How to go on is said, when it is wanted, by the journey's own cue
 * (components/experience/TravelCue).
 */
import { SoundToggle } from '@/components/experience/SoundToggle';
import { skipIntro } from './controller';
import { useIntro } from './state';
import { STORY_LINES } from './story/fragments';

export function IntroExperience() {
  const active = useIntro((s) => s.active);
  const line = useIntro((s) => s.line);

  return (
    <div className="intro-layer" data-running={active}>
      {active && (
        <div className="intro-sound">
          <SoundToggle />
        </div>
      )}
      {active && (
        <button
          type="button"
          className="hud-btn intro-skip"
          onClick={(e) => {
            skipIntro();
            e.currentTarget.blur();
          }}
        >
          Skip intro
          <svg viewBox="0 0 20 16" width="18" height="15" aria-hidden="true">
            <path d="M1 2l6.5 6L1 14M9 2l6.5 6L9 14M18.5 2v12" />
          </svg>
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {active && line >= 0 ? STORY_LINES[line].text : ''}
      </p>
    </div>
  );
}
