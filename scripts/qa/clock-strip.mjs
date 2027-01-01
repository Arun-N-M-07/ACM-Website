// Behind a phone's clock: the strip that is the browser's own takes the picture's colour, and there is no line between the two.
//   node scripts/qa/clock-strip.mjs [base] [out-dir]
//
// No browser on a computer has such a strip. What can be held to here is what a phone's makes it from: a bar along the very top of
// the page, over everything else there, in one colour that is the picture's own just then (an iPhone, from iOS 26; it looks
// again only when it finds another bar than the last time, so there are two, by turns); and the page's theme-color (before
// that, and Android). To see the strip itself, a phone or its simulator is needed: docs/TESTING.md.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-clock-strip'] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
/** (Each in a browser of its own: behind another page a page draws nothing.) */
const check = async (name, size, run) => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport(size);
  try {
    await run(page);
    assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 10).join('\n      ')}`);
  } finally {
    await browser.close();
  }
};
const phone = (width, height) => ({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
const rgb = (s) => s.match(/\d+/g).slice(0, 3).map(Number);

/** The bar there is now, as an iPhone finds it: what is pinned along the top edge, over everything else, all the way across. */
const barOf = (page, name) =>
  page.evaluate((name) => {
    const all = [...document.querySelectorAll(name)].filter((e) => getComputedStyle(e).display !== 'none');
    if (all.length !== 1) return { there: all.length };
    const [e] = all, r = e.getBoundingClientRect(), s = getComputedStyle(e);
    // (It lets every touch through: to be found by one, it is made to be touched for a moment.)
    e.style.pointerEvents = 'auto';
    const top = document.elementFromPoint(innerWidth / 2, 1) === e;
    e.style.pointerEvents = '';
    return { there: 1, which: [...document.querySelectorAll(name)].indexOf(e), pinned: s.position === 'fixed', top, x: r.x, y: r.y, w: r.width - innerWidth, h: r.height, colour: s.backgroundColor, theme: document.querySelector('meta[name="theme-color"]').content, passes: s.pointerEvents };
  }, name);
const isBar = (b) => {
  assert.deepEqual([b.there, b.pinned, b.top, b.x, b.y, b.w, b.passes], [1, true, true, 0, 0, 0, 'none'], JSON.stringify(b));
  // (An iPhone passes over one of four pixels, and takes one of six.)
  assert.ok(b.h >= 6 && b.h <= 10 && /^rgb\(/.test(b.colour), JSON.stringify(b));
};
/** What colour the screen is along these rows of it (CSS px), across the middle of it: at the sides there are buttons. */
async function rows(page, ys) {
  const { data, info } = await sharp(await page.screenshot({ captureBeyondViewport: false })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / page.viewport().width;
  return ys.map((y) => {
    const sum = [0, 0, 0], row = Math.round((y + 0.5) * k), from = Math.round(info.width * 0.33), to = Math.round(info.width * 0.44);
    for (let x = from; x < to; x++) for (let c = 0; c < 3; c++) sum[c] += data[(row * info.width + x) * 3 + c];
    return sum.map((s) => s / (to - from));
  });
}

const film = async (page, w, h) => {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.offer').dataset.state === 'film' && document.querySelector('.offer video').currentTime > 0.1, { timeout: 15000 });
  await page.evaluate(() => {
    const bars = [...document.querySelectorAll('.offer-bar')], had = (window.__had = new Set());
    new MutationObserver(() => bars.forEach((b, i) => b.hasAttribute('data-now') && had.add(i))).observe(bars[0].parentElement, { attributes: true, subtree: true, attributeFilter: ['data-now'] });
  });
  // As the figure walks out: the bar is as light as the film is there, whatever that is by then.
  for (const at of [0.35, 1.3, 2.4, 3.6]) {
    await page.waitForFunction((at) => document.querySelector('.offer video').currentTime >= at, { timeout: 12000, polling: 30 }, at);
    const b = await barOf(page, '.offer-bar');
    isBar(b);
    const own = await page.evaluate(() => {
      const v = document.querySelector('.offer video'), r = v.getBoundingClientRect(), c = document.createElement('canvas');
      c.width = 16; c.height = 1;
      const g = c.getContext('2d'), k = v.videoHeight / r.height;
      g.drawImage(v, (0 - r.x) * (v.videoWidth / r.width), -r.y * k, innerWidth * (v.videoWidth / r.width), 8 * k, 0, 0, 16, 1);
      const d = g.getImageData(0, 0, 16, 1).data;
      return [0, 1, 2].map((i) => { let s = 0; for (let x = 0; x < 16; x++) s += d[x * 4 + i]; return s / 16; });
    });
    const off = Math.abs(light(rgb(b.colour)) - light(own));
    assert.ok(off < 7, `${w}×${h}, ${at} s: ${b.colour}, and the film ${own.map(Math.round)}`);
    assert.ok(Math.abs(light(rgb(b.colour)) - light(rgb(b.theme))) < 2, `the page's theme-color goes with it: ${b.theme}`);
  }
  assert.equal(await page.evaluate(() => window.__had.size), 2, 'the two take turns');
  // The open hand: the film ends in that same colour, with no line under it.
  await page.waitForFunction(() => document.querySelector('.offer').dataset.state === 'choice', { timeout: 15000 });
  await wait(1500);
  const b = await barOf(page, '.offer-bar');
  isBar(b);
  await page.screenshot({ path: `${out}/hand-${w}x${h}.png` });
  const [bar, ...under] = await rows(page, [3, 9, 14, 20, 28]);
  assert.ok(under.every((r, i) => Math.abs(light(r) - light(i ? under[i - 1] : bar)) < 4), `no line under it: ${[bar, ...under].map((r) => light(r).toFixed(1))}`);
  // What is on it can still be pressed and read.
  assert.ok(await page.evaluate(() => { const e = document.querySelector('.offer-skip'), r = e.getBoundingClientRect(); return r.top >= 8 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; }));
};

/** Places along the journey, and what is there: a sky or a mist is light, a room and the well are dark. */
const PLACES = [['the road', 0.02], ['the first sheet', 0.1], ['the sky over CEG', 0.205, 70], ['over the roofs', 0.25, 60], ['the cloud', 0.29, 70], ['the lobby', 0.36], ['the wall of rooms', 0.455], ['the portal', 0.775]];
const enter = async (page) => {
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
  await page.click('[aria-label="Enter silently"]');
  await wait(2600);
};

await Promise.all([
  check('the film, on a phone', phone(402, 740), (page) => film(page, 402, 740)),
  check('the film, on a small one', phone(360, 640), (page) => film(page, 360, 640)),
  check('the journey, all the way along', phone(402, 740), async (page) => {
    await enter(page);
    const seen = new Set();
    for (const [name, at, least = 0] of PLACES) {
      await page.evaluate((at) => window.__acm.jump(at), at);
      await wait(1700);
      const b = await barOf(page, '.clock-bar');
      isBar(b);
      seen.add(b.which);
      // The bar, and the picture under it: one goes over into the other.
      // (The line of the journey's parts lies across the rows from 6 to 10: they aren't looked at.)
      const all = await rows(page, [2, 12, 17, 23]), [bar] = all;
      const steps = all.slice(1).map((r, i) => Math.max(...r.map((c, k) => Math.abs(c - all[i][k]))));
      assert.ok(steps[0] < 12 && steps.every((d) => d < 14), `${name}: ${all.map((r) => r.map(Math.round).join()).join(' | ')}`);
      assert.ok(light(bar) >= least && light(bar) < 145, `${name}: ${bar.map(Math.round)}; the clock on it is white`);
      if (least) await page.screenshot({ path: `${out}/${name.replaceAll(' ', '-')}.png`, captureBeyondViewport: false });
    }
    assert.equal(seen.size, 2, 'the two take turns');
    // An event's record goes up behind it: the record's own black.
    await page.evaluate(() => { const E = window.__acm.events; window.__acm.jump(E.room(6)); });
    await wait(3600);
    const room = light(rgb((await barOf(page, '.clock-bar')).colour));
    await page.evaluate(() => { const E = window.__acm.events; scrollTo(0, E.track.unfold.start * E.span + E.record.screen + 200); });
    await wait(1200);
    const read = await barOf(page, '.clock-bar');
    isBar(read);
    assert.ok(room > 12 && Math.abs(light(rgb(read.colour)) - 8) < 2, `${room.toFixed()}, then ${read.colour}`);
    // The text version over the world: that page's.
    await page.evaluate(() => window.__acm.store.getState().set({ textVersionOpen: true }));
    await wait(1200);
    isBar(await barOf(page, '.clock-bar'));
    assert.ok(Math.abs(light(rgb((await barOf(page, '.clock-bar')).colour)) - 8) < 2);
    await page.evaluate(() => window.__acm.store.getState().set({ textVersionOpen: false }));
  }),
  check('out of the journey, into the pages: it goes dark with the picture', phone(402, 740), async (page) => {
    await enter(page);
    await page.evaluate(() => window.__acm.teams.domain(6));
    await wait(2200);
    const before = await barOf(page, '.clock-bar');
    isBar(before);
    assert.ok(light(rgb(before.colour)) > 9, `there is a world: ${before.colour}`);
    // What it is at each moment of the way, kept by the page for the page after it. (From the last card it is the mosaic that closes over the world: fx.wall.)
    await page.evaluate(() => {
      const seen = [];
      window.__acm.progress.subscribe(() => {
        const bar = [...document.querySelectorAll('.clock-bar')].find((e) => !e.hidden);
        seen.push([window.__acm.fx.wall, ...bar.style.backgroundColor.match(/\d+/g).map(Number)]);
      });
      addEventListener('pagehide', () => sessionStorage.setItem('strip', JSON.stringify([seen, document.querySelector('meta[name="theme-color"]').content])));
    });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.site-bar'), { timeout: 9000 });
    const [seen, theme] = JSON.parse(await page.evaluate(() => sessionStorage.getItem('strip')));
    const lights = seen.map(([, ...c]) => light(c)), end = seen.at(-1);
    assert.ok(end[0] === 1 && Math.abs(lights.at(-1) - 8) < 1.6 && Math.abs(light(rgb(theme)) - 8) < 2.5, `${end}; ${theme}`);
    assert.ok(lights.every((l, i) => !i || l < lights[i - 1] + 6), 'and by degrees, with no flash on the way');
    assert.equal(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content), '#080808', 'the page goes on with the same');
  }),
  check('nowhere there is no such strip: a computer, and a phone on its side', { width: 1440, height: 900, deviceScaleFactor: 1 }, async (page) => {
    const none = (name) => page.evaluate((name) => [...document.querySelectorAll(name)].every((e) => getComputedStyle(e).display === 'none'), name);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await wait(1500);
    assert.ok(await none('.offer-bar, .offer-sky'), 'the front door is as it was on a computer');
    await enter(page);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.clock-bar, .clock-sky').length), 0, 'and so is the journey');
    await page.setViewport(phone(844, 390));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await wait(1200);
    assert.ok(await none('.offer-bar, .offer-sky'), 'a phone on its side shows no clock');
  }),
]);
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
