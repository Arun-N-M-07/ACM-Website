/**
 * What is heard of the ice: it crackles while a cursor goes over it, as loud as that is fast, and dies away when it stops or has left.
 * There is one sound for all the cards (systems/audio/foley/ice.ts), always the same, and only this turns it up and down: so nothing can pile
 * up, however often one is touched. PlaceSounds plays it, if the visitor wants sound at all.
 */
import { ICE } from './config';

/** How loud it is just now (0..1). */
export const iceSound = { level: 0 };

/** `pace`: the cursor's over the ice (heights of the window a second; 0: at rest, or not on it). */
export function hear(pace: number, dt: number) {
  const { bend, rise, fall } = ICE.sound;
  const to = pace > 0 ? 1 - Math.exp(-((pace / ICE.sound.pace) ** bend)) : 0;
  const { level } = iceSound;
  if (!to && !level) return;
  const next = level + (to - level) * (1 - Math.exp(-dt * (to > level ? rise * pace : 1 / fall)));
  iceSound.level = !to && next < 1e-4 ? 0 : next;
}
