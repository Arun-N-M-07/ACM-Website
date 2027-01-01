// On the way out of a room: every other that is in sight answers the pointer and can be gone into, from wherever that is.
// And in every room it is said that there is more to read. With a real mouse, and a real finger.
//   node scripts/qa/events-way-out.mjs [http://localhost:3000] [out-dir] [laptop|phone]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3000', out = '/tmp/acm-events-way-out', only = ''] = process.argv;
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'], protocolTimeout: 90000,
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const NAMES = ['C.O.D.E', 'Tech Talks', 'MasterClass', 'Head Start', 'PatternX', 'CodeX', 'Prodigy', 'Open Source Mentorship Program', 'CodHer'];
let failed = 0;
const errors = [];
/** Which of them are run: all, or those whose words have this in them. */
const part = process.env.PART ? new RegExp(process.env.PART) : null;
const check = async (what, run) => {
  if (part && !part.test(what)) return;
  try { await run(); console.log(`ok    ${what}`); } catch (e) { failed++; console.log(`FAIL  ${what}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`); }
};

async function journey(size) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  await page.setViewport(size);
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.click('[aria-label="Enter silently"]');
  await wait(900);
  // (The camera, frame by frame: a cut is a step much longer than any of its own.)
  await page.evaluate(() => {
    const a = window.__acm; let on = false, was = null; window.steps = [];
    const tick = () => { const c = a.teams.camera(), t = performance.now(); if (on && was) window.steps.push((Math.hypot(c.x - was.c.x, c.y - was.c.y, c.z - was.c.z) / Math.max(8, t - was.t)) * 16.7); was = { c: { x: c.x, y: c.y, z: c.z }, t }; requestAnimationFrame(tick); };
    tick(); window.watch = (v) => { on = v; if (v) window.steps = []; return Math.max(0, ...window.steps); };
  });
  const snap = () => page.evaluate(() => window.__acm.events.snapshot());
  const until = async (what, f, arg, ms = 12000) => { try { await page.waitForFunction(f, { timeout: ms, polling: 'raf' }, arg); } catch { assert.fail(`${what}: ${JSON.stringify(await page.evaluate(() => { const s = window.__acm.events.snapshot(); return { selected: s.selected, visiting: s.visiting, enter: s.view.enter, hub: s.view.hub }; }))}`); } };
  const live = () => page.evaluate(() => document.querySelector('.evx-hub').dataset.live === 'true');
  const label = () => page.evaluate(() => { const l = document.querySelector('.evx-label'), r = l.getBoundingClientRect(); return { on: l.dataset.on === 'true' && +getComputedStyle(l).opacity > 0.9, says: l.textContent, whole: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; });
  /** What there is of each room on the screen: its middle, and how much of it that is (px). Under the bars at the top it is the bar's. */
  const seen = () => page.evaluate(() => { const rows = []; for (let i = 0; i < 9; i++) { const r = window.__acm.events.bay(i), x0 = Math.max(0, r.x0), x1 = Math.min(innerWidth, r.x1), y0 = Math.max(80, r.y0), y1 = Math.min(innerHeight, r.y1); if (x1 - x0 >= 12 && y1 - y0 >= 12) rows.push({ i, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }); } return rows; });
  const matrix = async (part = 'hub', t = 0.3) => { await page.evaluate(([part, t]) => { const a = window.__acm; a.jump(a.events.at(part, t), 0, { fade: false }); }, [part, t]); await until('the whole matrix', () => { const s = window.__acm.events.snapshot(); return !s.visiting && s.view.hub > 0.99 && document.querySelector('.evx-hub').dataset.live === 'true'; }); await wait(250); };
  const arrived = (i) => until(`in ${NAMES[i]}`, (i) => { const s = window.__acm.events.snapshot(); return s.selected === i && s.visiting && s.view.enter === 1; }, i);
  const whole = () => until('out to the whole matrix', () => { const s = window.__acm.events.snapshot(); return !s.visiting && s.selected === -1 && s.view.hub > 0.99; });
  /** Half-way along the way in (or out), standing still: as if scrolled there. */
  const half = async (e) => { await page.evaluate((e) => { const a = window.__acm, n = a.events.snapshot().entry; a.jump(n.from + e * (n.to - n.from), 0, { fade: false }); }, e); await wait(200); };
  return { page, snap, until, live, label, seen, matrix, arrived, whole, half };
}

if (!only || only === 'laptop') {
  const j = await journey({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const { page, snap, live, label, seen } = j;
  const clickRoom = async (i) => { const r = (await seen()).find((x) => x.i === i); assert.ok(r, `${NAMES[i]} is in sight`); await page.mouse.move(r.x, r.y, { steps: 3 }); await wait(250); await page.mouse.click(r.x, r.y); };
  /** Back out by the wheel, till another room is in sight; the mouse left where it is. */
  const outTill = async (far = () => true) => { for (let k = 0; k < 60; k++) { await page.mouse.wheel({ deltaY: -80 }); await wait(160); if ((await live()) && far(await seen())) { await wait(500); return snap(); } } assert.fail('nothing else ever came in sight'); };

  await check('in every room it is said that there is more, at its foot; and a press of it brings the record', async () => {
    for (const i of [0, 4, 6, 8]) {
      await j.matrix();
      await clickRoom(i); await j.arrived(i);
      await j.until('it is said', () => document.querySelector('.evx-cue').dataset.on === 'true');
      await wait(500);
      const said = await page.evaluate(() => { const e = document.querySelector('.evx-cue'), r = e.getBoundingClientRect(); return { says: e.innerText.trim(), at: Math.abs((r.left + r.right) / 2 - innerWidth / 2), foot: innerHeight - r.bottom, seen: +getComputedStyle(e).opacity, high: r.height, on: document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)?.closest('.evx-cue') === e }; });
      assert.equal(said.says, 'Scroll down for more info');
      assert.ok(said.at < 2 && said.foot > 8 && said.foot < 80 && said.seen > 0.95 && said.high >= 44 && said.on, JSON.stringify(said));
      assert.equal(await live(), false, 'and no other room is to be chosen from in here');
    }
    await page.screenshot({ path: `${out}/said.png` });
    await page.click('.evx-cue');
    await j.until('the record', () => window.__acm.events.snapshot().view.unfold > 0.99);
    assert.equal(await page.evaluate(() => document.querySelector('.evx-cue').dataset.on), 'false', 'it goes as the record comes');
    await page.keyboard.press('Escape'); await j.whole();
  });

  await check('scrolled back out, as soon as another is in sight all that are light under the mouse, each with its name', async () => {
    await j.matrix(); await clickRoom(4); await j.arrived(4);
    const first = await outTill();
    assert.ok(first.visiting && first.view.enter > 0.5, `long before the whole matrix is there (${first.view.enter})`);
    await page.screenshot({ path: `${out}/first.png` });
    const more = await outTill((l) => l.length >= 7);
    assert.ok(more.visiting && more.view.enter > 0.15, `and further out, ${more.view.enter}`);
    const rooms = await seen();
    for (const r of rooms) {
      await page.mouse.move(r.x, r.y, { steps: 2 }); await wait(420);
      const s = await snap(), says = await label();
      assert.ok(s.hover === r.i && s.lit[r.i] > 0.85, `${NAMES[r.i]} lights (${s.hover}, ${s.lit[r.i]})`);
      assert.ok(says.on && says.says === `[Visit ${NAMES[r.i]}]` && says.whole, `and says so: ${JSON.stringify(says)}`);
    }
    await page.screenshot({ path: `${out}/lit.png` });
    // Moved from under the mouse, with the mouse still, another is lit: as on the matrix itself.
    await page.mouse.move(720, 520); await wait(300);
    assert.equal((await snap()).hover, 4);
  });

  await check('and a click goes straight into it from there, unbroken; from which the way out is to the whole matrix', async () => {
    for (const [from, to, e] of [[4, 7, 0.55], [4, 0, 0.35], [0, 1, 0.5], [8, 5, 0.5], [6, 2, 0.2]]) {
      await j.matrix(); await clickRoom(from); await j.arrived(from);
      await j.half(e);
      const r = (await seen()).find((x) => x.i === to);
      assert.ok(r, `${NAMES[to]} is in sight from ${e} of the way into ${NAMES[from]}`);
      await page.mouse.move(r.x, r.y, { steps: 3 }); await wait(300);
      await page.evaluate(() => window.watch(true));
      await page.mouse.click(r.x, r.y); await wait(120);
      assert.equal(await live(), false, 'on the way in nothing else is lit, or chosen, as it goes by');
      await page.mouse.click(700, 500);
      await j.arrived(to);
      const most = await page.evaluate(() => window.watch(false));
      assert.ok(most < 1, `${NAMES[from]} to ${NAMES[to]}: a step of ${most.toFixed(2)} m`);
      const s = await snap();
      assert.ok(!s.entry?.before && s.view.index === to, 'it is a visit like any other');
      await page.evaluate(() => window.watch(true));
      await page.keyboard.press('Escape'); await j.whole();
      const back = await page.evaluate(() => window.watch(false));
      assert.ok(back < 1, `out of ${NAMES[to]}: a step of ${back.toFixed(2)} m`);
    }
  });

  await check('the room being left is gone back into the same way', async () => {
    await j.matrix(); await clickRoom(3); await j.arrived(3);
    const s = await outTill((l) => l.length >= 4);
    await clickRoom(3); await j.arrived(3);
    assert.ok(s.view.enter < 1);
  });

  await check('turned back before the other is reached: the way that was come, and out', async () => {
    await j.matrix(); await clickRoom(4); await j.arrived(4); await j.half(0.4);
    await clickRoom(5);
    await j.until('half-way across', () => { const s = window.__acm.events.snapshot(); return s.selected === 5 && s.view.enter > 0.25; });
    await page.evaluate(() => window.watch(true));
    for (let k = 0; k < 80 && (await snap()).visiting; k++) { await page.mouse.wheel({ deltaY: -120 }); await wait(60); }
    await j.whole();
    const most = await page.evaluate(() => window.watch(false));
    assert.ok(most < 1.2, `a step of ${most.toFixed(2)} m`);
  });

  await check('flung into with the wheel, past the room and into its record: still out to the whole matrix', async () => {
    await j.matrix(); await clickRoom(4); await j.arrived(4); await j.half(0.4);
    await clickRoom(1);
    await j.until('on the way', () => window.__acm.events.snapshot().view.enter > 0.15);
    for (let k = 0; k < 14; k++) { await page.mouse.wheel({ deltaY: 900 }); await wait(30); }
    await j.until('its record', () => { const s = window.__acm.events.snapshot(); return s.selected === 1 && s.view.unfold > 0.5; });
    assert.ok(!(await snap()).entry?.before, 'a visit like any other');
    await page.keyboard.press('Escape'); await j.whole();
  });

  await check('so it is in a room come to by its link, and in one chosen on the way back from the Crew', async () => {
    await page.evaluate(() => { const a = window.__acm; a.jump(a.events.room(2), 0, { fade: false }); });
    await j.arrived(2);
    await outTill((l) => l.some((r) => r.i === 1));
    await clickRoom(1); await j.arrived(1);
    await page.keyboard.press('Escape'); await j.whole();
    await j.matrix('rejoin', 0.7);
    await clickRoom(7);
    await j.until('on the way', () => window.__acm.events.snapshot().view.enter > 0.3);
    await j.half(0.45);
    assert.ok(await live(), 'the others can be chosen');
    await clickRoom(4); await j.arrived(4);
    await page.keyboard.press('Escape'); await j.whole();
  });

  await check('and while their wall opens onto the Crew, or comes together again', async () => {
    const portal = (u) => page.evaluate((u) => { const a = window.__acm, s = a.segments.portal; a.jump(s.start + (s.end - s.start) * u, 0, { fade: false }); }, u);
    for (const [u, to] of [[0.1, 3], [0.14, 4], [0.04, 8]]) {
      await j.matrix(); await portal(u); await wait(500);
      const r = (await seen()).find((x) => x.i === to);
      assert.ok(r, `${NAMES[to]} is in sight`);
      await page.mouse.move(r.x, r.y, { steps: 3 }); await wait(450);
      const s = await snap(), says = await label();
      assert.ok(s.hover === to && s.lit[to] > 0.85 && says.on && says.says === `[Visit ${NAMES[to]}]`, JSON.stringify({ u, hover: s.hover, says }));
      if (to === 3) await page.screenshot({ path: `${out}/closing.png` });
      await page.evaluate(() => window.watch(true));
      await page.mouse.click(r.x, r.y); await j.arrived(to);
      const most = await page.evaluate(() => window.watch(false));
      assert.ok(most < 1, `into ${NAMES[to]} from there: a step of ${most.toFixed(2)} m`);
      await page.keyboard.press('Escape'); await j.whole();
    }
    // Far enough open, there is nothing to choose; and nothing lights as one is taken on to the Crew.
    await portal(0.25); await wait(400);
    assert.equal(await live(), false);
    await j.matrix(); await page.mouse.move(720, 450); await page.evaluate(() => window.__acm.events.crew());
    await j.until('it opens', () => { const s = window.__acm.events.snapshot(); return s.view.split === undefined || s.view.split > 0.12; });
    assert.equal(await live(), false, 'on the way to the Crew');
    await page.mouse.wheel({ deltaY: -200 });
  });

  await check('by keyboard too', async () => {
    await j.matrix(); await clickRoom(4); await j.arrived(4); await j.half(0.4);
    // (From the room being left, on to the next there is: the mouse, still lying on this one, has no say until it is moved.)
    await page.evaluate(() => document.querySelectorAll('.evx-bay')[4].focus());
    await page.keyboard.press('Tab'); await wait(500);
    assert.equal((await snap()).hover, 5);
    await page.keyboard.press('Enter'); await j.arrived(5);
    await page.keyboard.press('Escape'); await j.whole();
  });
}

if (!only || only === 'phone') {
  const j = await journey({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const { page, live, seen } = j;
  const tapRoom = async (i) => { const r = (await seen()).find((x) => x.i === i); assert.ok(r, `${NAMES[i]} is in sight`); await page.touchscreen.tap(r.x, r.y); };
  await check('on a phone: one tap goes into any that is in sight, on the way out of another', async () => {
    for (const [from, to, e] of [[4, 1, 0.5], [0, 3, 0.4], [7, 8, 0.3]]) {
      await j.matrix(); await tapRoom(from); await j.arrived(from);
      await j.until('it is said', () => document.querySelector('.evx-cue').dataset.on === 'true');
      await wait(500);
      assert.equal(await page.$eval('.evx-cue', (e) => e.innerText.trim()), 'Scroll down for more info');
      await j.half(e);
      assert.ok(await live(), `others can be chosen from ${e} of the way into ${NAMES[from]}`);
      await page.evaluate(() => window.watch(true));
      await tapRoom(to); await j.arrived(to);
      const most = await page.evaluate(() => window.watch(false));
      assert.ok(most < 1, `a step of ${most.toFixed(2)} m`);
      // Its record is under it, in the page, as if it had been chosen first.
      const there = await page.evaluate(() => { const r = document.querySelector('.evx-record'); return { name: r.querySelector('.evx-title').textContent, on: r.dataset.on, below: r.getBoundingClientRect().top >= innerHeight - 90 }; });
      assert.deepEqual({ name: there.name, on: there.on, below: there.below }, { name: NAMES[to], on: 'true', below: true });
    }
    await page.screenshot({ path: `${out}/phone.png` });
  });
}

await check('and nothing went wrong on the way', async () => assert.deepEqual(errors, []));
await Promise.race([browser.close(), wait(4000)]);
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
