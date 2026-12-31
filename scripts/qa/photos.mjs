// The photographs, as a visitor gets them: cut beforehand, the right size for the screen, only when near it, kept for good.
//   node scripts/qa/photos.mjs [base] [path,path…]
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', paths = '/archive,/about,/gallery,/team,/events/codher'] = process.argv;
const passed = [];
const table = JSON.parse(readFileSync('src/content/generated/photos.json', 'utf8'));
const tiny = JSON.parse(readFileSync('src/content/generated/photos-tiny.json', 'utf8'));

// ── What was cut is what is there: nothing missing, nothing left over, nothing stale. ──
const before = readFileSync('src/content/generated/photos.json', 'utf8');
assert.match(execFileSync('node', ['scripts/photos.mjs'], { encoding: 'utf8' }), /, 0 cut now/, 'Every photograph is already cut, from the file that is there now');
assert.equal(readFileSync('src/content/generated/photos.json', 'utf8'), before);
const files = new Set(Object.values(table).flatMap((c) => c.widths.flatMap((w) => [`${c.id}-${w}.avif`, `${c.id}-${w}.webp`])));
assert.deepEqual(readdirSync('public/photos').filter((f) => !f.startsWith('.')).sort(), [...files].sort());
assert.equal(new Set(Object.values(table).map((c) => c.id)).size, Object.keys(table).length, 'One photograph, one name');
for (const [src, cut] of Object.entries(table)) {
  assert.ok(existsSync(`public${src}`), `${src}: the original is kept`);
  assert.match(tiny[src], /^data:image\/webp;base64,/);
  assert.ok(tiny[src].length < 400, `${src}: a preview small enough to send with the page`);
  const original = statSync(`public${src}`).size;
  for (const w of cut.widths) assert.ok(statSync(`public/photos/${cut.id}-${w}.avif`).size < Math.max(160_000, original * 0.1), `${cut.id}-${w}: compressed`);
}
const originals = Object.keys(table).reduce((a, src) => a + statSync(`public${src}`).size, 0);
passed.push(`${Object.keys(table).length} photographs, ${files.size} files, up to date; originals ${(originals / 1e6).toFixed(1)} MB, all the files sent for one screen at most ${(Object.values(table).reduce((a, c) => a + statSync(`public/photos/${c.id}-${c.widths.at(-1)}.avif`).size, 0) / 1e6).toFixed(1)} MB`);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  // Kept for good: the name changes with the photograph.
  const head = await fetch(`${base}/photos/${[...files][0]}`);
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('cache-control'), 'public, max-age=31536000, immutable');

  const screens = [
    ['phone', { width: 390, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
    ['tablet', { width: 820, height: 1180, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
    ['laptop', { width: 1440, height: 900, deviceScaleFactor: 2 }],
    ['desktop', { width: 1920, height: 1080, deviceScaleFactor: 1 }],
  ];
  await Promise.all(screens.map(async ([kind, viewport]) => {
    for (const path of paths.split(',')) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport(viewport);
      await page.evaluateOnNewDocument(() => { window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
      const asked = [];
      page.on('request', (r) => { if (r.resourceType() === 'image' && !r.url().startsWith('data:')) asked.push(new URL(r.url())); });
      const errors = [];
      page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
      await page.goto(`${base}${path}`, { waitUntil: 'load' });
      await wait(700);
      const opening = asked.filter((u) => u.pathname.startsWith('/photos/')).length;
      // (The crew is set twice, for a small screen and for a wide one: what is another screen's is not on this one, nor asked for.)
      assert.equal(await page.evaluate(() => [...document.images].filter((i) => !i.getClientRects().length && i.complete && i.naturalWidth).length), 0, `${kind} ${path}: nothing comes that isn’t shown`);
      const every = await page.evaluate(() => [...document.images].filter((i) => i.getClientRects().length).map((i) => ({ photo: i.dataset.photo, away: i.getBoundingClientRect().top - innerHeight, came: !!i.currentSrc, w: i.getAttribute('width'), h: i.getAttribute('height'), loading: i.loading, held: getComputedStyle(i).backgroundImage.startsWith('url("data:'), box: i.getBoundingClientRect().height })).filter((i) => i.photo));
      for (const i of every) {
        assert.ok(+i.w > 0 && +i.h > 0 && i.box > 0, `${kind} ${path}: ${i.photo} has its place before it comes`);
        assert.ok(i.held, `${kind} ${path}: ${i.photo} is held by its preview`);
      }
      // (Browsers begin on a photograph up to some 2500 px before it is reached.)
      assert.deepEqual(every.filter((i) => i.away > 3000 && i.came).map((i) => i.photo), [], `${kind} ${path}: what is far down the page isn’t asked for yet`);
      // Read down the page as a person does.
      for (let i = 0; i < 90; i++) {
        const end = await page.evaluate(() => { scrollBy({ top: innerHeight * 0.95, behavior: 'instant' }); return scrollY + innerHeight >= document.documentElement.scrollHeight - 4; });
        await wait(60);
        if (end) break;
      }
      await page.waitForFunction(() => [...document.images].every((i) => (i.complete && i.naturalWidth > 0) || i.getBoundingClientRect().width === 0), { timeout: 20000 });
      const sent = await page.evaluate((dpr) => [...document.images].filter((i) => i.dataset.photo && i.getClientRects().length).map((i) => { const r = i.getBoundingClientRect(), fit = getComputedStyle(i).objectFit, w = +i.getAttribute('width'), h = +i.getAttribute('height'); const scale = fit === 'contain' ? Math.min(r.width / w, r.height / h) : Math.max(r.width / w, r.height / h); return { photo: i.dataset.photo, file: new URL(i.currentSrc).pathname, need: scale * w * Math.min(dpr, 2), full: w }; }), viewport.deviceScaleFactor);
      for (const s of sent) {
        const cut = table[s.photo];
        const [, id, width, type] = s.file.match(/^\/photos\/(.+)-(\d+)\.(\w+)$/) ?? [];
        assert.equal(id, cut?.id, `${kind} ${path}: ${s.photo} shows its own photograph`);
        assert.equal(type, 'avif');
        assert.ok(+width >= Math.min(s.full, s.need * 0.8), `${kind} ${path}: ${s.photo} is sharp (${width} for ${Math.round(s.need)})`);
        const smaller = cut.widths.filter((w) => w < +width).at(-1);
        if (smaller) assert.ok(smaller < s.need * 1.15, `${kind} ${path}: ${s.photo} is no larger than it needs to be (${width} for ${Math.round(s.need)})`);
      }
      assert.deepEqual(asked.filter((u) => u.pathname.startsWith('/media/') || u.pathname.startsWith('/_next/image')).map(String), [], 'No original, and nothing encoded on demand');
      assert.deepEqual(errors, []);
      assert.ok((await page.evaluate(() => window.__cls)) < 0.001, `${kind} ${path}: nothing moves as they come`);
      passed.push(`${kind} ${path}: ${sent.length} photographs, ${opening} asked for on opening; sharp, no larger than needed, nothing moves`);
      await context.close();
    }
  }));

  // A browser that doesn't know AVIF is sent WebP.
  const page = await browser.newPage();
  await page.setViewport(screens[2][1]);
  await page.setRequestInterception(true);
  page.on('request', async (r) => {
    if (r.resourceType() !== 'document') return r.continue();
    const html = await (await fetch(r.url())).text();
    await r.respond({ status: 200, contentType: 'text/html', body: html.replaceAll('type="image/avif"', 'type="image/not-known"') });
  });
  await page.goto(`${base}${paths.split(',')[0]}`, { waitUntil: 'load' });
  const shown = await page.evaluate(async () => { const i = document.querySelector('img[data-photo]'); if (!i) return null; i.scrollIntoView(); i.loading = 'eager'; await i.decode(); return new URL(i.currentSrc).pathname; });
  if (shown) assert.match(shown, /^\/photos\/.+\.webp$/);
  passed.push('WebP where AVIF is not known');
} finally {
  await browser.close();
}
console.log(passed.join('\n'));
process.exit(0);
