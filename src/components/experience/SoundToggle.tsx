'use client';
/**
 * The sound, on or off: a speaker that sounds or is struck through, and the word for it. (The front door and the pages have one of their own: components/sound.)
 */
import { MUSIC } from '@/config/music';
import { say } from '@/lib/hearing';
import { Speaker } from '@/components/sound/Speaker';
import { useExperience } from '@/store/experience';
import { playSoon } from '@/systems/audio/foley';
import { music } from '@/systems/audio/music';
import { SCORE } from './entry';

export function SoundToggle() {
  const on = useExperience((s) => s.musicOn);
  const set = useExperience((s) => s.set);
  return (
    <button
      type="button"
      className="hud-btn sound"
      role="switch"
      aria-checked={on}
      title={on && SCORE ? `${MUSIC.title} — ${MUSIC.artist}` : undefined}
      onClick={(e) => {
        set({ musicOn: !on });
        say(!on);
        // (Inside the press: a browser lets sound start only there.)
        if (on) music.disable();
        else {
          if (SCORE) void music.enable();
          else music.open();
          playSoon('on', {}, 1.5);
        }
        // Pressed with the pointer, it lets go of the keyboard: Space travels on.
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <Speaker on={on} />
      <span className="sound-word">Sound</span> <span aria-hidden="true">{on ? 'on' : 'off'}</span>
    </button>
  );
}
