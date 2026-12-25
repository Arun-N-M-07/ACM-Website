/**
 * Who has been here before. A visitor who has once travelled the whole journey is shown the pages first from then on
 * (Read as Page), with the journey a press away; until then, the front door and its two ways in.
 *
 * It is one word in this browser's own storage, and nothing depends on its being there: where storage is off or has been
 * emptied, the visitor is simply new again.
 */
const KEY = 'acm-ceg-journey';
const DONE = 'done';
/** The front door asked for by name (from the pages): it is shown, whoever asks. */
export const FRONT_DOOR = '/?choose';

export function journeyDone(): boolean {
  try {
    return localStorage.getItem(KEY) === DONE;
  } catch {
    return false;
  }
}

/** Remembers it. False where nothing can be kept. */
export function rememberJourney(): boolean {
  try {
    localStorage.setItem(KEY, DONE);
    return localStorage.getItem(KEY) === DONE;
  } catch {
    return false;
  }
}

/**
 * Both of these run as text in the page, before anything of it is shown, so there is no flash of the wrong one.
 *
 * At the front door: straight on to the pages, for whoever has done the journey. Not when they have asked for the door
 * itself, come Back to it, or been sent somewhere by the address (a room, a chapter: start.ts passes those on).
 */
export const TO_THE_PAGES = `(function(){try{
if(localStorage.getItem('${KEY}')!=='${DONE}'||location.hash||/[?&](choose|debug|quality)\\b/.test(location.search))return;
var v=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];
if(v&&v.type==='back_forward'||sessionStorage.getItem('acm-ceg-intro-back')||sessionStorage.getItem('acm-ceg-intro-going'))return;
document.documentElement.style.visibility='hidden';location.replace('/archive');
}catch(e){}})()`;
/** On the pages: the way to the journey is then the way back to it (page.css: data-journey). */
export const MARK_RETURNING = `try{if(localStorage.getItem('${KEY}')==='${DONE}')document.documentElement.dataset.journey='done'}catch(e){}`;
