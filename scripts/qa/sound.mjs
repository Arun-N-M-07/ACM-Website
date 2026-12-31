// What the site sounds like (docs/SOUND.md): that everything has its sound just when it is seen, that nothing sounds twice or is left sounding, and that none of it costs anything before somebody asks for it.
//   node scripts/qa/sound.mjs [base] [out-dir] [words of a check's name…]
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import ts from 'typescript';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-sound', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 402, height: 874, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const failures = [];

// ─── listening ───────────────────────────────────────────────────────────────

/** What is begun, and when that is heard (ms, by the page's clock); what is still going; what the layers are told; and the marks the front door makes. */
const listen = (page) => page.evaluateOnNewDocument(() => {
  const E = (window.__ear = { contexts: 0, workers: 0, begun: [], going: new Set(), marks: [], film: [], tiles: [] });
  window.__sfxLog = [];
  window.__sfxLayers = {};
  const C = window.AudioContext;
  window.AudioContext = class extends C { constructor(...a) { super(...a); E.contexts++; E.ctx = this; } };
  const W = window.Worker;
  window.Worker = class extends W { constructor(...a) { super(...a); E.workers++; } };
  /** When the page's clock says that what the context calls `t` is heard. */
  window.__heard = (t) => { const o = E.ctx.getOutputTimestamp(); return o.performanceTime + (t - o.contextTime) * 1000; };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, from = 0, ...a) {
    const one = { long: +(this.buffer?.duration ?? 0).toFixed(3), at: Math.max(when, this.context.currentTime), from, rate: this.playbackRate.value, loop: this.loop };
    E.begun.push(one);
    E.going.add(one);
    this.addEventListener('ended', () => E.going.delete(one));
    return start.call(this, when, from, ...a);
  };
  // (The mosaic between the journey and the pages: when it closes, and when it opens.)
  const tiles = () => (document.body ? new MutationObserver((all) => all.forEach(({ target }) => target.className === 'mosaic' && E.tiles.push([performance.now(), target.dataset.is ?? '']))).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-is'] }) : requestAnimationFrame(tiles));
  tiles();
  /** How long after that (ms) each of the sounds that go with it is heard: `is`, and what comes with it. */
  window.__after = (is, ...names) => { const from = E.tiles.find((t) => t[1] === is)?.[0]; return names.map((n) => Math.round(window.__heard(Number(window.__sfxLog.find((x) => x.startsWith(`${n}@`))?.split('@')[1])) - from)); };
  addEventListener('DOMContentLoaded', () => {
    const door = document.querySelector('.offer');
    if (!door) return;
    new MutationObserver((all) => all.forEach((m) => E.marks.push([performance.now(), m.target.dataset.pill ?? '', m.attributeName, m.target.getAttribute(m.attributeName)]))).observe(door, { attributes: true, subtree: true, attributeFilter: ['data-state', 'data-run', 'data-hit', 'data-taken'] });
    const film = door.querySelector('video');
    const look = () => { if (!film.paused && film.currentTime > 0.2 && E.film.length < 2000) E.film.push([performance.now(), film.currentTime]); requestAnimationFrame(look); };
    look();
  });
});
/** The names of what has been played, in order. */
const played = (page) => page.evaluate(() => window.__sfxLog.map((x) => x.split('@')[0]));
const count = (all, name) => all.filter((x) => x === name).length;
const forget = (page) => page.evaluate(() => { window.__sfxLog.length = 0; window.__ear.begun.length = 0; });
const layers = (page) => page.evaluate(() => ({ ...window.__sfxLayers }));
/** Until the workshop has made what is wanted: so many of them have been played, or are there to be. */
const until = (page, f, arg, timeout = 15000) => page.waitForFunction(f, { timeout, polling: 40 }, arg);

/** Into the journey, with sound; or, `quietly`, without. */
const enter = async (page, at = '', how = 'Enter with sound') => {
  await page.goto(`${base}/journey?debug${at}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.evaluate((how) => [...document.querySelectorAll('.loader button')].find((b) => [b.getAttribute('aria-label'), b.textContent].includes(how)).click(), how);
  await until(page, () => window.__acm?.store.getState().phase === 'cinematic');
  await wait(1500);
};
const snap = (page) => page.evaluate(() => window.__acm.teams.snapshot());
/** Before the nth card of the Crew. */
const before = async (page, n) => {
  await page.evaluate((n) => window.__acm.teams.domain(n), n);
  await until(page, (n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.01 && window.__acm.teams.snapshot().picks[n], n);
  if (!page.phone) await page.mouse.move(DESK.width * 0.96, DESK.height * 0.95);
  await wait(1500);
};
const open = async (page, n) => {
  const c = await page.evaluate((n) => window.__acm.teams.cardScreen(n), n);
  if (page.phone) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
  await until(page, () => window.__acm.teams.snapshot().state === 'domainDetail');
};
const to = async (page, x, y, ms) => {
  const [x0, y0] = page.at ?? [x, y];
  const n = Math.max(1, Math.round(ms / 8));
  const from = Date.now();
  for (let i = 1; i <= n; i++) {
    page.at = [x0 + ((x - x0) * i) / n, y0 + ((y - y0) * i) / n];
    await page.mouse.move(...page.at);
    const left = from + (ms * i) / n - Date.now();
    if (left > 0) await wait(left);
  }
};

// ─── the workshop, without a browser ─────────────────────────────────────────

/** The recipes, as they are in the site's code. */
const workshop = async () => {
  const from = 'src/systems/audio/foley';
  const to = mkdtempSync(path.join(tmpdir(), 'acm-foley-'));
  for (const f of readdirSync(from).filter((f) => f.endsWith('.ts'))) {
    const js = ts.transpileModule(readFileSync(path.join(from, f), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
    writeFileSync(path.join(to, f.replace('.ts', '.mjs')), js.replace(/from '(\.\/\w+)'/g, "from '$1.mjs'"));
  }
  const at = (f) => import(pathToFileURL(path.join(to, f)).href);
  return { ...(await at('order.mjs')), ...(await at('mix.mjs')), ...(await at('dsp.mjs')), done: () => rmSync(to, { recursive: true }) };
};
/** Something for each of those that are made to a picture. */
const SCORES = {
  penRed: [[0.9, 0.05], [1.2, 0.08]], penBlue: [[1.8, 0.1], [2.1, 0.05]],
  interview: [[0.4, 0, 1], [0.6, 1, 2], [0.8, 2, 3], [2.4, 3, 0], [3.4, 4, 0]], voices: [[0.2, 1, 0], [1.4, 0.7, 1], [2.6, 0.9, 2]], lectern: [[0.1, 0, 0], [1.1, 0, 1], [3, 1, 2]],
  blocks: [[0.5, 9, 0.2], [0.8, 14, 0.9], [3.4, 0, 0]], leaderboard: [[0.5, 0, 0], [2, 5, 1]], sequence: [[0.3, 0, 3], [0.5, 1, 4], [0.7, 2, 0], [1, 3, 8], [1.7, 4, 0], [2, 5, 11], [2.7, 6, 0]],
  'contribution-graph': [[0.3, 0, 5, 4], [2.5, 1, 5], [3.4, 2, 0]], 'hack-tables': [[0.4, 0, 0, -1], [0.5, 1, 7, 1], [3.4, 2, 0, 0], [3.4, 3, 0, 0]],
};
/** Those that go round and round. */
const ROUND = ['ice', 'sand', 'drops', 'gather', 'waits', 'currentRed', 'currentBlue', 'calm'];

const CHECKS = {
  'every sound the workshop makes is whole: it begins and ends in nothing, or joins up with itself, and is as loud as all the others': [null, async () => {
    const w = await workshop();
    let took = 0;
    let size = 0;
    const names = Object.keys(w.MIX);
    for (const name of names) {
      const from = performance.now();
      const { l, r, rate } = w.make({ name, score: SCORES[name] });
      took += performance.now() - from;
      const right = r ?? l;
      size += (l.length + (r?.length ?? 0)) * 4;
      let [peak, step, leap] = [0, 0, 0];
      for (const d of [l, right]) {
        for (let i = 0; i < d.length; i++) {
          assert.ok(Number.isFinite(d[i]), `${name}: a number, at ${i / rate} s`);
          peak = Math.max(peak, Math.abs(d[i]));
          if (i) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
        }
        leap = Math.max(leap, Math.abs(d[0] - d[d.length - 1]));
        if (!ROUND.includes(name)) assert.ok(Math.abs(d[0]) < 0.01 && Math.abs(d[d.length - 1]) < 0.002, `${name} begins and ends in nothing: ${d[0]}, ${d[d.length - 1]}`);
      }
      if (ROUND.includes(name)) assert.ok(leap <= step * 1.02 + 1e-4, `${name} goes round without a click: ${leap}, and ${step} within it`);
      const loud = w.loudness({ rate, l, r: right });
      assert.ok(Math.abs(loud - w.MADE) < 0.2, `${name}: ${loud}`);
      // (Turned down to its place, it is nowhere near more than a speaker can do.)
      assert.ok(peak * w.gainOf(name) < 0.75, `${name}: its highest is ${(peak * w.gainOf(name)).toFixed(2)}`);
      assert.ok(l.length / rate < 17, `${name}: ${l.length / rate} s`);
    }
    w.done();
    return `${names.length} sounds made in ${Math.round(took)} ms; ${(size / 1048576).toFixed(1)} MB if all of them were there at once`;
  }],

  'the walk grows with proximity, rests after the last contact, and pill impacts have no long drone': [null, async () => {
    const w = await workshop();
    const walk = w.make({ name: 'walk' });
    const energy = (b, from, to) => { let sum = 0; for (let i = Math.round(from * b.rate); i < Math.min(b.l.length, Math.round(to * b.rate)); i++) sum += b.l[i] ** 2 + (b.r?.[i] ?? b.l[i]) ** 2; return sum; };
    const contacts = [0.25, 0.854, 1.45, 2.05, 2.655, 3.27, 3.91, 4.6];
    const levels = contacts.map((at) => energy(walk, at, at + 0.2));
    assert.ok(levels.slice(1, 7).every((v, i) => v > levels[i]), 'each approaching footfall has greater energy');
    assert.ok(levels[7] < levels[6] * 0.3, 'the settling foot is softer, not another heavy step');
    assert.ok(energy(walk, 5.2, 7.7) < energy(walk, 0, 7.7) * 0.001, 'no bass bed or ringing arm after the walk');
    for (const name of ['surgeRed', 'surgeBlue']) {
      const b = w.make({ name });
      assert.ok(energy(b, 0, 0.08) > energy(b, 0.08, 1.9), 'the attack is at the visible hit');
      assert.ok(energy(b, 0.4, 1.9) < energy(b, 0, 1.9) * 0.001, 'no sustained buzz');
    }
    w.done();
    return 'distance energy rises for all seven approaching contacts; final foot and electric tails settle';
  }],

  'before anybody asks for it there is no sound, nor anything that makes it: at the front door, on the pages, in the journey entered silently': [DESK, async (page) => {
    for (const at of ['/', '/archive', '/events/code']) {
      await page.goto(base + at, { waitUntil: 'load' });
      await wait(1500);
      await page.mouse.move(700, 40, { steps: 5 });
      await page.mouse.click(700, 500);
      const e = await page.evaluate(() => ({ contexts: __ear.contexts, workers: __ear.workers, on: document.querySelector('.offer-sound, .site-bar > .site-sound')?.getAttribute('aria-checked') ?? null }));
      assert.deepEqual(e, { contexts: 0, workers: 0, on: null }, at);
    }
    await enter(page, '', 'Enter silently');
    await before(page, 1);
    await open(page, 1);
    assert.equal(await page.evaluate(() => __ear.contexts), 0, 'the journey');
  }],

  'the opening film, handwriting and pill lightning are silent even with sound preference enabled': [DESK, async (page) => {
    await page.evaluateOnNewDocument(() => sessionStorage.setItem('acm-ceg-sound', 'on'));
    for (const size of [DESK, PHONE]) {
      await page.setViewport(size);
      await page.goto(base + '/?choose', { waitUntil: 'domcontentloaded' });
      await until(page, () => document.querySelector('.offer')?.dataset.state === 'choice', null, 20000);
      await page.hover('.offer-way[data-pill=red] .offer-pill');
      await wait(1800);
      await page.hover('.offer-way[data-pill=blue] .offer-pill');
      await wait(1500);
      assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.workers, __ear.begun.length, __sfxLog.length, !!document.querySelector('.offer-sound')]), [0, 0, 0, 0, false], `${size.width}px opening has no audio controller`);
    }
  }],

  'skipping the opening and interacting with the visible pills never creates audio': [PHONE, async (page) => {
    await page.evaluateOnNewDocument(() => sessionStorage.setItem('acm-ceg-sound', 'on'));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await until(page, () => document.querySelector('.offer')?.dataset.state === 'film');
    await page.tap('.offer-skip');
    await until(page, () => document.querySelector('.offer')?.dataset.state === 'choice');
    await until(page, () => __ear.marks.some((m) => m[2] === 'data-hit' && m[3] !== null), null, 12000);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.begun.length, __sfxLog.length]), [0, 0, 0]);
    await page.tap('.offer-way[data-pill=blue] .offer-word');
    await until(page, () => location.pathname === '/archive' && document.readyState === 'complete', null, 15000);
    await wait(400);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.workers, __ear.begun.length]), [0, 0, 0]);
  }],

  'the red pill starts only journey audio, with one context and no opening or pill SFX': [DESK, async (page) => {
    await page.evaluateOnNewDocument(() => sessionStorage.setItem('acm-ceg-sound', 'on'));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await until(page, () => document.querySelector('.offer')?.dataset.state === 'film');
    await page.click('.offer-skip');
    await until(page, () => document.querySelector('.offer').dataset.world === 'ready', null, 60000);
    assert.equal(await page.evaluate(() => __ear.contexts), 0, 'preloading remains silent');
    await wait(1200);
    await page.click('.offer-way[data-pill=red] .offer-word');
    await until(page, () => document.querySelector('.offer').dataset.state === 'gone');
    await wait(2500);
    assert.equal(await page.evaluate(() => __ear.contexts), 1);
    assert.equal(await page.evaluate(() => document.querySelector('.hud-btn.sound').getAttribute('aria-checked')), 'true');
    assert.ok(!(await played(page)).some((n) => /^(walk|surgeRed|surgeBlue|penRed|penBlue|takeRed|takeBlue)$/.test(n)));
  }],

  'a muted journey stays muted after the silent opening': [DESK, async (page) => {
    await page.evaluateOnNewDocument(() => sessionStorage.setItem('acm-ceg-sound', 'off'));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await until(page, () => document.querySelector('.offer')?.dataset.state === 'film');
    await page.click('.offer-skip');
    await until(page, () => document.querySelector('.offer').dataset.world === 'ready', null, 60000);
    await wait(1200);
    await page.click('.offer-way[data-pill=red] .offer-word');
    await until(page, () => document.querySelector('.offer').dataset.state === 'gone');
    await wait(1500);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, document.querySelector('.hud-btn.sound').getAttribute('aria-checked')]), [0, 'false']);
  }],

  'Read as Page is completely silent on desktop and touch, including links, scrolling and reload with sound preference on': [DESK, async (page) => {
    for (const size of [DESK, PHONE]) {
      await page.setViewport(size);
      await page.goto(base + '/archive', { waitUntil: 'load' });
      await page.evaluate(() => localStorage.setItem('acm-ceg-sound', 'on'));
      for (const at of ['/archive', '/about', '/events', '/events/code', '/gallery', '/team']) {
        await page.goto(base + at, { waitUntil: 'load' });
        await wait(400);
        await page.mouse.move(700, 40, { steps: 4 });
        await page.mouse.click(Math.min(size.width - 20, 300), 500);
        await page.mouse.wheel({ deltaY: 160 });
        await wait(200);
        assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.workers, __ear.begun.length, __sfxLog.length, !!document.querySelector('.site-sound,audio')]), [0, 0, 0, 0, false], `${size.width}px ${at}`);
      }
    }
  }],

  'the Crew: a note for each card that comes to the middle, a tap and the way in, each of its people dealt, one drawn and put back, and out again': [DESK, async (page) => {
    await enter(page);
    await before(page, 1);
    await forget(page);
    for (let i = 0; i < 24; i++) {
      await page.mouse.wheel({ deltaY: 80 });
      await wait(40);
    }
    await until(page, () => Math.abs(window.__acm.teams.snapshot().cVel) < 0.01);
    const { current } = await snap(page);
    assert.equal(count(await played(page), 'note'), current - 1, `one for each of the ${current - 1} cards that went by`);
    await forget(page);
    await before(page, 0);
    await forget(page);
    await open(page, 0);
    const people = await page.$$eval('.hand-card', (all) => all.length);
    let all = await played(page);
    assert.deepEqual([count(all, 'tap'), count(all, 'into'), count(all, 'deal')], [1, 1, people]);
    await wait(500);
    await page.keyboard.press('Tab');
    await page.evaluate(() => document.querySelector('.hand-card').click());
    await until(page, () => window.__sfxLog.some((x) => x.startsWith('draw')));
    await wait(500);
    await page.evaluate(() => document.querySelector('.hand-card').click());
    await until(page, () => window.__sfxLog.some((x) => x.startsWith('back')));
    await page.keyboard.press('Escape');
    await until(page, () => window.__acm.teams.snapshot().state === 'teamsActive');
    all = await played(page);
    assert.deepEqual([count(all, 'draw'), count(all, 'back'), count(all, 'outOf'), count(all, 'press')], [1, 1, 1, 0]);
    return `${people} people`;
  }],

  'the beads: they run while a hand goes through them, are heard coming home after it, and then it is quiet; and in and out ten times is still one sound': [DESK, async (page) => {
    await enter(page);
    await before(page, 1);
    await open(page, 1);
    await until(page, () => window.__acm.teams.beadsReady(), null, 20000);
    await wait(400);
    const [x, y, w] = await page.$eval('.hand-card', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; });
    page.at = [x - w, y];
    assert.ok(!((await layers(page)).sand > 0), 'a card is a card');
    await page.evaluate(() => { window.__run = []; const f = () => { window.__run.push([performance.now(), window.__sfxLayers.sand ?? 0, window.__sfxLayers.drops ?? 0]); requestAnimationFrame(f); }; f(); });
    // (Through the card, and off it.)
    await to(page, x + w * 0.45, y - 20, 420);
    await to(page, x + w * 0.45, DESK.height - 5, 150);
    const from = await page.evaluate(() => performance.now());
    await wait(3600);
    const run = await page.evaluate(() => window.__run);
    const most = (k) => run.reduce((a, b) => (b[k] > a[k] ? b : a));
    const [sand, drops] = [most(1), most(2)];
    assert.ok(sand[1] > 0.2 && sand[0] < from + 60, `the sand with the hand: ${sand}`);
    assert.ok(drops[2] > 0.08 && drops[0] > from && drops[0] < from + 1900, `and their coming home after it: ${drops[2]}, ${Math.round(drops[0] - from)} ms later`);
    assert.ok(run.at(-1)[1] === 0 && run.at(-1)[2] === 0, 'and then nothing');
    await forget(page);
    for (let i = 0; i < 10; i++) {
      await to(page, x, y, 60);
      await to(page, x + w * 2.2, y + 30, 60);
    }
    const loops = await page.evaluate(() => [...__ear.going].filter((b) => b.loop && [3.1, 4.1].includes(b.long)).length);
    assert.ok(loops <= 2, `one source for each of the two, however often: ${loops}`);
    return `the sand at its loudest ${Math.round(sand[0] - from)} ms from the end of the stroke, the drops ${Math.round(drops[0] - from)} ms after it`;
  }],

  'on a phone, too: the cards are dealt, and a finger drawn through one of them is heard': [PHONE, async (page) => {
    await enter(page);
    await before(page, 1);
    await forget(page);
    await open(page, 1);
    await until(page, () => window.__sfxLog.some((x) => x.startsWith('deal')));
    await until(page, () => window.__acm.teams.beadsReady(), null, 20000);
    await wait(300);
    const [x, y, w] = await page.$eval('.hand-card', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; });
    const send = (type, x, y) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await send('touchStart', x - w * 0.4, y);
    let most = 0;
    for (let i = 1; i <= 16; i++) {
      await send('touchMove', x - w * 0.4 + (w * 0.8 * i) / 16, y + 2 * i);
      most = Math.max(most, (await layers(page)).sand ?? 0);
    }
    await send('touchEnd');
    assert.ok(most > 0.05, `${most}`);
    await until(page, () => !window.__sfxLayers.sand && !window.__sfxLayers.drops, null, 6000);
    assert.equal(count(await played(page), 'tick'), 0, 'a finger is on nothing before it presses');
  }],

  'a room of the Events: gone into once, its middle as the eye is in the frame, and its installation heard as it is seen': [DESK, async (page) => {
    await enter(page);
    await page.evaluate(() => window.__acm.jump(window.__acm.events.hubRest));
    await until(page, () => window.__acm.events.snapshot().view.hub > 0.99);
    await wait(1200);
    await page.evaluate(() => { window.__view = []; const f = () => { const v = window.__acm.events.snapshot().view; window.__view.push([performance.now(), v.enter, v.play]); requestAnimationFrame(f); }; f(); });
    const c = await page.evaluate(() => { const b = window.__acm.events.bay(3); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; });
    await page.mouse.move(...c, { steps: 5 });
    await wait(300);
    await page.mouse.click(...c);
    await until(page, () => window.__acm.events.snapshot().view.play > 0.6, null, 14000);
    const r = await page.evaluate(() => {
      const frame = window.__view.find((v) => v[1] >= 0.62)[0];
      const into = __ear.begun.find((b) => b.long === 2.4 && !b.loop);
      const works = __ear.begun.filter((b) => b.long === 5.7);
      const mid = window.__view.find((v) => v[2] >= 0.4);
      return { into: Math.round(__heard(into.at + (0.8 - into.from) / into.rate) - frame), works: works.map((b) => Math.round(__heard(b.at + mid[2] * 4 - b.from) - mid[0])) };
    });
    const all = await played(page);
    assert.deepEqual([count(all, 'roomIn'), count(all, 'blocks')], [1, 1], all.join(' '));
    assert.ok(Math.abs(r.into) < 130, `its middle ${r.into} ms from the frame`);
    assert.ok(Math.abs(r.works[0]) < 60, `the installation ${r.works[0]} ms from its picture`);
    await page.keyboard.press('Escape');
    await until(page, () => window.__sfxLog.some((x) => x.startsWith('roomOut')), null, 9000);
    return `the frame ${r.into} ms, the installation ${r.works[0]} ms`;
  }],

  'the portal gathers for as long as it is held, and lets go when it is let go of': [DESK, async (page) => {
    await enter(page);
    await page.evaluate(() => window.__acm.jump(window.__acm.segments.portal.end - 0.0002, 0, { fade: false }));
    await until(page, () => window.__acm.teams.snapshot().armed);
    await wait(1200);
    await page.mouse.move(DESK.width / 2, DESK.height / 2);
    await page.mouse.down();
    await wait(1100);
    const held = await page.evaluate(() => [window.__acm.teams.snapshot().hold, window.__sfxLayers.gather]);
    await page.mouse.up();
    assert.ok(held[0] > 0.3 && held[1] > 0.08, `held: ${held}`);
    await until(page, () => window.__acm.teams.snapshot().hold < 0.001 && !window.__sfxLayers.gather, null, 5000);
  }],

  'Explore and the details: heard coming and going, and the score steps behind them and out again': [DESK, async (page) => {
    await enter(page);
    await page.evaluate(() => window.__acm.jump(window.__acm.events.hubRest));
    await wait(1800);
    const level = () => page.evaluate(() => window.__acm.music.level);
    const usual = await level();
    await forget(page);
    await page.click('.ctl-index');
    await wait(1600);
    const under = await level();
    await page.evaluate(() => document.querySelector('.index-info').click());
    await wait(1200);
    await page.keyboard.press('Escape');
    await wait(1800);
    const all = await played(page);
    assert.deepEqual(['open', 'shut', 'sheetUp', 'sheetDown'].map((n) => count(all, n)), [0, 0, 1, 1], all.join(' '));
    assert.ok(under < usual * 0.65 && Math.abs((await level()) - usual) < 0.02, `${usual}, ${under}, ${await level()}`);
  }],

  'over to the silent pages and back: the curtain has no credits sounds or generic UI sounds': [DESK, async (page) => {
    await enter(page, '#marketing');
    await until(page, () => window.__acm.teams.snapshot().inside, null, 12000);
    await before(page, 6);
    await forget(page);
    await page.evaluate(() => addEventListener('pagehide', () => sessionStorage.setItem('qa-over-sounds', JSON.stringify(window.__sfxLog))));
    for (let i = 0; i < 4; i++) { await page.mouse.wheel({ deltaY: 120 }); await wait(30); }
    await until(page, () => location.pathname === '/archive' && document.readyState === 'complete', null, 15000);
    await wait(1500);
    assert.deepEqual(await page.evaluate(() => [__ear.contexts, __ear.workers, __ear.begun.length]), [0, 0, 0]);
    const onTheWay = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qa-over-sounds') ?? '[]'));
    assert.ok(!onTheWay.some((x) => /^(closes|opens|press|tick|on)@/.test(x)), onTheWay.join(' '));
    await page.mouse.move(700, 500);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel({ deltaY: -90 }); await wait(40); }
    await until(page, () => location.pathname === '/journey' && window.__acm?.passage.is === 'here', null, 40000);
    const all = await played(page);
    assert.equal(count(all, 'closes') + count(all, 'opens') + count(all, 'tick') + count(all, 'press'), 0);
    assert.equal(await page.evaluate(() => __ear.contexts), 1, 'one journey context, no new crossing context');
  }],

  'five times in and out of a domain and a room, and nothing is left behind': [DESK, async (page) => {
    await enter(page);
    await before(page, 2);
    const round = async () => {
      await open(page, 2);
      await wait(300);
      await page.keyboard.press('Escape');
      await until(page, () => window.__acm.teams.snapshot().state === 'teamsActive');
    };
    await round();
    await wait(5000);
    const at = () => page.evaluate(() => [...__ear.going].length);
    const first = await at();
    for (let i = 0; i < 5; i++) await round();
    await wait(5000);
    const last = await at();
    assert.ok(last <= first, `${first} sources going at rest, and then ${last}`);
    assert.equal(await page.evaluate(() => __ear.contexts), 1);
    return `${last} at rest`;
  }],
};

// ─── three at a time, each in a browser of its own ───────────────────────────

const run = async (name, [size, act]) => {
  const from = Date.now();
  const said = (words) => console.log(`ok    ${name}  (${words ? `${words}; ` : ''}${Math.round((Date.now() - from) / 1000)} s)`);
  const failed = (e) => {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${String(e.stack ?? e).split('\n').slice(0, 9).join('\n      ')}`);
  };
  if (!size) return act().then(said, failed);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=user-gesture-required'], protocolTimeout: 90000 });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.setViewport(size);
  page.phone = !!size.isMobile;
  page.cdp = await page.createCDPSession();
  await listen(page);
  try {
    const words = await act(page);
    assert.deepEqual(errors, [], 'no errors in the console');
    said(words);
  } catch (e) {
    await page.screenshot({ path: `${out}/failed-${failures.length + 1}.png` }).catch(() => {});
    failed(e);
  } finally {
    await Promise.race([browser.close(), wait(3000)]);
  }
};
const queue = Object.entries(CHECKS).filter(([name]) => !only.length || only.some((w) => name.includes(w)));
const total = queue.length;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await run(...next);
}));
console.log(failures.length ? `\n${failures.length} of ${total} failed` : `\nAll ${total} passed`);
process.exit(failures.length ? 1 : 0);
