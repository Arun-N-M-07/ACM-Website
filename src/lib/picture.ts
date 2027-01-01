/** Preserve the covered picture across a document swap; opt in only while the passage owns navigation. */
const STYLE = '@view-transition{navigation:auto}::view-transition-group(root){animation:none}::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}';

// The snapshot only bridges the documents. Once the incoming markup is present, its own covered surface takes over;
// waiting for a browser animation's completion must never become an input lock (notably after an iPhone gesture).
export const PICTURE_BRIDGE = `(function(){var id='passage-picture';
window.passagePicture={arm:function(){if(document.getElementById(id))return;var style=document.createElement('style');style.id=id;style.textContent=${JSON.stringify(STYLE)};document.head.appendChild(style)},clear:function(){var style=document.getElementById(id);if(style)style.remove()}};
['pageswap','pagereveal'].forEach(function(type){addEventListener(type,function(e){var view=e.viewTransition;if(!view)return;view.ready.catch(function(){});if(type==='pagereveal'){var release=function(){view.skipTransition()};if(document.readyState==='loading')addEventListener('DOMContentLoaded',release,{once:true});else release()}})})})();`;

declare global {
  interface Window {
    passagePicture?: { arm(): void; clear(): void };
  }
}
