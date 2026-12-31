// The ice of the Crew's seven cards, Core's and the six domains': a cursor sends a wave of light through it, the frost gives way and comes back, and it crackles as loud as the cursor is fast.
//   node scripts/qa/ice.mjs [base] [out-dir] [words of a check's name…]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-ice', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 402, height: 874, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const AWAY = [DESK.width * 0.96, DESK.height * 0.95];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const failures = [];

// ─── the Crew, from the outside ──────────────────────────────────────────────

/** Into the journey. (`how`: with sound, or silently; `at`: by a link to a place in it.) */
const enter = async (page, how = 'Enter silently', at = '') => {
  await page.goto(`${base}/journey?debug${at}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.evaluate((how) => [...document.querySelectorAll('.loader button')].find((b) => [b.getAttribute('aria-label'), b.textContent].includes(how)).click(), how);
  await page.waitForFunction(() => window.__acm?.store.getState().phase === 'cinematic', { timeout: 5000 });
  await wait(700);
};
/** Before the nth card, the cursor out of the way, and all of it at rest. */
const before = async (page, n) => {
  await page.evaluate((n) => window.__acm.teams.domain(n), n);
  await page.waitForFunction((n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.01 && window.__acm.teams.snapshot().picks[n], { timeout: 5000 }, n);
  if (page.phone) return wait(900);
  await go(page, AWAY, 120);
  await asleep(page);
  await quiet(page);
  await wait(900);
};
const ice = (page) => page.evaluate(() => window.__acm.teams.ice());
const snap = (page) => page.evaluate(() => window.__acm.teams.snapshot());
const middle = (page, n) => page.evaluate((n) => window.__acm.teams.cardScreen(n), n);
/** Until nothing of it is awake, on any card. */
const asleep = (page, most = 6000) => page.waitForFunction(() => window.__acm.teams.ice().cards.every((c) => !c?.awake), { timeout: most, polling: 30 });
const quiet = (page, most = 4000) => page.waitForFunction(() => window.__acm.teams.ice().level === 0, { timeout: most, polling: 30 });

/** The cursor goes somewhere, at an even pace. */
const go = async (page, [x1, y1], ms) => {
  const [x0, y0] = page.at ?? [x1, y1];
  const n = Math.max(1, Math.round(ms / 8));
  const from = Date.now();
  for (let i = 1; i <= n; i++) {
    page.at = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
    await page.mouse.move(...page.at);
    const left = from + (ms * i) / n - Date.now();
    if (left > 0) await wait(left);
  }
};
/** Right across the card, and it stays on it. */
const stroke = async (page, c, ms = 300) => {
  await go(page, [c.x + 330, c.y - 130], 160);
  await go(page, [c.x - 280, c.y + 110], ms);
};

/** What is on the screen in a box of it: its points, r g b. */
const look = async (page, { x, y, w, h }, name) => {
  const part = sharp(await page.screenshot({ type: 'png' })).extract({ left: Math.round(x), top: Math.round(y), width: Math.round(w), height: Math.round(h) }).removeAlpha();
  if (name) await part.clone().jpeg({ quality: 90 }).toFile(`${out}/${name}.jpg`);
  return part.raw().toBuffer();
};
/** How light it is on the whole (0..255), how grainy (from a point to the next), and how much of it is as light as the light in the ice (%). */
const like = (a, wide) => {
  let [sum, rough, n, icy] = [0, 0, 0, 0];
  for (let i = 0; i + 3 < a.length; i += 3) {
    sum += a[i] + a[i + 1] + a[i + 2];
    if (a[i + 2] > 175 && a[i + 2] > a[i] + 6) icy++;
    if ((i / 3) % wide === wide - 1) continue;
    rough += Math.abs(a[i + 1] - a[i + 4]);
    n++;
  }
  return { light: sum / a.length, rough: rough / n, icy: (300 * icy) / a.length };
};

const CHECKS = {
  'a stroke lights each of the seven and takes its frost off, and by itself it is the card it was': [DESK, async (page) => {
    await enter(page);
    const said = [];
    for (const n of ALL) {
      await before(page, n);
      const c = await middle(page, n);
      // (Beside the lettering.)
      const box = { x: c.x - 330, y: c.y - 200, w: 190, h: 400 };
      const was = like(await look(page, box), box.w);
      let lit = { icy: 0 };
      // (On a busy computer a picture may come late: then once more.)
      for (let turn = 0; turn < 3 && lit.icy < was.icy + 0.4; turn++) {
        if (turn) await before(page, n);
        await stroke(page, c);
        const now = await ice(page);
        assert.ok(now.cards[n].awake && now.cards[n].light > 0.6 && now.cards[n].bare === 1, `card ${n}: ${JSON.stringify(now.cards[n])}`);
        lit = like(await look(page, box, `lit-${n}`), box.w);
      }
      assert.ok(lit.icy >= was.icy + 0.4, `card ${n}: the net is to be seen in it: ${lit.icy.toFixed(2)}% of it, ${was.icy.toFixed(2)}% before`);
      const from = Date.now();
      await go(page, AWAY, 200);
      await asleep(page, 4500);
      const took = Date.now() - from;
      await wait(700);
      const again = like(await look(page, box, `after-${n}`), box.w);
      assert.ok(Math.abs(again.light - was.light) < 5 && Math.abs(again.rough - was.rough) < 0.5 && again.icy < was.icy + 0.1, `card ${n} is as it was: ${JSON.stringify([was, again])}`);
      said.push(`${(took / 1000).toFixed(1)}`);
    }
    return `at rest again after ${said.join(', ')} s`;
  }],

  'in by a link to one of them, and on by the wheel: every card there is answers, one like the other': [DESK, async (page) => {
    await enter(page, 'Enter silently', '#hr-and-logistics');
    await page.waitForFunction(() => { const s = window.__acm.teams.snapshot(); return s.state === 'teamsActive' && Math.abs(s.c - 5) < 0.02 && Math.abs(s.cV) < 0.01; }, { timeout: 20000 });
    const lit = [];
    for (const n of [5, 6, 4, 3, 2, 1, 0]) {
      await page.mouse.move(DESK.width * 0.97, DESK.height * 0.5);
      for (let i = 0; i < 500; i++) {
        const s = await snap(page);
        if (Math.abs(n - s.c) < 0.06 && Math.abs(s.cV) < 0.05) break;
        await page.mouse.wheel({ deltaY: Math.sign(n - s.c) * (Math.abs(n - s.c) > 0.4 ? 60 : 14) });
        await wait(16);
      }
      page.at = null;
      await stroke(page, await middle(page, n));
      const now = await ice(page);
      assert.ok(now.cards[n]?.awake && now.cards[n].light > 0.6 && now.level > 0.4, `card ${n}: ${JSON.stringify(now)}`);
      lit.push(now.level);
    }
    assert.ok(Math.max(...lit) - Math.min(...lit) < 0.25, `as loud on every one: ${lit}`);
  }],

  'a cursor that creeps hardly stirs it, and one at rest sends nothing more': [DESK, async (page) => {
    await enter(page);
    await before(page, 5);
    const c = await middle(page, 5);
    await go(page, [c.x - 200, c.y + 150], 200);
    await asleep(page);
    await go(page, [c.x - 160, c.y + 150], 1600);
    const slow = (await ice(page)).cards[5];
    assert.ok(slow.light < 0.12, `25 px a second: ${JSON.stringify(slow)}`);
    await stroke(page, c);
    assert.ok((await ice(page)).cards[5].light > 0.6);
    // (The cursor stays where it is, on the card.)
    await asleep(page, 4500);
    await quiet(page);
    assert.equal((await snap(page)).hover, 5, 'it is on it still');
    await wait(500);
    assert.equal((await ice(page)).cards[5].awake, false);
  }],

  'in and out, and from one card straight to the next: each answers for itself': [DESK, async (page) => {
    await enter(page);
    await before(page, 3);
    const c = await middle(page, 3);
    for (let i = 0; i < 8; i++) {
      await go(page, [c.x, c.y], 90);
      await go(page, [c.x + 40, c.y + 340], 90);
    }
    assert.equal((await ice(page)).cards[3].awake, true);
    await asleep(page, 4500);
    // The next one's edge is in the picture beside it.
    const next = await page.evaluate(() => [2, 4].map((n) => [n, window.__acm.teams.cardScreen(n)]).filter(([n, p]) => p && window.__acm.teams.snapshot().picks[n] && p.x > 40 && p.x < innerWidth - 40 && p.y > 90 && p.y < innerHeight - 40));
    assert.ok(next.length, 'one of its neighbours can be reached');
    const [n, p] = next[0];
    await go(page, [c.x, c.y], 200);
    await go(page, [p.x, p.y], 420);
    const both = (await ice(page)).cards;
    assert.ok(both[3].awake && both[n].awake && both[n].light > 0.3, JSON.stringify([both[3], both[n]]));
    await go(page, AWAY, 200);
    await asleep(page, 4500);
    return `3 and ${n}`;
  }],

  'a click in the middle of it opens the domain, whose people’s cards have none of it; and back again it is there': [DESK, async (page) => {
    await enter(page);
    await before(page, 5);
    const c = await middle(page, 5);
    await stroke(page, c);
    assert.equal((await ice(page)).cards[5].awake, true);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 4000 });
    await asleep(page, 3500);
    await quiet(page);
    const [r] = await page.$$eval('.domain-detail .hand-card', (all) => all.map((e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }));
    for (let i = 0; i < 2; i++) {
      await go(page, [r.x - 40, r.y + r.h * 0.3], 160);
      await go(page, [r.x + r.w * 1.6, r.y + r.h * 0.7], 260);
      const now = await ice(page);
      assert.ok(now.level === 0 && now.cards.every((k) => !k?.awake), `over the people: ${JSON.stringify(now)}`);
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 4000 });
    // (Where the cursor is by now doesn't matter: it hasn't moved.)
    await wait(400);
    assert.ok((await ice(page)).cards.every((k) => !k?.awake), 'the card is at rest when it is seen again');
    await stroke(page, await middle(page, 5));
    assert.equal((await ice(page)).cards[5].awake, true);
  }],

  'under the open menu they are left alone, and a finger on a large screen only opens one': [DESK, async (page) => {
    await enter(page);
    await before(page, 5);
    const c = await middle(page, 5);
    await page.evaluate(() => window.__acm.store.getState().set({ menuOpen: true }));
    await wait(700);
    for (let i = 0; i < 2; i++) await stroke(page, c);
    let now = await ice(page);
    assert.ok(now.level === 0 && now.cards.every((k) => !k?.awake), `behind the menu: ${JSON.stringify(now)}`);
    await page.evaluate(() => window.__acm.store.getState().set({ menuOpen: false }));
    await wait(700);
    await stroke(page, c);
    assert.equal((await ice(page)).cards[5].awake, true, 'and there again after it');
    await go(page, AWAY, 160);
    await asleep(page);
    await quiet(page);
    const send = (type, x, y) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await send('touchStart', c.x - 200, c.y);
    for (let i = 1; i <= 16; i++) await send('touchMove', c.x - 200 + 24 * i, c.y + 2 * i);
    now = await ice(page);
    await send('touchEnd');
    assert.ok(now.level === 0 && now.cards.every((k) => !k?.awake), `a finger: ${JSON.stringify(now)}`);
    await wait(400);
    const at = await middle(page, 5);
    await send('touchStart', at.x, at.y);
    await wait(60);
    await send('touchEnd');
    await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 5000 });
  }],

  'cards that go by under a cursor at rest are left alone; and it goes on in the middle of a scroll': [DESK, async (page) => {
    await enter(page);
    await before(page, 2);
    const c = await middle(page, 2);
    await go(page, [c.x, c.y + 40], 200);
    await asleep(page, 4500);
    let awake = false;
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel({ deltaY: 60 });
      await wait(16);
      awake ||= (await ice(page)).cards.some((k) => k?.awake);
    }
    assert.equal(awake, false, 'the scroll is not the cursor');
    const from = (await snap(page)).c;
    assert.ok(from > 2.2, `it went on: ${from}`);
    for (let i = 0; i < 24; i++) {
      await page.mouse.wheel({ deltaY: -60 });
      await go(page, [c.x + 200 * Math.sin(i / 3), c.y + 90 * Math.cos(i / 4)], 16);
    }
    await wait(300);
    const s = await snap(page);
    assert.ok(s.c < from, 'and back again, the cursor busy all the while');
    assert.ok((await ice(page)).cards.some((k) => k?.awake), 'which the ice shows');
  }],

  'when the window loses the cursor, or the Crew is left in the middle of it, it is let go of': [DESK, async (page) => {
    await enter(page);
    await before(page, 4);
    await stroke(page, await middle(page, 4));
    assert.equal((await ice(page)).cards[4].awake, true);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await quiet(page);
    await asleep(page, 4500);
    // Out through the portal, the cursor busy all the way.
    await before(page, 4);
    const c = await middle(page, 4);
    await stroke(page, c);
    await page.evaluate(() => window.__acm.teams.exit());
    let heard = 0;
    for (let i = 0; i < 14; i++) {
      await stroke(page, c, 120);
      if (i > 6) heard = Math.max(heard, (await ice(page)).level);
    }
    await page.waitForFunction(() => window.__acm.teams.snapshot().state !== 'portalExiting' && !window.__acm.teams.snapshot().inside, { timeout: 8000 });
    await stroke(page, c);
    const now = await ice(page);
    assert.ok(heard < 0.02 && now.level === 0 && now.cards.every((k) => !k?.awake), `${heard} ${JSON.stringify(now)}`);
  }],

  'it is heard from one source that only gets louder and softer, in the one audio context there is': [DESK, async (page) => {
    await page.evaluateOnNewDocument(() => {
      const E = (window.__ear = { contexts: 0, begun: 0, going: 0 });
      const C = window.AudioContext;
      window.AudioContext = class extends C { constructor(...a) { super(...a); E.contexts++; } };
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioScheduledSourceNode.prototype.stop;
      const its = new WeakSet();
      AudioBufferSourceNode.prototype.start = function (...a) {
        if (this.buffer?.numberOfChannels === 1 && this.loop) { its.add(this); E.begun++; E.going++; }
        return start.apply(this, a);
      };
      AudioScheduledSourceNode.prototype.stop = function (...a) { if (its.has(this)) E.going--; return stop.apply(this, a); };
      window.__sfxLayers = {};
    });
    await enter(page, 'Enter with sound');
    const ear = () => page.evaluate(() => ({ ...window.__ear, sent: window.__sfxLayers.ice ?? 0, level: window.__acm.teams.ice().level }));
    await before(page, 5);
    assert.equal((await ear()).begun, 0, 'nobody has touched it');
    const c = await middle(page, 5);
    // Slowly, then fast.
    await go(page, [c.x - 300, c.y + 120], 200);
    await quiet(page);
    await go(page, [c.x - 180, c.y + 120], 1300);
    const soft = await ear();
    for (let i = 0; i < 3; i++) {
      await go(page, [c.x + 240, c.y - 100 + 40 * i], 200);
      await go(page, [c.x - 240, c.y - 80 + 40 * i], 200);
    }
    const loud = await ear();
    assert.ok(soft.level > 0 && soft.level < 0.35 && loud.level > 0.6, `as loud as it is fast: ${soft.level}, ${loud.level}`);
    assert.ok(loud.sent > 0.1 && soft.sent < loud.sent / 3, `and that is what is played: ${soft.sent}, ${loud.sent}`);
    // In and out, again and again.
    for (let i = 0; i < 10; i++) {
      await go(page, [c.x, c.y], 60);
      await go(page, [c.x + 30, c.y + 340], 60);
    }
    let now = await ear();
    assert.deepEqual([now.contexts, now.begun, now.going], [1, 1, 1], 'one context, one source');
    // Another tab: no frame comes any more, but the music plays on.
    await stroke(page, c);
    assert.ok((await ear()).sent > 0.02);
    now = await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      const sent = window.__sfxLayers.ice;
      delete document.hidden;
      return sent;
    });
    assert.equal(now, 0, 'nothing of it is left sounding there');
    // Let go of, it dies away; and after a while there is no source any more.
    await go(page, AWAY, 160);
    await quiet(page);
    await page.waitForFunction(() => window.__ear.going === 0, { timeout: 8000 });
    // Sound switched off in the middle of it, and on again.
    await stroke(page, c);
    const toggle = () => page.evaluate(() => window.__acm.store.getState().set({ musicOn: !window.__acm.store.getState().musicOn }));
    await toggle();
    await wait(200);
    const off = (await ear()).begun;
    for (let i = 0; i < 3; i++) await stroke(page, c, 200);
    assert.equal((await ear()).begun, off, 'switched off, nothing is started');
    return `${soft.level.toFixed(2)} at 90 px a second, ${loud.level.toFixed(2)} at 2400`;
  }],

  'silently entered, there is no audio at all': [DESK, async (page) => {
    await page.evaluateOnNewDocument(() => { window.__made = 0; const C = window.AudioContext; window.AudioContext = class extends C { constructor(...a) { super(...a); window.__made++; } }; });
    await enter(page);
    await before(page, 6);
    await stroke(page, await middle(page, 6));
    assert.equal((await ice(page)).cards[6].awake, true);
    assert.equal(await page.evaluate(() => window.__made), 0);
  }],

  'asked for less motion, there is none of it': [DESK, async (page) => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await enter(page);
    await page.evaluate(() => window.__acm.teams.domain(5));
    await wait(1200);
    await stroke(page, await middle(page, 5));
    const now = await ice(page);
    assert.ok(now.level === 0 && now.cards.every((k) => !k?.awake), JSON.stringify(now));
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 4000 });
  }],

  'on a phone there is none of it, nothing is made ready for it, and a tap opens the domain as ever': [PHONE, async (page) => {
    await enter(page, 'Enter with sound');
    await before(page, 5);
    const c = await middle(page, 5);
    const send = (type, x, y) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await send('touchStart', c.x - 80, c.y);
    for (let i = 1; i <= 10; i++) await send('touchMove', c.x - 80 + 16 * i, c.y);
    const now = await ice(page);
    await send('touchEnd');
    assert.ok(now.level === 0 && now.cards.every((k) => k === null), JSON.stringify(now));
    await wait(500);
    const at = await middle(page, 5);
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 5000 });
  }],

  'the first touch costs no frame, nor do the next': [DESK, async (page) => {
    await enter(page);
    await before(page, 1);
    const c = await middle(page, 1);
    await page.evaluate(() => { window.__t = []; let last = 0; const f = (t) => { if (last) window.__t.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await wait(500);
    await page.evaluate(() => (window.__t.length = 0));
    for (let i = 0; i < 4; i++) await stroke(page, c, 260);
    const t = (await page.evaluate(() => window.__t)).sort((a, b) => a - b);
    const mean = t.reduce((a, b) => a + b, 0) / t.length;
    assert.ok(mean < 19 && t.at(-1) < 60, `every frame in its time: ${mean.toFixed(1)} ms on the whole, ${t.at(-1).toFixed(1)} at the longest`);
    return `${mean.toFixed(1)} ms a frame, ${t.at(-1).toFixed(1)} the longest of ${t.length}`;
  }, { alone: true }],
};

// ─── three at a time, each in a browser of its own (behind another page a page draws nothing) ────────────────────

const run = async (name, [size, act]) => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 90000 });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => (m.type() === 'error' || /\[teams\]|WebGL: INVALID|GL_INVALID/.test(m.text())) && errors.push(m.text().slice(0, 300)));
  await page.setViewport(size);
  page.phone = !!size.isMobile;
  page.cdp = await page.createCDPSession();
  const from = Date.now();
  try {
    const said = await act(page);
    assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}  (${said ? `${said}; ` : ''}${Math.round((Date.now() - from) / 1000)} s)`);
  } catch (e) {
    failures.push(name);
    await page.screenshot({ path: `${out}/failed-${failures.length}.png` }).catch(() => {});
    console.log(`FAIL  ${name}\n      ${String(e.stack ?? e).split('\n').slice(0, 9).join('\n      ')}`);
  } finally {
    await browser.close();
  }
};
const wanted = Object.entries(CHECKS).filter(([name]) => !only.length || only.some((w) => name.includes(w)));
const busy = wanted.filter(([, [, , o]]) => !o?.alone);
await Promise.all(Array.from({ length: 3 }, async () => { while (busy.length) await run(...busy.shift()); }));
for (const one of wanted.filter(([, [, , o]]) => o?.alone)) await run(...one);
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
