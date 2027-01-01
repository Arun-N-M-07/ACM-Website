/**
 * Who has been here before. A visitor who has once travelled the whole journey is shown the pages first from then on
 * (Read as Page), with the journey a press away; until then, the front door and its two ways in.
 *
 * It is one word in this browser's own storage, and nothing depends on its being there: where storage is off or has been
 * emptied, the visitor is simply new again.
 */
import { OPENS, SEEN, UNTIL } from './crossing';

const KEY = 'acm-ceg-journey';
const DONE = 'done';
/** The front door asked for by name (from the pages): it is shown, whoever asks. */
export const FRONT_DOOR = '/?choose';

/** Remembers it, where anything can be kept. */
export function rememberJourney() {
  try {
    localStorage.setItem(KEY, DONE);
  } catch {
    // (New again, the next time.)
  }
}

/** The journey's end, in its address: /journey#end is opened there, out of what lies between it and the pages (components/experience/passage). */
export const THE_END = 'end';

const FROM = 'acm-ceg-from';
const TO = 'acm-ceg-to';
/** Said to the other one just now, it is still meant (ms). */
const LATELY = 5000;
/**
 * What the one document says to the other as it goes over into it: in the tab's own storage; and in the browser's, with when that was. (A
 * page Firefox has had before finds the tab's as that was when it was last there. So the newer of the two is what counts.)
 */
const say = (key: string, what: string) => {
  try {
    sessionStorage.setItem(key, what);
    localStorage.setItem(key, `${Date.now()} ${what}`);
  } catch {
    // (The other side is simply there.)
  }
};
/** …and the other one is told the once. (The same runs as text, too, before anything is shown.) */
const HEARD = `function heard(key){var tab=sessionStorage,all=localStorage,said=tab.getItem(key),too=all.getItem(key);tab.removeItem(key);all.removeItem(key);
if(too){var at=too.indexOf(' ');if(Date.now()-too.slice(0,at)<${LATELY})said=too.slice(at+1)}return said}`;
const heard = (key: string) => {
  try {
    let said = sessionStorage.getItem(key);
    const too = localStorage.getItem(key);
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
    if (too) {
      const at = too.indexOf(' ');
      if (Date.now() - Number(too.slice(0, at)) < LATELY) said = too.slice(at + 1);
    }
    return said;
  } catch {
    return null;
  }
};
/** The journey, going over to the pages: from its end, or from somewhere on the way; and when that began (lib/crossing). */
export const sayWhereFrom = (where: 'end' | 'journey', began: number) => say(FROM, `${where} ${began}`);
/** …and a page the browser had kept asks (once). */
export const wasSent = () => {
  const [where, began] = (heard(FROM) ?? '').split(' ');
  return where ? { where, began: Number(began) } : null;
};

/** For this long (ms) after it was asked for, the journey's end is what is meant. */
const SOON = 30000;
/** The pages, going up into the journey: to its end, wherever it had been left; and when that began. */
export const askForTheEnd = (began: number) => say(TO, String(began));
/** …and a journey the browser had kept asks whether, and when (once). */
export const endAskedFor = () => {
  const began = Number(heard(TO));
  return Date.now() - began < SOON ? began : null;
};

/**
 * These run as text in the page, before anything of it is shown, so there is no flash of the wrong one.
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
/**
 * …and one come to straight from the journey is marked with where in it that was (page.css: data-from), and opens at its top, also one
 * the browser had been at before, further down. From the journey's end the mosaic stands over it in its very first picture (components/mosaic: SHOW), and opens
 * once it has stood there long enough (lib/crossing) and there is something to open on: the page's words in their own letters, and the photographs it begins with
 * (or, with a slow connection, PATIENCE ms after that). From anywhere else it comes up out of the dark. Before it comes there is nothing of
 * it to be scrolled (data-held), nor for as long as a finger that was on the glass before it still is. A fresh touchstart releases any inherited
 * contact before that new gesture runs: the old document may never have delivered its final touchend.
 *
 * (`comeUp` is there for a page that the browser has kept, too, and that is come to again: TwoWays.)
 */
const PATIENCE = 1600;
export const COME_UP = `(function(){var root=document.documentElement,page=root.dataset,finger,comes,timer,turn=0;
function mosaic(){return document.querySelector('.mosaic')}
function free(){if(comes&&!finger&&page.held!==undefined){delete page.held;scrollTo(0,0)}}
function there(){comes=1;free();clearTimeout(timer);delete page.arriving;history.scrollRestoration='auto';if(window.passagePicture)window.passagePicture.clear()}
function whole(then){var once=function(){if(then){var go=then;then=0;go()}};setTimeout(once,${PATIENCE});
function read(){var all=[].filter.call(document.querySelectorAll('main img'),function(i){var at=i.getBoundingClientRect();return at.width&&at.top<innerHeight});
Promise.all([document.fonts&&document.fonts.ready].concat(all.map(function(i){return i.decode&&i.decode().catch(function(){})}))).then(once,once)}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',read);else read()}
window.comeUp=function(where,began){var mine=++turn,from=performance.now();finger=comes=0;page.from=page.arriving=where;history.scrollRestoration='manual';
var stands=Math.min(${UNTIL},Math.max(${SEEN},${UNTIL}-(Date.now()-began)));clearTimeout(timer);
if(where!=='end')return void(timer=setTimeout(there,stands+4000));page.held='';
var kept=mosaic();if(kept&&kept.dataset.is){kept.dataset.way='up';kept.dataset.is='waits'}
whole(function(){timer=setTimeout(function(){requestAnimationFrame(function(){var over=mosaic();if(mine!==turn)return;if(!over||!over.dataset.is)return there();comes=1;free();
over.dataset.way='up';over.removeAttribute('data-coloured');over.dataset.is='opens';timer=setTimeout(function(){delete over.dataset.is;there()},${OPENS}+40)})},Math.max(0,stands-performance.now()+from))})};
addEventListener('touchstart',function(e){finger=0;free();finger=e.touches.length},{passive:true});
addEventListener('touchmove',function(){finger=1},{passive:true});
['touchend','touchcancel'].forEach(function(t){addEventListener(t,function(e){finger=t==='touchcancel'?0:e.touches.length;free()},{passive:true})});
['animationstart','animationend'].forEach(function(t){addEventListener(t,function(e){if(page.arriving!=='journey'||e.animationName!=='dark-comes')return;comes=1;if(t==='animationend')there();else free()})});
try{${HEARD}
var from=(heard('${FROM}')||'').split(' ');if(from[0])comeUp(from[0],from[1])}catch(e){}})()`;
declare global {
  interface Window {
    comeUp?: (where: string, began: number) => void;
  }
}
/** At the journey: opened at its end, the mosaic stands over it from the first (journey.css: data-home). */
export const COME_HOME = `(function(){try{${HEARD}
var asked=parseFloat(heard('${TO}'));
if(location.hash==='#${THE_END}'||Date.now()-asked<${SOON})document.documentElement.dataset.home=''}catch(e){}})()`;
