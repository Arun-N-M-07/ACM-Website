// Every event has a page of its own that can be opened, refreshed and passed on by itself: /events/its-name.
//   node scripts/qa/event-pages.mjs [base] [out-dir]
//   REPORT=prodigy=https://drive.google.com/…   the build under test was given this report's link (src/content/reports.ts)
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import ts from 'typescript';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-event-pages'] = process.argv;
mkdirSync(out, { recursive: true });
const [reported, reportHref] = (process.env.REPORT ?? '').split(/=(.*)/s);

// The records themselves, read from the site's content: a page is checked against them, not against a copy of them here.
const module = async (file, replace = (s) => s) => {
  const { outputText } = ts.transpileModule(replace(readFileSync(file, 'utf8')), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
};
const { PRODIGY_PROGRAMME } = await module('src/content/prodigy.ts');
globalThis.__programme = PRODIGY_PROGRAMME;
const { EVENTS } = await module('src/content/events.ts', (s) => s.replace(/^import .*$/gm, '').replace(/MEDIA\.\w+/g, 'undefined').replace(/PRODIGY_PROGRAMME/g, 'globalThis.__programme').replace(/reportOf\(/g, '(() => undefined)('));
const { REPORTS } = await module('src/content/reports.ts');
const marked = [...readFileSync('src/content/gallery.ts', 'utf8').matchAll(/^ {2}g\((\d+),.*'([\w-]+)'\),$/gm)].filter(([, , slug]) => EVENTS.some((e) => e.slug === slug)).map(([, n, slug]) => [slug, `/media/explore/gallery/${n}.jpg`]);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (s) => s.replace(/\s+/g, ' ').trim();
/** An address is the same one with a slash at its end: the site as plain files has it there (docs/HOSTING.md). */
const bare = (a) => a.replace(/([^/])\/$/, '$1');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const failures = [];
const check = async (name, run) => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await run(page, context, errors);
    assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 14).join('\n      ')}`);
  } finally {
    await context.close();
  }
};
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

assert.equal(EVENTS.length, 9);
assert.equal(new Set(EVENTS.map((e) => e.slug)).size, EVENTS.length, 'one address each');
assert.ok(EVENTS.every((e) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)), 'addresses that can be read out');
assert.deepEqual(Object.keys(REPORTS).sort(), EVENTS.map((e) => e.slug).sort(), 'a place for every event’s report');

await Promise.all([
  // Each in a browser that has never been here: no journey, no home page, nothing stored.
  ...EVENTS.map((event) => check(`/events/${event.slug}: opened directly, refreshed, complete`, async (page) => {
    await page.setViewport(DESK);
    const first = await page.goto(`${base}/events/${event.slug}`, { waitUntil: 'networkidle0' });
    assert.equal(first.status(), 200);
    const read = () => page.evaluate(() => ({
      path: location.pathname, h1: [...document.querySelectorAll('h1')].map((h) => h.textContent), text: document.querySelector('main').textContent, title: document.title,
      links: [...document.querySelectorAll('main a')].map((a) => a.getAttribute('href')), tab: document.querySelector('.site-tabs [aria-current]')?.textContent, photos: [...document.querySelectorAll('main img[data-photo]')].map((i) => i.dataset.photo),
      canvas: document.querySelectorAll('canvas').length, report: [...document.querySelectorAll('[data-report]')].map((a) => [a.textContent, a.href, a.target, a.rel]), empty: [...document.querySelectorAll('main a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
      meta: Object.fromEntries([...document.querySelectorAll('meta[property],meta[name]')].map((m) => [m.getAttribute('property') ?? m.name, m.content])), canonical: document.querySelector('link[rel=canonical]')?.href, ld: [...document.querySelectorAll('main script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent)),
    }));
    const p = await read();
    const text = plain(p.text);
    p.path = bare(p.path);
    p.links = p.links.map(bare);
    assert.deepEqual([p.path, p.h1, p.canvas, p.empty], [`/events/${event.slug}`, [event.title], 0, 0]);
    assert.doesNotMatch(p.text, /\u2197(?!\uFE0E)/, 'its arrows are type (an iPhone makes an emoji of a bare one)');
    assert.ok(p.tab.includes('Events'));
    for (const said of [event.summary, event.description, event.kind, event.cadence, ...event.facts.flatMap((f) => [f.label, f.value]), ...event.links.map((l) => l.label), ...(event.programme ?? []).flatMap((x) => [x.title, x.text])]) assert.ok(text.includes(plain(said)), `says: ${said.slice(0, 60)}`);
    for (const l of event.links) assert.ok(p.links.includes(bare(l.href)), l.href);
    assert.deepEqual(p.photos, marked.filter(([slug]) => slug === event.slug).map(([, src]) => src), 'its own photographs, and no other’s');
    // Passed on: what a chat or a search engine is told.
    assert.ok(p.title.startsWith(event.title) && bare(p.canonical).endsWith(p.path) && bare(p.meta['og:url']).endsWith(p.path));
    assert.deepEqual([p.meta['og:title'], p.meta['og:description'], p.meta['twitter:card']], [`${event.title} · ACM-CEG`, event.summary, 'summary_large_image']);
    const card = await fetch(base + new URL(p.meta['og:image']).pathname);
    const size = await sharp(Buffer.from(await card.arrayBuffer())).metadata();
    assert.deepEqual([card.status, card.headers.get('content-type'), size.width, size.height], [200, 'image/png', 1200, 630], 'a share card of its own');
    assert.equal(p.ld[0].name, event.title);
    // Its report: there when its link has been given; and no dead button when it hasn't.
    assert.deepEqual(p.report, event.slug === reported ? [['View the event report\u00A0\u2197\uFE0E', reportHref, '_blank', 'noopener noreferrer']] : []);
    const again = await page.reload({ waitUntil: 'networkidle0' });
    assert.ok([200, 304].includes(again.status()));
    assert.equal(plain((await read()).text), text, 'refreshed, it is the same');
  })),

  check('on every size of screen, whole; and big enough for a thumb', async (page) => {
    for (const event of EVENTS) {
      await page.goto(`${base}/events/${event.slug}`, { waitUntil: 'load' });
      for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1024, 768], [1440, 900], [1920, 1080]]) {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 900 });
        await wait(50);
        const s = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('main :is(h1,h2,h3,p,a,dd,dt,li,span,figcaption)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.textContent.slice(0, 40)), small: [...document.querySelectorAll('.page-act,.event-crumb a,.event-pager a')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent) }));
        assert.deepEqual(s, { wide: 0, cut: [], small: [] }, `${event.slug} at ${w}x${h}`);
      }
    }
    await page.setViewport({ ...PHONE });
    await page.goto(`${base}/events/prodigy`, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: `${out}/prodigy-phone.png` });
  }),

  check('from the list to each, from each to the next, all the way round', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/events`, { waitUntil: 'networkidle0' });
    const listed = await page.$$eval('.page-event h2 a', (l) => l.map((a) => [a.textContent, a.getAttribute('href').replace(/([^/])\/$/, '$1')]));
    assert.deepEqual(listed, EVENTS.map((e) => [e.title, `/events/${e.slug}`]));
    // Anywhere on a row is its link.
    const row = await page.$('.page-event:nth-child(3) .chapter-event-lede');
    await row.click();
    await page.waitForFunction(() => /^\/events\/masterclass\/?$/.test(location.pathname) && document.querySelector('h1')?.textContent === 'MasterClass', { timeout: 5000 });
    let at = 2;
    for (let i = 0; i < EVENTS.length; i++) {
      at = (at + 1) % EVENTS.length;
      await page.click('.event-pager a:last-child');
      await page.waitForFunction((t) => document.querySelector('h1')?.textContent === t, { timeout: 5000 }, EVENTS[at].title);
      assert.deepEqual(await page.evaluate(() => [location.pathname.replace(/([^/])\/$/, '$1'), scrollY]), [`/events/${EVENTS[at].slug}`, 0]);
    }
    await page.click('.event-crumb a');
    await page.waitForFunction(() => /^\/events\/?$/.test(location.pathname), { timeout: 5000 });
  }),

  check('without script, it is all there; and a name that is no event’s says so', async (page, _, errors) => {
    await page.setJavaScriptEnabled(false);
    await page.goto(`${base}/events/prodigy`, { waitUntil: 'load' });
    assert.ok((await page.$eval('main', (m) => m.textContent)).includes('Masters of Mystery'));
    const lost = await page.goto(`${base}/events/no-such-event`, { waitUntil: 'load' });
    assert.equal(lost.status(), 404);
    assert.ok(await page.$('a[href^="/events"]'), 'and leads to the ones there are');
    errors.length = 0; // (The browser notes the 404 itself.)
  }),

  ...(reported ? [check(`${reported}’s report: in the list, in the text version, and only there`, async (page) => {
    await page.goto(`${base}/events`, { waitUntil: 'load' });
    assert.deepEqual(await page.$$eval('[data-report] a', (l) => l.map((a) => [a.closest('article').id, a.href, a.target])), [[reported, reportHref, '_blank']]);
    // It lies above the row's own link: pressing it is not opening the event.
    const over = await page.$eval('[data-report] a', (a) => { a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a; });
    assert.ok(over);
    const html = await (await fetch(`${base}/journey`)).text();
    assert.equal(html.split(`href="${reportHref}"`).length - 1, 1, 'once in the complete edition');
  })] : []),
]);
// (By itself: the clipboard is only for the window in front.)
await check('shared: the address on the clipboard, or a phone’s own share sheet', async (page, context) => {
  await page.setViewport(DESK);
  await context.overridePermissions(new URL(base).origin, ['clipboard-read', 'clipboard-sanitized-write']);
  await page.goto(`${base}/events/codher?from=somewhere#x`, { waitUntil: 'networkidle0' });
  const share = '.event-acts button';
  await page.bringToFront();
  await page.click(share);
  await page.waitForFunction((s) => document.querySelector(s).textContent === 'Link copied', { timeout: 3000 }, share);
  assert.equal(bare(await page.evaluate(() => navigator.clipboard.readText())), `${new URL(base).origin}/events/codher`);
  await page.waitForFunction((s) => document.querySelector(s).textContent === 'Share this page', { timeout: 5000 }, share);
  // Where the clipboard is refused, the address is shown, to be copied by hand.
  await context.overridePermissions(new URL(base).origin, ['clipboard-read']);
  const offered = new Promise((done) => page.once('dialog', async (d) => { done(d.defaultValue()); await d.dismiss(); }));
  await page.click(share);
  assert.equal(bare((await Promise.race([offered, wait(3000)])) ?? ''), `${new URL(base).origin}/events/codher`);
  const phone = await context.newPage();
  await phone.setViewport(PHONE);
  await phone.evaluateOnNewDocument(() => { navigator.share = async (d) => { window.__shared = d; }; });
  await phone.goto(`${base}/events/codher`, { waitUntil: 'networkidle0' });
  await phone.tap(share);
  await phone.waitForFunction(() => !!window.__shared, { timeout: 3000 });
  assert.deepEqual(await phone.evaluate(() => ({ ...window.__shared, url: window.__shared.url.replace(/([^/])\/$/, '$1') })), { title: 'CodHer · ACM-CEG', url: `${new URL(base).origin}/events/codher` });
});
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
