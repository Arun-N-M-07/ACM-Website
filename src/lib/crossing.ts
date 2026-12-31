/**
 * The way over, from the journey's last card to the chapter's page, and back (components/experience/passage; components/page/TwoWays). The next
 * scroll there sets it going; from then on it goes by itself, whatever the hand does, whichever way:
 *
 *   0 … THERE       stationary micro-grain layers dissolve the outgoing document (components/mosaic)
 *   THERE … UNTIL   it briefly covers the document handoff; the incoming document has the same surface in its first picture
 *   …and OPENS       it opens on the other one, which takes so long
 *
 * Each of the two has its half of it, and is told when it began (lib/visits): what the other one took to come is taken from how long it stands. It never opens
 * on something that isn't there yet: then it stands a little longer. (How it moves is components/mosaic/mosaic.css: change its times there, and here.)
 */
export const THERE = 960;
export const UNTIL = 1040;
export const OPENS = 1000;
/** From anywhere else in the journey there is only the dark between the two, and that is there, or gone, so soon. */
export const DARKENS = 720;
/** However late the other one comes, it is seen standing there for this long (ms). */
export const SEEN = 80;
/** How long it still stands, on a way over that began at `began` (by the clock: Date.now()). */
export const stillStands = (began: number) => Math.min(UNTIL, Math.max(SEEN, UNTIL - (Date.now() - began)));
