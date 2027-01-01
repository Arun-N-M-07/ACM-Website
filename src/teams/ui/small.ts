/** Which screens have the Crew's small layout. (The same words as in teams.css and cards.css: change one, change the others.) */

/** A phone lying on its side. */
export const SIDEWAYS = '(orientation: landscape) and (max-height: 520px)';
/** A phone, either way up, and a tablet held upright. */
export const SMALL = `(max-width: 760px), (max-aspect-ratio: 9/10), ${SIDEWAYS}`;
