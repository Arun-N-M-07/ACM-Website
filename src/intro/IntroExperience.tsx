'use client';
/**
 * The opening's layer of the page — the very little interface it allows
 * itself. It takes no input: the page's own scroll (Lenis, as everywhere in
 * the journey) moves the opening, and nothing here intercepts it.
 *
 *   – "Skip intro", bottom right
 *   – the story's words (and the chapter's name) for assistive technology,
 *     announced as each becomes legible
 *
 * The mark, the sound and Explore are the journey's own bar, here as everywhere
 * (components/experience/TopBar); how to go on is said, when it is wanted, by
 * its cue (TravelCue).
 */
import { skipIntro } from './controller';
import { useIntro } from './state';
import { STORY_LINES } from './story/fragments';

export function IntroExperience() {
  const active = useIntro((s) => s.active);
  const line = useIntro((s) => s.line);

  return (
    <div className="intro-layer" data-running={active}>
      {active && (
        <button
          type="button"
          className="hud-btn glass intro-skip"
          onClick={(e) => {
            skipIntro();
            e.currentTarget.blur();
          }}
        >
          Skip intro
          <svg className="solid" viewBox="0 0 22 14" width="20" height="13" aria-hidden="true">
            <path d="M2 2v10l7.500-5zM10.500 2v10l7.500-5zM20.500 2v10" />
          </svg>
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {active && line >= 0 ? STORY_LINES[line].text : ''}
      </p>
    </div>
  );
}
