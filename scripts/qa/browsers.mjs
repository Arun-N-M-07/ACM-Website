/**
 * The site in the browsers that aren't Chrome: the pages, the journey's controls, the way in and the way back.
 *
 *   node scripts/qa/browsers.mjs [http://localhost:3000] [out-dir] [firefox|webkit]
 *
 * Firefox is the one installed, without a window, with a profile and a home of its own that are thrown away. Safari's engine
 * (WebKit) needs Playwright, which this project doesn't: where there is one on the computer, name it —
 *   PLAYWRIGHT=/path/to/node_modules/playwright-core  [WEBKIT=/path/to/its/webkit/pw_run.sh]
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3000', out = '/tmp/acm-browsers', which = ''] = process.argv;
mkdirSync(out, { recursive: true });
const FIREFOX = process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const passed = [];

// ─── The two libraries, spoken to the same way ───────────────────────────────

const firefox = async () => {
  const home = mkdtempSync(path.join(tmpdir(), 'acm-firefox-'));
  const browser = await puppeteer.launch({ browser: 'firefox', executablePath: FIREFOX, headless: true, userDataDir: path.join(home, 'profile'), env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home }, extraPrefsFirefox: { 'media.autoplay.default': 0 } });
  return {
    version: await browser.version(),
    /** A visitor of their own. (Firefox can be made as narrow as a phone, but not into one.) */
    visitor: async (size) => {
      const context = await browser.createBrowserContext();
      return {
        page: async () => {
          const page = await context.newPage();
          await page.setViewport({ width: size.width, height: size.height });
          return Object.assign(page, { until: (f, arg, timeout = 20000) => page.waitForFunction(f, { timeout, polling: 100 }, arg) });
        },
        close: () => context.close(),
      };
    },
    close: async () => {
      await browser.close().catch(() => undefined);
      // (macOS keeps hold of a Downloads folder, even an empty one of nobody's: what can go, goes.)
      try {
        rmSync(home, { recursive: true, force: true });
      } catch {
        // It is in the system's own folder for such things, which is emptied by itself.
      }
    },
  };
};

const webkit = async () => {
  const { webkit: engine } = createRequire(import.meta.url)(process.env.PLAYWRIGHT);
  const browser = await engine.launch({ headless: true, ...(process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {}) });
  return {
    version: `WebKit ${browser.version()}`,
    visitor: async (size) => {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, ...(size.phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
      return {
        page: async () => {
          const page = await context.newPage();
          return Object.assign(page, { until: (f, arg, timeout = 20000) => page.waitForFunction(f, arg, { timeout, polling: 100 }) });
        },
        close: () => context.close(),
      };
    },
    close: () => browser.close(),
  };
};

// ─── What is looked at ───────────────────────────────────────────────────────

const LAPTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 780, phone: true };
const PAGES = [['/archive', 'Home'], ['/about', 'About'], ['/events', 'Events'], ['/gallery', 'Gallery'], ['/team', 'Team'], ['/alumni', 'Alumni'], ['/newsletter', 'Newsletter'], ['/faq', 'FAQ'], ['/contact', 'Contact'], ['/events/prodigy', 'Events'], ['/events/codher', 'Events']];

const listen = (page, errors) => {
  page.on('pageerror', (e) => errors.push(e.message));
  // (What a browser says about its own workings — a slow graphics call, a font hint — is not the site's.)
  page.on('console', (m) => m.type() === 'error' && !/WebGL|Autofill|preload|Cookie|downloadable font/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
};
const where = (page) => page.evaluate(() => location.pathname.replace(/(.)\/$/, '$1'));

/** To the foot of a page and back, as a reader goes, and every photograph on it there. */
const photographs = (page) =>
  page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.7) {
      scrollTo(0, y);
      await wait(60);
    }
    const all = [...document.querySelectorAll('img.photo')].filter((i) => i.checkVisibility?.() ?? true);
    for (let n = 0; n < 60 && all.some((i) => !i.complete || !i.naturalWidth); n++) await wait(100);
    scrollTo(0, 0);
    return { all: all.length, missing: all.filter((i) => !i.complete || !i.naturalWidth).map((i) => i.dataset.photo), kinds: [...new Set(all.map((i) => i.currentSrc.split('.').pop()))] };
  });

const at = (page) => page.evaluate(() => { const a = window.__acm; return { target: a.progress.target, value: a.progress.value, phase: a.store.getState().phase, music: a.store.getState().musicOn }; });
const settle = async (page, most = 15000) => {
  let was = '', still = 0;
  for (const end = Date.now() + most; Date.now() < end; ) {
    await wait(120);
    const now = JSON.stringify(await at(page));
    still = now === was ? still + 1 : 0;
    if (still > 3) return at(page);
    was = now;
  }
  return at(page);
};

const CHECKS = {
  pages: async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    let photos = 0;
    const kinds = new Set();
    for (const [url, tab] of PAGES) {
      const answer = await page.goto(base + url, { waitUntil: 'load' });
      assert.ok([200, 304].includes(answer.status()), `${url} answers ${answer.status()}`);
      const p = await page.evaluate(() => ({ title: document.querySelector('h1')?.textContent, here: document.querySelector('.site-tabs [aria-current]')?.textContent, sideways: document.documentElement.scrollWidth - innerWidth, world: document.querySelectorAll('canvas').length, bar: Math.round(document.querySelector('.site-bar').getBoundingClientRect().top) }));
      assert.ok(p.title, `${url} has its heading`);
      assert.ok(p.here?.includes(tab), `${url}: the tab for ${tab} is marked, not “${p.here}”`);
      assert.ok(p.sideways <= 1, `${url} is no wider than the screen (${p.sideways})`);
      assert.equal(p.world, 0, `${url} has nothing of the 3D world`);
      const seen = await photographs(page);
      assert.deepEqual(seen.missing, [], `${url}: every photograph came`);
      photos += seen.all;
      seen.kinds.forEach((k) => kinds.add(k));
    }
    // By the tabs, without the page being fetched anew; then Back.
    await page.goto(`${base}/archive`, { waitUntil: 'load' });
    await page.evaluate(() => (window.__same = true));
    await page.click('.site-tabs a[href^="/gallery"]');
    await page.until(() => /^\/gallery\/?$/.test(location.pathname) && document.querySelector('h1')?.textContent.includes('Gallery'));
    assert.equal(await page.evaluate(() => window.__same), true, 'from tab to tab the page is not loaded again');
    await page.goBack();
    await page.until(() => /^\/archive\/?$/.test(location.pathname));
    return `${PAGES.length} pages, ${photos} photographs (${[...kinds].join(', ')})`;
  },
  'the menu on a phone': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    await page.goto(`${base}/archive`, { waitUntil: 'load' });
    await wait(400);
    const shown = () => page.evaluate(() => { const r = document.querySelector('.site-tabs a[href^="/contact"]').getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; });
    assert.equal(await shown(), false, 'shut to begin with');
    await page.click('.site-menu');
    await wait(500);
    assert.equal(await shown(), true, 'open, every page is in it');
    await page.screenshot({ path: path.join(out, `${visitor.name}-menu.png`) });
    await page.click('.site-tabs a[href^="/contact"]');
    await page.until(() => /^\/contact\/?$/.test(location.pathname));
    await wait(500);
    assert.equal(await shown(), false, 'and shut again on the page chosen');
    return 'opens, leads, shuts';
  },
  'the journey’s controls': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    const from = Date.now();
    await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
    const ready = Date.now() - from;
    const top = () => page.evaluate(() => Object.fromEntries(['.wordmark-logo, .threshold-mark', '.ctl-index', '.ctl-page, .threshold-page', '.hud-btn.sound'].map((s) => [s, [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 20 && getComputedStyle(e).visibility !== 'hidden'; })])));
    await page.click('[aria-label="Enter silently"]');
    await page.until(() => window.__acm.store.getState().phase === 'cinematic');
    await wait(900);
    assert.ok(Object.values(await top()).every(Boolean), `the mark, Explore, Read as Page and the sound are there from the start: ${JSON.stringify(await top())}`);
    // A picture, not a black sheet.
    await wait(1500);
    await page.screenshot({ path: path.join(out, `${visitor.name}-journey.png`) });
    // Space: on, one step however long it is held; and the browser's own page-down doesn't come into it.
    const a = await settle(page);
    await page.keyboard.press(' ');
    const b = await settle(page);
    assert.ok(b.target > a.target + 0.002, `Space travels on (${a.target} → ${b.target})`);
    await page.keyboard.down('Shift');
    await page.keyboard.press(' ');
    await page.keyboard.up('Shift');
    const c = await settle(page);
    assert.ok(c.target < b.target, 'with Shift, back');
    // The wheel.
    await page.mouse.move(600, 400);
    await page.mouse.wheel(...(visitor.name === 'webkit' ? [0, 500] : [{ deltaY: 500 }]));
    const d = await settle(page);
    assert.ok(d.target > c.target, 'the wheel travels too');
    // The line says where it is.
    const line = await page.evaluate(() => document.querySelector('.journey-line, .rail-percent, [role="progressbar"]')?.getAttribute('aria-valuenow') ?? document.querySelector('.rail-percent')?.textContent ?? '');
    // The sound: on, and off again.
    await page.click('.hud-btn.sound');
    await wait(900);
    assert.equal((await at(page)).music, true, 'the sound comes on');
    assert.equal(await page.evaluate(() => document.querySelector('.hud-btn.sound').getAttribute('aria-checked') ?? document.querySelector('.hud-btn.sound').getAttribute('aria-pressed')), 'true', 'and the button says so');
    await page.click('.hud-btn.sound');
    await wait(400);
    assert.equal((await at(page)).music, false, 'and goes off');
    // Explore, and out of it by its own key.
    await page.click('.ctl-index');
    await page.waitForSelector('.index');
    assert.ok((await page.evaluate(() => document.querySelectorAll('.index-pages a').length)) >= 9, 'Explore has the pages');
    await page.keyboard.press('Escape');
    await page.until(() => !document.querySelector('.index'));
    // Skip: past the film, to the events, with the rest of the journey still to come.
    await page.click('.intro-skip');
    const e = await settle(page);
    assert.ok(e.target > d.target + 0.05, 'Skip goes past the film');
    assert.equal(await page.evaluate(() => localStorage.getItem('acm-ceg-journey')), null, 'which is not having done the journey');
    await page.keyboard.press(' ');
    assert.ok((await settle(page)).target > e.target, 'and Space goes on from there');
    await page.screenshot({ path: path.join(out, `${visitor.name}-events.png`) });
    return `ready in ${(ready / 1000).toFixed(1)} s${line ? `, ${line}` : ''}`;
  },
  'the way in, and the way back': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    await page.goto(`${base}/`, { waitUntil: 'load' });
    assert.equal(await where(page), '/', 'somebody new is shown the front door');
    await wait(900);
    await page.click('.offer-skip');
    await page.until(() => document.querySelector('.offer')?.dataset.state === 'choice');
    await wait(3000);
    await page.screenshot({ path: path.join(out, `${visitor.name}-door.png`) });
    await page.click('.offer-way[data-pill="blue"] .offer-pill');
    await page.until(() => /^\/archive\/?$/.test(location.pathname), null, 15000);
    // Whoever has done the journey is shown the pages, with the journey to replay, and the front door for the asking.
    await page.evaluate(() => localStorage.setItem('acm-ceg-journey', 'done'));
    const again = await visitor.page();
    listen(again, errors);
    await again.goto(`${base}/`, { waitUntil: 'load' });
    await again.until(() => /^\/archive\/?$/.test(location.pathname));
    assert.ok(await again.evaluate(() => /Replay/.test(document.querySelector('.site-journey').innerText)), 'the way to the journey is the way back to it');
    await again.goto(`${base}/?choose`, { waitUntil: 'load' });
    await wait(600);
    assert.equal(await where(again), '/', 'the front door, asked for, is shown');
    return 'new, and returning';
  },
  'the red pill': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await wait(700);
    await page.click('.offer-skip');
    await page.waitForSelector('.offer[data-world="ready"]', { timeout: 120000 });
    await wait(1500);
    await page.evaluate(() => { window.__loader = false; new MutationObserver(() => { if (document.querySelector('.loader')) window.__loader = true; }).observe(document.body, { childList: true, subtree: true }); });
    await page.click('.offer-way[data-pill="red"] .offer-pill');
    await page.until(() => /^\/journey\/?$/.test(location.pathname), null, 20000);
    await wait(2500);
    assert.equal(await page.evaluate(() => window.__loader || !!document.querySelector('.loader')), false, 'no loading screen on the way');
    await page.screenshot({ path: path.join(out, `${visitor.name}-red.png`) });
    return 'straight into the journey';
  },
};

const BROWSERS = { firefox: existsSync(FIREFOX) ? firefox : null, webkit: process.env.PLAYWRIGHT ? webkit : null };
for (const [name, start] of Object.entries(BROWSERS)) {
  if (which && which !== name) continue;
  if (!start) {
    console.log(`SKIP ${name}: not on this computer (see the head of this file)`);
    continue;
  }
  const browser = await start();
  console.log(`— ${browser.version}`);
  for (const [what, check] of Object.entries(CHECKS)) {
    const errors = [];
    const visitor = Object.assign(await browser.visitor(what.includes('phone') ? PHONE : LAPTOP), { name });
    try {
      const said = await check(visitor, errors);
      assert.deepEqual([...new Set(errors)], [], 'no errors in the page');
      passed.push(what);
      console.log(`PASS ${name}: ${what} (${said})`);
    } catch (e) {
      failures.push(`${name}: ${what}`);
      console.log(`FAIL ${name}: ${what} — ${String(e.message).slice(0, 700)}`);
    }
    await visitor.close().catch(() => undefined);
  }
  await browser.close();
}
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : `\nall ${passed.length} passed`);
process.exit(failures.length ? 1 : 0);
