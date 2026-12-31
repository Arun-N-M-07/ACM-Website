/** Identical opaque surface in the outgoing and incoming document's first picture. */
export const KEPT = 'acm-ceg-dissolve-v1';
export const SURFACE = '<b class="passage-surface"><i style="--start:0ms;--leave:300ms"></i><i style="--start:150ms;--leave:200ms"></i><i style="--start:300ms;--leave:100ms"></i><i style="--start:450ms;--leave:0ms"></i></b>';
export const SHOW = `(function(){var root=document.documentElement,on=root.dataset,at=document.querySelector('.mosaic');
if(!at||on.home!==''&&on.from!=='end')return;at.innerHTML='${SURFACE}';at.dataset.for=innerWidth+'x'+at.offsetHeight;
at.dataset.way=on.home===''?'down':'up';at.dataset.is='waits'})()`;
