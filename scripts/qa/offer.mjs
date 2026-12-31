// The intro at / (src/components/offer) and its two ways in, in headless Chrome against a production build:
//
//   node scripts/qa/offer.mjs <base> [out-dir] [shapes|ways|all, or a few words of the one check wanted]
//
//   shapes  the open hand on two dozen shapes of screen: nothing cut off, nothing over anything else, no dead
//           space under the words, both pills and both names pressable (contact sheets in out-dir)
//   ways    the film to its end; Skip, and that it is remembered; the red pill straight into the journey that was
//           loaded behind the film — in good time, too soon, and where it can't be — and Back again; the blue to its
//           page, which has none of the 3D; by mouse, touch and keyboard; old addresses; and everything that
//           can keep a film from playing: each must end at the choice.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const [, , base = 'http://localhost:3100', out = '/tmp/acm-offer', mode = 'all'] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const launch = (args = []) =>
  puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...args] });
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ON_ITS_SIDE = { ...PHONE, width: 844, height: 390 };
const failures = [];
/** Before the page's own scripts: the journey isn't loaded behind the film (most checks don't need it, and it is a lot for five browsers at once). */
const alone = () => {
  new MutationObserver((_, watching) => {
    const offer = document.querySelector('.offer');
    if (!offer) return;
    offer.dataset.world = 'none';
    watching.disconnect();
  }).observe(document, { childList: true, subtree: true });
};

// ── Shapes ───────────────────────────────────────────────────────────────────
const SHAPES = [
  // (Windows as phones really have them, inside their browser's bars; then whole screens.)
  ['iphone-17-safari', 402, 714, 1], ['iphone-se-safari', 375, 553, 1], ['android-chrome', 412, 785, 1], ['galaxy-chrome', 360, 680, 1], ['fold-chrome', 344, 750, 1], ['ipad-safari', 820, 1106, 1],
  ['iphone-se-1', 320, 568, 1], ['android-small', 360, 640, 1], ['iphone-se', 375, 667, 1], ['iphone-17', 402, 874, 1],
  ['iphone-pro-max', 440, 956, 1], ['galaxy', 360, 800, 1], ['fold-closed', 344, 882, 1], ['fold-open', 884, 1104, 1], ['ipad-mini', 744, 1133, 1],
  ['ipad', 820, 1180, 1], ['ipad-side', 1180, 820, 1], ['ipad-4-3-side', 1024, 768, 1], ['phone-side', 844, 390, 1], ['small-phone-side', 568, 320, 1],
  ['square', 1000, 1000, 0], ['laptop', 1366, 768, 0], ['macbook', 1440, 900, 0], ['full-hd', 1920, 1080, 0], ['ultrawide', 2560, 1080, 0],
];
/** In the page: what is wrong with the layout, as a list. */
const inspect = () => {
  const W = innerWidth, H = innerHeight, $ = (q) => document.querySelector(q);
  const box = (q) => {
    const r = [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
    return { l: Math.min(...r.map((v) => v.left)), t: Math.min(...r.map((v) => v.top)), r: Math.max(...r.map((v) => v.right)), b: Math.max(...r.map((v) => v.bottom)) };
  };
  const over = (a, b) => Math.min(a.r, b.r) > Math.max(a.l, b.l) && Math.min(a.b, b.b) > Math.max(a.t, b.t);
  const words = (pill) => box(`.offer-way[data-pill=${pill}] svg > g:first-child path`);
  const label = document.createRange();
  label.selectNodeContents($('.offer-skip'));
  const skip = label.getBoundingClientRect();
  const parts = { enter: words('red'), read: words('blue'), skip: { l: skip.left, t: skip.top, r: skip.right, b: skip.bottom }, logo: box('.offer-logo') };
  const names = Object.keys(parts), bad = [];
  names.forEach((n, i) => {
    const p = parts[n];
    if (p.l < 3 || p.r > W - 3 || p.t < 0 || p.b > H) bad.push(`${n} is cut off`);
    names.slice(i + 1).forEach((m) => over(p, parts[m]) && !(n === 'enter' && m === 'read') && bad.push(`${n} is over ${m}`));
  });
  // Each pill's main arc (its last stroke but two) is all on the screen, from the glass to the words.
  for (const pill of ['red', 'blue']) {
    const arc = box(`.offer-charge[data-pill=${pill}][data-strike="0"] .arc[data-n="0"] path:nth-last-of-type(3)`), w = words(pill);
    if (!(arc.l > 0 && arc.r < W && arc.t > 0 && arc.b < H)) bad.push(`the ${pill} arc is cut off`);
    if (Math.max(w.l - arc.r, arc.l - w.r, w.t - arc.b, arc.t - w.b) > Math.max(W, H) * 0.02) bad.push(`the ${pill} arc doesn't reach its words`);
  }
  const at = (x, y) => document.elementFromPoint(x, y)?.closest('.offer-way')?.dataset.pill;
  for (const pill of ['red', 'blue']) {
    const w = words(pill), h = $(`.offer-way[data-pill=${pill}] .offer-pill`), r = h.getBoundingClientRect();
    if (at((w.l + w.r) / 2, (w.t + w.b) / 2) !== pill) bad.push(`the ${pill} words can't be pressed`);
    if (at(r.left + r.width * (pill === 'red' ? 0.3 : 0.65), r.top + r.height * (pill === 'red' ? 0.5 : 0.4)) !== pill) bad.push(`the ${pill} pill can't be pressed`);
    if (h.offsetHeight < 48) bad.push(`the ${pill} pill is too small a target`);
  }
  if (document.documentElement.scrollWidth > W) bad.push('the page scrolls sideways');
  const below = Math.round(H - Math.max(parts.enter.b, parts.read.b));
  if ($('.offer').dataset.view === 'tall' && (below < 20 || below > H * 0.1)) bad.push(`${below}px under the words`);
  return { bad, words: Math.round(parts.enter.r - parts.enter.l), below };
};

async function shapes() {
  const shots = {}, queue = [...SHAPES];
  await Promise.all(Array.from({ length: 4 }, async () => {
    const browser = await launch();
    for (let s; (s = queue.shift()); ) {
      const [name, width, height, touch] = s, page = await browser.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.evaluateOnNewDocument(alone);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: !!touch, hasTouch: !!touch });
      await page.goto(base, { waitUntil: 'networkidle0' });
      await page.bringToFront();
      await wait(200);
      const r = await page.evaluate(inspect), bad = [...r.bad, ...errors];
      shots[name] = await page.screenshot();
      console.log(`${name.padEnd(17)} ${`${width}x${height}`.padEnd(10)} words ${String(r.words).padStart(3)}px, ${String(r.below).padStart(3)}px under them  ${bad.length ? bad.join(', ') : 'ok'}`);
      bad.forEach((b) => failures.push(`${name}: ${b}`));
      await page.close();
    }
    await browser.close();
  }));
  for (const [file, tall, H] of [['tall', true, 560], ['wide', false, 300]]) {
    const row = await Promise.all(SHAPES.filter((s) => s[2] >= s[1] === tall).map((s) => sharp(shots[s[0]]).resize({ height: H }).png().toBuffer({ resolveWithObject: true })));
    const width = row.reduce((a, r) => a + r.info.width + 8, -8);
    let left = 0;
    const composite = row.map((r) => ({ input: r.data, top: 0, left: (left += r.info.width + 8) - r.info.width - 8 }));
    await sharp({ create: { width, height: H, channels: 3, background: '#555' } }).composite(composite).png().toFile(`${out}/${file}.png`);
  }
}

// ── Ways ─────────────────────────────────────────────────────────────────────
const at = (page) => page.evaluate(() => {
  const o = document.querySelector('.offer'), v = document.querySelector('.offer video');
  return { state: o?.dataset.state, world: o?.dataset.world, lit: o?.dataset.lit ?? null, view: o?.dataset.view, film: (v?.currentSrc ?? '').split('/').pop().split('?')[0], time: v?.currentTime ?? 0, button: document.querySelector('.offer-skip')?.textContent, still: document.querySelector('[data-still=rest]')?.naturalWidth ?? 0 };
});
const until = (page, state, timeout = 15000) => page.waitForFunction((s) => document.querySelector('.offer')?.dataset.state === s, { timeout, polling: 50 }, state);
const path = (page) => page.evaluate(() => location.pathname + location.search + location.hash);
/** The drawing: which strike each pill has standing, how much of the handwriting isn't written, and whether anything but the slow flicker is moving. */
const ink = (page) => page.evaluate(() => {
  const of = (q) => [...document.querySelectorAll(q)];
  return {
    strikes: of('.offer-charge').map((c) => `${c.dataset.pill} ${c.dataset.strike ?? '-'}`).join(', '),
    unwritten: of('.offer-word svg > g:not(.offer-underline) path').filter((p) => parseFloat(getComputedStyle(p).strokeDashoffset) > 0.001).length,
    moving: document.getAnimations().some((a) => a.playState === 'running' && a.effect.target.closest('.offer-ink') && !a.effect.target.matches('.live')),
  };
});
/** The journey, opened in place. */
const inside = (page) => page.evaluate(() => ({ here: window.__here === true, path: location.pathname, loader: !!document.querySelector('.loader'), canvas: document.querySelectorAll('.experience-canvas canvas').length, music: (window.__sounds ?? []).some((s) => !s.paused), focus: document.activeElement?.className, intro: getComputedStyle(document.querySelector('.offer')).visibility, y: scrollY }));
/** How much of the time the page is busy, over a second and a half (%). */
const busy = async (page) => {
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');
  const spent = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
  const from = await spent();
  await wait(1500);
  const share = ((await spent()) - from) / 0.015;
  await cdp.detach();
  return share;
};
/** Keeps hold of whatever is played, to ask later whether it is playing. */
const watchSound = () => {
  const play = HTMLMediaElement.prototype.play;
  window.__sounds = [];
  HTMLMediaElement.prototype.play = function () {
    if (this.tagName === 'AUDIO') window.__sounds.push(this);
    return play.call(this);
  };
};
/** Records WebGL made in the page, and gives the page what a check needs before its first script. */
const watchGL = () => {
  window.__gl = 0;
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (/webgl/.test(kind)) window.__gl++;
    return get.call(this, kind, ...rest);
  };
};
/** The page's scripts, and whether the 3D library is among them. */
const threeIn = async (scripts) => {
  for (const url of scripts) if ((await (await fetch(url)).text()).includes('WebGLRenderer')) return url;
  return null;
};

const CHECKS = {
  'the film plays to its end and offers the choice': async (open) => {
    const page = await open(DESK);
    await until(page, 'film');
    assert.equal((await at(page)).button, 'Skip intro');
    await until(page, 'choice');
    const s = await at(page);
    assert.ok(s.time > 7, `ended at ${s.time}`);
    assert.equal(s.button, 'Replay');
    assert.ok(s.still > 0, 'the held picture is there');
    const [late, all] = await page.evaluate(() => { const q = document.querySelector('.offer video').getVideoPlaybackQuality(); return [q.droppedVideoFrames, q.totalVideoFrames]; });
    assert.ok(all > 200 && late < all * 0.1, `${late} of ${all} frames dropped`);
  },
  'each screen gets as sharp a film as it can show, and none of them is heavy': async (open) => {
    const few = () => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
    const noAV1 = () => { const can = HTMLMediaElement.prototype.canPlayType; HTMLMediaElement.prototype.canPlayType = function (type) { return /av01/.test(type) ? '' : can.call(this, type); }; };
    for (const [name, screen, pre, film, width] of [
      ['a laptop with a fine screen', { ...DESK, deviceScaleFactor: 2 }, null, 'film-wide.webm', 2560],
      ['an ordinary screen', DESK, null, 'film-wide-small.webm', 1920],
      ['a phone', { ...PHONE, deviceScaleFactor: 3 }, null, 'film-tall.webm', 1080],
      ['a small phone', { ...PHONE, width: 360, height: 680 }, null, 'film-tall-small.webm', 720],
      ['a phone with little strength', { ...PHONE, deviceScaleFactor: 3 }, few, 'film-tall-small.webm', 720],
      ['a phone without AV1', { ...PHONE, deviceScaleFactor: 3 }, noAV1, 'film-tall.mp4', 960],
      ['a laptop without AV1', { ...DESK, deviceScaleFactor: 2 }, noAV1, 'film-wide.mp4', 1920],
    ]) {
      const page = await open(screen, { pre });
      await until(page, 'film', 5000);
      await page.waitForFunction(() => document.querySelector('.offer video').currentTime > 0.3, { timeout: 8000 });
      assert.deepEqual([(await at(page)).film, await page.evaluate(() => document.querySelector('.offer video').videoWidth)], [film, width], name);
      await page.close();
    }
    // What a visitor downloads: one film, and three pictures. (KB: what the first, blurrier cut of it came to.)
    const weight = async (file) => (await (await fetch(`${base}/offer/${file}`)).arrayBuffer()).byteLength / 1024;
    for (const [shape, av1, plain, pictures] of [['wide', 314, 528, 84], ['tall', 329, 577, 118]]) {
      const held = (await Promise.all(['rest', 'red', 'blue'].map((k) => weight(`hold-${shape}-${k}.webp`)))).reduce((a, b) => a + b);
      for (const [file, most] of [[`film-${shape}.webm`, av1], [`film-${shape}-small.webm`, av1], [`film-${shape}.mp4`, plain]]) {
        const film = await weight(file);
        assert.ok(film > 50 && film + held <= most + pictures, `${file} and its pictures weigh ${Math.round(film + held)} KB, more than ${most + pictures}`);
      }
    }
  },
  'Skip is remembered, and Replay forgets it': async (open) => {
    const page = await open(DESK);
    await until(page, 'film');
    await page.click('.offer-skip');
    await until(page, 'choice', 1000);
    await page.goto(base);
    await until(page, 'choice', 3000);
    let s = await at(page);
    assert.equal(s.film, '', 'the film is not even fetched');
    assert.equal(s.button, 'Play intro');
    await page.click('.offer-skip');
    await until(page, 'film', 1000);
    await page.goto(base);
    await until(page, 'film', 3000);
  },
  'Replay: the words, the charge and the hand go out together, and nothing of them is left over the film': async (open) => {
    const page = await open(DESK);
    await until(page, 'film');
    await page.click('.offer-skip');
    await until(page, 'choice', 1000);
    await wait(2200);
    // Pressed when the most is on: both strikes standing, and a pulse on its way along one of them.
    await page.waitForFunction(() => document.querySelectorAll('.offer-charge[data-strike]').length === 2 && document.querySelector('.offer-charge[data-run]'), { timeout: 15000, polling: 10 });
    await page.evaluate(() => {
      // At every frame of the film: whatever of the drawing can be seen, and whether the hand holds still as it goes.
      const o = document.querySelector('.offer'), film = o.querySelector('.offer-film'), size = getComputedStyle(film).transform;
      window.__left = [];
      window.__frames = 0;
      (function look() {
        if (o.dataset.state === 'film') {
          window.__frames++;
          if (!('again' in o.dataset)) o.querySelectorAll('.offer-ink *').forEach((e) => getComputedStyle(e).visibility === 'visible' && window.__left.push(e.getAttribute('class') ?? e.tagName));
          else if (getComputedStyle(film).transform !== size) window.__left.push('the hand jumps');
        }
        requestAnimationFrame(look);
      })();
    });
    await page.click('.offer-skip');
    await until(page, 'film', 500);
    await wait(1600);
    const r = await page.evaluate(() => ({ left: [...new Set(window.__left)], frames: window.__frames, again: 'again' in document.querySelector('.offer').dataset, focus: document.activeElement === document.body }));
    assert.deepEqual(r.left, [], 'seen over the film');
    assert.ok(r.frames > 20 && !r.again, `${r.frames} frames looked at`);
    assert.ok(r.focus, 'no ring round the button, pressed with a mouse');
    // And as it looks: the walk has no colour in it.
    const { data } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let coloured = 0;
    for (let i = 0; i < data.length; i += 3) if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 70) coloured++;
    assert.equal(coloured, 0, 'red or blue over the film');
    // Offered again, it is all drawn anew.
    await page.click('.offer-skip');
    await until(page, 'choice', 1000);
    assert.equal((await ink(page)).strikes, 'red -, blue -');
    await wait(3700);
    const s = await ink(page);
    assert.deepEqual([s.strikes, s.unwritten], ['red 0, blue 0', 0]);
  },
  'red opens straight into the journey that was loaded behind the film': async (open) => {
    const page = await open(DESK, { world: true });
    await page.evaluate(() => { window.__here = true; });
    await until(page, 'choice');
    const [late, all] = await page.evaluate(() => { const q = document.querySelector('.offer video').getVideoPlaybackQuality(); return [q.droppedVideoFrames, q.totalVideoFrames]; });
    assert.ok(late < all * 0.1, `${late} of ${all} of the film's frames dropped with the journey loading behind it`);
    await page.waitForFunction(() => document.querySelector('.offer').dataset.world === 'ready', { timeout: 40000 });
    await wait(3400);
    // With nothing left to prepare, it sleeps: someone may look at the pills for a while. (Awake, it takes over 10%.)
    let share = 100;
    for (let i = 0; i < 8 && share > 7; i++) share = await busy(page);
    assert.ok(share <= 7, `the page is busy ${share.toFixed()}% of the time, waiting`);
    const from = Date.now();
    await page.click('.offer-way[data-pill=red] .offer-word');
    await until(page, 'gone', 4000);
    assert.ok(Date.now() - from < 3000, `took ${Date.now() - from} ms`);
    await wait(3200);
    const s = await inside(page);
    assert.deepEqual([s.here, s.path, s.loader, s.canvas, s.music, s.focus, s.intro], [true, '/journey', false, 1, true, 'stage', 'hidden']);
    await page.mouse.move(700, 450);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel({ deltaY: 400 }); await wait(60); }
    await wait(900);
    assert.ok(await page.evaluate(() => scrollY) > s.y + 200, 'the journey moves with the scroll');
    // The text version is there, as on /journey; and Back is the hand again.
    await page.keyboard.press('t');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#archive')).visibility === 'visible' && !!document.querySelector('#archive h2'), { timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.evaluate(() => { setTimeout(() => history.back(), 30); });
    await page.waitForFunction(() => location.pathname === '/' && !window.__here, { timeout: 8000 });
    await until(page, 'choice', 3000);
  },
  'red before the journey is ready: held in the hand until it is': async (open) => {
    const page = await open(PHONE, { world: true });
    await until(page, 'film');
    await page.tap('.offer-skip');
    await until(page, 'choice', 3000);
    await page.tap('.offer-way[data-pill=red] .offer-word');
    const s = await at(page);
    if (s.world !== 'ready') assert.equal(s.state, 'holding');
    await until(page, 'gone', 40000);
    await wait(1500);
    const i = await inside(page);
    assert.deepEqual([i.path, i.loader, i.canvas, i.music], ['/journey', false, 1, true]);
  },
  'without the journey behind it, red leads to its own page': async (open) => {
    const page = await open(DESK);
    await until(page, 'film');
    await page.click('.offer-skip');
    await page.click('.offer-way[data-pill=red] .offer-pill');
    await page.waitForFunction(() => location.pathname === '/journey', { timeout: 6000 });
    await page.waitForSelector('.loader.threshold', { timeout: 10000 });
  },
  'a browser without WebGL: red leads to the page that says so': async (open) => {
    const page = await open(DESK, { world: true, pre: () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; } });
    await page.waitForFunction(() => document.querySelector('.offer').dataset.world === 'none', { timeout: 15000 });
    if ((await at(page)).state === 'film') await page.click('.offer-skip');
    await until(page, 'choice');
    await page.click('.offer-way[data-pill=red] .offer-word');
    await page.waitForSelector('.fallback-notice', { timeout: 10000 });
  },
  'the site’s code never arrives: red still leads somewhere': async (open) => {
    const page = await open(PHONE, { world: true, block: /_next\/static\/chunks/ });
    await until(page, 'film');
    await page.tap('.offer-skip');
    await page.tap('.offer-way[data-pill=red] .offer-word');
    await until(page, 'holding', 2000);
    await page.waitForFunction(() => location.pathname === '/journey', { timeout: 16000 });
  },
  'the graphics memory is taken back while it waits: it is built again, and red opens it': async (open) => {
    const page = await open(PHONE, { world: true });
    const world = (is, timeout) => page.waitForFunction((is) => document.querySelector('.offer').dataset.world === is, { timeout, polling: 30 }, is);
    await until(page, 'film');
    await page.tap('.offer-skip');
    await world('ready', 40000);
    await wait(5000);
    await page.evaluate(() => document.querySelector('.experience-canvas canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await world('building', 2000);
    await world('ready', 40000);
    await page.tap('.offer-way[data-pill=red] .offer-word');
    await until(page, 'gone', 4000);
    await wait(1500);
    const i = await inside(page);
    assert.deepEqual([i.path, i.loader, i.canvas, i.music], ['/journey', false, 1, true]);
  },
  'the journey’s code is lost on the way: the intro goes on without it, and red leads to its own page': async (open) => {
    const own = new Set([...(await (await fetch(base)).text()).matchAll(/\/_next\/static\/chunks\/[^"\\]+?\.js/g)].map((m) => decodeURIComponent(m[0])));
    for (const some of [0, 2]) {
      let come = 0, lost = true;
      const page = await open(PHONE, { world: true, block: { test: (url) => {
        const file = decodeURIComponent(new URL(url).pathname);
        return lost && /\/_next\/static\/chunks\/.*\.js$/.test(file) && !own.has(file) && ++come > some;
      } } });
      await page.waitForFunction(() => document.querySelector('.offer')?.dataset.world === 'none', { timeout: 15000 });
      assert.equal((await at(page)).state, 'film', 'the film goes on');
      await page.tap('.offer-skip');
      await until(page, 'choice', 3000);
      lost = false;
      await page.tap('.offer-way[data-pill=red] .offer-word');
      await page.waitForFunction(() => location.pathname === '/journey', { timeout: 6000 });
      await page.waitForSelector('.loader', { timeout: 10000 });
    }
  },
  'blue leads to the page, which has none of the 3D': async (open) => {
    const page = await open(PHONE, { world: true, pre: watchGL });
    await until(page, 'film');
    await page.tap('.offer-skip');
    await until(page, 'choice', 3000);
    await wait(400);
    const scripts = new Set();
    page.on('request', (r) => r.resourceType() === 'script' && scripts.add(r.url()));
    await page.tap('.offer-way[data-pill=blue] .offer-word');
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 6000 });
    await page.waitForSelector('.chapter-edition h1');
    await wait(1500);
    assert.equal(await threeIn(await page.$$eval('script[src]', (all) => all.map((e) => e.src))), null, 'three.js on the page');
    assert.equal(await page.evaluate(() => window.__gl), 0, 'WebGL on the page');
  },
  'Back returns to the open hand (kept page)': async (open) => {
    const page = await open(DESK);
    await page.evaluate(() => { window.__kept = true; });
    await until(page, 'film');
    await page.click('.offer-skip');
    await page.click('.offer-way[data-pill=blue] .offer-word');
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 6000 });
    await wait(300);
    await page.goBack();
    await until(page, 'choice', 3000);
    assert.equal(await page.evaluate(() => window.__kept), true, 'the browser kept the page');
    assert.equal((await at(page)).lit, null);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.offer-next')).opacity), '0', 'the exit is cleared');
  },
  'Back returns to the open hand (reloaded page)': async (open) => {
    const page = await open(DESK, { args: ['--disable-features=BackForwardCache'] });
    await until(page, 'film');
    await page.click('.offer-skip');
    await page.evaluate(() => localStorage.clear());
    await page.click('.offer-way[data-pill=blue] .offer-word');
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 6000 });
    await page.goBack();
    await until(page, 'choice', 3000);
    assert.equal((await at(page)).film, '');
  },
  'reloaded on its way out, it goes on its way': async (open) => {
    const page = await open(PHONE);
    await page.setRequestInterception(true);
    page.on('request', async (r) => {
      if (/\/archive$/.test(r.url())) await wait(2500);
      r.continue().catch(() => {});
    });
    await until(page, 'film');
    await page.tap('.offer-skip');
    await page.tap('.offer-way[data-pill=blue] .offer-word');
    await wait(1300);
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 9000 });
    // …once only, and leaving the way back open.
    await page.evaluate(() => { setTimeout(() => history.back(), 30); });
    await until(page, 'choice', 5000);
    await page.reload();
    await until(page, 'choice', 3000);
    assert.equal(await path(page), '/');
  },
  'addresses shared before still open what they opened': async (open) => {
    const page = await open(DESK, { stay: true });
    for (const [from, to] of [['/#events', '/journey#events'], ['/#prodigy', '/journey#prodigy'], ['/#crew', '/journey#crew'], ['/#marketing', '/journey#marketing'], ['/?debug', '/journey?debug'], ['/?quality=low#teams', '/journey?quality=low#teams'], ['/?debug#archive', '/journey?debug#archive'], ['/#archive', '/archive']]) {
      await page.goto('about:blank');
      await page.goto(base + from, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction((p) => location.pathname === p, { timeout: 8000, polling: 50 }, to.split(/[?#]/)[0]);
      assert.equal(await path(page), to, from);
    }
    for (const from of ['/?utm_source=poster', '/#nothing-here']) {
      await page.goto('about:blank');
      await page.goto(base + from);
      await until(page, 'film', 4000);
      assert.equal(await path(page), from);
    }
  },
  'by keyboard': async (open) => {
    const page = await open(DESK);
    await until(page, 'film');
    const on = () => page.evaluate(() => { const e = document.activeElement; return e.dataset.pill ?? e.className; });
    const seen = [];
    for (let i = 0; i < 2; i++) { await page.keyboard.press('Tab'); seen.push(await on()); }
    assert.deepEqual(seen, ['skip-link', 'offer-skip'], 'the pills are not reachable before they are offered');
    await page.keyboard.press('Enter');
    await until(page, 'choice', 1000);
    await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
    assert.equal(await on(), 'blue');
    await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
    assert.equal(await on(), 'red');
    assert.equal((await at(page)).lit, 'red', 'focus lights the pill as a pointer does');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 6000 });
  },
  'a click for a new tab leaves this one alone': async (open) => {
    const page = await open(DESK, { calm: true });
    await until(page, 'choice');
    const opened = new Promise((r) => page.browser().once('targetcreated', r));
    await page.keyboard.down(process.platform === 'darwin' ? 'Meta' : 'Control');
    await page.click('.offer-way[data-pill=blue] .offer-word');
    await page.keyboard.up(process.platform === 'darwin' ? 'Meta' : 'Control');
    const target = await Promise.race([opened, wait(3000)]);
    assert.ok(target, 'a new tab opened');
    assert.equal((await at(page)).state, 'choice');
  },
  'the electricity: strikes before the words are written, then surges now and then, and harder where one reaches': async (open) => {
    const page = await open(DESK);
    await page.evaluate(() => {
      // Every surge: when, whose, and which strike it left.
      window.__surges = [];
      const from = performance.now();
      new MutationObserver((all) => all.forEach(({ target: t }) => t.matches('.offer-charge') && t.dataset.strike && window.__surges.push([Math.round(performance.now() - from), t.dataset.pill, t.dataset.strike]))).observe(document.querySelector('.offer-charges'), { subtree: true, attributes: true, attributeFilter: ['data-strike'] });
    });
    const surges = (pill) => page.evaluate((p) => window.__surges.filter((s) => s[1] === p).length, pill);
    await until(page, 'film');
    await page.click('.offer-skip');
    await page.mouse.move(700, 880);
    await page.waitForFunction(() => document.querySelector('.offer-charge[data-pill=red]').dataset.strike === '0', { timeout: 1000, polling: 20 });
    assert.ok((await ink(page)).unwritten > 60, 'it strikes before anything is written');
    await wait(2700);
    let s = await ink(page);
    assert.deepEqual([s.strikes, s.unwritten], ['red 0, blue 0', 0]);
    await page.waitForFunction(() => window.__surges.length >= 5, { timeout: 16000 });
    const all = await page.evaluate(() => window.__surges);
    for (const pill of ['red', 'blue']) {
      const own = all.filter((x) => x[1] === pill);
      assert.deepEqual(own.map((x) => +x[2]), own.map((_, i) => i % 3), 'each to the next of its strikes');
      own.slice(1).forEach((x, i) => assert.ok(x[0] - own[i][0] > 1900, `${pill} surged twice within ${x[0] - own[i][0]} ms, unasked`));
    }
    // Reached for: at once, and over and over; the other holds still.
    const [red, blue] = [await surges('red'), await surges('blue')];
    await page.hover('.offer-way[data-pill=red] .offer-word');
    await page.mouse.move(190, 480);
    await wait(4200);
    assert.ok(await surges('red') >= red + 2, `${await surges('red') - red} surges while reached for`);
    assert.ok(await surges('blue') <= blue + 1, 'the other one waits');
    await page.mouse.move(700, 880);
    // Not in a tab nobody is looking at.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await wait(1300);
    const then = await page.evaluate(() => window.__surges.length);
    await wait(5000);
    assert.equal(await page.evaluate(() => window.__surges.length), then, 'nothing strikes unseen');
    s = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target.closest('.offer-charge')).length);
    assert.equal(s, 0, 'and nothing moves');
  },
  'reduced motion: the choice at once, the film only if asked for': async (open) => {
    const page = await open(PHONE, { calm: true });
    await until(page, 'choice', 3000);
    const s = await at(page);
    assert.deepEqual([s.film, s.button], ['', 'Play intro']);
    await wait(150);
    assert.deepEqual(await ink(page), { strikes: 'red 0, blue 0', unwritten: 0, moving: false });
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0, 'nothing moves');
    await page.tap('.offer-skip');
    await until(page, 'film', 1000);
    await page.tap('.offer-skip');
    await until(page, 'choice', 1000);
    await page.tap('.offer-way[data-pill=blue] .offer-word');
    await page.waitForFunction(() => location.pathname === '/archive', { timeout: 3000 });
  },
  'data saver: the choice at once': async (open) => {
    const page = await open(PHONE, { pre: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }) });
    await until(page, 'choice', 3000);
    assert.equal((await at(page)).film, '');
  },
  'a phone that refuses to start films, until asked': async (open) => {
    const page = await open(PHONE, {
      pre: () => {
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          return navigator.userActivation.isActive ? play.call(this) : Promise.reject(Object.assign(new Error('refused'), { name: 'NotAllowedError' }));
        };
      },
    });
    await until(page, 'choice', 3000);
    assert.equal((await at(page)).button, 'Play intro');
    await page.tap('.offer-skip');
    await until(page, 'film', 1000);
    await wait(900);
    assert.ok((await at(page)).time > 0.2, 'it plays when asked');
  },
  'the newest format is missing: the plain one plays': async (open) => {
    const page = await open(PHONE, { block: /\.webm/ });
    await wait(1500);
    const s = await at(page);
    assert.deepEqual([s.state, s.film], ['film', 'film-tall.mp4']);
    assert.ok(s.time > 0.2, 'it is moving');
  },
  'no film can be fetched': async (open) => {
    const page = await open(PHONE, { block: /offer\/film-/ });
    await until(page, 'choice', 5000);
  },
  'the film stops moving': async (open) => {
    const page = await open(PHONE, { pre: () => { const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime'); Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get: () => 0.5, set: d.set }); } });
    await until(page, 'choice', 5500);
  },
  'a phone turned over, during the film and after it': async (open) => {
    const page = await open(PHONE);
    await until(page, 'film');
    await wait(700);
    await page.setViewport(ON_ITS_SIDE);
    await until(page, 'choice', 2000);
    assert.equal((await at(page)).view, 'wide');
    await page.setViewport(PHONE);
    await wait(600);
    assert.equal((await at(page)).view, 'tall');
    assert.equal(await page.$$eval('.offer-charge .arc', (all) => all.length), 6, 'its electricity is grown anew for it');
    assert.deepEqual((await page.evaluate(inspect)).bad.filter((b) => !/arc/.test(b)), []);
    // An iPhone opened on its side widens the page without a resize event: the picture must still follow its box.
    const middle = () => page.evaluate(() => {
      const o = document.querySelector('.offer').getBoundingClientRect(), i = document.querySelector('.offer-ink').getBoundingClientRect();
      return Math.abs(Math.round((i.left + i.right) / 2 - (o.left + o.right) / 2));
    });
    await page.evaluate(() => { document.querySelector('.offer').style.width = '300px'; });
    await wait(250);
    assert.equal(await middle(), 0, 'centred in a box that changed size by itself');
  },
  'an old browser: no viewport units, no feature test': async (open) => {
    const page = await open(PHONE, { pre: () => { delete window.CSS; } });
    await until(page, 'film', 3000);
    await page.tap('.offer-skip');
    await until(page, 'choice', 1000);
    assert.equal(await page.evaluate(() => document.querySelector('.offer').style.height), '844px');
  },
  'impatient taps': async (open) => {
    const page = await open(PHONE);
    await until(page, 'film');
    for (let i = 0; i < 5; i++) { await page.tap('.offer-skip'); await wait(50); }
    await until(page, 'choice', 9000);
    await page.tap('.offer-way[data-pill=red] .offer-word');
    await page.tap('.offer-way[data-pill=blue] .offer-word').catch(() => {});
    await page.waitForFunction(() => location.pathname === '/journey', { timeout: 6000 });
  },
  'no script: two plain links': async (open) => {
    const page = await open(PHONE, { noScript: true });
    await wait(1600);
    const links = await page.$$eval('.offer-plain a', (a) => a.map((e) => [e.textContent, e.getAttribute('href'), getComputedStyle(e).visibility]));
    assert.deepEqual(links, [['Experience the 3D World', '/journey', 'visible'], ['Read the Story', '/archive', 'visible']]);
    await page.tap('.offer-plain a:last-child');
    await wait(800);
    assert.equal(new URL(page.url()).pathname, '/archive');
  },
};

async function ways() {
  const run = async (name, check) => {
    const errors = [], browsers = [];
    const open = async (viewport, o = {}) => {
      const browser = await launch(o.args);
      browsers.push(browser);
      const page = (await browser.pages())[0];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && !(o.block && /Failed to load resource|ChunkLoadError|Loading chunk/.test(m.text())) && errors.push(m.text()));
      await page.setViewport(viewport);
      if (o.calm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      if (o.noScript) await page.setJavaScriptEnabled(false);
      await page.evaluateOnNewDocument(o.world ? watchSound : alone);
      if (o.pre) await page.evaluateOnNewDocument(o.pre);
      if (o.block) {
        await page.setRequestInterception(true);
        page.on('request', (r) => (o.block.test(r.url()) ? r.abort() : r.continue()));
      }
      if (!o.stay) await page.goto(base, { waitUntil: 'domcontentloaded' });
      return page;
    };
    try {
      await check(open);
      assert.deepEqual(errors, [], 'no errors in the console');
      console.log(`ok    ${name}`);
    } catch (e) {
      failures.push(`${name}: ${e.message}`);
      console.log(`FAIL  ${name}: ${e.message}`);
    }
    await Promise.all(browsers.map((b) => b.close()));
  };
  const queue = Object.entries(CHECKS).filter(([name]) => /^(all|ways)$/.test(mode) || name.includes(mode));
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let c; (c = queue.shift()); ) await run(...c);
  }));
}

if (/^(all|shapes)$/.test(mode)) await shapes();
if (mode !== 'shapes') await ways();
console.log(failures.length ? `\n${failures.length} failed:\n- ${failures.join('\n- ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
