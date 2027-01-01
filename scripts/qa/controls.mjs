// The journey's controls, used as a visitor uses them: the scroll, Space, the cue, the sound, Skip, the progress, Explore.
//   node scripts/qa/controls.mjs [base] [out-dir] [name of one check…]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-controls', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const STILLS = JSON.parse(readFileSync('src/intro/timeline.ts', 'utf8').match(/STILLS = (\[[^\]]+\])/)[1]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const failures = [], errors = [];

/** Into the journey, in a browser that has never been here. (`opened`: what a check has open, to close when it is done — each is a whole 3D world.) */
const enterIn = (opened) => async (viewport, { sound = false, reduced = false, pre } = {}) => {
  const context = await browser.createBrowserContext();
  opened.push(context);
  const page = await context.newPage();
  await page.setViewport(viewport);
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (pre) await page.evaluateOnNewDocument(pre);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
  await page.click(sound ? '.threshold-enter' : '[aria-label="Enter silently"]');
  await page.waitForFunction(() => window.__acm.store.getState().phase === 'cinematic', { timeout: 15000 });
  await wait(500);
  return page;
};
const at = (page) => page.evaluate(() => { const a = window.__acm, s = a.store.getState(), i = a.intro.snapshot(); return { target: a.progress.target, value: a.progress.value, chapter: s.chapter, phase: s.phase, room: s.activeRoom, menu: s.menuOpen, sound: s.musicOn, crew: a.teams.snapshot().state, c: a.teams.snapshot().c, line: +(document.querySelector('.journey-line')?.getAttribute('aria-valuenow') ?? -1), parts: [...document.querySelectorAll('.way-part span')].map((e) => new DOMMatrix(getComputedStyle(e).transform).a), film: i.t, scroll: scrollY }; });
/** At rest: the scroll and the camera that follows it have both stopped. */
const settle = async (page, most = 12000) => {
  let was = null, still = 0;
  for (const end = Date.now() + most; Date.now() < end; ) {
    await wait(110);
    const now = await page.evaluate(() => { const a = window.__acm; return [a.progress.target.toFixed(7), a.progress.value.toFixed(6), a.store.getState().phase, a.fx.fade > 0.001].join(); });
    still = now === was && now.includes('cinematic') && now.endsWith('false') ? still + 1 : 0;
    if (still > 3) return at(page);
    was = now;
  }
  throw new Error(`never came to rest: ${JSON.stringify(await at(page))}`);
};
const jump = async (page, f, ...args) => { await page.evaluate(f, ...args); return settle(page); };
const near = (a, b, tolerance, label) => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a}, not ${b}`);
const space = (page) => page.keyboard.press('Space');

/** A hand on the page: a Mac's trackpad (two fingers for a seventh of a second, then the system's own momentum, dying away), a wheel, a finger; and what the film did meanwhile. */
const scroller = async (page) => {
  const c = await page.createCDPSession();
  await page.mouse.move(700, 450);
  await page.evaluate(() => { window.__last = 0; for (const e of ['wheel', 'touchend']) addEventListener(e, () => (window.__last = performance.now()), { capture: true, passive: true }); window.__seen = []; const a = window.__acm, vh = a.events.span / innerHeight * 100, f = () => { const p = a.progress.value; window.__seen.push([performance.now(), p < a.segments.events.start ? a.intro.snapshot().t : 201 + (p - a.segments.events.start) * vh / 10]); requestAnimationFrame(f); }; f(); });
  const send = (d) => c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 450, deltaX: 0, deltaY: d }).catch(() => {});
  return {
    send,
    swipe: async (speed, most) => { const from = performance.now(); for (let last = from; ; ) { await wait(7); const now = performance.now(), t = now - from; if (t > most) return; const v = t < 140 ? speed * Math.sin((t / 140) * (Math.PI / 2)) : speed * Math.exp(-(t - 140) / 325), d = Math.round((v * (now - last)) / 1000); last = now; if (d >= 1) send(d); else if (t > 200) return; } },
    touch: (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y }] }),
    watch: () => page.evaluate(() => { window.__seen.length = 0; }),
    rest: async () => { for (let was = NaN; ; ) { const now = (await at(page)).value; if (Math.abs(now - was) < 2e-5) return; was = now; await wait(110); } },
    /** The fastest it went (beats a second, over a tenth of one), its sharpest change of speed, and how long it went on after the hand. */
    seen: () => page.evaluate(() => { const s = window.__seen, end = s.at(-1)[1], v = []; for (let i = 6; i < s.length; i++) v.push([s[i][0], (s[i][1] - s[i - 6][1]) / ((s[i][0] - s[i - 6][0]) / 1000)]); let jerk = 0; for (let i = 6; i < v.length; i++) jerk = Math.max(jerk, Math.abs(v[i][1] - v[i - 6][1]) / ((v[i][0] - v[i - 6][0]) / 1000)); return { top: Math.max(...v.map((x) => x[1])), jerk, after: ([...s].reverse().find((x) => Math.abs(x[1] - end) > 0.12)?.[0] ?? 0) - window.__last }; }),
  };
};

/**
 * What an eye or a thumb would trip over in the interface as it stands now (run in the page): words too small, cut off, set
 * wide in capitals, over other words or over a face; a name broken, or an initial left on a line by itself; something to
 * press that is too low for a thumb, or lies under something else.
 */
const trips = (within) => {
  const W = innerWidth, H = innerHeight, out = new Set(), layers = [...document.querySelectorAll(within)];
  const opaque = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (+getComputedStyle(n).opacity < 0.1) return false; return true; };
  const seen = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 2 && r.height > 2 && !e.closest('.sr-only') && opaque(e); };
  const named = (e) => `“${(e.getAttribute?.('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim().slice(0, 30)}”`;
  const scroller = (e, across) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n)[across ? 'overflowX' : 'overflowY']) && (across ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1)) return n; return null; };
  /** How much larger or smaller than laid out it is shown. */
  const shown = (e) => { if (e.ownerSVGElement) { const m = e.getScreenCTM(); return Math.hypot(m.a, m.b); } let b = e; while (b.parentElement && getComputedStyle(b).display === 'inline') b = b.parentElement; return b.offsetWidth ? b.getBoundingClientRect().width / b.offsetWidth : 1; };
  const lines = (node, from, to) => { const g = document.createRange(); g.setStart(node, from); g.setEnd(node, to); return [...g.getClientRects()].filter((r) => r.width > 0.5); };
  const words = [];
  for (const layer of layers)
    for (const e of layer.querySelectorAll('*')) {
      const texts = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (!texts.length || !seen(e)) continue;
      const s = getComputedStyle(e), size = parseFloat(s.fontSize), as = size * shown(e);
      if (as < 12.9) out.add(`small type, ${as.toFixed(1)} px: ${named(e)}`);
      if (parseFloat(s.letterSpacing) > size * 0.05) out.add(`spaced out: ${named(e)}`);
      const side = scroller(e, true), down = scroller(e, false), port = down?.getBoundingClientRect();
      for (const n of texts) {
        for (const r of lines(n, 0, n.textContent.length)) {
          if (!side && (r.left < 0 || r.right > W + 0.5)) out.add(`cut off at the side: ${named(e)}`);
          if (!down && (r.top < 0 || r.bottom > H + 0.5)) out.add(`cut off above or below: ${named(e)}`);
          if (side && (r.right < 0 || r.left > W)) continue;
          if (!port || (r.bottom > port.top + 80 && r.top < port.bottom)) words.push({ e, l: r.left, t: r.top + (r.height - as) / 2, r: r.right, b: r.bottom - (r.height - as) / 2 });
        }
        for (const m of n.textContent.matchAll(/·/g)) {
          const [dot] = lines(n, m.index, m.index + 1), before = lines(n, 0, m.index).at(-1);
          if (dot && before && before.bottom <= dot.top + 2) out.add(`a line begins with a dot: ${named(e)}`);
        }
      }
    }
  // Names: a word is never broken, nor an initial left alone; in a row of names, none is broken in two.
  const wordsOf = (e) => { const found = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const m of n.textContent.matchAll(/\S+/g)) found.push({ w: m[0], tops: [...new Set(lines(n, m.index, m.index + m[0].length).map((r) => Math.round(r.top / 4)))] }); return found; };
  const names = window.__acm ? [...new Set([...document.querySelectorAll('.crew-photo-name')].map((x) => x.textContent))] : [];
  for (const e of document.querySelectorAll('.domain-detail .hand-card__name')) {
    if (!layers.some((l) => l.contains(e)) || !seen(e)) continue;
    const all = wordsOf(e), rows = {};
    for (const { w, tops } of all) { if (tops.length > 1) out.add(`a word broken: ${named(e)}`); (rows[tops[0]] ??= []).push(w); }
    if (Object.keys(rows).length > 1) for (const row of Object.values(rows)) if (row.join('').replace(/[^\p{L}]/gu, '').length <= 2) out.add(`an initial alone on a line: ${named(e)}`);
  }
  for (const e of document.querySelectorAll('.index-crew small')) {
    if (!layers.some((l) => l.contains(e)) || !seen(e)) continue;
    const all = wordsOf(e);
    for (const name of names) { const parts = name.split(' '); for (let i = 0; i + parts.length <= all.length; i++) if (parts.every((x, k) => all[i + k].w.replace(/,$/, '') === x) && new Set(parts.flatMap((_, k) => all[i + k].tops)).size > 1) out.add(`a name broken in two: “${name}”`); }
  }
  // Nothing over anything else.
  const over = (a, b, by = 1.5) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > by && Math.min(a.b, b.b) - Math.max(a.t, b.t) > by;
  words.forEach((a, i) => words.slice(i + 1).forEach((b) => { if (a.e !== b.e && !a.e.contains(b.e) && !b.e.contains(a.e) && over(a, b)) out.add(`${named(a.e)} and ${named(b.e)} lie over one another`); }));
  // (Where a face is on its print: content/crewPortraits, PRINT_FACE and PRINT_BAND.)
  for (const print of document.querySelectorAll('.domain-detail .hand-card__print')) {
    if (!layers.some((l) => l.contains(print)) || !seen(print)) continue;
    const r = print.getBoundingClientRect(), face = { l: r.left + r.width * 0.37, r: r.left + r.width * 0.63, t: r.top + r.height * 0.36, b: r.top + r.height * 0.66 }, who = print.closest('.hand-card').querySelector('.hand-card__name').textContent;
    if (face.l < 0 || face.r > W || face.t < 0 || face.b > H) out.add(`the face of ${who} is cut off`);
    if (r.width * 0.26 < 24) out.add(`the face of ${who} is ${(r.width * 0.26).toFixed(0)} px wide`);
    for (const w of words) if (over(w, face, 2)) out.add(`${named(w.e)} is over the face of ${who}`);
    for (const c of document.querySelectorAll('.domain-detail .hand-card')) { const o = c.getBoundingClientRect(), box = { l: o.left, r: o.right, t: o.top, b: o.bottom }; if (c !== print.closest('.hand-card') && seen(c) && c.compareDocumentPosition(print) & Node.DOCUMENT_POSITION_PRECEDING && over(box, face, 2)) out.add(`the card of ${c.querySelector('.hand-card__name').textContent} is over the face of ${who}`); }
  }
  for (const layer of layers)
    for (const e of layer.querySelectorAll('button, a[href]')) {
      if (!seen(e) || e.matches('.portal-target')) continue;
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (r.height < 43.5 || r.width < 28) out.add(`too small for a thumb, ${r.width.toFixed(0)}x${r.height.toFixed(0)}: ${named(e)}`);
      if (scroller(e, false) || scroller(e, true)) continue;
      if (r.left < 0 || r.right > W + 0.5 || r.top < 0 || r.bottom > H + 0.5) out.add(`off the screen: ${named(e)}`);
      else if (!e.disabled && getComputedStyle(e).pointerEvents !== 'none' && !e.contains(document.elementFromPoint(x, y))) out.add(`${named(e)} is under something`);
    }
  return [...out];
};

const CHECKS = {
  'Space goes through the film, still by still': async (enter) => {
    const page = await enter(DESK);
    const stops = await page.evaluate((t) => t.map((x) => window.__acm.intro.progressAt(x)), STILLS);
    // One step on, and the one back from it: where it began.
    const start = await at(page);
    await space(page);
    near((await settle(page)).target, stops[0], 0.0004, 'the first step');
    await page.keyboard.down('Shift'); await space(page); await page.keyboard.up('Shift');
    near((await settle(page)).target, start.target, 0.0004, 'and Shift + Space takes it back');
    // Half of them here, half in the next check: they are the same code, and each is watched to its end.
    for (const [i, stop] of stops.slice(0, 7).entries()) {
      const before = await at(page);
      await space(page);
      const now = await settle(page);
      near(now.target, stop, 0.0004, `step ${i + 1} is the still at beat ${STILLS[i]}`);
      assert.ok(now.scroll > before.scroll, 'the page has scrolled there: the film played on the way');
    }
    // Back, with Shift.
    await page.keyboard.down('Shift'); await space(page); await page.keyboard.up('Shift');
    near((await settle(page)).target, stops[5], 0.0004, 'Shift + Space is the one before');
  },
  'Space, held down, is one step; two presses at once are one; two in turn are two': async (enter) => {
    const page = await enter(DESK);
    const stops = await page.evaluate((t) => t.map((x) => window.__acm.intro.progressAt(x)), STILLS);
    await page.keyboard.down('Space');
    for (let i = 0; i < 25; i++) { await wait(33); await page.keyboard.down('Space'); }
    await page.keyboard.up('Space');
    near((await settle(page)).target, stops[0], 0.0004, 'held for most of a second: one step');
    await space(page); await wait(60); await space(page);
    near((await settle(page)).target, stops[1], 0.0004, 'a nervous double press: one step');
    await space(page); await wait(450); await space(page);
    near((await settle(page)).target, stops[3], 0.0004, 'pressed again on the way: on to the one after');
    // The hand takes the scroll back in the middle of a step; the next step is from there.
    await space(page); await wait(500);
    await page.mouse.move(700, 400);
    await page.mouse.wheel({ deltaY: -120 });
    const after = await settle(page);
    assert.ok(after.target < stops[4] - 0.001, 'the wheel stops the step where it is');
    await space(page);
    near((await settle(page)).target, stops.find((s) => s > after.target + 0.0005), 0.0004, 'and the next goes on from there');
    // The window changes shape (a phone is turned) in the middle of one: it still gets there.
    const next = stops.find((s) => s > after.target + 0.0005 && !(Math.abs(s - after.target) < 0.0005) && s > stops.find((x) => x > after.target + 0.0005) + 0.0005);
    await space(page); await wait(500);
    await page.setViewport({ ...DESK, width: 900, height: 1200 });
    near((await settle(page)).target, next, 0.0004, 'turned on its way, it goes on');
  },
  'Space from the last of the film to the matrix, the portal, the Crew, and over into the pages; or round again': async (enter) => {
    const page = await enter(DESK);
    await jump(page, (t) => window.__acm.intro.at(t), STILLS[12]);
    await space(page);
    let now = await settle(page);
    near(now.film, STILLS[13], 0.3, 'the open door');
    await space(page);
    now = await settle(page);
    assert.equal(now.chapter, 'events');
    const matrix = now.line;
    await space(page);
    now = await settle(page);
    assert.equal(now.crew, 'portalIdle', 'before the portal');
    assert.ok(now.line > matrix && now.line - matrix < 20, `the rooms gone past are not counted: ${matrix} to ${now.line}`);
    await space(page);
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 15000 });
    await settle(page);
    for (let i = 0; i < 7; i++) {
      await space(page);
      now = await settle(page);
      near(now.c, i, 0.02, `domain ${i + 1}`);
    }
    assert.equal(now.line, 100, 'the last of the Crew: the whole journey');
    // From there it leads over into the chapter as a page…
    await space(page);
    await page.waitForFunction(() => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.chapter-title'), { timeout: 8000 });
    await wait(2200);
    // …and out of that, up again, by the same key with Shift, as anywhere: the last of the Crew.
    await page.keyboard.down('Shift');
    await page.keyboard.press('Space');
    await page.keyboard.up('Shift');
    await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && window.__acm.passage.k === 0, { timeout: 9000 });
    now = await settle(page);
    near(now.c, 6, 0.02, 'the last of the Crew again');
    assert.equal(now.line, 100);
    // From Explore, the beginning; and it goes on from there as it did the first time.
    await page.keyboard.press('m');
    await page.waitForSelector('.index-chapters');
    await page.click('.index-chapters li:first-child button');
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'outside', { timeout: 15000 });
    now = await settle(page);
    near(now.film, -44, 0.6, 'the film’s first frame');
    assert.equal(now.line, 0);
    await space(page);
    near((await settle(page)).film, STILLS[0], 0.3, 'and on');
  },
  'Space in a room: its record, a screen at a time; at its end the choice': async (enter) => {
    const page = await enter(DESK);
    await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
    const bay = await page.$eval('.evx-bays li:nth-child(1) button', (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.click(...bay);
    let now = await settle(page);
    assert.equal(now.room, 0);
    const line = now.line;
    await space(page);
    now = await settle(page);
    assert.ok(await page.$eval('.evx-title', (h) => { const r = h.getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight; }), 'the record');
    let presses = 0;
    for (let was = -1; now.scroll !== was && presses < 12; presses++) { was = now.scroll; await space(page); now = await settle(page); if (was >= 0 && now.scroll !== was) assert.ok(now.scroll - was <= 900 * 0.86, 'never more than a screen: nothing is missed'); }
    assert.ok(presses > 1 && presses < 12);
    assert.equal(await page.evaluate(() => document.activeElement.className.includes('evx-next')), true, 'at its end the keyboard is on the choice');
    assert.equal(now.room, 0, 'and nothing was chosen for the visitor');
    assert.equal(now.line, line, 'a visit is no part of the way');
    await space(page);
    await page.waitForFunction(() => window.__acm.store.getState().activeRoom === 1, { timeout: 12000 });
  },
  'from one room into the next, whatever the height of the window': async (enter) => {
    // (The page is put on whole pixels: at about half of all heights, the step used to end half a pixel short of the matrix and be lost there.)
    const page = await enter(DESK);
    for (const height of [900, 870, 845, 820, 768]) {
      await page.setViewport({ ...DESK, height });
      await wait(500);
      await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
      await page.evaluate(() => window.__acm.events.visit(0));
      await wait(3400);
      await jump(page, () => { const a = window.__acm; a.jump(a.events.track.read.start + 0.004); });
      await page.evaluate(() => document.querySelector('.evx-next').click());
      await page.waitForFunction(() => window.__acm.store.getState().activeRoom === 1, { timeout: 12000 }).catch(() => assert.fail(`at ${height} px high, the next room never opened`));
      await settle(page);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.__acm.events.snapshot().visiting, { timeout: 8000 });
      await settle(page);
    }
  },
  'Space belongs to what is pressed or read: buttons, Explore, the text version, an open domain': async (enter) => {
    const page = await enter(DESK);
    await page.focus('.intro-skip');
    await space(page);
    let now = await settle(page);
    assert.equal(now.chapter, 'events', 'on Skip, it skips');
    await page.focus('.ctl-index');
    await space(page);
    await page.waitForSelector('.index', { timeout: 3000 });
    const place = (await at(page)).target;
    await page.click('.index-head h2');
    await space(page); await wait(500);
    assert.equal((await at(page)).target, place, 'with Explore open, the journey stays where it is');
    if (await page.$('.index')) await page.keyboard.press('Escape');
    await page.waitForSelector('.index', { hidden: true });
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('t');
    await page.waitForFunction(() => document.documentElement.dataset.archive === 'open');
    await space(page); await wait(500);
    assert.equal((await at(page)).target, place, 'and with the text version open');
    await page.keyboard.press('Escape'); await wait(700);
    await page.evaluate(() => document.activeElement.blur());
    await jump(page, () => { const a = window.__acm; a.jump(a.segments.portal.end - 0.0002); });
    await space(page);
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 15000 });
    await settle(page);
    await page.evaluate(() => window.__acm.teams.select(0));
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'domainDetail', { timeout: 8000 });
    await wait(500);
    await page.evaluate(() => document.activeElement.blur());
    await space(page);
    await page.waitForFunction(() => window.__acm.teams.snapshot().selected === 1, { timeout: 5000 });
  },
  'Space with reduced motion: the next still, by a cut': async (enter) => {
    const page = await enter(DESK, { reduced: true });
    const stops = await page.evaluate((t) => t.map((x) => window.__acm.intro.progressAt(x)), STILLS);
    const first = (await settle(page)).target;
    await space(page);
    const now = await settle(page);
    assert.ok(now.target > first && stops.some((s) => Math.abs(s - now.target) < 0.0005));
  },
  'the cue: there when the journey rests, gone when it moves, and a button': async (enter) => {
    const page = await enter(DESK);
    const cue = () => page.$eval('.travel-cue', (b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return { on: s.visibility === 'visible' && +s.opacity > 0.95, says: b.innerText.replace(/\s+/g, ' ').trim(), w: r.width, h: r.height, mid: r.x + r.width / 2 }; });
    await page.waitForFunction(() => document.querySelector('.travel-cue').dataset.on === 'true', { timeout: 4000 });
    await wait(600);
    let c = await cue();
    assert.ok(c.on && /^Press SPACE to continue/i.test(c.says) && c.h >= 48, JSON.stringify(c));
    near(c.mid, 720, 1, 'in the middle');
    await page.screenshot({ path: `${out}/cue.png` });
    const before = (await at(page)).target;
    await page.click('.travel-cue');
    await wait(700);
    assert.equal((await cue()).on, false, 'it goes as soon as anything moves');
    assert.ok((await settle(page)).target > before, 'pressed, it goes on');
    assert.equal(await page.evaluate(() => document.activeElement === document.body || document.activeElement.classList.contains('stage')), true, 'and gives the keyboard back');
    // Where the place has a way on of its own, it is quiet.
    await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
    await wait(3200);
    assert.equal((await cue()).on, false, 'the matrix has its own');
    assert.ok(await page.$eval('.evx-crew-btn kbd', (k) => k.getBoundingClientRect().height > 0), '(which names the key)');
    await jump(page, () => { const a = window.__acm; a.jump(a.segments.portal.end - 0.0002); });
    await wait(3000);
    assert.equal((await cue()).on, false, 'and the portal');
    assert.ok((await page.$eval('.portal-label', (l) => l.innerText)).toLowerCase().includes('space'));
  },
  'on a phone: swipe, or tap the cue; the line at the top; everything in reach of a thumb': async (enter) => {
    const page = await enter(PHONE);
    await page.waitForFunction(() => document.querySelector('.travel-cue').dataset.on === 'true', { timeout: 4000 });
    await wait(600);
    assert.match(await page.$eval('.travel-cue', (b) => b.innerText), /^Swipe up, or tap/);
    const boxes = () => page.evaluate(() => [...document.querySelectorAll('.travel-cue,.intro-skip,.sound,.ctl-index,.wordmark')].filter((e) => getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return { is: e.className, x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height }; }));
    const apart = (l, w, h) => {
      for (const b of l) assert.ok(b.w >= 44 && b.h >= 40 && b.x >= 0 && b.r <= w && b.y >= 0 && b.b <= h, `${b.is} is whole and big enough: ${JSON.stringify(b)}`);
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y, `${a.is} and ${b.is} don't touch`)));
    };
    for (const [w, h] of [[390, 780], [320, 568], [360, 640], [430, 932], [844, 390]]) {
      await page.setViewport({ ...PHONE, width: w, height: h });
      await wait(700);
      await page.waitForFunction(() => document.querySelector('.travel-cue').dataset.on === 'true', { timeout: 5000 });
      await wait(500);
      const l = await boxes();
      assert.ok(l.length >= 3);
      apart(l, w, h);
      const line = await page.$eval('.journey-line', (e) => { const r = e.getBoundingClientRect(); return { h: r.height, y: r.y, w: r.width, show: getComputedStyle(e).opacity }; });
      assert.ok(line.h >= 4 && line.y < 30 && line.w > w * 0.8 && line.show === '1', JSON.stringify(line));
    }
    await page.setViewport(PHONE);
    await wait(900);
    const before = (await settle(page)).target;
    await page.waitForFunction(() => document.querySelector('.travel-cue').dataset.on === 'true', { timeout: 5000 });
    await wait(500);
    await page.tap('.travel-cue');
    assert.ok((await settle(page)).target > before);
    await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
    for (const [w, h] of [[390, 780], [320, 568], [844, 390]]) { await page.setViewport({ ...PHONE, width: w, height: h }); await wait(700); apart(await boxes(), w, h); }
  },
  'on phones, either way up: every state of the Crew, of Explore and of an event’s details can be read and pressed': async (enter) => {
    const SIZES = [[402, 682], [390, 664], [360, 640], [320, 568], [430, 932], [844, 390], [956, 440], [667, 375]];
    const page = await enter(PHONE), wrong = {};
    const look = async (what, within, { pause = 450, sizes = SIZES } = {}) => {
      for (const [w, h] of sizes) {
        await page.setViewport({ ...PHONE, width: w, height: h });
        await wait(pause);
        for (const t of await page.evaluate(trips, within)) (wrong[`${what}: ${t}`] ??= []).push(`${w}x${h}`);
      }
      await page.setViewport({ ...PHONE, width: sizes[0][0], height: sizes[0][1] });
      await wait(300);
    };
    const until = (f, ...args) => page.waitForFunction(f, { timeout: 12000 }, ...args);
    await until(() => document.querySelector('.travel-cue').dataset.on === 'true');
    await look('the film', '.topbar,.intro-layer,.travel-cue', { pause: 700, sizes: SIZES.slice(0, 7) });
    // Before the portal; with a finger on it; and in front of THE CREW, where the cue says how to go on.
    await jump(page, () => { const a = window.__acm; a.jump(a.segments.portal.end - 0.0002); });
    await until(() => window.__acm.teams.snapshot().state === 'portalIdle');
    await look('the portal', '.topbar,.portal-hold', { pause: 700 });
    for (const [w, h] of SIZES) {
      await page.setViewport({ ...PHONE, width: w, height: h }); await wait(700);
      const { ring, label } = await page.evaluate(() => { const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }; return { ring: box('.portal-target'), label: box('.portal-label') }; });
      const near = Math.hypot(ring.x - Math.min(label.right, Math.max(label.left, ring.x)), ring.y - Math.min(label.bottom, Math.max(label.top, ring.y)));
      if (near < ring.r - 1) (wrong['the portal: the prompt lies over the ring'] ??= []).push(`${w}x${h}`);
    }
    await page.evaluate(() => window.__acm.teams.at(-2));
    await until(() => window.__acm.teams.snapshot().state === 'teamsActive');
    await until(() => document.querySelector('.travel-cue').dataset.on === 'true');
    await wait(600);
    if (await page.$eval('.travel-cue', (c) => getComputedStyle(c).display === 'none' || c.getBoundingClientRect().height < 44)) wrong['in front of THE CREW: nothing says how to go on'] = ['402x682'];
    // The numbers under a domain's card, then every domain open, and one of its people pressed.
    for (let i = 0; i < 7; i++) {
      await page.evaluate((i) => window.__acm.teams.domain(i), i);
      await wait(900);
      if (i === 2) await look('the numbers', '.topbar,.teams-hud', { pause: 700 });
      await page.evaluate((i) => window.__acm.teams.select(i), i);
      await until(() => window.__acm.teams.snapshot().state === 'domainDetail');
      await wait(900);
      await look(`domain ${i + 1}`, '.topbar,.domain-detail');
      if (i === 0) await page.screenshot({ path: `${out}/phone-domain.png` });
      const n = await page.$$eval('.domain-detail .hand-card', (c) => c.length), j = i % n;
      // (By a finger, where the card is.)
      const at = await page.$$eval('.domain-detail .hand-card', (c, j) => { const r = c[j].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.3]; }, j);
      await page.touchscreen.tap(...at);
      await until((j) => document.querySelectorAll('.domain-detail .hand-card')[j].getAttribute('aria-pressed') === 'true', j);
      await wait(700);
      await look(`domain ${i + 1}, one pressed`, '.topbar,.domain-detail');
      if (i === 0) await page.screenshot({ path: `${out}/phone-pressed.png` });
      const back = await page.evaluate(() => { const c = document.querySelector('.domain-detail .hand-card[aria-pressed="true"]').getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; });
      await page.touchscreen.tap(...back);
      await until(() => !document.querySelector('.domain-detail .hand-card[aria-pressed="true"]'));
      await page.evaluate(() => window.__acm.teams.close());
      await until(() => window.__acm.teams.snapshot().state === 'teamsActive');
    }
    // Explore, all of it; and the details of every event, opened from there.
    await page.tap('.ctl-index');
    await page.waitForSelector('.index');
    await look('Explore', '.index');
    const events = await page.$$eval('.index-info', (l) => l.length);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.index', { hidden: true });
    for (let i = 0; i < events; i++) {
      await page.tap('.ctl-index');
      await page.waitForSelector('.index-info');
      await page.evaluate((i) => document.querySelectorAll('.index-info')[i].click(), i);
      await page.waitForSelector('.dossier');
      await wait(900);
      const title = await page.$eval('.dossier-title', (h) => h.textContent);
      await look(title, '.dossier', { pause: 220 });
      if (i === 4) await page.screenshot({ path: `${out}/phone-details.png` });
      await page.keyboard.press('Escape');
      await page.waitForSelector('.dossier', { hidden: true });
    }
    assert.deepEqual(Object.entries(wrong).map(([k, v]) => `${k}   at ${v.join(', ')}`), []);
  },
  'the sound: says and shows whether it is on, in the film and after it, on a laptop and a phone': async (enter) => {
    for (const viewport of [DESK, PHONE]) {
      const page = await enter(viewport, { sound: true });
      const press = (s) => (viewport.hasTouch ? page.tap(s) : page.click(s));
      const sound = () => page.evaluate(() => { const b = [...document.querySelectorAll('.sound')].filter((e) => e.getBoundingClientRect().width); const r = b[0].getBoundingClientRect(); return { n: b.length, checked: b[0].getAttribute('aria-checked'), role: b[0].getAttribute('role'), says: b[0].textContent.trim(), w: r.width, h: r.height, waves: b[0].querySelector('.sound-waves').getAttribute('d'), running: window.__acm.music.running, on: window.__acm.store.getState().musicOn }; });
      await page.waitForFunction(() => window.__acm.music.running, { timeout: 12000 });
      const on = await sound();
      assert.deepEqual([on.n, on.checked, on.role, on.says, on.on], [1, 'true', 'switch', 'Sound on', true]);
      assert.ok(on.h >= 48 && on.w >= 48, `big enough: ${on.w}x${on.h}`);
      await press('.sound');
      await page.waitForFunction(() => !window.__acm.store.getState().musicOn, { timeout: 2000 });
      const off = await sound();
      assert.deepEqual([off.checked, off.says], ['false', 'Sound off']);
      assert.notEqual(off.waves, on.waves, 'and it is drawn struck through');
      await page.waitForFunction(() => !window.__acm.music.running, { timeout: 6000 });
      await press('.sound');
      await page.waitForFunction(() => window.__acm.music.running, { timeout: 6000 });
      await press('.intro-skip');
      await settle(page);
      const later = await sound();
      assert.deepEqual([later.n, later.checked, later.running], [1, 'true', true], 'the same after the film');
      await press('.sound');
      await page.waitForFunction(() => !window.__acm.store.getState().musicOn, { timeout: 2000 });
      await page.close();
    }
  },
  'Skip intro: big, at once, and the journey goes on from there, forwards and back': async (enter) => {
    for (const viewport of [DESK, PHONE]) {
      const page = await enter(viewport);
      await wait(900);
      const b = await page.$eval('.intro-skip', (e) => { const r = e.getBoundingClientRect(); return { h: r.height, w: r.width, o: +getComputedStyle(e).opacity, says: e.innerText.trim() }; });
      assert.ok(b.h >= 48 && b.w >= 120 && b.o > 0.98 && b.says === 'Skip intro', JSON.stringify(b));
      await (viewport.hasTouch ? page.tap('.intro-skip') : page.click('.intro-skip'));
      let now = await settle(page);
      assert.deepEqual([now.chapter, now.phase, now.line], ['events', 'cinematic', 63]);
      assert.equal(await page.$('.intro-skip'), null, 'gone with the film');
      await space(page);
      now = await settle(page);
      assert.ok(now.line > 63, 'on to the matrix');
      await space(page);
      assert.equal((await settle(page)).crew, 'portalIdle', 'and the portal');
      await jump(page, () => { const a = window.__acm; a.jump(a.segments.events.start + 0.002); });
      await page.evaluate(() => scrollBy({ top: -1400, behavior: 'instant' }));
      now = await settle(page);
      assert.equal(now.chapter, 'descent', 'and back into the film');
      assert.ok(await page.$('.intro-skip'));
      await page.close();
    }
  },
  'the mark and Explore are there from the start, with everything the site has': async (enter) => {
    for (const viewport of [DESK, PHONE]) {
      const page = await enter(viewport);
      const press = (s) => (viewport.hasTouch ? page.tap(s) : page.click(s));
      const start = await at(page);
      assert.ok(start.line === 0 && start.chapter === 'arrival', 'the film has only begun');
      const mark = await page.$eval('.wordmark-logo', (i) => { const r = i.getBoundingClientRect(); return { loaded: i.complete && i.naturalWidth > 0, w: r.width, in: r.top >= 0 && r.left >= 0, seen: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.wordmark') !== null, alt: i.alt }; });
      assert.ok(mark.loaded && mark.in && mark.seen && mark.w >= 70 && mark.alt.includes('ACM-CEG'), JSON.stringify(mark));
      await press('.ctl-index');
      await page.waitForSelector('.index', { timeout: 3000 });
      const has = await page.evaluate(() => { const i = document.querySelector('.index'), t = i.textContent; return { chapters: i.querySelectorAll('.index-chapters li').length, rooms: i.querySelectorAll('[aria-label="Event rooms"] li').length, domains: i.querySelectorAll('[aria-label="Meet the crew"] li').length, pages: [...i.querySelectorAll('.index-pages a')].map((a) => a.getAttribute('href')), contact: !!i.querySelector('a[href^="mailto:"]') && i.querySelectorAll('a[href^="tel:"]').length === 2, follow: /Instagram/.test(t) && /LinkedIn/.test(t), space: /Space/.test(t) }; });
      assert.deepEqual(has, { chapters: 8, rooms: 9, domains: 7, pages: ['/archive', '/about', '/events', '/gallery', '/team', '/alumni', '/newsletter', '/faq', '/contact'], contact: true, follow: true, space: true });
      await page.keyboard.press('Escape');
      await page.waitForSelector('.index', { hidden: true });
      assert.equal((await at(page)).target, start.target, 'closed, the journey is where it was');
      await space(page);
      assert.ok((await settle(page)).target > start.target, 'and goes on');
      // Straight from the film to a room: nothing has to be finished first.
      await press('.wordmark');
      await page.waitForSelector('.index', { timeout: 3000 });
      await page.evaluate(() => document.querySelectorAll('[aria-label="Event rooms"] li')[6].querySelector('button').click());
      await page.waitForFunction(() => window.__acm.store.getState().activeRoom === 6, { timeout: 12000 });
      if (!viewport.hasTouch) {
        await Promise.all([page.waitForNavigation({ timeout: 15000 }), page.click('.ctl-page')]);
        assert.equal(new URL(page.url()).pathname.replace(/([^/])\/$/, '$1'), '/archive', 'and from anywhere, the pages');
        assert.equal(await page.$('canvas'), null);
      }
      await page.close();
    }
  },
  'the bar fits every screen, in the film and after it': async (enter) => {
    const page = await enter(DESK);
    const look = async (where) => {
      for (const [w, h] of [[320, 568], [360, 640], [390, 780], [600, 900], [768, 1024], [821, 1100], [1024, 768], [1081, 800], [1440, 900], [1920, 1080], [844, 390]]) {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
        await wait(160);
        const l = await page.evaluate(() => [...document.querySelectorAll('.wordmark,.way,.controls > *')].filter((e) => e.getBoundingClientRect().width && getComputedStyle(e).display !== 'none').map((e) => { const r = e.getBoundingClientRect(); return { is: e.className || e.tagName, x: r.x, y: r.y, r: r.right, b: r.bottom, h: r.height, press: e.matches('button,a') }; }));
        assert.ok(l.some((b) => b.is.includes('wordmark')) && l.some((b) => b.is.includes('ctl-index')) && l.some((b) => b.is.includes('sound')), `${where} ${w}x${h}: the mark, the sound and Explore`);
        for (const b of l) assert.ok(b.x >= 0 && b.r <= w && b.y >= 0 && (!b.press || b.h >= 44), `${where} ${w}x${h}: ${JSON.stringify(b)}`);
        l.sort((a, b) => a.x - b.x).forEach((b, i) => assert.ok(!l[i + 1] || b.r <= l[i + 1].x + 0.5, `${where} ${w}x${h}: ${b.is} and ${l[i + 1]?.is} don't touch`));
      }
    };
    await look('film');
    await page.setViewport(DESK);
    await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
    await look('events');
  },
  'progress: from nothing to all of it, evenly, wherever the journey is': async (enter) => {
    const page = await enter(DESK);
    const S = await page.evaluate(() => { const a = window.__acm; return { segments: a.segments, start: a.intro.progressAt(-44), hub: a.events.hubRest, on: a.events.at('rejoin', 0.6) }; });
    const read = async (p) => { await page.evaluate((p) => window.__acm.jump(p, 0, { fade: false }), p); await page.waitForFunction((p) => Math.abs(window.__acm.progress.value - p) < 8e-5, { timeout: 5000 }, p); await wait(60); const now = await at(page); near((now.parts.reduce((a, b) => a + b, 0) / now.parts.length) * 100, now.line, 0.6, 'the bar and the line agree'); return now.line; };
    let last = await read(S.start);
    assert.equal(last, 0);
    // Down the way itself: up to the matrix; and on from the same matrix, past the rooms nobody went into.
    const way = [];
    for (let i = 1; i <= 60; i++) way.push(S.start + ((S.hub - S.start) * i) / 60);
    for (let i = 0; i <= 14; i++) way.push(S.on + ((S.segments.portal.end - 0.0002 - S.on) * i) / 14);
    for (const p of way) { const now = await read(p); assert.ok(now >= last && now - last <= 3, `${last} to ${now} at ${p.toFixed(4)}: it only grows, and never leaps`); last = now; }
    near(last, 87, 1, 'before the portal');
    const chapters = await page.$$eval('.way li', (l) => l.length);
    assert.equal(chapters, 8);
    for (const [id, i] of [['story', 1], ['ceg', 2], ['ascent', 3], ['descent', 4], ['events', 5], ['portal', 6]]) near(await read(S.segments[id].start + 0.00002), (i / chapters) * 100, 0.6, `${id} begins at its part`);
    // Each part is the way to its chapter: big enough to press, and named when it is pointed at.
    await jump(page, () => window.__acm.intro.at(147));
    const part = await page.$eval('.way li:nth-child(3) button', (b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, says: b.getAttribute('aria-label'), line: b.querySelector('.way-part').getBoundingClientRect().height }; });
    assert.ok(part.w >= 20 && part.h >= 44 && part.line >= 4 && part.says === 'CEG', JSON.stringify(part));
    const name = () => page.$eval('.way-name', (e) => e.textContent);
    assert.equal(await name(), 'Ascent');
    await page.mouse.move(part.x, part.y); await wait(120);
    assert.equal(await name(), 'CEG', 'pointed at, it says which');
    await page.mouse.click(part.x, part.y);
    assert.equal((await settle(page)).chapter, 'ceg');
    await page.mouse.move(700, 500); await wait(120);
    assert.equal(await name(), 'CEG');
  },
  'nothing stands over the picture: its middle and both its sides are clear, all the way': async (enter) => {
    const page = await enter(DESK);
    const over = () => page.evaluate(() => {
      const [w, h] = [innerWidth, innerHeight], found = new Set();
      for (const e of document.querySelectorAll('.topbar *, .journey-line, .intro-layer *, .travel-cue, .teams-hud *, nav, aside')) {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        if (s.visibility === 'hidden' || s.display === 'none' || r.width < 2 || r.height < 2 || e.closest('.sr-only,.publication,.index')) continue;
        let o = 1; for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
        if (o > 0.05 && r.bottom > h * 0.12 && r.top < h * 0.86) found.add(`${e.className || e.tagName} at ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return [...found];
    });
    for (const beat of [-44, 13, 45, 97, 147, 186]) { await jump(page, (t) => window.__acm.intro.at(t), beat); assert.deepEqual(await over(), [], `beat ${beat}`); }
    await jump(page, () => { const a = window.__acm; a.jump(a.events.hubRest); });
    assert.deepEqual(await over(), [], 'the events');
  },
  'the scroll: about a swipe to a scene, at a pace that can be watched, and it stops when the hand does': async (enter) => {
    const page = await enter(DESK);
    const hand = await scroller(page);
    await jump(page, () => window.__acm.intro.at(13));
    let from = (await at(page)).film;
    await hand.swipe(1800, 2500); await settle(page);
    const one = (await at(page)).film - from;
    assert.ok(one > 12 && one < 21, `an ordinary swipe goes about a scene: ${one.toFixed(1)} beats`);
    await jump(page, () => window.__acm.intro.at(13));
    from = (await at(page)).film; await hand.watch();
    for (let i = 0; i < 5; i++) await hand.swipe(6000, 380);
    await settle(page);
    const hard = await hand.seen();
    // (It used to go on for two and a half seconds; and once, for a day, it went at twenty-seven beats a second.)
    assert.ok(hard.after < 1100, `five hard flings, then nothing: still going ${Math.round(hard.after)} ms later`);
    assert.ok(hard.top < 16, `however hard: ${hard.top.toFixed(1)} beats a second at most`);
    assert.ok((await at(page)).film - from > 20, 'and they do go on');
    // Where the camera turns and falls, slower still; and from the film, through the door, into the hall there is no leap.
    for (const [where, beat, most] of [['up through the cloud', 124, 14.5], ['the drop', 154, 10.5], ['the shaft, the lobby, the door', 172, 14.5], ['the door, into the hall', 186, 14.5]]) {
      await jump(page, (t) => window.__acm.intro.at(t), beat); await hand.watch();
      for (let i = 0; i < 3; i++) await hand.swipe(6000, 380);
      await settle(page);
      const s = await hand.seen();
      assert.ok(s.top < most, `${where}: ${s.top.toFixed(1)} beats a second at most, not ${most}`);
      assert.ok(s.jerk < 260, `${where}: no leap (${s.jerk.toFixed(0)} beats a second, in a second)`);
    }
  },
  'the film’s length, by hand: a quarter fewer swipes than it was made with, and two fifths fewer clicks of a wheel': async (enter) => {
    const length = async (act) => { const page = await enter(DESK), hand = await scroller(page); await jump(page, () => window.__acm.intro.at(-44)); let n = 0; for (; (await at(page)).film < 196 && n < 70; n++) { await act(hand); await hand.rest(); } return n; };
    // (Each let finish before the next, as people do. It was 25, and 55 strokes of four clicks.)
    const [swipes, strokes] = await Promise.all([length((hand) => hand.swipe(1800, 1500)), length(async (hand) => { for (let i = 0; i < 4; i++) { hand.send(100); await wait(70); } })]);
    assert.ok(swipes <= 21, `${swipes} swipes`);
    assert.ok(strokes <= 38, `${strokes} strokes, ${strokes * 4} clicks`);
  },
  'on a phone: a flick is about a scene, a harder one no further, and it comes to rest': async (enter) => {
    const page = await enter(PHONE), hand = await scroller(page), went = [];
    // (Each step sent at its own time, not when the page has answered the last: that would be a slow drag.)
    const flick = async (speed, px = 260) => { const n = Math.max(3, Math.round(((px / speed) * 1000) / 8)); await hand.touch('touchStart', 620); const t = performance.now(); for (let i = 1; i <= n; i++) { while (performance.now() - t < i * 8) await wait(1); void hand.touch('touchMove', 620 - (px * i) / n); } await hand.touch('touchEnd'); };
    for (const speed of [500, 1300, 3200]) { await jump(page, () => window.__acm.intro.at(13)); await hand.watch(); const from = (await at(page)).film; await flick(speed); await settle(page); const s = await hand.seen(); went.push((await at(page)).film - from); assert.ok(s.top < 16 && s.after < 2300, `${speed} px/s: ${s.top.toFixed(1)} beats a second, at rest ${Math.round(s.after)} ms after the finger left`); }
    assert.ok(went[0] > 4 && went[1] > went[0] && went[1] > 13 && Math.abs(went[2] - went[1]) < 3 && went[2] < 24, `the harder the further, to about a scene: ${went.map((x) => x.toFixed(1)).join(', ')} beats`);
    // A finger laid on it stops it; one drawn slowly moves it as it goes, and it is where it was left.
    await jump(page, () => window.__acm.intro.at(13)); await flick(1300); await wait(250);
    const before = (await at(page)).film; await hand.touch('touchStart', 500); await wait(700); const held = (await at(page)).film; await hand.touch('touchEnd');
    assert.ok(held - before < 3.5, `held: ${(held - before).toFixed(1)} beats more`);
    await settle(page); assert.ok(Math.abs((await at(page)).film - held) < 0.3, 'and it stays there');
    // …and a tap on it moves nothing.
    const still = (await at(page)).target; await page.touchscreen.tap(195, 400); await wait(500);
    assert.equal((await at(page)).target, still);
  },
};

const names = Object.keys(CHECKS).filter((n) => !only.length || only.some((o) => n.includes(o)));
// (Three at a time: each is a whole journey, drawn. Those that measure a pace come after them, one by one: while another is being built, a page may stand still for a tenth of a second, and then make up for it.)
const paced = (name) => /^the scroll:|a flick is about a scene/.test(name);
const all = async (queue, atOnce) => Promise.all(Array.from({ length: atOnce }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const t = Date.now(), opened = [];
    try { await CHECKS[name](enterIn(opened)); console.log(`ok    ${name}  (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { failures.push(name); console.log(`FAIL  ${name}\n      ${String(e.stack).split('\n').slice(0, 6).join('\n      ')}`); }
    await Promise.all(opened.map((c) => c.close().catch(() => {})));
  }
}));
await all(names.filter((n) => !paced(n)), 3);
await all(names.filter(paced), 1);
await browser.close();
if (errors.length) console.log('errors in the console:', [...new Set(errors)].join('\n'));
console.log(failures.length || errors.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length || errors.length ? 1 : 0);
