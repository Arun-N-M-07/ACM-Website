// The cards of the Crew's people come apart into beads under a cursor or a finger, and are cards again. (The glass cards on the spine are of ice: ice.mjs.)
//   node scripts/qa/beads.mjs [base] [out-dir] [words of a check's name…]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-beads', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 402, height: 874, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const failures = [];

// ─── the Crew, from the outside ──────────────────────────────────────────────

/** Into the journey, and before the nth card of the Crew. */
const crew = async (page, n, more = '') => {
  await page.goto(`${base}/journey?debug${more}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.click('[aria-label="Enter silently"]');
  await page.waitForFunction(() => window.__acm?.store.getState().phase === 'cinematic', { timeout: 5000 });
  await wait(700);
  await page.evaluate((n) => window.__acm.teams.domain(n), n);
  await page.waitForFunction((n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.01, { timeout: 5000 }, n);
  if (!page.phone) await page.mouse.move(DESK.width * 0.96, DESK.height * 0.93);
  await wait(1400);
};
/** Its people, dealt, and what they are made of had ready (or not to be had: `without`). */
const people = async (page, n, without = false) => {
  await page.evaluate((n) => window.__acm.teams.select(n), n);
  await page.waitForSelector('.domain-detail[data-open="true"]', { timeout: 9000 });
  if (!without) await page.waitForFunction(() => window.__acm.teams.beadsReady(), { timeout: 9000 });
  await wait(without ? 2500 : 900);
};
const state = (page) => page.evaluate(() => window.__acm.teams.snapshot().state);
/** Are the people's cards being drawn as beads? */
const loose = (page) => page.evaluate(() => !!document.querySelector('[data-beads]'));
const whole = (page, most = 4500) => page.waitForFunction(() => !document.querySelector('[data-beads]'), { timeout: most, polling: 50 });
const rects = (page, sel = '.domain-detail .hand-card') => page.$$eval(sel, (all) => all.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));

let at = [0, 0];
/** A cursor's stroke, at an even pace. */
const stroke = async (page, x0, y0, x1, y1, ms) => {
  at = [x0, y0];
  await page.mouse.move(x0, y0);
  const n = Math.max(1, Math.round(ms / 8));
  const from = Date.now();
  for (let i = 1; i <= n; i++) {
    at = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
    await page.mouse.move(...at);
    const left = from + (ms * i) / n - Date.now();
    if (left > 0) await wait(left);
  }
};
/** A finger's, along some points. */
const finger = async (page, points, step = 16) => {
  const send = (type, p) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1 }] : [] });
  await send('touchStart', points[0]);
  for (let i = 1; i < points.length; i++) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) await send('touchMove', [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  await send('touchEnd');
};

/** What is on the screen in a box of it (px of the page): its points, r g b. (`all`: of a picture taken already. One takes a tenth of a second, and beads don't wait.) */
const look = async (page, { x, y, w, h }, name, all = null) => {
  const k = page.viewport().deviceScaleFactor;
  all ??= await page.screenshot({ type: 'png' });
  const [left, top] = [Math.max(0, Math.round(x * k)), Math.max(0, Math.round(y * k))];
  const part = sharp(all).extract({ left, top, width: Math.min(Math.round(w * k), page.viewport().width * k - left), height: Math.min(Math.round(h * k), page.viewport().height * k - top) }).removeAlpha();
  if (name) await part.clone().jpeg({ quality: 88 }).toFile(`${out}/${name}.jpg`);
  return part.raw().toBuffer();
};
/** How far apart two looks are: on the whole (0..255), and the share of it that is plainly another colour (%). */
const apart = (a, b) => {
  let sum = 0;
  let plain = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    sum += d;
    if (d > 28) plain++;
  }
  return { mean: +(sum / a.length).toFixed(2), plain: +((100 * plain) / a.length).toFixed(2) };
};
/** The share of it that is as light as ice (%). */
const icy = (a) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 3) if (a[i] > 130 && a[i + 1] > 145 && a[i + 2] > 150) n++;
  return +((300 * n) / a.length).toFixed(2);
};
const inside = (r, by = 10) => ({ x: r.x + by, y: r.y + by, w: r.w - 2 * by, h: r.h - 2 * by });
/** The page's own card, and the one drawn in its stead, are one and the same to look at. */
const twins = async (page, r, name, still = 250) => {
  const own = await look(page, inside(r));
  await page.evaluate(() => window.__acm.teams.beads(true));
  await wait(still);
  assert.ok(await loose(page), `${name}: it is drawn`);
  const drawn = await look(page, inside(r), name);
  await page.evaluate(() => window.__acm.teams.beads(false));
  await wait(320);
  const d = apart(own, drawn);
  assert.ok(d.mean < 3 && d.plain < 4, `${name}: the same card, to the eye: ${JSON.stringify(d)}`);
  return d;
};

const CHECKS = {
  'whole, a card is the page’s own, and what is drawn in its stead is the same to look at': [DESK, async (page) => {
    await crew(page, 0);
    await people(page, 0);
    assert.equal(await loose(page), false, 'no cursor has been over them');
    assert.equal(await page.$eval('.hand-beads', (c) => c.hidden), true, 'their canvas is put away');
    const said = [];
    for (const [i, r] of (await rects(page)).entries()) said.push((await twins(page, r, `twin-${i}`)).mean);
    // Drawn from the hand: larger, and with its domain's name.
    const last = (await rects(page)).at(-1);
    await page.mouse.click(last.x + last.w / 2, last.y + last.h / 2);
    await whole(page).catch(() => {});
    await wait(4200);
    assert.equal(await page.$$eval('.domain-detail .hand-card', (all) => all.at(-1).getAttribute('aria-pressed')), 'true');
    said.push((await twins(page, (await rects(page)).at(-1), 'twin-drawn')).mean);
    return `${said.join(', ')} of 255 apart`;
  }],

  'a stroke takes a card apart, and by itself it is whole again': [DESK, async (page) => {
    await crew(page, 6);
    await people(page, 6);
    const [r] = await rects(page);
    const beside = { x: r.x - 130, y: r.y + r.h * 0.25, w: 120, h: r.h * 0.6 };
    const [card, air] = [await look(page, inside(r), 'before'), await look(page, beside)];
    // (On a busy computer a stroke may come out a slow one, and those move little: then once more.)
    let [torn, over] = [{ plain: 0 }, 0];
    for (let go = 0; go < 3 && !(torn.plain > 9 && over > 0.6); go++) {
      if (go) await whole(page);
      await stroke(page, r.x + r.w * 1.25, r.y + r.h * 0.4, r.x - r.w * 0.2, r.y + r.h * 0.6, 330);
      assert.ok(await loose(page), 'it is in pieces');
      await wait(60);
      const moment = await page.screenshot({ type: 'png' });
      await look(page, { x: r.x - 130, y: r.y - 30, w: r.w + 200, h: r.h + 60 }, 'in-flight', moment);
      [torn, over] = [apart(card, await look(page, inside(r), null, moment)), icy(await look(page, beside, null, moment)) - icy(air)];
    }
    assert.ok(torn.plain > 9, `the card has come apart: ${torn.plain}% of it is another colour`);
    assert.ok(over > 0.6, `and is carried past its edge, light as ice: ${over}% of the air there`);
    await page.mouse.move(DESK.width * 0.96, DESK.height * 0.93);
    const from = Date.now();
    await whole(page);
    const took = Date.now() - from;
    await wait(400);
    const again = apart(card, await look(page, inside(r), 'after'));
    assert.ok(again.mean < 1.2 && again.plain < 0.4, `it is the card it was: ${JSON.stringify(again)}`);
    assert.equal(await page.$eval('.hand-beads', (c) => c.hidden), true, 'and nothing is drawn for it any more');
    return `${torn.plain}% of it moved; home in ${(took / 1000).toFixed(1)} s`;
  }],

  'a slow cursor leaves it to be read, and one at rest leaves it alone': [DESK, async (page) => {
    await crew(page, 6);
    await people(page, 6);
    const [r] = await rects(page);
    // (On it, and until it has answered that: it comes forward, and what the cursor did on its way in is over.)
    await stroke(page, r.x + r.w * 1.2, r.y + r.h * 0.22, r.x + r.w * 0.86, r.y + r.h * 0.22, 700);
    await wait(4300);
    assert.equal(await loose(page), false, 'at rest on it: a card like any other');
    const own = (await rects(page))[0];
    const name = { x: own.x + own.w * 0.08, y: own.y + own.h * 0.15, w: own.w * 0.7, h: own.h * 0.24 };
    const before = await look(page, name);
    await stroke(page, own.x + own.w * 0.86, own.y + own.h * 0.22, own.x + own.w * 0.4, own.y + own.h * 0.24, 2600);
    const d = apart(before, await look(page, name, 'slowly'));
    assert.ok(d.plain < 16, `its name is there to be read: ${d.plain}% of that is another colour`);
    assert.ok(icy(await look(page, { x: own.x - 90, y: own.y, w: 80, h: own.h })) < 0.5, 'and nothing has flown');
    return `${d.plain}% of the name changed under the cursor`;
  }],

  'in the middle of it a click still draws a card, Escape puts it back, and the domain closes as ever': [DESK, async (page) => {
    await crew(page, 1);
    await people(page, 1);
    const all = await rects(page);
    const r = all.at(-1);
    await stroke(page, r.x + r.w * 1.2, r.y + r.h * 0.4, r.x + r.w * 0.5, r.y + r.h * 0.55, 220);
    assert.ok(await loose(page));
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForFunction(() => [...document.querySelectorAll('.domain-detail .hand-card')].at(-1).getAttribute('aria-pressed') === 'true', { timeout: 1500 });
    await stroke(page, ...at, r.x - 60, r.y + r.h * 0.4, 200);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => [...document.querySelectorAll('.domain-detail .hand-card')].every((c) => c.getAttribute('aria-pressed') === 'false'), { timeout: 1500 });
    await stroke(page, ...at, r.x + r.w * 0.9, r.y + r.h * 0.5, 200);
    assert.ok(await loose(page));
    for (let i = 0; i < 4; i++) await page.mouse.wheel({ deltaY: 60 });
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 4000 });
    await wait(300);
    assert.equal(await page.$('.hand-beads'), null, 'nothing of it is left on the page');
    // And on from one domain to the next, in the middle of it.
    await page.mouse.move(DESK.width * 0.96, DESK.height * 0.93);
    await wait(500);
    await people(page, 1);
    const [first] = await rects(page);
    await stroke(page, first.x - 60, first.y + first.h * 0.5, first.x + first.w, first.y + first.h * 0.5, 220);
    await page.click('[aria-label="Next domain"]');
    await page.waitForFunction(() => window.__acm.teams.snapshot().selected === 2 && window.__acm.teams.snapshot().state === 'domainDetail', { timeout: 6000 });
    await page.waitForFunction(() => window.__acm.teams.beadsReady(), { timeout: 9000 });
    assert.equal(await loose(page), false, 'the next hand is whole');
    return 'click, Escape, scroll and Next';
  }],

  'the first touch costs no frame': [DESK, async (page) => {
    await crew(page, 0);
    await people(page, 0);
    const all = await rects(page);
    await page.evaluate(() => { window.__t = []; let last = 0; const f = (t) => { if (last) window.__t.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await wait(500);
    await page.evaluate(() => (window.__t.length = 0));
    const [l, r] = [all[0], all.at(-1)];
    for (let i = 0; i < 2; i++) {
      await stroke(page, l.x - 40, l.y + l.h * 0.4, r.x + r.w + 40, r.y + r.h * 0.5, 460);
      await stroke(page, ...at, l.x - 40, l.y + l.h * 0.6, 460);
    }
    const t = (await page.evaluate(() => window.__t)).sort((a, b) => a - b);
    const mean = t.reduce((a, b) => a + b, 0) / t.length;
    assert.ok(mean < 19 && t.at(-1) < 60, `every frame in its time: ${mean.toFixed(1)} ms on the whole, ${t.at(-1).toFixed(1)} at the longest`);
    return `${mean.toFixed(1)} ms a frame, ${t.at(-1).toFixed(1)} the longest of ${t.length}`;
  }, { alone: true }],

  'asked for less motion, there is none of it': [DESK, async (page) => {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await crew(page, 6);
    await people(page, 6, true);
    const [r] = await rects(page);
    await stroke(page, r.x + r.w * 1.2, r.y + r.h * 0.4, r.x - 40, r.y + r.h * 0.6, 300);
    assert.equal(await page.$('.hand-beads'), null, 'nothing was made ready for it, either');
  }],

  'on a phone a finger does it: across, or to and fro, and the domain stays; a swipe takes you back': [PHONE, async (page) => {
    await crew(page, 0);
    await people(page, 0);
    const said = [];
    for (const [i, r] of (await rects(page, '.domain-detail .deal-slot')).entries()) said.push((await twins(page, r, `phone-${i}`)).mean);
    const all = await rects(page, '.domain-detail .deal-slot');
    const before = await look(page, all[0]);
    const y = all[0].y + 70;
    await finger(page, [[14, y], [388, y + 40]], 26);
    assert.ok(await loose(page), 'a finger drawn across takes them apart');
    const d = apart(before, await look(page, all[0], 'phone-in-flight'));
    assert.ok(d.plain > 5, `${d.plain}% of the first`);
    await finger(page, [[60, y], [340, y + 60], [60, y + 120], [340, y + 180], [60, y + 240]], 26);
    assert.equal(await state(page), 'domainDetail', 'to and fro, however far, it stays');
    await whole(page);
    // Pressed in the middle of it: that card, large, and the beads out of its way; and they are there for it as well.
    await finger(page, [[14, y], [200, y + 40]], 26);
    await page.touchscreen.tap(all[1].x + 60, all[1].y + 90);
    await page.waitForSelector('.domain-detail .deal-slot[data-drawn="true"]', { timeout: 1500 });
    assert.equal(await loose(page), false);
    await page.waitForFunction(() => window.__acm.teams.beadsReady(), { timeout: 9000 });
    await wait(600);
    const [large] = await rects(page, '.domain-detail .deal-slot[data-drawn="true"] .deal-large');
    said.push((await twins(page, large, 'phone-large')).mean);
    await finger(page, [[large.x + 20, large.y + 120], [large.x + large.w - 20, large.y + 160]], 26);
    assert.ok(await loose(page));
    await page.touchscreen.tap(large.x + large.w / 2, large.y + large.h / 2);
    await page.waitForFunction(() => !document.querySelector('.domain-detail .deal-slot[data-drawn="true"]'), { timeout: 1500 });
    await wait(700);
    // Straight up or down is a swipe.
    await finger(page, [[200, 620], [206, 420]], 22);
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 4000 });
    assert.equal(await page.$('.hand-beads'), null);
    return `${said.join(', ')} of 255 apart`;
  }],
};

// ─── three at a time, each in a browser of its own (behind another page a page draws nothing) ────────────────────

const run = async (name, [size, act]) => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'], protocolTimeout: 90000 });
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
