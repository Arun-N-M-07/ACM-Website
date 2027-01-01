import { HALVES } from '@/components/sign/strokes';

/** Original pen strokes: the same finished signature in both documents' covered picture. */
export const KEPT = 'acm-ceg-dissolve-v1';
const sign = '<span class="sign">' + HALVES.map(({ box, pen }) => '<svg viewBox="' + box + '" focusable="false">' + ['translate(-0.85 0.64)', 'translate(0.85 -0.64)'].map((slant) => '<g transform="' + slant + '">' + pen.map(([d, at, takes]) => '<path d="' + d + '" pathLength="1" style="--at:' + at + ';--takes:' + takes + '"/>').join('') + '</g>').join('') + '</svg>').join('') + '</span>';
export const SURFACE = '<b class="passage-surface"><i style="--start:0ms;--leave:300ms"></i><i style="--start:150ms;--leave:200ms"></i><i style="--start:300ms;--leave:100ms"></i><i style="--start:450ms;--leave:0ms"></i><span class="passage-credit">' + sign + '<span class="sign-role">(Web Dev Team)</span></span></b>';
export const SHOW = `(function(){var root=document.documentElement,on=root.dataset,at=document.querySelector('.mosaic');
if((on.home===''||on.from==='end'||on.from==='journey')&&window.passagePicture)window.passagePicture.arm();
if(!at||on.home!==''&&on.from!=='end')return;at.innerHTML=${JSON.stringify(SURFACE)};at.dataset.for=innerWidth+'x'+at.offsetHeight;
at.dataset.way=on.home===''?'down':'up';at.dataset.is='waits'})()`;
