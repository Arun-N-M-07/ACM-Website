// The journey's controls, used as a visitor uses them: Space, the cue, the sound, Skip, the progress line and the rail.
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
const at = (page) => page.evaluate(() => { const a = window.__acm, s = a.store.getState(), i = a.intro.snapshot(); return { target: a.progress.target, value: a.progress.value, chapter: s.chapter, phase: s.phase, room: s.activeRoom, menu: s.menuOpen, sound: s.musicOn, crew: a.teams.snapshot().state, c: a.teams.snapshot().c, line: +(document.querySelector('.journey-line')?.getAttribute('aria-valuenow') ?? -1), percent: document.querySelector('.rail-percent')?.textContent, film: i.t, scroll: scrollY }; });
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
  'Space from the last of the film to the matrix, the portal, the Crew, and round': async (enter) => {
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
    await space(page);
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'outside', { timeout: 15000 });
    now = await settle(page);
    near(now.film, -44, 0.4, 'round, to the film’s first frame');
    assert.equal(now.line, 0);
    // …and it goes on from there as it did the first time.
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
    await page.mouse.click(720, 300);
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
        const l = await page.evaluate(() => [...document.querySelectorAll('.wordmark,.chapter-indicator,.controls > *')].filter((e) => e.getBoundingClientRect().width && getComputedStyle(e).display !== 'none').map((e) => { const r = e.getBoundingClientRect(); return { is: e.className || e.tagName, x: r.x, y: r.y, r: r.right, b: r.bottom, h: r.height, press: e.matches('button,a') }; }));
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
    const read = async (p) => { await page.evaluate((p) => window.__acm.jump(p, 0, { fade: false }), p); await page.waitForFunction((p) => Math.abs(window.__acm.progress.value - p) < 8e-5, { timeout: 5000 }, p); await wait(60); const now = await at(page); assert.equal(now.percent, `${String(now.line).padStart(2, '0')}%`, 'the rail and the line agree'); return now.line; };
    let last = await read(S.start);
    assert.equal(last, 0);
    // Down the way itself: up to the matrix; and on from the same matrix, past the rooms nobody went into.
    const way = [];
    for (let i = 1; i <= 60; i++) way.push(S.start + ((S.hub - S.start) * i) / 60);
    for (let i = 0; i <= 14; i++) way.push(S.on + ((S.segments.portal.end - 0.0002 - S.on) * i) / 14);
    for (const p of way) { const now = await read(p); assert.ok(now >= last && now - last <= 3, `${last} to ${now} at ${p.toFixed(4)}: it only grows, and never leaps`); last = now; }
    near(last, 87, 1, 'before the portal');
    const chapters = await page.$$eval('.rail li', (l) => l.length);
    for (const [id, i] of [['story', 1], ['ceg', 2], ['ascent', 3], ['descent', 4], ['events', 5], ['portal', 6]]) near(await read(S.segments[id].start + 0.00002), (i / chapters) * 100, 0.6, `${id} begins at its tick`);
    // How it looks: seen against the brightest frame, and wide enough to read.
    await jump(page, () => window.__acm.intro.at(147));
    const look = await page.evaluate(() => { const r = document.querySelector('.rail'), s = getComputedStyle(r), b = r.querySelector('button').getBoundingClientRect(); return { opacity: +s.opacity, row: b.height, track: document.querySelector('.rail-track').getBoundingClientRect().width, percent: parseFloat(getComputedStyle(document.querySelector('.rail-percent')).fontSize) }; });
    assert.ok(look.opacity === 1 && look.row >= 40 && look.track >= 3 && look.percent >= 16, JSON.stringify(look));
  },
};

const names = Object.keys(CHECKS).filter((n) => !only.length || only.some((o) => n.includes(o)));
// (Three at a time: each is a whole journey, drawn.)
const queue = [...names];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const t = Date.now(), opened = [];
    try { await CHECKS[name](enterIn(opened)); console.log(`ok    ${name}  (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { failures.push(name); console.log(`FAIL  ${name}\n      ${String(e.stack).split('\n').slice(0, 6).join('\n      ')}`); }
    await Promise.all(opened.map((c) => c.close().catch(() => {})));
  }
}));
await browser.close();
if (errors.length) console.log('errors in the console:', [...new Set(errors)].join('\n'));
console.log(failures.length || errors.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length || errors.length ? 1 : 0);
