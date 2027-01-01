/**
 * The site in the browsers that aren't Chrome: the pages, the journey's controls, the way in and the way back.
 *
 *   node scripts/qa/browsers.mjs [http://localhost:3000] [out-dir] [firefox|webkit]   (ONLY='the end': only what is named so)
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
      // (The home listens to the wheel at its top, for there is a way over into the journey there: it scrolls down from there all the same.)
      if (url === '/archive') {
        await page.mouse.move(300, 400);
        for (let i = 0; i < 8; i++) { await page.mouse.wheel(...(visitor.name === 'webkit' ? [0, 60] : [{ deltaY: 60 }])); await wait(20); }
        await wait(500);
        assert.ok((await page.evaluate(() => scrollY)) > 250, 'the home scrolls down from its top');
        await page.evaluate(() => scrollTo(0, 0));
      }
      // One column: the title begins where the chapter's mark does, and nothing on the page is outside what the bar holds.
      const column = await page.evaluate(() => {
        const left = document.querySelector('.site-mark').getBoundingClientRect().left, right = document.querySelector('.site-journey').getBoundingClientRect().right, at = document.createRange();
        at.selectNodeContents(document.querySelector('h1'));
        const out = [...document.querySelectorAll('main :is(h1, h2, h3, p, img, dl, li, a), footer :is(a, p)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('.sr-only') && (r.left < left - 1 || r.right > right + 1); });
        return { title: Math.round(at.getBoundingClientRect().left - left), out: out.map((e) => e.textContent.trim().slice(0, 30) || e.alt) };
      });
      assert.deepEqual(column, { title: 0, out: [] }, `${url}: one column`);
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
  'the end of the journey': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    // Opened directly, the journey asks for what it is made of: not the soundtrack before anybody wants sound, nor the photographs of a text version nobody has opened.
    const asked = [];
    page.on('request', (r) => asked.push(new URL(r.url()).pathname));
    await (page.addInitScript ?? page.evaluateOnNewDocument).call(page, () => {
      const note = (what) => { try { localStorage.setItem('seen', JSON.stringify({ ...JSON.parse(localStorage.getItem('seen') ?? '{}'), ...what })); } catch { /* storage is off */ } };
      /** The mosaic, tile for tile: where each lies, its shade, and whether what is on it is there. */
      const tiles = () => [...document.querySelectorAll('.mosaic b')].map((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b), i = b.querySelector('img'); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join(' ') + ` ${s.backgroundColor} ${s.transform === 'none' || new DOMMatrix(s.transform).isIdentity ? 'flat' : 'turned'} ${!i ? 'plain' : i.complete && i.naturalWidth > 20 ? `printed ${i.src.length}` : 'NOTHING ON IT'}`; });
      const mosaic = () => { const m = document.querySelector('.mosaic'), r = m.getBoundingClientRect(); return { is: m.dataset.is, seen: getComputedStyle(m).visibility, all: r.left <= 0 && r.top <= 0 && r.right >= document.documentElement.clientWidth && r.bottom >= innerHeight, tiles: tiles() }; };
      let was = '';
      const look = () => {
        const d = document.documentElement?.dataset ?? {}, P = window.__acm?.passage, page = location.pathname.startsWith('/archive');
        const is = page ? (['arriving', 'held'].some((m) => m in d) ? 'arriving' : 'leaving' in d ? '' : 'there') : (P?.is ?? '');
        // (Not before there is as much of it as that.)
        if (is !== was && (is !== 'arriving' || document.querySelector('.mosaic b'))) {
          was = is;
          if (is === 'out') note({ went: Date.now() });
          if (is === 'there') note({ came: Date.now() });
          if (is === 'arriving' || is === 'gone') note({ [page ? 'page' : 'journey']: mosaic() });
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
    await wait(500);
    assert.deepEqual(asked.filter((a) => a.startsWith('/photos/')), [], 'no photograph that isn’t shown');
    if (visitor.name === 'webkit') assert.deepEqual(asked.filter((a) => a.startsWith('/audio/')), [], 'Safari takes all of a file it is asked to look at');
    await page.click('[aria-label="Enter silently"]');
    await page.until(() => window.__acm.store.getState().phase === 'cinematic');
    await wait(700);
    // On from the last card, by the wheel: the next of it goes over by itself: the mosaic closes, stands, the very same in both, and opens on the page. Up past
    // the top of that, and Back: the journey, at its last card.
    await page.evaluate(() => { window.__acm.teams.domain(6); window.__kept = 1; });
    await page.until(() => Math.abs(window.__acm.teams.snapshot().c - 6) < 0.01 && document.querySelector('.mosaic').dataset.for !== undefined);
    await wait(1500);
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('.mosaic .passage-surface').length, document.querySelectorAll('.mosaic img,.mosaic .print,.mosaic [data-says]').length]), [1, 0]);
    await page.mouse.move(60, 300);
    const turn = (by) => page.mouse.wheel(...(visitor.name === 'webkit' ? [0, by] : [{ deltaY: by }])).catch(() => {});
    const isHome = () => /^\/journey\/?$/.test(location.pathname) && window.__acm?.passage.is === 'here' && !['home', 'still'].some((m) => m in document.documentElement.dataset) && window.__acm.teams.snapshot().state === 'teamsActive';
    const isThere = () => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.site-foot') && !['arriving', 'held', 'leaving'].some((m) => m in document.documentElement.dataset);
    const ways = [];
    for (const [n, [name, back]] of [['up', async () => { await wait(500); for (let i = 0; i < 8; i++) { await turn(-30); await wait(16); } }], ['Back', () => page.goBack().catch(() => {})]].entries()) {
      await page.evaluate(() => localStorage.removeItem('seen'));
      for (let i = 0; i < 3; i++) { await turn(20); await wait(16); }
      await wait(1500);
      if (!n) await page.screenshot({ path: path.join(out, `${visitor.name}-mosaic.png`) }).catch(() => {});
      await page.until(isThere, null, 12000);
      await wait(500);
      // (Noted from inside, in either of them: all of it, as it stood there; and when it went, and was there.)
      const { journey, page: there, went, came } = await page.evaluate(() => JSON.parse(localStorage.getItem('seen')));
      const said = JSON.stringify([journey, there].map((m) => m && { ...m, tiles: m.tiles.length }).concat(came - went));
      assert.ok(journey?.tiles.length === 1 && there && journey.all && there.all && journey.seen === 'visible' && there.seen === 'visible' && there.is === 'waits', `it stands in both of them, over all of the window: ${said}`);
      assert.deepEqual(there.tiles, journey.tiles, `the very same, tile for tile: ${said}`);
      assert.deepEqual(there.tiles.filter((t) => !/ flat (plain|printed)/.test(t)), [], `whole in the first picture of the page: ${said}`);
      assert.ok(came - went > 1650 && came - went < 4200, `a short continuous crossing: ${said}`);
      assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.querySelector('.mosaic')).visibility, scrollY, ...['.site-bar', 'main', '.site-foot', '.page-replay'].map((n) => { const s = getComputedStyle(document.querySelector(n)); return [+s.opacity, s.transform]; })]), ['hidden', 0, ...Array(4).fill([1, 'none'])], 'and there is the page, from its top');
      ways.push(`${came - went} ms`);
      // The browser scrolls it, like any page.
      for (let i = 0; i < 12; i++) { await turn(60); await wait(20); }
      await wait(900);
      assert.ok((await page.evaluate(() => scrollY)) > 400, `down with the hand: ${await page.evaluate(() => scrollY)}`);
      if (!n) await page.screenshot({ path: path.join(out, `${visitor.name}-end.png`) });
      await page.evaluate(() => scrollTo(0, 0));
      await wait(300);
      await back();
      // (Kept, it is there as it was left; opened anew, as soon as it is built.)
      await page.until(isHome, null, 45000);
      await wait(600);
      ways.push(`${name}: ${(await page.evaluate(() => window.__kept === 1)) ? 'kept as it was' : 'opened anew'}`);
      await page.evaluate(() => (window.__kept = 1));
      assert.deepEqual(await page.evaluate(() => [location.hash, getComputedStyle(document.querySelector('.mosaic')).visibility, window.__acm.fx.dusk, window.__acm.fx.wall, Math.abs(window.__acm.teams.snapshot().c - 6) < 0.03]), ['', 'hidden', 0, 0, true], `${name}: at its last card`);
      await page.until(() => document.querySelector('.mosaic').dataset.for !== undefined);
      await wait(1200);
    }
    return `out by the wheel; ${ways.join('; ')}, at the last card`;
  },
  'the Crew’s cards answer the cursor: the ice of the glass ones lights up, the people’s come apart, and all are whole again': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
    await page.click('[aria-label="Enter silently"]');
    await page.until(() => window.__acm.store.getState().phase === 'cinematic');
    await wait(700);
    const stand = async (n) => {
      await page.evaluate((n) => window.__acm.teams.domain(n), n);
      await page.until((n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.01, n);
    };
    const { width, height } = LAPTOP;
    const away = () => page.mouse.move(width * 0.96, height * 0.93);
    const stroke = async (x0, y0, x1, y1) => {
      await page.mouse.move(x0, y0);
      for (let i = 1; i <= 26; i++) {
        await page.mouse.move(x0 + ((x1 - x0) * i) / 26, y0 + ((y1 - y0) * i) / 26);
        await wait(9);
      }
    };
    // The ice of the glass cards: Core's, and a domain's…
    for (const n of [0, 1]) {
      await stand(n);
      await away();
      await page.until(() => window.__acm.teams.ice().cards.every((k) => !k?.awake), null, 6000);
      const c = await page.evaluate((n) => window.__acm.teams.cardScreen(n), n);
      await stroke(c.x + 330, c.y - 130, c.x - 280, c.y + 110);
      const lit = await page.evaluate((n) => window.__acm.teams.ice().cards[n], n);
      assert.ok(lit?.awake && lit.light > 0.5 && lit.bare > 0.9, `card ${n} is lit: ${JSON.stringify(lit)}`);
      await page.screenshot({ path: path.join(out, `${visitor.name}-ice-${n}.png`) });
    }
    await away();
    await page.until(() => window.__acm.teams.ice().cards.every((k) => !k?.awake), null, 6000);
    // …and the people's own cards.
    await page.evaluate(() => window.__acm.teams.select(1));
    await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 9000 });
    await page.until(() => window.__acm.teams.beadsReady(), null, 12000);
    await wait(700);
    const r = await page.evaluate(() => { const b = document.querySelector('.domain-detail .hand-card').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
    await stroke(r[0] - 60, r[1] + r[3] * 0.35, r[0] + r[2] * 1.7, r[1] + r[3] * 0.6);
    assert.equal(await page.evaluate(() => !!document.querySelector('[data-beads]')), true, 'the cards are in pieces');
    await page.screenshot({ path: path.join(out, `${visitor.name}-beads-people.png`) });
    await away();
    await page.until(() => !document.querySelector('[data-beads]'), null, 6000);
    return 'the ice, and the people’s';
  },
  'phone touch events: Marketing to the page and back, cancelled gestures, rotation and reduced motion': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
    await page.click('[aria-label="Enter silently"]');
    await page.until(() => window.__acm?.store.getState().phase === 'cinematic');
    await page.evaluate(() => window.__acm.teams.domain(6));
    await page.until(() => Math.abs(window.__acm.teams.snapshot().c - 6) < .01 && !!document.querySelector('.mosaic')?.dataset.for);
    await wait(700);
    // Browser-engine touch events exercise the actual gesture handlers; native iPhone compositor gestures still need hardware testing.
    const send = (type, y) => page.evaluate(({ type, y }) => {
      const target = document.querySelector('canvas') ?? document.querySelector('main');
      const t = { identifier: 1, target, clientX: 180, clientY: y };
      // Safari exposes Touch but does not allow constructing it; only the event payload is needed by these handlers.
      const points = /end|cancel/.test(type) ? [] : [t];
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'touches', { value: points });
      target.dispatchEvent(e);
      return e.defaultPrevented;
    }, { type, y });
    const swipe = async (down) => {
      await send('touchstart', 180);
      for (let i = 1; i <= 10; i++) {
        const claimed = await send('touchmove', 180 + down * i / 10);
        if (i === 1 && down < 0) assert.equal(claimed, true, 'the Marketing exit claims its forward swipe before native overscroll');
        await wait(18);
      }
      await send('touchend', 180 + down);
    };
    for (let n = 0; n < 3; n++) {
      await send('touchstart', 180);
      assert.equal(await send('touchmove', 190), false, 'reverse touch remains native scrolling');
      await send('touchcancel', 190);
      assert.equal(await page.evaluate(() => window.__acm.passage.is), 'here', 'a cancelled gesture does not navigate');
      await swipe(-70);
      await page.until(() => location.pathname === '/archive' && !!document.querySelector('.site-foot') && !['arriving', 'held', 'leaving'].some((m) => m in document.documentElement.dataset), null, 12000);
      assert.equal(await page.evaluate(() => scrollY), 0, 'the page starts at its top');
      if (n === 0) {
        await page.screenshot({ path: path.join(out, `${visitor.name}-touch-page.png`) });
        await page.evaluate(() => {
          const original = Object.getOwnPropertyDescriptor(Animation.prototype, 'finished');
          Object.defineProperty(Animation.prototype, 'finished', { ...original, get() {
            if (['credit-in', 'credit-veil-in'].includes(this.animationName)) return new Promise(() => {});
            return original.get.call(this);
          } });
        });
      }
      await wait(500);
      await swipe(150);
      await page.until(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && !['home', 'still'].some((m) => m in document.documentElement.dataset), null, 45000);
      assert.ok(await page.evaluate(() => Math.abs(window.__acm.teams.snapshot().c - 6) < .02), 'back to the same Marketing composition');
      if (n === 0) {
        await page.screenshot({ path: path.join(out, `${visitor.name}-touch-marketing.png`) });
        const resize = page.setViewportSize ?? page.setViewport;
        for (const size of [{ width: 780, height: 390 }, { width: 390, height: 780 }]) {
          await resize.call(page, size);
          await wait(600);
          assert.ok(await page.evaluate(() => Math.abs(window.__acm.teams.snapshot().c - 6) < .02 && document.documentElement.scrollWidth <= innerWidth), 'rotation preserves the endpoint without overflow');
        }
      }
      if (n === 1) {
        if (page.emulateMedia) await page.emulateMedia({ reducedMotion: 'reduce' });
        else await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await wait(700);
      }
    }
    return 'three touch round trips, lost CSS completion, cancellation, portrait/landscape, reduced motion; hardware gestures not simulated';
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
  'what is heard: the opening and blue-pill pages remain completely silent': async (visitor, errors) => {
    const page = await visitor.page();
    listen(page, errors);
    const ear = () => {
      const E = window.__ear = { contexts: 0, begun: 0 };
      const C = window.AudioContext;
      window.AudioContext = class extends C { constructor(...a) { super(...a); E.contexts++; } };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) { E.begun++; return start.apply(this, a); };
      // Firefox also runs init scripts in its initial opaque about:blank document.
      if (location.protocol === 'http:' || location.protocol === 'https:') sessionStorage.setItem('acm-ceg-sound', 'on');
    };
    await (page.evaluateOnNewDocument ?? page.addInitScript).call(page, ear);
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.until(() => document.querySelector('.offer')?.dataset.state === 'choice', null, 20000);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('acm-ceg-sound')), 'on');
    await wait(2200);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.begun, !!document.querySelector('.offer-sound')]), [0, 0, false]);
    await page.click('.offer-way[data-pill="blue"] .offer-pill');
    await page.until(() => ['/archive', '/archive/'].includes(location.pathname) && document.readyState === 'complete', null, 15000);
    await page.mouse.click(300, 500);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.begun]), [0, 0]);
    return 'zero contexts and sources before/after the blue pill';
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
    if (process.env.ONLY && !new RegExp(process.env.ONLY).test(what)) continue;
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
