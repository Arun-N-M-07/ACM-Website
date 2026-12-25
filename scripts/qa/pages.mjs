// Read as Page, as a small website: every page by itself, the way between them, and none of the journey.
//   node scripts/qa/pages.mjs [base] [out-dir]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-pages'] = process.argv;
mkdirSync(out, { recursive: true });
const PAGES = [
  ['/archive', 'Home', 'ACM-CEG'], ['/about', 'About', 'About the chapter'], ['/events', 'Events', 'Programmes & events'], ['/gallery', 'Gallery', 'Gallery'], ['/team', 'Team', 'Team'],
  ['/alumni', 'Alumni', 'Alumni & office bearers'], ['/newsletter', 'Newsletter', "Stack'D"], ['/faq', 'FAQ', 'Frequently asked'], ['/contact', 'Contact', 'Get in touch'],
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const failures = [];
const check = async (name, run) => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  try {
    await run(page, context);
    assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 12).join('\n      ')}`);
  } finally {
    await context.close();
  }
};
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
/** An address without the slash the plain-files site (npm run build:files) has at the end of every one. */
const bare = (a) => a?.replace(/([^/])\/(?=$|[#?])/, '$1');
/** A link to it, written either way. */
const link = (path) => `a:is([href="${path}"], [href="${path}/"])`;
const seen = (page) => page.evaluate(() => ({ path: location.pathname.replace(/(.)\/$/, '$1'), h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()), here: [...document.querySelectorAll('.site-tabs [aria-current]')].map((a) => a.textContent.replace(/^\d+/, '').trim()), title: document.title, wide: document.documentElement.scrollWidth - innerWidth, y: scrollY }));
/** Text as it is read: one space at a time. */
const plain = (s) => s.replace(/\s+/g, ' ').trim();

await Promise.all([
  check('each page by its own address: its title, its tab, nothing wider than the screen, on eight screens', async (page) => {
    for (const [path, tab, h1] of PAGES) {
      for (const [w, h] of [[320, 568], [390, 780], [768, 1024], [844, 390], [900, 700], [1024, 768], [1440, 900], [1920, 1080]]) {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 900 });
        if (w === 320) assert.equal((await page.goto(base + path, { waitUntil: 'load' })).status(), 200);
        await wait(40);
        const s = await seen(page);
        assert.deepEqual([s.path, s.h1, s.here, s.wide], [path, [h1], [tab], 0], `${path} at ${w}x${h}`);
        const cut = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,p,a,dd,li,span,label')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.skip-link'); }).map((e) => e.textContent.slice(0, 40)));
        assert.deepEqual(cut, [], `${path} at ${w}x${h}: nothing runs off the side`);
      }
      const head = await page.evaluate(() => ({ title: document.title, description: document.querySelector('meta[name=description]')?.content, canonical: document.querySelector('link[rel=canonical]')?.href, og: document.querySelector('meta[property="og:url"]')?.content, image: document.querySelector('meta[property="og:image"]')?.content, crumbs: document.querySelectorAll('main').length }));
      assert.ok(head.title.includes('ACM-CEG') && head.description?.length > 40 && bare(head.canonical)?.endsWith(path) && bare(head.og)?.endsWith(path) && head.image, `${path}: says what it is to a search engine and a share card: ${JSON.stringify(head)}`);
    }
  }),

  check('the tabs go from page to page without loading a page again; Back, Forward and Reload are where they should be', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/archive`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => (window.__same = true));
    for (const [path, tab, h1] of PAGES.slice(1)) {
      await page.evaluate(() => scrollTo(0, 600));
      await page.click(`.site-tabs ${link(path)}`);
      await page.waitForFunction((h1) => document.querySelector('h1')?.textContent.trim() === h1, { timeout: 5000 }, h1);
      const s = await seen(page);
      assert.deepEqual([s.path, s.here, s.y, await page.evaluate(() => window.__same)], [path, [tab], 0, true], `to ${path}: at its top, in the same document`);
      assert.ok((await page.title()).includes('ACM-CEG'));
    }
    await page.click('.site-mark');
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/archive' && !!document.querySelector('.chapter-title'), { timeout: 5000 });
    // Back is where you left it.
    await page.evaluate(() => scrollTo(0, 900));
    await wait(120);
    await page.click(`.page-list ${link('/events/prodigy')}`);
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/events/prodigy', { timeout: 5000 });
    await page.goBack();
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/archive', { timeout: 5000 });
    await wait(400);
    assert.ok(Math.abs((await seen(page)).y - 900) < 60, `Back returns to the same place on the page (${(await seen(page)).y})`);
    await page.goto(`${base}/alumni`, { waitUntil: 'networkidle0' });
    await page.reload({ waitUntil: 'networkidle0' });
    assert.deepEqual((await seen(page)).here, ['Alumni']);
  }),

  check('on a phone: a menu that says where you are, opens, closes four ways, and leads everywhere', async (page) => {
    await page.setViewport(PHONE);
    await page.goto(`${base}/events`, { waitUntil: 'networkidle0' });
    const menu = () => page.evaluate(() => { const b = document.querySelector('.site-menu'), t = document.querySelector('.site-tabs'), r = b.getBoundingClientRect(); return { says: b.innerText.trim(), open: t.matches(':popover-open'), shown: getComputedStyle(t).display !== 'none', w: r.width, h: r.height }; });
    let m = await menu();
    assert.deepEqual([m.says, m.open, m.shown], ['Events', false, false]);
    assert.ok(m.w >= 44 && m.h >= 44, `big enough for a thumb: ${m.w}x${m.h}`);
    await page.tap('.site-menu');
    await wait(80);
    m = await menu();
    assert.deepEqual([m.says, m.open], ['Close', true]);
    await page.screenshot({ path: `${out}/menu.png` });
    const rows = await page.$$eval('.site-tabs a', (l) => l.map((a) => { const r = a.getBoundingClientRect(); return { label: a.textContent, h: r.height, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; }));
    assert.equal(rows.length, 9);
    assert.ok(rows.every((r) => r.h >= 44 && r.inside), `every page, in reach at once: ${JSON.stringify(rows)}`);
    // (Nothing behind it moves: `clip`, `hidden` — what the page may be scrolled by is nothing.)
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), 'hidden', 'the page behind the menu stays where it is');
    await page.tap('.site-menu'); await wait(60); assert.equal((await menu()).open, false, 'the button again');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), 'hidden', 'and is let go with it');
    await page.tap('.site-menu'); await wait(60); await page.keyboard.press('Escape'); await wait(60); assert.equal((await menu()).open, false, 'Escape');
    await page.tap('.site-menu'); await wait(60); await page.tap(`.site-tabs ${link('/events')}`); await wait(120); assert.equal((await menu()).open, false, 'the page it is already on');
    await page.tap('.site-menu'); await wait(60); await page.tap(`.site-tabs ${link('/contact')}`);
    await page.waitForFunction(() => document.querySelector('h1')?.textContent === 'Get in touch', { timeout: 5000 });
    m = await menu();
    assert.deepEqual([m.says, m.open], ['Contact', false], 'choosing a page closes it');
    // On its side, and on the smallest phone, every page is still in the menu.
    for (const [w, h] of [[844, 390], [320, 568]]) {
      await page.setViewport({ ...PHONE, width: w, height: h });
      await page.tap('.site-menu'); await wait(80);
      assert.ok(await page.$eval('.site-tabs', (t) => { t.scrollTop = 9999; const r = t.querySelector('a[href^="/contact"]').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }), `${w}x${h}: the last page can be reached`);
      await page.keyboard.press('Escape'); await wait(60);
      const bar = await page.$$eval('.site-bar > *', (l) => l.filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
      assert.ok(bar.every(([, right], i) => !bar[i + 1] || right <= bar[i + 1][0] + 0.5), `${w}x${h}: nothing in the bar touches: ${JSON.stringify(bar)}`);
    }
  }),

  check('the bar stays at the top; by keyboard, past it or along it', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/about`, { waitUntil: 'networkidle0' });
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to the content');
    await page.keyboard.press('Enter');
    await wait(80);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'content');
    await page.reload({ waitUntil: 'networkidle0' });
    const order = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); order.push(bare(await page.evaluate(() => document.activeElement.getAttribute('href')))); }
    assert.deepEqual(order, ['#content', '/archive', ...PAGES.map((p) => p[0]), '/journey']);
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.equal(ring, 'solid', 'the keyboard’s place is shown');
    await page.evaluate(() => scrollTo(0, 1500));
    await wait(80);
    assert.equal(await page.$eval('.site-bar', (b) => b.getBoundingClientRect().top), 0);
    await page.goto(`${base}/team#crew`, { waitUntil: 'networkidle0' });
    await wait(200);
    const under = await page.evaluate(() => document.querySelector('#crew').getBoundingClientRect().top - document.querySelector('.site-bar').getBoundingClientRect().bottom);
    assert.ok(under >= 0 && under < 140, `a place on a page isn’t under the bar (${under})`);
  }),

  check('addresses shared before still arrive: /archive#faq is /faq, an event’s its page, a domain’s the team', async (page) => {
    for (const [from, to] of [['about', '/about'], ['programmes', '/events'], ['prodigy-events', '/events/prodigy'], ['gallery', '/gallery'], ['team', '/team'], ['alumni', '/alumni'], ['newsletter', '/newsletter'], ['faq', '/faq'], ['contact', '/contact'], ['codher', '/events/codher'], ['marketing', '/team#marketing'], ['constructor', '/archive#constructor']]) {
      await page.goto('about:blank');
      await page.goto(`${base}/archive#${from}`, { waitUntil: 'load' }).catch(() => {});
      await page.waitForFunction((to) => location.pathname.replace(/(.)\/$/, '$1') + location.hash === to && document.readyState === 'complete', { timeout: 6000 }, to);
    }
  }),

  check('the gallery, one kind at a time, by press and by keyboard', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/gallery`, { waitUntil: 'networkidle0' });
    const shown = () => page.$$eval('.chapter-gallery figure', (l) => l.filter((f) => f.getBoundingClientRect().height).map((f) => f.dataset.category));
    assert.equal((await shown()).length, 15);
    for (const kind of ['events', 'workshops', 'competitions', 'social']) {
      const label = await page.evaluateHandle((k) => document.querySelector(`.page-kinds input[value="${k}"]`).closest('label'), kind);
      const n = await label.evaluate((l) => +l.querySelector('small').textContent);
      await label.click();
      const now = await shown();
      assert.equal(now.length, n);
      assert.ok(now.every((k) => k === kind), kind);
    }
    await page.focus('.page-kinds input[value="social"]');
    await page.keyboard.press('ArrowRight');
    assert.equal((await shown()).length, 15, 'the arrow keys go round to all of them');
  }),

  check('none of the journey is asked for, and little script', async (page) => {
    const client = await page.createCDPSession();
    await client.send('Network.enable');
    const got = {};
    client.on('Network.responseReceived', (e) => { got[e.requestId] = { url: e.response.url, type: e.type, len: 0 }; });
    client.on('Network.loadingFinished', (e) => { if (got[e.requestId]) got[e.requestId].len = e.encodedDataLength; });
    await page.setViewport(DESK);
    for (const [path] of PAGES) {
      for (const k of Object.keys(got)) delete got[k];
      await page.goto(base + path, { waitUntil: 'networkidle0' });
      const list = Object.values(got);
      assert.deepEqual(list.filter((r) => /\.(mp3|mp4|webm|glb|gltf)|\/data\/|\/models\/|\/audio\/|campus/.test(r.url)).map((r) => r.url), [], path);
      assert.equal(await page.$('canvas'), null, `${path}: no canvas`);
      const code = await page.evaluate(async () => (await Promise.all([...document.scripts].filter((s) => s.src).map((s) => fetch(s.src).then((r) => r.text())))).join('\n'));
      assert.ok(!/WebGLRenderer|ScrollTrigger|lenis-smooth/.test(code), `${path}: no 3D or scroll engine in its script`);
    }
    await client.detach();
  }),

  check('without script: everything is there to read, and the links lead on', async (page) => {
    await page.setJavaScriptEnabled(false);
    await page.setViewport(DESK);
    for (const [path, , h1] of PAGES) {
      await page.goto(base + path, { waitUntil: 'load' });
      const html = await page.content();
      assert.ok(html.includes(h1.replace('&', '&amp;')) && html.includes('site-tabs'), path);
    }
    await Promise.all([page.waitForNavigation(), page.click(`.site-tabs ${link('/team')}`)]);
    assert.ok(bare(page.url()).endsWith('/team'));
  }),

  check('nothing the chapter says was lost: every line of the complete edition is on a page', async (page) => {
    // (The complete edition is what a browser without WebGL is given at /journey.)
    await page.evaluateOnNewDocument(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await page.goto(`${base}/journey`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.fallback === 'true', { timeout: 15000 });
    const all = await page.evaluate(() => ({ lines: [...document.querySelectorAll('#archive :is(p,dt,dd,li > span,li > strong,h2,h3,h4,summary,figcaption span,address > span,time)')].filter((e) => !e.querySelector('p,li')).map((e) => e.textContent), links: [...document.querySelectorAll('#archive a')].map((a) => a.getAttribute('href')).filter((h) => !h.startsWith('#')), photos: [...document.querySelectorAll('#archive img[data-photo]')].map((i) => i.dataset.photo) }));
    all.links = all.links.map(bare);
    const slugs = [...new Set(all.links.filter((h) => h.startsWith('/events/')))];
    const have = { text: '', links: new Set(), photos: new Set() };
    for (const path of [...PAGES.map((p) => p[0]), ...slugs]) {
      const html = await (await fetch(base + path)).text();
      const got = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style').forEach((s) => s.remove()); return { text: d.body.textContent, links: [...d.querySelectorAll('a')].map((a) => a.getAttribute('href')), photos: [...d.querySelectorAll('img[data-photo]')].map((i) => i.dataset.photo) }; }, html);
      have.text += ` ${plain(got.text)}`;
      got.links.forEach((l) => have.links.add(bare(l)));
      got.photos.forEach((l) => have.photos.add(l));
    }
    const lines = [...new Set(all.lines.map(plain).filter(Boolean))];
    assert.ok(lines.length > 200, `${lines.length} lines`);
    assert.deepEqual(lines.filter((l) => !have.text.includes(l)), [], 'every line');
    assert.deepEqual([...new Set(all.links)].filter((l) => !have.links.has(l)), [], 'every link');
    assert.deepEqual([...new Set(all.photos)].filter((l) => !have.photos.has(l)), [], 'every photograph');
    console.log(`      (${lines.length} lines, ${new Set(all.links).size} links, ${new Set(all.photos).size} photographs)`);
  }),

  check('found: the pages are in the sitemap', async () => {
    const map = await (await fetch(`${base}/sitemap.xml`)).text();
    for (const [path] of PAGES) assert.ok(new RegExp(`${path}/?</loc>`).test(map), path);
  }),
]);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
