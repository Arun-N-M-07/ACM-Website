// Who has been here before: new visitors get the front door, whoever has done the journey the pages, and either can be had by asking.
//   node scripts/qa/returning.mjs [base] [out-dir] [name of one check…]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-returning', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const path = (page) => page.evaluate(() => location.pathname.replace(/([^/])\/$/, '$1') + location.search);
const kept = (page) => page.evaluate(() => { try { return localStorage.getItem('acm-ceg-journey'); } catch { return 'no storage'; } });
const failures = [];

/** One visitor: a browser of their own, that keeps what it is given from visit to visit. */
const visitor = async (opened, { viewport = DESK, storage = true } = {}) => {
  const context = await browser.createBrowserContext();
  opened.push(context);
  const errors = [];
  return {
    errors,
    /** A visit: a new tab, at an address. */
    visit: async (at) => {
      const page = await context.newPage();
      await page.setViewport(viewport);
      if (!storage) await page.evaluateOnNewDocument(() => { for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.asked = [];
      page.on('request', (r) => page.asked.push(new URL(r.url()).pathname));
      await page.goto(base + at, { waitUntil: 'load' });
      return page;
    },
  };
};
const rest = async (page, most = 15000) => {
  let was = '', still = 0;
  for (const end = Date.now() + most; Date.now() < end; ) {
    await wait(110);
    const now = await page.evaluate(() => { const a = window.__acm; return [a.progress.target.toFixed(7), a.progress.value.toFixed(6), a.store.getState().phase, a.teams.snapshot().state].join(); });
    still = now === was && now.includes('cinematic') ? still + 1 : 0;
    if (still > 3) return;
    was = now;
  }
};
/** Into the journey, and the film skipped. */
const enter = async (page, skip = true) => {
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
  await page.click('[aria-label="Enter silently"]');
  await wait(1200);
  if (skip) { await page.click('.intro-skip'); await rest(page); }
};
/** On by Space, as many steps as it takes to come to the `n`th domain. */
const toDomain = async (page, n) => {
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Space'); await rest(page); }
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 15000 });
  await rest(page);
  for (let i = 0; i < n; i++) { await page.keyboard.press('Space'); await rest(page); }
};
const isDoor = async (page) => { await page.waitForSelector('.offer', { timeout: 5000 }); await wait(300); assert.match(await path(page), /^\/(\?choose)?$/); assert.equal(await page.$$eval('.offer-way', (l) => l.length), 2, 'both ways in'); };
const isPages = async (page) => { await page.waitForFunction(() => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.chapter-title'), { timeout: 6000 }); };

const CHECKS = {
  'travelled to the end: remembered then and not before, and the next visit opens on the pages': async (opened) => {
    const v = await visitor(opened);
    let page = await v.visit('/');
    await isDoor(page);
    assert.equal(await kept(page), null, 'a new visitor');
    await page.close();
    page = await v.visit('/archive');
    assert.equal(await page.$eval('.page-replay', (e) => getComputedStyle(e).display), 'none');
    assert.equal(await page.$eval('.site-journey', (e) => e.innerText.replace(/\s+/g, ' ').trim()), '3D journey →');
    await page.close();
    page = await v.visit('/journey?debug');
    assert.equal(await kept(page), null, 'opening it is not doing it');
    await enter(page);
    assert.equal(await kept(page), null, 'nor is skipping the film');
    await toDomain(page, 6);
    assert.equal(await kept(page), null, 'nor all but the last');
    await page.keyboard.press('Space');
    await rest(page);
    assert.equal(await kept(page), 'done', 'the last of the Crew: it is done');
    // At rest there it says where the way goes on to; and there it is said what that was.
    await page.waitForFunction(() => { const e = document.querySelector('.travel-cue'); return e.dataset.on === 'true' && getComputedStyle(e).visibility === 'visible' && /Keep scrolling to read it as a page/.test(e.innerText.replace(/\s+/g, ' ')); }, { timeout: 6000 });
    await page.screenshot({ path: `${out}/end.png` });
    await page.keyboard.press('Space');
    await isPages(page);
    await wait(1800);
    const end = await page.$eval('.page-replay', (e) => ({ says: e.innerText.replace(/\s+/g, ' ').trim(), again: e.querySelector('a').getAttribute('href'), box: (({ top, bottom, left, right }) => top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth)(e.getBoundingClientRect()) }));
    assert.ok(/^That was the journey\. This is the chapter, page by page\. To go back, scroll up\. Replay the 3D journey/.test(end.says) && end.again === '/journey' && end.box, JSON.stringify(end));
    // Again from there, from its beginning.
    await page.click('.page-replay a');
    await page.waitForFunction(() => location.pathname === '/journey', { timeout: 6000 });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
    assert.equal(await page.evaluate(() => 'home' in document.documentElement.dataset), false, 'by its own door');
    await page.close();

    // The next visit.
    page = await v.visit('/');
    await isPages(page);
    assert.deepEqual(page.asked.filter((a) => /\/offer\/film|\/data\/|\/audio\/|hold-/.test(a)), [], 'neither the film nor the journey was asked for on the way');
    assert.ok(await page.$eval('.page-replay', (e) => e.getBoundingClientRect().height > 40 && getComputedStyle(e).display === 'flex'), 'the way back to it, at the top');
    assert.match(await page.$eval('.site-journey', (e) => e.innerText.replace(/\s+/g, ' ')), /^Replay 3D journey/);
    await page.screenshot({ path: `${out}/returning.png` });
    await page.reload({ waitUntil: 'load' });
    await isPages(page);
    // The journey, chosen by hand.
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('.page-replay a')]);
    assert.equal(await path(page), '/journey');
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
    await page.close();
    // And the front door, by its own way.
    page = await v.visit('/archive');
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('.site-foot-ways a[href="/?choose"]')]);
    await isDoor(page);
    assert.deepEqual(v.errors, []);
  },

  'left before the end: still new, next time too': async (opened) => {
    const v = await visitor(opened);
    let page = await v.visit('/journey?debug');
    await enter(page);
    await toDomain(page, 3);
    await page.close();
    page = await v.visit('/');
    await isDoor(page);
    assert.equal(await kept(page), null);
    await page.close();
    // Sent from Explore straight to the last domain: that is not all of it.
    page = await v.visit('/journey?debug');
    await enter(page);
    await page.click('.ctl-index');
    await page.waitForSelector('.index');
    await page.evaluate(() => document.querySelectorAll('[aria-label="Meet the crew"] li')[6].querySelector('button').click());
    await page.waitForFunction(() => { const s = window.__acm.teams.snapshot(); return s.state === 'teamsActive' && Math.abs(s.c - 6) < 0.02; }, { timeout: 25000 });
    await rest(page);
    await wait(1500);
    assert.equal(await kept(page), null, 'carried to the last domain');
    assert.deepEqual(v.errors, []);
  },

  'done before: the front door by asking, by Back, and through it; the journey by its address; a room by a link': async (opened) => {
    const v = await visitor(opened);
    let page = await v.visit('/contact');
    await page.evaluate(() => localStorage.setItem('acm-ceg-journey', 'done'));
    await page.close();
    page = await v.visit('/?choose');
    await isDoor(page);
    await page.waitForFunction(() => document.querySelector('.offer').dataset.state === 'film', { timeout: 5000 }).catch(() => {});
    await page.close();
    page = await v.visit('/journey');
    assert.equal(await path(page), '/journey', 'the journey itself is never turned away from');
    await page.close();
    page = await v.visit('/#prodigy');
    await page.waitForFunction(() => location.pathname.startsWith('/journey'), { timeout: 5000 });
    await page.close();
    page = await v.visit('/events/codher');
    assert.equal(await path(page), '/events/codher');
    // From another site to the front door: on to the pages, and Back is that other site, not a trap.
    await page.goto('about:blank');
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await isPages(page);
    await page.goBack();
    await wait(400);
    assert.equal(page.url(), 'about:blank');
    assert.deepEqual(v.errors, []);
  },

  'done before, on a phone: said in the bar, and there is room for it': async (opened) => {
    const v = await visitor(opened, { viewport: PHONE });
    const page = await v.visit('/newsletter');
    await page.evaluate(() => localStorage.setItem('acm-ceg-journey', 'done'));
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await isPages(page);
    for (const w of [390, 360, 320]) {
      await page.setViewport({ ...PHONE, width: w });
      for (const at of ['/archive', '/newsletter']) {
        await page.goto(base + at, { waitUntil: 'load' });
        const bar = await page.$$eval('.site-bar > *', (l) => l.filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
        assert.ok(bar.every(([a, b], i) => a >= 0 && b <= innerWidthOf(w) && (!bar[i + 1] || b <= bar[i + 1][0] + 0.5)), `${at} at ${w}: ${JSON.stringify(bar)}`);
        assert.equal(await page.$eval('.site-journey', (e) => getComputedStyle(e, '::after').content), '"Replay 3D"');
      }
    }
    await page.setViewport(PHONE);
    await page.goto(`${base}/archive`, { waitUntil: 'load' });
    await page.screenshot({ path: `${out}/returning-phone.png` });
    assert.deepEqual(v.errors, []);
  },

  'no storage, and on a phone: everything works, and every visit is a first one': async (opened) => {
    const v = await visitor(opened, { storage: false, viewport: PHONE });
    let page = await v.visit('/');
    await isDoor(page);
    await page.close();
    page = await v.visit('/journey?debug');
    await enter(page);
    await toDomain(page, 7);
    // (Where the domains' numbers have the foot of the screen, they say how the way goes on.)
    await page.waitForFunction(() => /Swipe up to read it as a page/.test(document.querySelector('.teams-nav-title')?.innerText ?? ''), { timeout: 6000 });
    await wait(600);
    const box = await page.$eval('.teams-nav', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, small: [...e.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().height < 44).length }; });
    assert.ok(box.l >= 0 && box.r >= 0 && box.b >= 0 && box.small === 0, JSON.stringify(box));
    await page.screenshot({ path: `${out}/end-phone.png` });
    await page.keyboard.press('Space');
    await isPages(page);
    await wait(600);
    assert.equal(await page.$eval('.page-replay', (e) => getComputedStyle(e).display), 'none', 'nothing is said of what can’t be known');
    await page.close();
    page = await v.visit('/');
    await isDoor(page);
    await page.close();
    page = await v.visit('/archive');
    assert.equal(await page.$eval('h1', (h) => h.textContent), 'ACM-CEG');
    assert.deepEqual(v.errors, []);
  },
};
const innerWidthOf = (w) => w;

const names = Object.keys(CHECKS).filter((n) => !only.length || only.some((o) => n.includes(o)));
const queue = [...names];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const t = Date.now(), opened = [];
    try { await CHECKS[name](opened); console.log(`ok    ${name}  (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { failures.push(name); console.log(`FAIL  ${name}\n      ${String(e.stack).split('\n').slice(0, 7).join('\n      ')}`); }
    await Promise.all(opened.map((c) => c.close().catch(() => {})));
  }
}));
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
