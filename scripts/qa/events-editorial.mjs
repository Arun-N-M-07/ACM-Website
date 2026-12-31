// Editorial-only QA. Debug jumps set fixtures; real wheel/swipe input tests
// ownership, reversal and settling. No test clocks are added to the application.
//   node scripts/qa/events-editorial.mjs [base] [outDir] [sections]
// sections: a comma-separated list of layouts, phones, layers, finger, reduced, safari. (safari — the same reading, and the way in and
// out by touch, in Safari's engine — is where there is Playwright, and is said to be skipped where there isn't: see the head of
// scripts/qa/browsers.mjs.)
//
// Where there is a mouse the record is a sheet moved from the frame, over a room that goes down under it. Under a finger it
// lies in the page itself (.evx-own; ScrollTimeline.layInPage) and the browser scrolls it, over a room that stands still.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3304', out = '/tmp/acm-events-editorial-qa', only = ''] = process.argv;
mkdirSync(out, { recursive: true });
const sections = new Set((only || 'layouts,phones,layers,finger,reduced,safari').split(','));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const passed = [], failures = [], errors = [], observations = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, label, detail) => (ok ? passed : failures).push(ok ? label : `${label}: ${JSON.stringify(detail)}`);
const titles = ['C.O.D.E', 'Tech Talks', 'MasterClass', 'Head Start', 'PatternX', 'CodeX', 'Prodigy', 'Open Source Mentorship Program', 'CodHer'];

async function boot(w, h, touch = false, reduced = false) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
  if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/audio/')) errors.push(`${r.status()} ${r.url()}`); });
  await p.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.loader[data-state="ready"]', { timeout: 240000 });
  await p.click('[aria-label="Enter silently"]');
  await wait(900);
  return p;
}
async function snap(p) {
  return p.evaluate(() => {
    const a = window.__acm, s = a.events.snapshot();
    const sheet = document.querySelector('.evx-sheet'), title = sheet.querySelector('.evx-title');
    const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
    const font = getComputedStyle(title);
    const all = [...sheet.querySelectorAll('h2,h3,p,dt,dd,a,button,li')];
    return {
      ...s, y: scrollY, sheet: rect(sheet), title: rect(title), text: title.textContent,
      label: rect(sheet.querySelector('.evx-meta')), back: rect(sheet.querySelector('.evx-toplink')), bar: rect(document.querySelector('.topbar .bar')), height: a.events.record.height, screen: a.events.record.screen,
      camera: a.teams.camera(), bay: a.events.bay(4), fade: a.fx.fade,
      canvas: rect(document.querySelector('canvas')), overflow: document.documentElement.scrollWidth > innerWidth,
      // (On a small screen some of it is only read out: a pixel wide.)
      localOverflow: all.filter((e) => { if (e.offsetWidth === 1) return false; const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2; }).map((e) => e.className),
      font: { family: font.fontFamily, weight: font.fontWeight, size: parseFloat(font.fontSize), line: parseFloat(font.lineHeight), spacing: parseFloat(font.letterSpacing), color: font.color },
      globalFont: getComputedStyle(document.querySelector('.topbar') ?? document.body).fontFamily,
      parts: [...sheet.querySelectorAll('.evx-split')].map((e) => ({ h: e.offsetHeight, margin: parseFloat(getComputedStyle(e).marginTop) })),
      links: [...sheet.querySelectorAll('.evx-rowlink')].filter((a) => getComputedStyle(a).visibility === 'visible' && a.offsetWidth && getComputedStyle(a.closest('ul')).opacity !== '0').length,
      // In the page itself: and where its way back is held then.
      own: !!sheet.closest('.evx-own'), held: parseFloat(getComputedStyle(sheet.querySelector('.evx-meta')).top) || 0,
    };
  });
}
async function fixture(p, i, screens = 0) {
  await p.evaluate((i) => { const a = window.__acm; a.jump(a.events.hubRest); }, i);
  await wait(220);
  await p.evaluate((i) => { const a = window.__acm; a.events.room(i); a.jump(a.events.at('room', 1)); }, i);
  await wait(400);
  await p.evaluate((screens) => { const a = window.__acm; a.jump(a.events.track.unfold.start + screens * a.events.record.screen / a.events.span); }, screens);
  await wait(400);
}
async function stop(p, label) {
  let last = await snap(p), stable = 0;
  for (let k = 0; k < 35; k++) {
    await wait(150); const now = await snap(p);
    stable = now.y === last.y && now.view.page === last.view.page ? stable + 1 : 0;
    last = now;
    if (stable >= 3) break;
  }
  const a = await snap(p); await wait(500); const b = await snap(p);
  check(a.y === b.y && a.view.page === b.view.page && a.bay.y0 === b.bay.y0 && a.value === a.target, `${label}: stopped navigation and both layers stay exactly still`, { a, b });
  return b;
}
async function layouts() {
  const p = await boot(1440, 900);
  for (const [w, h] of [[1440, 900], [1920, 1080], [1024, 768]]) {
    await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 }); await wait(500);
    for (let i = 0; i < titles.length; i++) {
      await fixture(p, i, 1);
      await p.evaluate(() => document.fonts.ready);
      const s = await snap(p), label = `${w}x${h} ${titles[i]}`;
      check(s.text === titles[i] && !s.overflow && !s.localOverflow.length, `${label}: complete title/content fit without horizontal overflow`, s.localOverflow);
      const broken = await p.evaluate(() => { const text = document.querySelector('.evx-title').firstChild, at = document.createRange(), out = []; for (const { index, 0: word } of text.data.matchAll(/\S+/g)) { at.setStart(text, index); at.setEnd(text, index + word.length); if (new Set([...at.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(word); } return out; });
      check(!broken.length, `${label}: no word of its name is broken`, broken);
      // (Prodigy's two forms and its page; CodHer's two. The others have none, until their reports are linked: content/reports.ts.)
      check(s.links === await p.evaluate(() => document.querySelectorAll('.evx-sheet .evx-rowlink').length) && s.links >= (i === 6 ? 3 : i === 8 ? 2 : 0), `${label}: every link it has can be seen`, s.links);
      check(s.label.y - s.sheet.y >= 15 && s.label.y - s.sheet.y < 18 && s.title.y - s.sheet.y < 165, `${label}: integrated number and title begin at the sheet edge`, { label: s.label, title: s.title, sheet: s.sheet });
      check(s.font.family.includes('Geist') && s.font.weight === '600' && Math.abs(s.font.line / s.font.size - 0.9) < 0.005 && Math.abs(s.font.spacing / s.font.size + 0.055) < 0.002, `${label}: scoped editorial font/weight/leading/tracking`, s.font);
      check(s.font.color === 'rgb(196, 196, 196)' && s.globalFont.includes('Geist'), `${label}: neutral editorial type; shared Geist typography`, { local: s.font.color, global: s.globalFont });
      check(s.parts.every((x) => x.margin <= 77), `${label}: sections use content rhythm, not viewport spacers`, s.parts);
      if ([0, 6, 7].includes(i) && w === 1440) await p.screenshot({ path: `${out}/${w}x${h}-${i + 1}-editorial.png` });
    }
  }
  await p.close();
}

// ─── Small screens: the record is laid out to be read there ──────────────────

/** Phones either way up, from the smallest there is to the largest, with a browser's own bars and without; a tablet upright. */
const SMALL = [[402, 740], [390, 664], [390, 844], [360, 640], [320, 568], [320, 640], [430, 932], [844, 390], [956, 440], [568, 320], [768, 1024]];

/**
 * In the page: event `i`'s record, gone to by the journey's own scroll, and everything in it that an eye or a thumb would trip
 * over: as it is laid out; at its first screen, half-way and at its end; and every part of it as it comes up.
 */
async function readRecord(i) {
  const a = window.__acm, K = a.events.track, sheet = document.querySelector('.evx-sheet'), css = getComputedStyle;
  const frames = (n) => new Promise((done) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f(); });
  const go = async (p) => { a.jump(p, 0, { fade: false }); await frames(3); };
  const own = !!sheet.closest('.evx-own'), whole = own ? sheet.closest('.evx-record') : sheet;
  await go(a.events.hubRest);
  a.events.room(i);
  await go(a.events.at('room', 1));
  for (let n = 0; n < 60 && a.events.record.height !== whole.offsetHeight; n++) await frames(1);
  const found = {}, say = (what, e, more = '') => (found[what] ??= new Set()).add(`${e.className || e.tagName}${more} “${e.textContent.trim().slice(0, 28)}”`);
  const pad = [css(sheet).paddingLeft, css(sheet).paddingRight].map(parseFloat), wide = sheet.clientWidth - pad[0] - pad[1];
  const box = (e) => { const { left, top, right, bottom, width, height } = e.getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
  // (What is only read out is one pixel wide.)
  const seen = (e) => { for (let n = e; n && n !== sheet; n = n.parentElement) if (css(n).display === 'none' || n.offsetWidth === 1) return false; return true; };
  const every = (s) => [...sheet.querySelectorAll(s)].filter(seen);

  // Every word.
  const text = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT), range = document.createRange();
  const lines = (n, from, to) => { range.setStart(n, from); range.setEnd(n, to); return [...range.getClientRects()].filter((r) => r.width > 0); };
  for (let n = text.nextNode(), before = null; n; n = text.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || !seen(e)) continue;
    if (parseFloat(css(e).fontSize) < 13) say('type under 13 px', e, ` ${css(e).fontSize}`);
    for (const r of lines(n, 0, n.length)) if (r.left < 16 || r.right > innerWidth - 16) say('at the very edge', e);
    for (const m of n.data.matchAll(/[^\s\u00a0]+/g)) {
      const parts = lines(n, m.index, m.index + m[0].length);
      if (parts.length > 1 && parts.at(-1).top > parts[0].top + 2) {
        // (Broken after a hyphen or a dash of its own, it isn't.)
        let at = 1;
        while (at < m[0].length && lines(n, m.index + at, m.index + at + 1)[0].top <= parts[0].top + 2) at++;
        if (!/[-–—/]/.test(m[0][at - 1])) say('a broken word', e, ` ${m[0].slice(0, at)}|${m[0].slice(at)}`);
      }
      // A line that begins with what stands between two things.
      if (/^[·→]$/.test(m[0])) {
        let j = m.index - 1;
        while (j >= 0 && /[\s\u00a0]/.test(n.data[j])) j--;
        const last = j >= 0 ? lines(n, j, j + 1)[0] : before;
        if (last && !e.closest('button') && last.bottom <= parts[0].top + 2) say('a line begins with what stands between two things', e, ` ${m[0]}`);
      }
    }
    const end = n.data.trimEnd().length;
    before = lines(n, end - 1, end)[0] ?? before;
  }
  for (const e of every('.evx-steps-sequence > li')) if (parseFloat(css(e, '::after').fontSize) < 13) say('type under 13 px', e, ' its number');
  // What is read for longer than a glance.
  for (const e of every('p, dd, li > span')) {
    if (e.textContent.trim().length < 80) continue;
    const size = parseFloat(css(e).fontSize), lead = parseFloat(css(e).lineHeight) / size, w = e.clientWidth || box(e).width;
    if (size < 16) say('a paragraph under 16 px', e, ` ${size}`);
    if (lead < 1.4) say('lines too close', e, ` ${lead.toFixed(2)}`);
    if (w < 239.5) say('a paragraph under 240 px wide', e, ` ${Math.round(w)}`);
    if (w < wide * 0.8) say('squeezed into a part of the width', e, ` ${Math.round(w)} of ${Math.round(wide)}`);
    if (parseFloat(css(e).fontWeight) > 450) say('a paragraph set as a headline', e, ` ${css(e).fontWeight}`);
  }
  // A step, a part of the programme, what it joins: what it is, and under that what is said of it.
  for (const li of every('.evx-steps > li, .evx-prog > li, .evx-related > li')) {
    const [title, note] = li.querySelectorAll(':scope > span');
    if (note && (box(note).top < box(title).bottom - 1 || Math.abs(box(note).left - box(title).left) > 1)) say('beside its title, not under it', li);
  }
  for (const a of sheet.querySelectorAll('.evx-rowlink')) if (css(a).visibility !== 'visible' || !box(a).width || css(a.closest('ul')).opacity === '0') say('a link that is not to be seen', a);
  for (const row of every('.evx-facts > div')) if (Math.abs(box(row.children[0]).top - box(row.children[1]).top) > 8) say('a fact not beside its label', row);
  for (const e of every('a, button')) if (box(e).height < 43.9) say('too low for a thumb', e, ` ${Math.round(box(e).height)}`);
  for (const e of every('*')) if (e.clientWidth && css(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1) say('wider than its place', e, ` ${e.scrollWidth} in ${e.clientWidth}`);
  // The rhythm of it: nothing run together, no holes.
  const blocks = [...sheet.querySelectorAll('.evx-name, .evx-kind, .evx-opening, .evx-split:not(.evx-kind)')].map(box).sort((x, y) => x.top - y.top);
  blocks.forEach((b, k) => { const gap = k ? b.top - blocks[k - 1].bottom : 8; if (gap < 7 || gap > 60) (found['parts run together, or a hole between them'] ??= new Set()).add(Math.round(gap)); });

  // Its first screen, half-way, and its end: the way back is always there to be pressed, and nothing lies over it.
  const bars = () => [...document.querySelectorAll('.topbar .bar')].map(box);
  const apart = (r, s) => r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top;
  const pressed = (e) => { const r = box(e); return r.top >= 0 && r.bottom <= innerHeight + 0.5 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) && bars().every((b) => apart(r, b)); };
  const R = a.events.record, wall = a.events.wall, at = (y) => K.unfold.start + ((wall - K.unfold.start) * y) / R.height;
  // (In the page itself it is scrolled as a finger does it: by the page. Its first screen begins under the site's bar.)
  const come = own ? async (y) => { scrollTo(0, Math.round(K.unfold.start * a.events.span + y)); await frames(3); } : (y) => go(at(y));
  const edge = own ? parseFloat(css(sheet.querySelector('.evx-meta')).top) : box(document.querySelector('.evx-record')).top, opens = R.screen - (own ? edge : 0);
  const back = sheet.querySelector('.evx-toplink'), title = sheet.querySelector('.evx-title');
  await come(opens);
  const first = { sheet: box(sheet).top - edge, title: box(title), back: box(back) };
  if (first.title.top < first.back.bottom - 1 || first.title.bottom > innerHeight || bars().some((b) => !apart(first.title, b))) say('not seen on the first screen', title);
  for (const [where, y] of [['first screen', opens], ['half-way', (R.screen + R.height) / 2], ['end', R.height + (own ? innerHeight : 0)]]) { await come(y); if (!pressed(back)) say('the way back is out of reach', back, ` at its ${where}`); }
  // The page itself ends with it: its foot is the foot of the screen, and there is nothing after it to be scrolled to.
  const foot = own ? { sheet: box(whole).bottom - innerHeight, page: document.documentElement.scrollHeight - innerHeight - scrollY } : { sheet: 0, page: 0 };
  const ways = [...sheet.querySelectorAll('.evx-choice')];
  for (const e of ways) if (!pressed(e)) say('a choice out of reach at the end', e);
  if (!apart(box(ways[0]), box(ways[1]))) say('one choice over the other', ways[0]);
  // Every part, on its way up: there by the time it is a third of the way up the screen.
  const parts = every('[data-reveal]');
  for (let y = opens; ; y += R.screen * 0.6) {
    await come(Math.min(y, R.height));
    for (const e of parts) { const r = box(e); if (r.top < edge + R.screen * 0.66 && r.bottom > edge && css(e).opacity < 0.99) say('a part that has not come', e, ` ${css(e).opacity}`); }
    if (y >= R.height) break;
  }
  const f = css(title);
  return {
    found: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v].slice(0, 6)])),
    title: title.textContent, overflow: document.documentElement.scrollWidth > innerWidth, edge: first,
    font: { family: f.fontFamily, weight: f.fontWeight, size: parseFloat(f.fontSize), line: parseFloat(f.lineHeight), spacing: parseFloat(f.letterSpacing), color: f.color },
    numbers: every('.evx-number, .evx-meta-at').length, faster: own ? 1 : (R.height / ((wall - K.unfold.start) * a.events.span)), own, foot, moved: css(sheet).transform,
  };
}

/** In the page: the wall of rooms, and what is said and offered under it — with nothing chosen, and with a room that has the keyboard. */
async function readWall() {
  const a = window.__acm, wait = (ms) => new Promise((r) => setTimeout(r, ms)), box = (e) => e.getBoundingClientRect(), found = [];
  a.jump(a.events.hubRest, 0, { fade: false });
  await wait(700);
  const bays = [...document.querySelectorAll('.evx-bay')].map(box);
  const shown = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return !!e.offsetWidth && o > 0.05 && getComputedStyle(e).visibility === 'visible'; };
  const look = (what, all) => {
    for (const s of all) {
      const e = document.querySelector(s), r = e && box(e);
      if (!e || !shown(e)) { found.push(`${what}: ${s} is not there`); continue; }
      if (r.left < 8 || r.right > innerWidth - 8 || r.top < 0 || r.bottom > innerHeight) found.push(`${what}: ${s} runs off the screen`);
      if (parseFloat(getComputedStyle(e).fontSize) < 13) found.push(`${what}: ${s} is ${getComputedStyle(e).fontSize}`);
      if (e.matches('button') && r.height < 43.9) found.push(`${what}: ${s} is ${Math.round(r.height)} px high`);
      if (e.matches('button') && !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) found.push(`${what}: something lies over ${s}`);
      if (bays.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)) found.push(`${what}: ${s} is over a room`);
    }
  };
  look('the wall', ['.evx-crew-hint', '.evx-crew-btn']);
  document.querySelectorAll('.evx-bay')[7].focus({ preventScroll: true });
  await wait(600);
  look('a room with the keyboard', ['.evx-focusbar-kind', '.evx-focusbar-visit']);
  if (shown(document.querySelector('.evx-crew-btn'))) found.push('a room with the keyboard: two things offered in one place');
  document.activeElement.blur();
  await wait(450);
  return found;
}

/** Every record on small screens, in whichever browser `p` is of (`size` makes it as large as a device). */
async function phones(p, size, name, screens = SMALL) {
  for (const [w, h] of screens) {
    await size(w, h);
    await wait(500);
    const over = await p.evaluate(readWall);
    check(!over.length, `${name} ${w}x${h}: what is said and offered under the wall can be read and pressed, and is over no room`, over);
    for (let i = 0; i < titles.length; i++) {
      const s = await p.evaluate(readRecord, i), label = `${name} ${w}x${h} ${titles[i]}`, f = s.font;
      check(s.title === titles[i] && !s.overflow && !Object.keys(s.found).length, `${label}: laid out to be read, and every way on or back can be pressed`, s.found);
      check(s.numbers === 0 && s.edge.back.top - s.edge.title.top < 0 && s.edge.title.top < h * 0.45 && Math.abs(s.edge.sheet) < 2, `${label}: it begins with the way back and its name, and no number`, s.edge);
      check(/^-apple-system/.test(f.family) && f.weight === '700' && Math.abs(f.size - Math.min(46, Math.max(31, w * 0.09))) < 0.6 && Math.abs(f.line / f.size - 1.07) < 0.01 && Math.abs(f.spacing / f.size + 0.028) < 0.002 && f.color === 'rgb(241, 240, 235)', `${label}: the event's own page's type`, f);
      // (Moved by the browser, it can't go up any other way; and the longest is no longer than the page is made for it.)
      check(s.own && s.moved === 'none' && Math.abs(s.foot.sheet) < 1.5 && Math.abs(s.foot.page) < 1.5, `${label}: it lies in the page, which goes up with the finger and ends where it does`, { own: s.own, moved: s.moved, foot: s.foot });
      if ([0, 6, 7].includes(i) && [402, 320, 844].includes(w)) await p.screenshot({ path: `${out}/${name}-${w}x${h}-${i + 1}-end.png` });
    }
  }
}
async function layers(w, h, touch = false) {
  const p = await boot(w, h, touch), name = `${w}x${h}`;
  for (const i of [0, 6, 7]) {
    await fixture(p, i, 0); const first = await snap(p);
    for (const t of [0.25, 0.5, 0.75, 1, 0.5, 0]) {
      await p.evaluate((t) => { const a = window.__acm; a.jump(a.events.track.unfold.start + t * a.events.record.screen / a.events.span); }, t);
      await wait(450); const s = await stop(p, `${name} ${titles[i]} overlap ${t}`);
      const foreground = first.sheet.y - s.sheet.y, background = first.bay.y0 - s.bay.y0;
      check(Math.abs(foreground - first.screen * t) < 2, `${name} ${titles[i]} ${t}: foreground follows actual scroll px-for-px`, foreground);
      const due = Math.max(first.back.y - first.sheet.y + s.sheet.y, first.back.y - first.label.y + s.held);
      if (touch) check(Math.abs(s.back.y - due) < 0.5, `${name} ${titles[i]} ${t}: the way back comes up with the sheet, as far as the site's bar`, { due, now: s.back });
      check(s.own === touch && Math.abs(background - (touch ? 0 : s.canvas.h * t * 0.14)) < 1, `${name} ${titles[i]} ${t}: ${touch ? 'the room stands still under what the finger moves' : 'deep room moves only 14%'}, forward and reverse`, background);
      check(s.camera.x === first.camera.x && s.camera.y === first.camera.y && s.camera.z === first.camera.z && s.camera.fov === first.camera.fov && s.fade === 0, `${name} ${titles[i]} ${t}: unchanged room/lens, no hard fade`, { camera: s.camera, fade: s.fade });
      observations.push({ name, i, t, foreground, background, font: s.font });
      if (t === 0.5) await p.screenshot({ path: `${out}/${name}-${i + 1}-overlap.png` });
    }
  }
  // Real input: slow progression, stop, reverse and fast forward.
  await fixture(p, 6, 0); await p.mouse.move(w / 2, h / 2);
  const first = await snap(p);
  for (let k = 0; k < 6; k++) { await p.mouse.wheel({ deltaY: 35 }); await wait(80); }
  const slow = await stop(p, `${name} slow wheel`);
  check(Math.abs(slow.y - first.y - 210) < 3 && slow.view.page > first.view.page, `${name}: slow wheel has no hidden gain`, { first: first.y, slow: slow.y });
  for (let k = 0; k < 6; k++) { await p.mouse.wheel({ deltaY: -35 }); await wait(80); }
  const reverse = await stop(p, `${name} reverse wheel`);
  check(Math.abs(reverse.sheet.y - first.sheet.y) < 2 && Math.abs(reverse.bay.y0 - first.bay.y0) < 1, `${name}: reverse input reconstructs the same overlap`, { first: first.sheet, reverse: reverse.sheet });
  for (let k = 0; k < 3; k++) { await p.mouse.wheel({ deltaY: 300 }); await wait(20); }
  await stop(p, `${name} fast wheel`);
  if (touch) {
    await fixture(p, 6, 0.5);
    const cdp = await p.createCDPSession();
    for (const delta of [160, -160]) {
      const before = await snap(p); let y = h * (delta > 0 ? 0.65 : 0.35);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w / 2, y, id: 1 }] });
      for (let k = 0; k < 10; k++) { y -= delta / 10; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: w / 2, y, id: 1 }] }); await wait(25); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const after = await stop(p, `${name} swipe ${delta}`);
      check(delta > 0 ? after.view.page > before.view.page : after.view.page < before.view.page, `${name}: real touch scrubs/reverses foreground`, { before: before.view.page, after: after.view.page });
    }
    await cdp.detach();
  }
  await fixture(p, 7, 0.5); const old = await snap(p);
  await p.setViewport({ width: h, height: w, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }); await wait(1000);
  const rotated = await snap(p);
  check(Math.abs(rotated.target - old.target) < 2e-5 && !rotated.overflow && !rotated.localOverflow.length, `${name}: orientation preserves navigation and layout`, { old: old.target, new: rotated.target, overflow: rotated.localOverflow });
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }); await wait(1000);
  await p.keyboard.press('Escape');
  // Back travels the editorial at a fixed reading pace, then the room at its own
  // fixed pace. Its total duration is deliberately no longer always 2.4 seconds.
  await p.waitForFunction(() => !window.__acm.events.snapshot().visiting, { timeout: 16000 });
  check(!(await snap(p)).visiting, `${name}: return from editorial still reaches matrix`);
  await p.close();
}
/**
 * What a slow phone makes of it. The page is given far too much to do at every frame, as a room's picture gives a phone, and is
 * dragged meanwhile: the record goes with the finger all the same, on the screen itself, and what holds it in place does too.
 */
async function finger() {
  const p = await boot(390, 844, true), at = (f, ...of) => p.evaluate(f, ...of);
  // The word in the room that there is more: there once the visitor stands in it, and what it says it does.
  const word = () => at(() => { const e = document.querySelector('.evx-cue'), r = e.getBoundingClientRect(), s = getComputedStyle(e); return { on: e.dataset.on === 'true' && +s.opacity > 0.98 && s.visibility === 'visible', text: e.innerText.replace(/\s+/g, ' ').trim(), x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, bottom: innerHeight - r.bottom, left: r.left, inert: e.inert }; });
  const said = () => p.waitForFunction(() => { const e = document.querySelector('.evx-cue'); return e.dataset.on === 'true' && +getComputedStyle(e).opacity > 0.98; }, { timeout: 12000 }).then(() => true, () => false);
  await at(() => window.__acm.jump(window.__acm.events.hubRest));
  await wait(900);
  check(!(await word()).on && (await word()).inert, 'finger: nothing is said of a record before a room has been chosen', await word());
  await at(() => window.__acm.events.visit(4));
  await wait(700);
  check(!(await word()).on, 'finger: nor on the way into it', await word());
  check(await said(), 'finger: in the room, it is said that there is more', await word());
  const w = await word();
  check(/^Scroll down for more info$/.test(w.text) && w.h >= 44 && w.left >= 12 && w.bottom >= 12 && Math.abs(w.x - 195) < 1, 'finger: in plain words, in one piece, in the middle of the foot of the screen', w);
  await p.touchscreen.tap(w.x, w.y);
  await p.waitForFunction(() => { const s = window.__acm.events.snapshot(); return s.view.unfold > 0.8 && s.value === s.target; }, { timeout: 6000 }).catch(() => undefined);
  await wait(500);
  const up = await snap(p);
  check(up.sheet.y > up.bar.bottom && up.sheet.y < up.bar.bottom + 60 && up.title.bottom < 400 && !(await word()).on, 'finger: pressed, it brings the record up to the site’s bar, and is gone', { sheet: up.sheet.y, bar: up.bar.bottom, word: await word() });
  await at(() => window.__acm.events.back());
  await p.waitForFunction(() => !window.__acm.events.snapshot().visiting, { timeout: 16000 });
  await wait(300);
  check(!(await word()).on, 'finger: back at the wall there is nothing of the kind', await word());
  // By a link: the first swipe brings the record, with no stretch of the page before it where nothing happens.
  await at(() => window.__acm.jump(window.__acm.events.room(6)));
  await said();
  const there = await snap(p);
  await at(() => scrollBy(0, 90));
  await wait(300);
  const next = await snap(p);
  check(there.view.enter === 1 && there.view.page === 0 && Math.abs(there.sheet.y - next.sheet.y - 90) < 1.5 && next.view.page >= 88, 'finger: come to by a link, the next swipe brings the record at once', { there: there.view, next: next.view });
  // …and the way out is the way in: the room is left with the next pixel back.
  await at(() => scrollBy(0, -140));
  await wait(300);
  const left = await snap(p);
  check(left.view.enter < 1 && left.view.enter > 0.9 && left.visiting, 'finger: and the next swipe back begins to leave the room', left.view);
  // Dragged while the page is far too busy: between two of its frames, the browser alone has the record.
  await fixture(p, 6, 1.6);
  const cdp = await p.createCDPSession();
  await at(() => {
    window.__busy = true;
    window.__seen = [];
    const over = document.querySelector('.evx-own .evx-record');
    const burn = () => { const t = performance.now(); while (performance.now() - t < 110); window.__seen.push([scrollY, over.getBoundingClientRect().top]); if (window.__busy) requestAnimationFrame(burn); };
    requestAnimationFrame(burn);
  });
  const from = await at(() => scrollY);
  await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -420, speed: 700, gestureSourceType: 'touch', preventFling: true });
  await wait(500);
  const seen = await at(() => { window.__busy = false; return window.__seen; });
  const sum = seen.map(([y, top]) => y + top);
  check(Math.abs((await at(() => scrollY)) - from - 420) < 25 && Math.max(...sum) - Math.min(...sum) < 1, 'finger: with the page far behind, the record still goes with the finger', { from, frames: seen.length, off: Math.max(...sum) - Math.min(...sum) });
  // Its way back, and the black behind the site's bar, are held by the browser too.
  const held = await at(() => { const m = document.querySelector('.evx-meta'), s = document.querySelector('.evx-sheet'), b = getComputedStyle(s, '::before'); return { way: getComputedStyle(m).position, at: m.getBoundingClientRect().top, top: parseFloat(getComputedStyle(m).top), band: b.position, high: parseFloat(b.height), black: b.backgroundColor === getComputedStyle(s).backgroundColor, clip: getComputedStyle(s).overflow }; });
  check(held.way === 'sticky' && Math.abs(held.at - held.top) < 1 && held.band === 'sticky' && held.high === held.top && held.black && held.clip === 'clip', 'finger: its way back, and what it passes behind, are held by the browser', held);
  // The room is not drawn again while the record goes over it, and is as soon as that stops.
  await fixture(p, 4, 0);
  await p.waitForFunction(() => window.__acm.events.snapshot().view.play === 1, { timeout: 9000 }).catch(() => undefined);
  const drawn = () => at(() => window.__acm.renderInfo().frame);
  await at(() => { let n = 0; const go = () => { scrollBy(0, 6); if (++n < 40) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  await wait(150);
  const before = await drawn();
  await wait(350);
  const during = (await drawn()) - before;
  await wait(900);
  const still = await drawn();
  await wait(350);
  check(during <= 2 && (await drawn()) - still > 5, 'finger: the room is not drawn while the record goes over it, and is again when that stops', { during, after: (await drawn()) - still });
  await p.close();
  // With a mouse the record is moved as it was; and the same is said (events-way-out).
  const d = await boot(1440, 900);
  await d.evaluate(() => window.__acm.jump(window.__acm.events.room(4)));
  await wait(2500);
  check(await d.evaluate(() => !document.querySelector('.evx-own') && !!document.querySelector('.evx > .evx-record') && document.querySelector('.evx-cue')?.dataset.on === 'true'), 'finger: on a computer the record is not in the page, and the same is said');
  await d.close();
}
async function reduced() {
  const p = await boot(390, 844, true, true);
  await fixture(p, 6, 1);
  const before = await snap(p);
  const all = await p.evaluate(() => [...document.querySelectorAll('.evx-sheet [data-reveal]')].every((e) => getComputedStyle(e).opacity === '1'));
  check(all && before.back.y >= before.bar.bottom - 0.5 && !before.localOverflow.length, 'Reduced motion: complete still editorial, readable below chrome without flight/reveal transforms', before);
  await p.mouse.move(200, 600); await p.mouse.wheel({ deltaY: 550 }); await wait(700);
  const after = await snap(p);
  const inner = await p.evaluate(() => document.querySelector('.evx-record').scrollTop);
  check(inner > 0 && after.target === before.target, 'Reduced motion: native record scrolling does not consume global navigation', { inner, before: before.target, after: after.target });
  check(Math.abs(after.back.y - before.back.y) < 0.5, 'Reduced motion: the way back stays where it is, however far the record is read', { before: before.back, after: after.back });
  await p.screenshot({ path: `${out}/reduced-motion-editorial.png` });
  await p.keyboard.press('Escape'); await wait(1600);
  check(!(await snap(p)).visiting, 'Reduced motion: Escape returns to matrix');
  await p.close();
}
/** In Safari's engine: the same reading; and by touch alone, from Explore into a room, through its record, back, and on. */
async function safari() {
  if (!process.env.PLAYWRIGHT) return console.log('SKIP safari: no Playwright named (see the head of scripts/qa/browsers.mjs)');
  const { webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT);
  const engine = await webkit.launch({ headless: true, ...(process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {}) });
  try {
    const context = await engine.newContext({ viewport: { width: 402, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(`safari: ${e.message}`));
    // (What a browser says about its own workings is not the site's.)
    p.on('console', (m) => { if (m.type() === 'error' && !/WebGL|preload|downloadable font/i.test(m.text())) errors.push(`safari: ${m.text()}`); });
    await p.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.loader[data-state="ready"]', { timeout: 240000 });
    await p.tap('[aria-label="Enter silently"]');
    await wait(1200);
    const at = () => p.evaluate(() => window.__acm.events.snapshot());
    const until = (f, arg, timeout = 16000) => p.waitForFunction(f, arg, { timeout, polling: 100 }).then(() => true, () => false);
    // Explore, and in it a room.
    await p.tap('.ctl-index');
    await p.waitForSelector('[aria-label="Event rooms"] li');
    await wait(500);
    await p.locator('[aria-label="Event rooms"] li').nth(6).locator('button').first().tap();
    check(await until(() => { const s = window.__acm.events.snapshot(); return s.visiting && s.selected === 6 && s.view.enter === 1 && !document.querySelector('.index'); }), 'safari: Explore leads into a room, by touch', await at());
    // Its record, by the page's own scroll; back from the middle of it.
    await p.evaluate(() => { const a = window.__acm; a.scroll(a.events.track.unfold.start + (a.events.wall - a.events.track.unfold.start) * 0.4, 1); });
    check(await until(() => { const s = window.__acm.events.snapshot(); return s.view.unfold === 1 && s.view.read > 0.2 && Math.abs(s.target - s.value) < 1e-6; }), 'safari: the record is read by the scroll', await at());
    await wait(300);
    await p.screenshot({ path: `${out}/safari-half-way.png` });
    await p.tap('.evx-toplink');
    check(await until(() => { const s = window.__acm.events.snapshot(); return !s.visiting && s.view.hub > 0.99; }), 'safari: the way back, pressed half-way down the record, leads to the wall', await at());
    await wait(700);
    // From the wall into a room, by its own place on it; to the end; and on to the next.
    const bay = await p.evaluate(() => { const b = window.__acm.events.bay(4); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; });
    await p.touchscreen.tap(bay.x, bay.y);
    check(await until(() => { const s = window.__acm.events.snapshot(); return s.selected === 4 && s.view.room > 0.99; }), 'safari: a tap on a room enters it', await at());
    await p.evaluate(() => window.__acm.jump(window.__acm.events.wall, 0, { fade: false }));
    await wait(600);
    await p.screenshot({ path: `${out}/safari-end.png` });
    await p.tap('.evx-next');
    check(await until(() => { const s = window.__acm.events.snapshot(); return s.selected === 5 && s.view.room > 0.99; }), 'safari: at the end of a record, the next event is entered', await at());
    await phones(p, (width, height) => p.setViewportSize({ width, height }), 'safari', [[402, 740], [320, 568], [844, 390]]);
  } finally { await Promise.race([engine.close(), wait(3000)]); }
}
try {
  if (sections.has('layouts')) await layouts();
  if (sections.has('phones')) {
    const p = await boot(402, 740, true);
    await phones(p, (width, height) => p.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), 'phone');
    await p.close();
  }
  if (sections.has('layers')) { await layers(1440, 900); await layers(390, 844, true); }
  if (sections.has('finger')) await finger();
  if (sections.has('reduced')) await reduced();
  if (sections.has('safari')) await safari();
}
catch (e) { failures.push(e.stack ?? String(e)); }
finally { await browser.close(); }
writeFileSync(`${out}/results.json`, JSON.stringify({ passed, failures, errors, observations }, null, 2));
console.log(`${passed.length} passed; ${failures.length} failed; ${errors.length} browser errors`);
for (const e of failures) console.log('FAIL', e);
for (const e of errors) console.log('ERROR', e);
process.exitCode = failures.length || errors.length ? 1 : 0;
// (Said: it needn't wait for the browser to have gone.)
process.exit(process.exitCode ?? 0);
