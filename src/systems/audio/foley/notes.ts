/**
 * The one key everything on the site is in: B flat minor, the soundtrack's (it was measured: docs/SOUND.md), and for the pages D flat major, which has
 * the same notes and none of the dark. So whatever sounds, sounds with whatever else does.
 */
const at = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** In hertz; the number is the octave. */
export const Bb0 = at(22);
export const F1 = at(29);
export const Bb1 = at(34);
export const Db2 = at(37);
export const F2 = at(41);
export const Ab2 = at(44);
export const Bb2 = at(46);
export const Db3 = at(49);
export const Eb3 = at(51);
export const F3 = at(53);
export const Ab3 = at(56);
export const Bb3 = at(58);
export const Db4 = at(61);
export const Eb4 = at(63);
export const F4 = at(65);
export const Ab4 = at(68);
export const Bb4 = at(70);
export const C5 = at(72);
export const Db5 = at(73);
export const Eb5 = at(75);
export const F5 = at(77);
export const Ab5 = at(80);
export const Bb5 = at(82);
export const Db6 = at(85);
export const Eb6 = at(87);
export const F6 = at(89);
export const Ab6 = at(92);
export const Bb6 = at(94);
export const Db7 = at(97);
export const F7 = at(101);
export const Bb7 = at(106);
export const F8 = at(113);
