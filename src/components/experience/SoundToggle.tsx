'use client';
/**
 * The sound, on or off: a speaker that sounds or is struck through, and the word for it. There only when there is a
 * soundtrack to play.
 */
import { MUSIC } from '@/config/music';
import { isAvailable } from '@/content/media';
import { useExperience } from '@/store/experience';
import { music } from '@/systems/audio/music';

export function SoundToggle() {
  const on = useExperience((s) => s.musicOn);
  const set = useExperience((s) => s.set);
  if (!isAvailable(MUSIC.src)) return null;
  return (
    <button
      type="button"
      className="hud-btn sound"
      role="switch"
      aria-checked={on}
      title={on ? `${MUSIC.title} — ${MUSIC.artist}` : undefined}
      onClick={(e) => {
        set({ musicOn: !on });
        // (Inside the press: a browser lets sound start only there.)
        if (on) music.disable();
        else void music.enable();
        // Pressed with the pointer, it lets go of the keyboard: Space travels on.
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path className="sound-box" d="M4 9.2v5.6h3.7l5 4.2V5L7.7 9.2z" />
        {on ? <path className="sound-waves" d="M16 8.9a4.4 4.4 0 0 1 0 6.2M18.7 6.2a8.2 8.2 0 0 1 0 11.6" /> : <path className="sound-waves" d="M16.4 9.6l4.8 4.8M21.2 9.6l-4.8 4.8" />}
      </svg>
      <span className="sound-word">Sound</span> <span aria-hidden="true">{on ? 'on' : 'off'}</span>
    </button>
  );
}
