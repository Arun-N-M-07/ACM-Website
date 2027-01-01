// Restored light-to-ink ending and the same covered signature in both documents; forward, reverse, interrupted, cold, reduced motion and touch.
//   node scripts/qa/ending.mjs [base] [out-dir] [words of a check's name…]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import http from 'node:http';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-ending', ...only] = process.argv;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 402, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const failures = [];

/** A line to the tab; and another, if the browser has cut that one off as it put a page back. */
const line = async (page) => {
  const lay = async () => { const cdp = await page.target().createCDPSession(); await cdp.send('Page.enable'); return cdp; };
  let own = await lay();
  return {
    send: async (...what) => {
      try { return await own.send(...what); } catch (e) {
        if (!/Session closed|Target closed/.test(e.message)) throw e;
        own = await lay();
        return own.send(...what);
      }
    },
    on: (...what) => own.on(...what),
    off: (...what) => own.off(...what),
  };
};
/**
 * Asked of the tab itself, and not of the page it had when it was last looked at: as the browser puts back a page it had kept, with a hand
 * still moving, puppeteer now and then goes on with the one that is gone. (The same words as its own: only what they are asked of is another.)
 */
const sturdy = (page) => {
  const ask = async (f, ...args) => {
    const r = await page.cdp.send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (f, { timeout = 30000 } = {}, ...args) => {
    const end = Date.now() + timeout;
    for (let last; ; await wait(30)) {
      try { if (await Promise.race([ask(`async (...args) => !!(await (${f})(...args))`, ...args), wait(1500)])) return; last = undefined; } catch (e) { last = e; }
      if (Date.now() > end) throw new Error(`not so within ${timeout} ms: ${String(f).slice(0, 260)}${last ? `\n${last.message}` : ''}`);
    }
  };
  const loaded = (last) => until((last) => document.readyState === 'complete' && performance.timeOrigin !== last, { timeout: 30000 }, last);
  const opened = () => ask(() => performance.timeOrigin).catch(() => 0);
  Object.assign(page, {
    evaluate: ask,
    waitForFunction: until,
    waitForSelector: (q, how) => until((q) => !!document.querySelector(q), how, q),
    $eval: (q, f, ...args) => ask(`(q, ...args) => (${f})(document.querySelector(q), ...args)`, q, ...args),
    click: async (q) => { const [x, y] = await ask((q) => { const e = document.querySelector(q); e.scrollIntoViewIfNeeded(); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q); await page.mouse.click(x, y); },
    tap: async (q) => { const [x, y] = await ask((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q); await page.touchscreen.tap(x, y); },
    goto: async (url) => { const last = await opened(); await page.cdp.send('Page.navigate', { url }); await loaded(last); },
    reload: async () => { const last = await opened(); await page.cdp.send('Page.reload'); await loaded(last); },
    ...Object.fromEntries([['goBack', -1], ['goForward', 1]].map(([name, by]) => [name, async () => { const { currentIndex, entries } = await page.cdp.send('Page.getNavigationHistory'); await page.cdp.send('Page.navigateToHistoryEntry', { entryId: entries[currentIndex + by].id }); await wait(120); }])),
  });
};

// ─── the journey, from the outside ───────────────────────────────────────────

/** Into the journey (the film stands at its first frame). */
const enter = async (page, at = '/journey?debug') => {
  if (at) await page.goto(base + at, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.click('[aria-label="Enter silently"]');
  await page.waitForFunction(() => window.__acm?.store.getState().phase === 'cinematic', { timeout: 5000 });
  await wait(700);
};
/** At rest on the `n`th card of the Crew. */
const card = async (page, n) => {
  await page.evaluate((n) => window.__acm.teams.domain(n), n);
  await page.waitForFunction((n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.01, { timeout: 5000 }, n);
  await wait(600);
};
/** …the last one, with the mosaic made ready. */
const lastCard = async (page) => {
  await card(page, 6);
  await page.waitForFunction(() => document.querySelector('.mosaic')?.dataset.for !== undefined && !!sessionStorage.getItem('acm-ceg-dissolve-v1'), { timeout: 9000 });
};
/** All of it travelled, as far as the journey can tell, and quickly: the Events, the portal, and every card. */
const whole = async (page) => {
  await page.evaluate(() => window.__acm.jump(window.__acm.events.hubRest));
  await wait(500);
  await page.evaluate(() => { const s = window.__acm.segments.portal; window.__acm.jump(s.start + (s.end - s.start) * 0.9); });
  await wait(500);
  for (let n = 0; n < 7; n++) {
    await page.evaluate((n) => window.__acm.teams.domain(n), n);
    await page.waitForFunction((n) => Math.abs(window.__acm.teams.snapshot().c - n) < 0.02, { timeout: 5000 }, n);
    await wait(120);
  }
  await wait(500);
};
const now = (page) =>
  page.evaluate(() => {
    const a = window.__acm, d = { ...document.documentElement.dataset };
    if (!a) return { at: location.pathname, y: scrollY, ...d };
    const s = a.teams.snapshot(), P = a.passage;
    return { at: location.pathname, is: P.is, k: +P.k.toFixed(3), target: +a.progress.target.toFixed(5), c: s.c, inside: s.inside, state: s.state, wall: +a.fx.wall.toFixed(3), mosaic: document.querySelector('.mosaic')?.dataset.is ?? '', dusk: +a.fx.dusk.toFixed(3), beat: a.intro.snapshot().t, held: 'still' in d, y: scrollY, end: document.documentElement.scrollHeight - innerHeight };
  });
/** At rest on the last card, all of it there, nothing over it, and the scroll the visitor's. */
const isOnTheLastCard = async (page, why) => {
  const s = await now(page);
  assert.ok(s.at === '/journey' && s.is === 'here' && s.k === 0 && Math.abs(s.c - 6) < 0.02 && s.wall === 0 && s.mosaic === '' && s.dusk === 0 && !s.held && s.end > 5000 && s.end - s.y < 130 && !(await page.evaluate(() => 'going' in document.documentElement.dataset || 'home' in document.documentElement.dataset || getComputedStyle(document.querySelector('.mosaic')).visibility === 'visible')), `${why}: ${JSON.stringify(s)}`);
  return s;
};
/** It has come home by itself: at rest again. */
const comesHome = (page, most = 6000) => page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && !('still' in document.documentElement.dataset) && window.__acm.teams.snapshot().inside, { timeout: most });
/** The page is there, and it is the visitor's. */
const arrives = (page, most = 7000) => page.waitForFunction(() => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.site-foot') && !['arriving', 'leaving', 'held'].some((m) => m in document.documentElement.dataset) && !document.querySelector('.mosaic').dataset.is && +getComputedStyle(document.querySelector('main')).opacity === 1, { timeout: most });
/** …all of it, from its top, and nothing is left of how it came. */
const isThePage = async (page, from, { most = 7000, saver = from === 'journey' } = {}) => {
  await arrives(page, most);
  await wait(500);
  // (What it opens with had been fetched by then: nothing of it comes later than the rest.)
  const late = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /\/photos\/|\.css/.test(r.name) && r.startTime < 700 && r.transferSize > 0).map((r) => r.name));
  if (!saver) assert.deepEqual(late, [], 'fetched ahead');
  const p = await page.evaluate(() => {
    const seen = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility === 'visible' && +s.opacity === 1; };
    const replay = document.querySelector('.page-replay');
    return { from: document.documentElement.dataset.from, over: ['.mosaic', '.two-ways-foot'].filter((n) => { const s = getComputedStyle(document.querySelector(n)); return s.visibility === 'visible' && +s.opacity > 0; }), moved: ['.site-bar', 'main'].map((n) => getComputedStyle(document.querySelector(n)).transform), parts: ['.site-bar', 'main', '.site-foot', '.chapter-title'].map((n) => seen(document.querySelector(n))), y: scrollY, more: document.documentElement.scrollHeight - innerHeight > 1000, locked: getComputedStyle(document.documentElement).overflowY === 'hidden', says: seen(replay) ? replay.innerText.replace(/\s+/g, ' ').trim() : null, journey: document.querySelector('.site-journey').getBoundingClientRect().width > 0 };
  });
  assert.deepEqual([p.from, p.over, p.moved, p.parts, p.y, p.more, p.locked, p.journey], [from, [], ['none', 'none'], [true, true, true, true], 0, true, false, true], JSON.stringify(p));
  return p;
};

/** The hand: a wheel's notches or a trackpad's fling, or an even push; a finger's swipe, with what momentum the browser gives it. */
const notches = async (page, n, by = 120, every = 60) => {
  await page.mouse.move(700, 300);
  for (let i = 0; i < n; i++) { await page.mouse.wheel({ deltaY: by }).catch(() => {}); await wait(every); }
};
const fling = async (page, hard) => {
  await page.mouse.move(700, 300);
  for (let v = hard; Math.abs(v) > 2; v *= 0.94) { page.mouse.wheel({ deltaY: v }).catch(() => {}); await wait(11); }
};
const turned = async (page, total, by = 10) => {
  await page.mouse.move(700, 300);
  for (let i = 0; i < Math.round(Math.abs(total) / by); i++) { await page.mouse.wheel({ deltaY: Math.sign(total) * by }).catch(() => {}); await wait(12); }
};
const swipe = async (page, dy, ms = 200, x = 120) => {
  const y = dy > 0 ? Math.min(600, page.viewport().height - 30) : Math.min(160, page.viewport().height * .3), n = Math.round(ms / 14);
  // (A page that has given way to another answers no more: it isn't waited for.)
  const send = (type, touchPoints) => Promise.race([page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }).catch(() => {}), wait(300)]);
  await send('touchStart', [{ x, y, id: 1 }]);
  for (let i = 1; i <= n; i++) { await send('touchMove', [{ x, y: y - (dy * i) / n, id: 1 }]); await wait(14); }
  await send('touchEnd', []);
};
/** A finger on the glass, held there: `drag` it by so much (px, up the screen as it scrolls on), as long as one likes, and lift it. */
const fingerAt = async (page, y) => {
  const send = (type, y) => Promise.race([page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y, id: 1 }] }).catch(() => {}), wait(300)]);
  let at = y;
  await send('touchStart', at);
  return { drag: async (dy, ms = 400) => { const n = Math.round(ms / 14); for (let i = 1; i <= n; i++) { await send('touchMove', at - (dy * i) / n); await wait(14); } at -= dy; }, lift: () => send('touchEnd') };
};
const touch = (page) => !!page.viewport().isMobile;
/** The next scroll at the last card, and no more than that: a little push, or a short swipe. */
const on = (page) => (touch(page) ? swipe(page, 70, 100) : turned(page, 45, 15));
/** …and up past the page's top (which has been left alone there for a moment). */
const up = async (page) => {
  await page.evaluate(() => scrollTo(0, 0));
  await wait(420);
  return touch(page) ? swipe(page, -150, 160) : turned(page, -140, 20);
};
const over = async (page, how) => { await on(page); return isThePage(page, 'end', how); };
const home = async (page, most) => { await up(page); await comesHome(page, most); await wait(300); };

/** What was on the screen while `act` was done: how light each frame was. */
const filmed = async (page, act) => {
  const frames = [];
  const line = page.cdp;
  const take = async (f) => {
    frames.push({ t: f.metadata.timestamp, data: Buffer.from(f.data, 'base64') });
    await line.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  };
  line.on('Page.screencastFrame', take);
  await line.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 480, maxHeight: 480, everyNthFrame: 1 });
  await act();
  await line.send('Page.stopScreencast').catch(() => {});
  line.off('Page.screencastFrame', take);
  const seen = [];
  for (const f of frames) {
    const { data, info } = await sharp(f.data).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let sum = 0, most = 0;
    for (let i = 0; i < data.length; i += 3) { const l = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; sum += l; if (l > most) most = l; }
    seen.push({ t: f.t - frames[0].t, at: f.t * 1000, light: sum / (info.width * info.height), most });
  }
  return { seen, frames };
};
/** A flash in a film, or a gap: up to four pictures plainly lighter, or darker, than what is on either side of them. */
const nothingFlashes = (seen, why) => {
  const l = seen.map((f) => f.light);
  for (let n = 1; n <= 4; n++) for (let i = 1; i + n < l.length; i++) {
    const w = l.slice(i, i + n), a = l[i - 1], z = l[i + n];
    assert.ok(Math.min(...w) - Math.max(a, z) < 3.5 && Math.min(a, z) - Math.max(...w) < 3.5, `${why}, and nothing flashes, or is missing: ${l.slice(Math.max(0, i - 3), i + n + 3).map((x) => x.toFixed(1))}`);
  }
};
/** How a film goes: its light, by degrees. */
const smoothly = (seen, most, why) => {
  const steps = seen.slice(1).map((f, i) => Math.abs(f.light - seen[i].light) / Math.max(1, (f.t - seen[i].t) * 60)), worst = Math.max(...steps), at = steps.indexOf(worst);
  assert.ok(worst < most, `${why}, with no jump in it: ${worst.toFixed(1)}: ${seen.slice(Math.max(0, at - 5), at + 7).map((f) => `${Math.round(f.t * 1000)}:${f.light.toFixed(1)}`)}`);
};

/**
 * Notes, from inside and in both of them:
 *   - when each thing was, by the clock: it goes, it is there; and the mosaic closes, stands, waits, opens, and is away
 *   - as either is left, and in the first picture of the other: every tile of it that is to be seen, where it lies, and what is on it
 */
const noted = (page) => page.evaluateOnNewDocument(() => {
  const journey = location.pathname.startsWith('/journey');
  const store = (key, what) => { try { sessionStorage.setItem(key, JSON.stringify(what)); } catch { /* storage is off */ } };
  const kept = (key) => { try { return JSON.parse(sessionStorage.getItem(key) ?? 'null'); } catch { return null; } };
  const note = (what) => store('log', [...(kept('log') ?? []), [Date.now(), journey ? 'journey' : 'page', what]]);
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
  const picture = () => {
    const m = document.querySelector('.mosaic'), all = [...m.querySelectorAll('b')], own = getComputedStyle(m);
    const layer = (p) => Math.max(0, ...all.map((b) => { const s = getComputedStyle(b, p); return s.content === 'none' ? 0 : +s.opacity; }));
    return {
      in: journey ? 'the journey' : 'the page', is: m.dataset.is, seen: own.visibility === 'visible' && +own.opacity === 1, box: box(m), window: [document.documentElement.clientWidth, innerHeight], y: journey ? 0 : scrollY, tinted: layer('::before'), lit: layer('::after'),
      tiles: all.map((b) => { const s = getComputedStyle(b), i = b.querySelector('img'); return [...box(b), s.backgroundColor, i ? i.src.length : 0, i && !(i.complete && i.naturalWidth > 20) ? 'not there' : '', s.transform === 'none' || new DOMMatrix(s.transform).isIdentity ? 'flat' : 'turned', +s.opacity].join(' '); }),
    };
  };
  let was = '', mosaic;
  // (What has been noted before it goes is of the last time; but for the closing itself, which may be noted first.)
  const look = () => {
    const d = document.documentElement.dataset, m = document.querySelector('.mosaic');
    const is = journey ? window.__acm?.passage.is : 'leaving' in d ? 'leaving' : 'arriving' in d ? 'arriving' : 'there';
    if (is && is !== was) { if (is === 'out' || is === 'leaving') store('log', (kept('log') ?? []).filter(([t, , what]) => what === 'closes' && Date.now() - t < 100)); note((was = is)); }
    if (m && m !== mosaic) { mosaic = m; note(m.dataset.is ?? 'away'); new MutationObserver(() => note(m.dataset.is ?? 'away')).observe(m, { attributes: true, attributeFilter: ['data-is'] }); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  addEventListener('pagehide', () => { if (document.querySelector('.mosaic')?.dataset.is) store('left', picture()); });
  addEventListener('DOMContentLoaded', () => { const d = document.documentElement.dataset; if (d.arriving === 'end' || 'home' in d) store('found', picture()); });
  // (Told first, and asked before the first picture of it.)
  addEventListener('pageshow', (e) => { if (e.persisted) requestAnimationFrame(() => store('found', picture())); });
});
/** It stood there on either side of it, the very same, whole, over all of the window, and nothing of the one or the other through it. */
const theVerySame = async (page, why) => {
  const [left, found] = await page.evaluate(() => ['left', 'found'].map((k) => JSON.parse(sessionStorage.getItem(k) ?? 'null')));
  const brief = (p) => p && { ...p, tiles: p.tiles.length }, said = `${why}: ${JSON.stringify([left, found].map(brief))}`;
  assert.ok(left && found && left.in !== found.in && left.tiles.length === 1, said);
  assert.deepEqual(found.tiles, left.tiles, `tile for tile the same, ${said}`);
  for (const s of [left, found]) {
    const [x, y, w, h] = s.box;
    assert.ok(s.seen && s.y === 0 && x === 0 && y === 0 && w >= s.window[0] && h >= s.window[1], `over all of the window, ${said}`);
    assert.ok(s.tinted === 0 && s.lit < 0.08, `none of the scene's colour on it, and hardly a light, ${said}`);
    assert.deepEqual(s.tiles.filter((t) => !/ flat 1$/.test(t) || / not there /.test(t)), [], `every tile lies, with what is on it, ${said}`);
  }
};
/** How it went, from the scroll that set it going until the other one was there: it closes, and has closed; stands for long enough to be read; and opens. Never the one before the other has done. (ms) */
const inItsTime = async (page, back, why) => {
  const log = await page.evaluate(() => JSON.parse(sessionStorage.getItem('log')));
  const from = log[0][0], at = (where, what) => { const e = log.find((l) => l[1] === where && l[2] === what); return e ? e[0] - from : NaN; };
  const [here, there] = back ? ['page', 'journey'] : ['journey', 'page'], said = `${why}: ${JSON.stringify(log.map(([t, d, w]) => `${t - from} ${d} ${w}`))}`;
  const [closes, stands, opens, away, done] = [at(here, 'closes'), at(here, 'stands'), at(there, 'opens'), Math.max(...log.filter((l) => l[1] === there && l[2] === 'away').map((l) => l[0] - from)), at(there, back ? 'here' : 'there')];
  assert.ok(closes < 260, `it begins at once, ${said}`);
  assert.ok(back ? stands - closes > 600 && stands - closes < 1000 : stands - closes > 2400 && stands - closes < 2850, `the ${back ? 'page cover closes in 720' : 'restored dissolve closes in 2600'} ms, ${said}`);
  assert.ok(opens - stands >= 0 && opens - closes < (back ? 1800 : 3900), `the destination is ready before it opens, ${said}`);
  assert.ok(away - opens > 900 && away - opens < 1600 && done >= opens, `and opens in another, ${said}`);
  return { closes: from + closes, stands: from + stands, opens: from + opens, away: from + away, took: done };
};
/** In a film of it: never is there nothing to be seen; and while it stands, the one document giving way to the other, it is as light as it was, but for the light that goes over it. */
const neverNothing = (seen, at, why) => {
  assert.ok(seen.every((f) => f.most > 10), `${why}: never nothing to be seen: ${seen.map((f) => Math.round(f.most))}`);
  const stood = seen.filter((f) => f.at > at.stands + 20 && f.at < at.opens - 10).map((f) => f.light);
  // A warm destination is covered for only ~80 ms; a screencast may legitimately skip that interval.
  if (at.opens - at.stands >= 250) assert.ok(stood.length > 0, `${why}: a longer covered hold was sampled`);
  assert.ok(stood.every((l) => Math.abs(l - stood[0]) < 1.5), `${why}: the covering surface is stable: ${stood.map((l) => l.toFixed(1))}`);
};
/** Hold the covering surface still for viewport inspection. No artwork is fetched or generated. */
const stopped = (page) => page.evaluate(() => Object.assign(window.__acm.passage, { is: 'gone', k: 1, plain: false }));
const stands = async (page) => page.evaluate(() => {
  const m = document.querySelector('.mosaic');
  m.dataset.is = 'stands';
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
  return { window: [innerWidth, innerHeight], host: box(m), surfaces: [...m.querySelectorAll('.passage-surface')].map(box),
    children: m.childElementCount, images: m.querySelectorAll('img').length, credits: m.querySelectorAll('.print,[data-says]').length,
    background: getComputedStyle(m.firstElementChild).backgroundColor, overflow: document.documentElement.scrollWidth > innerWidth };
});
/** How far down the page is (px). */
const downBy = (page) => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('main')).transform).m42);

// ─── what is held to ─────────────────────────────────────────────────────────

const CHECKS = {};
CHECKS['a phone: a lost CSS completion signal cannot strand the return on the archive credit'] = [PHONE, async (page) => {
  await enter(page);
  await lastCard(page);
  await over(page);
  await page.evaluate(() => {
    const original = Object.getOwnPropertyDescriptor(Animation.prototype, 'finished');
    Object.defineProperty(Animation.prototype, 'finished', { ...original, get() {
      if (['credit-in', 'credit-veil-in'].includes(this.animationName)) return new Promise(() => {});
      return original.get.call(this);
    } });
  });
  await home(page);
  await isOnTheLastCard(page, 'CSS completion cannot own navigation');
  await over(page, { saver: true });
  await home(page);
  await isOnTheLastCard(page, 'the same failure cannot strand the next return either');
}];
for (const direction of ['forward', 'back']) {
  CHECKS[`a phone: an unfinished browser snapshot cannot hold the ${direction} passage`] = [PHONE, async (page) => {
    await page.evaluateOnNewDocument((direction) => addEventListener('pagereveal', (e) => {
      if (!e.viewTransition || location.pathname !== (direction === 'forward' ? '/archive' : '/journey')) return;
      Object.defineProperty(e.viewTransition, 'finished', { value: new Promise(() => {}) });
    }, { capture: true }), direction);
    await enter(page);
    await lastCard(page);
    await over(page);
    await home(page);
    await isOnTheLastCard(page, 'snapshot completion is not an input lock');
  }];
}
CHECKS['a phone: the next gesture releases a touch left behind by the previous document'] = [PHONE, async (page) => {
  await page.evaluateOnNewDocument(() => {
    if (location.pathname !== '/archive') return;
    addEventListener('DOMContentLoaded', () => {
      const t = new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: 300 });
      window.dispatchEvent(new TouchEvent('touchmove', { touches: [t], changedTouches: [t] }));
    }, { once: true });
  });
  await enter(page);
  await lastCard(page);
  await on(page);
  await page.waitForFunction(() => location.pathname === '/archive' && !!document.querySelector('.site-foot') && !('arriving' in document.documentElement.dataset), { timeout: 7000 });
  // The old document never sends touchend. A fresh swipe must work the first time, rather than merely unlock the page.
  await swipe(page, 180, 300);
  await wait(400);
  assert.ok(await page.evaluate(() => scrollY > 100 && !('held' in document.documentElement.dataset)), 'the first fresh swipe scrolls the page');
  await home(page);
  await isOnTheLastCard(page, 'home after a missing touchend');
  // A cancellation carrying an obsolete touch list must not leave the journey held either.
  await on(page);
  await arrives(page);
  await up(page);
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'back', { timeout: 6000 });
  await page.evaluate(() => {
    const t = new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: 300 });
    window.dispatchEvent(new TouchEvent('touchcancel', { touches: [t], changedTouches: [t] }));
  });
  await comesHome(page);
  await isOnTheLastCard(page, 'a cancelled touch cannot keep Marketing locked');
  await over(page, { saver: true });
}];
CHECKS['a phone: held swipes across the handoff, then rotation, leave both ways ready for the next gesture'] = [PHONE, async (page) => {
  await enter(page);
  await lastCard(page);
  let f = await fingerAt(page, 650);
  await f.drag(22, 250);
  await page.waitForFunction(() => location.pathname === '/archive' && !!document.querySelector('.site-foot'), { timeout: 7000 });
  await f.drag(100, 350);
  await wait(1000);
  await f.lift();
  await arrives(page);
  assert.equal(await page.evaluate(() => scrollY), 0, 'a swipe carried over from the journey does not scroll the page');
  await swipe(page, 180, 300);
  await wait(400);
  assert.ok(await page.evaluate(() => scrollY > 100), 'the next swipe belongs to the page');
  await page.evaluate(() => scrollTo(0, 0));
  await wait(500);
  f = await fingerAt(page, 180);
  await f.drag(-150, 300);
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'back', { timeout: 6000 });
  await f.drag(-80, 200);
  await f.lift();
  await comesHome(page);
  await isOnTheLastCard(page, 'a swipe carried over from the page');
  for (const viewport of [{ ...PHONE, width: 740, height: 360 }, PHONE]) {
    await page.setViewport(viewport);
    await wait(700);
    await isOnTheLastCard(page, 'the same Marketing pose after rotation');
    await over(page, { saver: true });
    await home(page);
    await isOnTheLastCard(page, 'the first swipe works in either orientation');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no horizontal overflow');
  }
}];
for (const [device, size] of [['a laptop', DESK], ['a phone', PHONE]]) {
  CHECKS[`${device}: the browser hands the covered picture to the live document before either reveal`] = [size, async (page) => {
    await page.evaluateOnNewDocument(() => {
      const note = (what) => { try { sessionStorage.setItem('picture-bridge', JSON.stringify([...JSON.parse(sessionStorage.getItem('picture-bridge') ?? '[]'), { at: Date.now(), path: location.pathname, ...what }])); } catch { /* storage is off */ } };
      addEventListener('pageswap', (e) => note({ kind: 'swap', native: !!e.viewTransition }));
      addEventListener('pagereveal', (e) => {
        note({ kind: 'reveal', native: !!e.viewTransition });
        if (!e.viewTransition) return;
        const skip = e.viewTransition.skipTransition.bind(e.viewTransition);
        e.viewTransition.skipTransition = () => {
          const m = document.querySelector('.mosaic');
          note({ kind: 'released', covered: m?.dataset.is === 'waits', opacity: +getComputedStyle(m.querySelector('.passage-surface')).opacity, credit: +getComputedStyle(m.querySelector('.passage-credit')).opacity });
          return skip();
        };
        e.viewTransition.ready.catch(() => {});
        e.viewTransition.finished.then(() => note({ kind: 'finished' }));
      });
      addEventListener('DOMContentLoaded', () => {
        const m = document.querySelector('.mosaic');
        if (m) new MutationObserver(() => { if (m.dataset.is === 'opens') note({ kind: 'opens' }); }).observe(m, { attributes: true, attributeFilter: ['data-is'] });
      });
    });
    await enter(page);
    await lastCard(page);
    assert.equal(await page.evaluate(() => !!document.getElementById('passage-picture')), false, 'ordinary journey navigation is not opted in');
    await over(page);
    const check = async (path) => {
      const events = await page.evaluate(() => JSON.parse(sessionStorage.getItem('picture-bridge')));
      const reveal = events.filter((e) => e.kind === 'reveal' && e.path === path).at(-1);
      const released = events.find((e) => e.kind === 'released' && e.path === path && e.at >= reveal.at);
      const finished = events.find((e) => e.kind === 'finished' && e.path === path && e.at >= reveal.at);
      const opens = events.find((e) => e.kind === 'opens' && e.path === path && e.at >= reveal.at);
      assert.ok(reveal.native && released?.covered && released.opacity === 1 && released.credit === 1 && finished && opens?.at >= released.at, JSON.stringify(events));
      assert.equal(await page.evaluate(() => !!document.getElementById('passage-picture')), false, 'the bridge is removed after the reveal');
    };
    await check('/archive');
    await home(page);
    await check('/journey');
    await isOnTheLastCard(page, 'bridged return');
  }];
}
CHECKS['skipped browser snapshots keep the original covered-frame fallback working'] = [DESK, async (page) => {
  await page.evaluateOnNewDocument(() => addEventListener('pageswap', (e) => e.viewTransition?.skipTransition()));
  await enter(page);
  await lastCard(page);
  await over(page);
  await home(page);
  await isOnTheLastCard(page, 'fallback return');
}];
CHECKS['Read as Page midway through the journey bridges the dark frame before starting its existing fade'] = [DESK, async (page) => {
  await page.evaluateOnNewDocument(() => addEventListener('pagereveal', (e) => {
    if (!e.viewTransition || location.pathname !== '/archive') return;
    const skip = e.viewTransition.skipTransition.bind(e.viewTransition);
    e.viewTransition.skipTransition = () => {
      sessionStorage.setItem('plain-picture', JSON.stringify({ native: true, page: +getComputedStyle(document.querySelector('main')).opacity, credit: getComputedStyle(document.querySelector('.mosaic')).visibility }));
      return skip();
    };
  }));
  await enter(page);
  await card(page, 3);
  await page.evaluate(() => (window.__sameJourney = true));
  await page.click('.ctl-page');
  await isThePage(page, 'journey');
  assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem('plain-picture'))), { native: true, page: 0, credit: 'hidden' });
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-picture') || !!document.getElementById('passage-picture')), false);
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && !('still' in document.documentElement.dataset), { timeout: 6000 });
  assert.deepEqual(await page.evaluate(() => [window.__sameJourney, Math.abs(window.__acm.teams.snapshot().c - 3) < .02, !!document.getElementById('passage-picture')]), [true, true, false]);
}];
for (const [device, size] of [['a laptop', DESK], ['a phone', PHONE]]) {
  CHECKS[`${device}: smaller handwriting and team credit use the saved two-stage page fade`] = [size, async (page) => {
    await enter(page);
    await lastCard(page);
    const type = await page.evaluate(() => {
      const m = document.querySelector('.mosaic'), sign = m.querySelector('.sign'), role = m.querySelector('.sign-role');
      const s = getComputedStyle(sign), r = getComputedStyle(role), a = sign.getBoundingClientRect(), b = role.getBoundingClientRect();
      return { pen: parseFloat(s.fontSize), roleSize: parseFloat(r.fontSize), role: role.textContent, weight: r.fontWeight, family: r.fontFamily, gap: b.top - a.bottom, centered: Math.abs((a.left + a.right - b.left - b.right) / 2) < 1, below: b.top > a.bottom, fits: a.left >= 0 && a.right <= innerWidth && b.left >= 0 && b.right <= innerWidth };
    });
    assert.equal(type.role, '(Web Dev Team)');
    assert.equal(type.weight, '500');
    assert.match(type.family, /system-ui/);
    assert.ok(type.fits && type.below, JSON.stringify(type));
    assert.ok(type.centered && type.gap >= 5.9 && type.gap <= 10.1, JSON.stringify(type));
    const oldPen = Math.min(size.width * (size.isMobile ? .14 : .0425), size.isMobile ? 92 : 100);
    const oldRole = Math.min(20, Math.max(14, oldPen * .27));
    const expectedPen = Math.min(size.width * (size.isMobile ? .09 : .034), size.isMobile ? 60 : 80);
    assert.ok(Math.abs(type.pen - expectedPen) < .1, JSON.stringify(type));
    assert.ok(type.roleSize >= 18 && type.roleSize > oldRole * 1.1, JSON.stringify(type));
    await on(page);
    await page.waitForFunction(() => location.pathname === '/archive' && document.querySelector('.mosaic')?.dataset.is === 'opens', { timeout: 10000 });
    const fade = await page.evaluate(() => {
      const m = document.querySelector('.mosaic'), all = m.getAnimations({ subtree: true });
      for (const a of all) { a.pause(); a.currentTime = 170; }
      const surface = getComputedStyle(m.querySelector('.passage-surface')), credit = getComputedStyle(m.querySelector('.passage-credit'));
      return { moves: all.map((a) => ({ name: a.animationName, duration: a.effect.getTiming().duration, delay: a.effect.getTiming().delay })), veil: +surface.opacity, credit: +credit.opacity, scale: new DOMMatrix(credit.transform).a, masked: [...m.querySelectorAll('.passage-surface > i')].some((i) => getComputedStyle(i).visibility === 'visible'), role: m.querySelector('.sign-role').textContent, page: getComputedStyle(document.querySelector('main')).transform };
    });
    assert.deepEqual(fade.moves.sort((a, b) => a.name.localeCompare(b.name)), [{ name: 'credit-out', duration: 340, delay: 0 }, { name: 'credit-veil-out', duration: 430, delay: 280 }]);
    assert.ok(fade.veil === 1 && fade.credit > .4 && fade.credit < .6 && fade.scale > 1 && fade.scale < 1.035 && !fade.masked, JSON.stringify(fade));
    assert.equal(fade.role, '(Web Dev Team)');
    assert.equal(fade.page, 'none');
    await page.screenshot({ path: `${out}/credit-fade-${size.isMobile ? 'phone' : 'laptop'}.png` });
    await page.evaluate(() => document.querySelector('.mosaic').getAnimations({ subtree: true }).forEach((a) => a.play()));
    await isThePage(page, 'end');
  }];
  CHECKS[`${device}: scrolling up covers the page before the credit, without grain, drifting or a long hold`] = [size, async (page) => {
    await noted(page);
    await enter(page);
    await lastCard(page);
    await over(page);
    await up(page);
    await page.waitForFunction(() => document.querySelector('.mosaic')?.dataset.is === 'closes');
    const start = await page.evaluate(() => {
      const m = document.querySelector('.mosaic');
      for (const a of m.getAnimations({ subtree: true })) { a.pause(); a.currentTime = 180; }
      const s = getComputedStyle(m.querySelector('.passage-surface')), c = getComputedStyle(m.querySelector('.passage-credit'));
      return { credit: +c.opacity, veil: +s.opacity, masked: [...m.querySelectorAll('.passage-surface > i')].some((i) => getComputedStyle(i).visibility === 'visible'), y: getComputedStyle(document.querySelector('main')).transform, moves: m.getAnimations({ subtree: true }).map((a) => ({ name: a.animationName, duration: a.effect.getTiming().duration, delay: a.effect.getTiming().delay })) };
    });
    assert.ok(start.credit === 0 && start.veil > 0 && start.veil < 1 && !start.masked, JSON.stringify(start));
    assert.deepEqual(start.moves.sort((a, b) => a.name.localeCompare(b.name)), [{ name: 'credit-in', duration: 400, delay: 320 }, { name: 'credit-veil-in', duration: 380, delay: 0 }]);
    await wait(250);
    assert.equal(await page.$eval('main', (e) => getComputedStyle(e).transform), start.y, 'no scripted post-commit page drift');
    const end = await page.evaluate(() => {
      const m = document.querySelector('.mosaic');
      for (const a of m.getAnimations({ subtree: true })) a.currentTime = 680;
      return { veil: +getComputedStyle(m.querySelector('.passage-surface')).opacity, credit: +getComputedStyle(m.querySelector('.passage-credit')).opacity };
    });
    assert.ok(end.veil === 1 && end.credit > .95, JSON.stringify(end));
    await page.screenshot({ path: `${out}/return-credit-${size.isMobile ? 'phone' : 'laptop'}.png` });
    await page.evaluate(() => document.querySelector('.mosaic').getAnimations({ subtree: true }).forEach((a) => a.play()));
    await comesHome(page);
    const log = await page.evaluate(() => JSON.parse(sessionStorage.getItem('log')));
    const left = log.filter((l) => l[1] === 'page' && l[2] === 'stands').at(-1)?.[0], opens = log.filter((l) => l[1] === 'journey' && l[2] === 'opens').at(-1)?.[0];
    assert.ok(opens >= left && opens - left < 900, `no stale forward-duration hold: ${opens - left} ms`);
    await isOnTheLastCard(page, 'the clean return');
  }];
}
for (const [device, size] of [['a laptop', DESK], ['a phone', PHONE]]) {
  const phone = !!size.isMobile;
  CHECKS[`${device}: the next scroll at the last card goes over by itself: the restored light-to-ink dissolve reveals the page`] = [size, async (page) => {
    await noted(page);
    await enter(page);
    await lastCard(page);
    // At rest there, it says where the way goes on to; and there it stays for as long as one likes.
    await wait(2600);
    assert.match(await page.evaluate((phone) => { const e = document.querySelector(phone ? '.teams-nav-title' : '.travel-cue'); return getComputedStyle(e).visibility === 'visible' ? e.innerText.replace(/\s+/g, ' ') : ''; }, phone), phone ? /Swipe up to read it as a page/ : /Keep scrolling to read it as a page/);
    await page.screenshot({ path: `${out}/last-${phone ? 'phone' : 'laptop'}.png` });
    await isOnTheLastCard(page, 'and there it stays');
    const { seen, frames } = await filmed(page, async () => { await on(page); await arrives(page); await wait(250); });
    await isThePage(page, 'end');
    const at = await inItsTime(page, false, 'over');
    await theVerySame(page, 'from the journey to the page');
    neverNothing(seen, at, 'over');
    nothingFlashes(seen, 'over');
    smoothly(seen, 9, 'over');
    for (const [name, at] of [['closes', 0.14], ['found', 0.28], ['stands', 0.55], ['opens', 0.84]]) await sharp(frames[Math.round((frames.length - 1) * at)].data).toFile(`${out}/${name}-${phone ? 'phone' : 'laptop'}.jpg`);
    await page.screenshot({ path: `${out}/page-${phone ? 'phone' : 'laptop'}.png` });
    // From there on it is the visitor's, like any page.
    if (phone) await swipe(page, 300, 300); else await notches(page, 3);
    await wait(800);
    assert.ok((await page.evaluate(() => scrollY)) > 150, 'and it scrolls');
  }];

  CHECKS[`${device}: whatever the hand does meanwhile, it goes on by itself, and there is the page, at its top`] = [size, async (page) => {
    await noted(page);
    await enter(page);
    await lastCard(page);
    // Pushed on, and back, and pressed, all the while.
    await on(page);
    const until = Date.now() + 1500;
    for (let n = 0; Date.now() < until; n++) {
      if (phone) await swipe(page, n % 2 ? 160 : -160, 120);
      else {
        for (let i = 0; i < 6; i++) { page.mouse.wheel({ deltaY: n % 2 ? 90 : -90 }).catch(() => {}); await wait(14); }
        page.keyboard.press(['ArrowUp', 'PageDown', 'ArrowDown', 'PageUp', 'Space', 'Home'][n % 6]).catch(() => {});
        await wait(40);
      }
    }
    await isThePage(page, 'end');
    await inItsTime(page, false, 'with a hand on it');
    await theVerySame(page, 'with a hand on it');
    // Flung, as hard as one likes: what is left of that doesn't move the page either.
    await page.evaluate(() => scrollTo(0, 0));
    await enter(page);
    await lastCard(page);
    if (phone) await swipe(page, 460, 90);
    else for (let v = 140; v > 0.6; v *= 0.975) { page.mouse.wheel({ deltaY: v }).catch(() => {}); await wait(11); }
    await isThePage(page, 'end');
    // And back, with a hand on it.
    await up(page);
    for (let n = 0, until = Date.now() + 1000; Date.now() < until; n++) { if (phone) await swipe(page, n % 2 ? 160 : -160, 120); else for (let i = 0; i < 8; i++) { page.mouse.wheel({ deltaY: n % 2 ? -90 : 90 }).catch(() => {}); await wait(14); } }
    await comesHome(page);
    await wait(500);
    await isOnTheLastCard(page, 'back, with a hand on it');
  }];

  CHECKS[`${device}: what is left of the scroll that gets to the last card ends there; the next one goes over, however little it is; and so does a hand that goes on`] = [size, async (page) => {
    await enter(page);
    // (A phone's browser does the scrolling itself, and may come to rest a hair before it. As good as there is there.)
    const isLeft = async (why) => { const s = await now(page); assert.ok(s.at === '/journey' && s.is === 'here' && s.k === 0 && s.c > 5.93, `${why}: ${JSON.stringify(s)}`); };
    await page.evaluate(() => window.__acm.teams.at(5.3));
    await wait(900);
    if (phone) await swipe(page, 460, 110); else await fling(page, 130);
    await wait(2400);
    await isLeft('flung there');
    await wait(1500);
    await isLeft('and there it stays');
    await on(page);
    await isThePage(page, 'end');
    // A hand that doesn't stop there doesn't have to: it goes on over.
    await enter(page);
    await page.evaluate(() => window.__acm.teams.at(5.5));
    await wait(900);
    if (phone) { const f = await fingerAt(page, 700); await f.drag(640, 1500); await wait(200); await f.lift(); } else await turned(page, 1900, 11);
    await arrives(page);
  }];

  CHECKS[`${device}: up past the page's top it is the same, the other way; and down, and up again, as often as one likes`] = [size, async (page) => {
    await noted(page);
    await enter(page);
    await lastCard(page);
    await over(page);
    const long = await page.evaluate(() => { window.__page = 1; return history.length; });
    let has = null;
    for (let n = 0; n < 3; n++) {
      // What is left of the scroll that gets to its top ends there.
      await page.evaluate(() => scrollTo(0, 500));
      await wait(500);
      if (phone) await swipe(page, -420, 160); else await fling(page, -120);
      await wait(700);
      assert.deepEqual(await page.evaluate(() => [location.pathname, scrollY, 'leaving' in document.documentElement.dataset]), ['/archive', 0, false], 'up to its top, and no further');
      const { seen, frames } = await filmed(page, async () => { await up(page); await comesHome(page); await wait(250); });
      if (process.env.FRAMES) for (const [i, f] of frames.entries()) await sharp(f.data).toFile(`${out}/f-${n}-${String(i).padStart(3, '0')}-${Math.round(seen[i].t * 1000)}.jpg`);
      await isOnTheLastCard(page, `home, the ${n + 1}. time`);
      const at = await inItsTime(page, true, 'back');
      await theVerySame(page, 'from the page to the journey');
      neverNothing(seen, at, 'back');
      nothingFlashes(seen, 'back');
      smoothly(seen, 9, 'back');
      if (!n) await sharp(frames[Math.round(frames.length * 0.84)].data).toFile(`${out}/home-${phone ? 'phone' : 'laptop'}.jpg`);
      // (What of the world has come into sight by then is kept from there on, each thing once: that is not gathering.)
      const m = await page.evaluate(() => ({ hash: location.hash, memory: window.__acm.memory(), seen: (() => { const all = new Set(); window.__acm.scene.traverse((o) => { if (o.geometry?._listeners?.dispose?.length) all.add(o.geometry); }); return all.size; })(), dom: document.getElementsByTagName('*').length, long: history.length }));
      assert.equal(m.hash, '', 'its address is its own again');
      assert.equal(m.long, long, 'the way there and back is no longer for it');
      if (has) assert.ok(m.memory.geometries - m.seen <= has.memory.geometries - has.seen && m.memory.textures <= has.memory.textures && m.memory.programs <= has.memory.programs && m.dom <= has.dom + 10, `nothing gathers: ${JSON.stringify([has, m])}`);
      has = m;
      await over(page, { saver: true });
      await inItsTime(page, false, 'and over again');
      await theVerySame(page, 'and over again');
      assert.deepEqual(await page.evaluate(() => [window.__page, history.length]), [1, long], 'the page the browser had kept');
    }
    // By the browser's own Back and Forward it is as good.
    await page.evaluate(() => scrollTo(0, 1500));
    await wait(300);
    await page.goBack();
    await comesHome(page);
    await isOnTheLastCard(page, 'Back');
    await over(page, { saver: true });
    await home(page);
    await page.goForward();
    await isThePage(page, 'end', { saver: true });
  }];

  CHECKS[`${device}: the covered signature fits every viewport without tiles, portrait or extra artwork`] = [size, async (page) => {
    await enter(page);
    await lastCard(page);
    await stopped(page);
    const checked = [];
    for (const [width, height] of phone ? [[402, 740], [360, 640], [430, 860], [740, 360], [820, 1180]] : [[1440, 900], [1496, 939], [1728, 1084], [2560, 1300], [1100, 700]]) {
      await page.setViewport({ ...size, width, height, deviceScaleFactor: 1 });
      await wait(120);
      const m = await stands(page);
      assert.deepEqual(m, { window: [width, height], host: [0, 0, width, height], surfaces: [[0, 0, width, height]], children: 1, images: 0, credits: 0, background: 'rgb(8, 8, 8)', overflow: false });
      const credit = await page.evaluate(() => {
        const root = document.querySelector('.mosaic'), sign = root.querySelector('.sign').getBoundingClientRect(), role = root.querySelector('.sign-role').getBoundingClientRect();
        const gap = role.top - sign.bottom;
        return [...root.querySelectorAll('.sign svg, .sign-role')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }) && gap >= 5.9 && gap <= 10.1 && Math.abs((sign.left + sign.right - role.left - role.right) / 2) < 1;
      });
      assert.ok(credit, `${width}x${height}: the smaller writing and role fit without overlap`);
      if (width === size.width) await page.screenshot({ path: `${out}/curtain-${phone ? 'phone' : 'laptop'}.png` });
      checked.push(`${width}x${height}`);
    }
    return checked.join(', ');
  }];
}

CHECKS['the restored world dissolves into the original handwritten strokes without tiles, portrait or a second canvas'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__acm.fx.dust > 0.4 && window.__acm.fx.dust < 0.65);
  const r = await page.evaluate(() => {
    const m = document.querySelector('.mosaic');
    return { world: m.hasAttribute('data-world'), halves: m.querySelectorAll('.sign svg').length, strokes: m.querySelectorAll('.sign path').length, canvas: document.querySelectorAll('canvas').length, images: m.querySelectorAll('img').length, tiles: m.querySelectorAll('.print,[data-says]').length, amount: window.__acm.fx.dust, transform: getComputedStyle(m.querySelector('.passage-surface')).transform, background: getComputedStyle(m.querySelector('.passage-surface')).backgroundColor, written: +getComputedStyle(m.querySelector('.sign')).getPropertyValue('--written') };
  });
  assert.ok(r.world && r.halves === 2 && r.strokes > 20 && r.canvas === 1 && r.images === 0 && r.tiles === 0, JSON.stringify(r));
  assert.ok(r.amount > 0.4 && r.amount < 0.7 && r.written > 0 && r.written < 1, JSON.stringify(r));
  assert.equal(r.transform, 'none');
  assert.equal(r.background, 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: `${out}/restored-midpoint.png` });
  await isThePage(page, 'end');
}];

CHECKS['a page opened by itself: nothing of the journey before it is asked for; far enough up past its top, and there is the journey, opened at its end'] = [DESK, async (page) => {
  await noted(page);
  await page.goto(`${base}/archive`, { waitUntil: 'load' });
  await wait(1200);
  const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.decodedBodySize > 300000 || /\/journey/.test(r.name)).map((r) => r.name));
  assert.deepEqual(await loaded(), [], 'a light page');
  // (What it does as it is opened is noted from inside.)
  await page.evaluateOnNewDocument(() => {
    if (location.pathname !== '/journey') return;
    addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => {
      const seen = (q) => { const e = document.querySelector(q), s = e && getComputedStyle(e); return !!s && s.visibility === 'visible' && +s.opacity > 0.5 && s.display !== 'none'; };
      const m = document.querySelector('.mosaic'), all = [...m.querySelectorAll('.passage-surface')];
      window.__first = { mosaic: m.dataset.is, seen: seen('.mosaic'), whole: all.length === 1 && !m.querySelector('img,.print,[data-says]'), dark: seen('.fx-dusk'), enter: seen('.loader-enter'), mark: seen('.threshold-mark'), hash: location.hash };
    }));
  });
  // A little, and a little more, is not enough: it goes with the hand, says where that leads, and goes back up when it is let alone.
  for (const by of [-60, -200]) {
    await turned(page, by);
    await wait(300);
    const down = await downBy(page);
    assert.ok(Math.abs(down + by) < 12, `down with it: ${by}, ${down}`);
    assert.match(await page.$eval('.two-ways-says', (e) => `${+e.style.opacity > (e.style.opacity ? 0.05 : 1) ? 'seen' : ''} ${e.textContent}`), /^seen Keep scrolling up for the 3D journey/);
    if (by === -200) await page.screenshot({ path: `${out}/pulled-laptop.png` });
    await wait(1700);
    assert.deepEqual(await page.evaluate(() => [location.pathname, getComputedStyle(document.querySelector('main')).transform, 'pulled' in document.documentElement.dataset]), ['/archive', 'none', false], 'and back up');
  }
  await page.keyboard.press('PageUp');
  await wait(420);
  assert.ok(Math.abs((await downBy(page)) - 0.34 * DESK.height) < 16, `by a key that is worth a screen, once: ${await downBy(page)}`);
  await wait(1700);
  assert.deepEqual(await page.evaluate(() => [location.pathname, getComputedStyle(document.querySelector('main')).transform]), ['/archive', 'none'], 'and back up');
  assert.deepEqual(await loaded(), [], 'still a light page');
  // As much as it takes.
  await turned(page, -700, 14);
  await page.waitForFunction(() => location.pathname === '/journey' && window.__first, { timeout: 8000 });
  assert.deepEqual(await page.evaluate(() => window.__first), { mosaic: 'waits', seen: true, whole: true, dark: true, enter: false, mark: false, hash: '#end' });
  await page.waitForFunction(() => !['home', 'still'].some((m) => m in document.documentElement.dataset) && !document.querySelector('.mosaic').dataset.is && document.documentElement.dataset.teams === 'inside', { timeout: 40000 });
  await wait(700);
  await theVerySame(page, 'to a journey opened anew');
  assert.deepEqual(await page.evaluate(() => [location.hash, document.activeElement?.className, document.querySelectorAll('.loader').length && getComputedStyle(document.querySelector('.loader')).visibility]).then(([h, f, l]) => [h, f, l === 0 || l === 'hidden']), ['', 'stage', true]);
  await page.screenshot({ path: `${out}/opened-at-its-end.png` });
  // It is the journey, like any: up the Crew, and down again to the page.
  await fling(page, -40);
  await page.waitForFunction(() => document.querySelector('.teams-nav [data-current="true"] .num')?.textContent.trim() !== '7', { timeout: 6000 });
  // (Not while it is on its way over: that hand would have the page.)
  for (let n = 0; n < 6 && (await page.evaluate(() => location.pathname === '/journey' && !('still' in document.documentElement.dataset))); n++) { await wait(1300); if (await page.evaluate(() => !('still' in document.documentElement.dataset))) await fling(page, 48); await wait(300); }
  await isThePage(page, 'end');
  // Asked for anew, it begins at its beginning.
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await enter(page, '');
  assert.ok(!(await now(page)).inside);
}];

CHECKS['at the page’s top: what goes over, and what doesn’t'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  await over(page);
  await page.evaluate(() => { window.__down = 0; const f = () => { window.__down = Math.max(window.__down, new DOMMatrix(getComputedStyle(document.querySelector('main')).transform).f); requestAnimationFrame(f); }; f(); });
  const isHere = async (why, most = 0.5) => { const [at, leaving, down] = await page.evaluate(() => { const d = window.__down; window.__down = 0; return [location.pathname, 'leaving' in document.documentElement.dataset, d]; }); assert.ok(at === '/archive' && !leaving && down <= most, `${why}: ${JSON.stringify([at, leaving, down])}`); };
  // A row of notches that brings it to its top, and goes on for a while.
  await page.evaluate(() => scrollTo(0, 340));
  await wait(500);
  await notches(page, 10, -100, 130);
  await wait(500);
  await isHere('the last of a row of notches');
  // Across, and closer; and with something open over it.
  await page.mouse.wheel({ deltaX: -400, deltaY: -20 });
  await page.keyboard.down('Control');
  await page.mouse.wheel({ deltaY: -60 });
  await page.keyboard.up('Control');
  await wait(400);
  await isHere('across, and a pinch');
  // A little, and let go of.
  await turned(page, -40);
  await wait(1900);
  await isHere('a little', 45);
  // On down the page, from its top, there is nothing in the way.
  await notches(page, 2);
  await wait(700);
  assert.ok((await page.evaluate(() => scrollY)) > 180, 'and down it goes at once');
  await page.evaluate(() => scrollTo(0, 0));
  await wait(500);
  // One notch, meant for it.
  await notches(page, 1, -100);
  await comesHome(page);
  await wait(300);
  await isOnTheLastCard(page, 'one notch');
}];

CHECKS['a finger at the top of a page opened by itself: with it, held, and back; across, and with the menu open, nothing; and far enough, or flicked, over'] = [PHONE, async (page) => {
  await page.goto(`${base}/archive`, { waitUntil: 'load' });
  await wait(900);
  const isWhole = async (why) => { await wait(1000); assert.deepEqual(await page.evaluate(() => [location.pathname, getComputedStyle(document.querySelector('main')).transform]), ['/archive', 'none'], why); };
  let f = await fingerAt(page, 200);
  await f.drag(-124); await wait(200);
  assert.ok(Math.abs((await downBy(page)) - 120) < 6, `with it: ${await downBy(page)}`);
  assert.match(await page.$eval('.two-ways-says', (e) => e.textContent), /Keep pulling for the 3D journey/);
  await page.screenshot({ path: `${out}/pulled-phone.png` });
  await wait(1200);
  assert.ok(Math.abs((await downBy(page)) - 120) < 6, 'held');
  await f.drag(80); await wait(200);
  assert.ok(Math.abs((await downBy(page)) - 40) < 6, `back with it: ${await downBy(page)}`);
  await f.drag(110); await wait(200);
  assert.ok(await page.evaluate(() => scrollY > 50 && scrollY < 90), 'on past its place: the page itself');
  await f.lift();
  await page.evaluate(() => scrollTo(0, 0));
  await wait(500);
  f = await fingerAt(page, 200); await f.drag(-90); await wait(200); await f.lift();
  await isWhole('a little, let go of standing still');
  const across = async (dx, dy) => { const send = (type, points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y, id: 1 })) }); await send('touchStart', [[120, 200]]); for (let i = 1; i <= 14; i++) { await send('touchMove', [[120 + (dx * i) / 14, 200 + (dy * i) / 14]]); await wait(14); } const d = await downBy(page); await send('touchEnd', []); return d; };
  assert.equal(await across(150, 40), 0, 'across');
  await page.tap('.site-menu');
  await wait(500);
  assert.equal(await across(0, 160), 0, 'the menu is open');
  await page.keyboard.press('Escape');
  await isWhole('the menu');
  // It doesn't wait for the finger to be lifted.
  f = await fingerAt(page, 160); await f.drag(-260, 500);
  await page.waitForFunction(() => location.pathname === '/journey', { timeout: 6000 });
  await f.lift();
}];

CHECKS['a busy laptop: however late the page gets round to it, it goes over, and back'] = [DESK, async (page) => {
  await enter(page);
  // (Everything stands still for a quarter of a second, here and there; and at six pictures a second.)
  const slow = (ms, long) => page.evaluate((ms, long) => { const end = performance.now() + long, f = () => { const t = performance.now(); while (performance.now() - t < ms); if (performance.now() < end) requestAnimationFrame(f); }; requestAnimationFrame(f); }, ms, long).catch(() => undefined);
  for (const [ms, long] of [[250, 200], [160, 2500]]) {
    await lastCard(page);
    void slow(ms, long);
    await on(page);
    await isThePage(page, 'end', { most: 9000, saver: true });
    void slow(ms, 300);
    await home(page);
    await isOnTheLastCard(page, `back, ${ms} ms at a time`);
  }
}];

CHECKS['taken back while the world is still going: by Escape, by Shift and Space, and as Explore is opened; and off it goes again'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  // (Pressed from inside, as soon as it is so far: there is less than a second for it.)
  const pressed = (key) => page.evaluate((key) => new Promise((done) => {
    const off = window.__acm.progress.subscribe(() => {
      const { is, k } = window.__acm.passage;
      if (is !== 'out' || k < 0.4) return;
      off();
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...key }));
      done(k);
    });
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: ' ', code: 'Space' }));
  }), key);
  for (const [how, key] of Object.entries({ Escape: { key: 'Escape', code: 'Escape' }, 'Shift and Space': { key: ' ', code: 'Space', shiftKey: true } })) {
    await wait(400);
    await pressed(key);
    await comesHome(page, 5000);
    await wait(500);
    await isOnTheLastCard(page, how);
  }
  // Explore opened over it, and closed: it is where it was.
  await pressed({ key: 'm', code: 'KeyM' });
  await page.waitForSelector('.index');
  await wait(1200);
  await page.keyboard.press('m');
  await wait(900);
  await isOnTheLastCard(page, 'Explore');
  await over(page);
}];

CHECKS['Space, N, the arrow and the links; and not before the last card has been reached'] = [DESK, async (page) => {
  await enter(page);
  // Pressed again while the last card is still on its way: that is not a wish to leave it.
  await card(page, 5);
  await page.keyboard.press('Space');
  await wait(400);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => Math.abs(window.__acm.teams.snapshot().c - 6) < 0.01, { timeout: 6000 });
  await wait(500);
  await isOnTheLastCard(page, 'Space twice from the card before it');
  // Over, and back, a press each.
  const keys = { Space: async () => { await page.keyboard.down('Shift'); await page.keyboard.press('Space'); await page.keyboard.up('Shift'); }, ArrowDown: () => page.keyboard.press('ArrowUp'), PageDown: () => page.keyboard.press('PageUp') };
  for (const [key, back] of Object.entries(keys)) {
    await page.keyboard.press(key);
    await isThePage(page, 'end', { saver: true });
    await back();
    await comesHome(page);
    await wait(500);
    await isOnTheLastCard(page, `${key}, and back`);
  }
  await card(page, 5);
  await page.keyboard.press('n');
  await wait(700);
  await isOnTheLastCard(page, 'N, to the last still');
  await page.keyboard.press('n');
  await isThePage(page, 'end', { saver: true });
  // The bar's own link: from the last card, the same way over.
  await enter(page);
  await lastCard(page);
  await page.click('.ctl-page');
  await page.waitForFunction(() => window.__acm?.fx.wall > 0.3, { timeout: 4000 });
  await isThePage(page, 'end');
  // …and with somebody's domain open, which stays as it is: the dark alone; and Back, there it still is.
  await enter(page);
  await card(page, 3);
  await page.evaluate(() => { window.__kept = 1; window.__acm.teams.select(3); });
  await page.waitForSelector('.domain-detail[data-open="true"] .hand-card', { timeout: 9000 });
  await wait(900);
  await page.click('.ctl-page');
  await isThePage(page, 'journey');
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && !('still' in document.documentElement.dataset), { timeout: 6000 });
  await wait(500);
  assert.deepEqual(await page.evaluate(() => [window.__kept, window.__acm.teams.snapshot().state, !!document.querySelector('.domain-detail[data-open="true"] .hand-card'), window.__acm.fx.dusk]), [1, 'domainDetail', true, 0], 'a domain, open as it was left');
  // From the middle of the film, the dark alone, and the page says nothing of an end.
  await enter(page);
  await page.evaluate(() => window.__acm.intro.at(95));
  await wait(700);
  assert.equal(await page.evaluate(() => { const e = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }); const a = document.querySelector('.ctl-page'); a.addEventListener('click', (x) => { window.__kept = x.defaultPrevented; x.preventDefault(); }, { once: true }); a.dispatchEvent(e); return window.__kept; }), false, 'one that asks for a new tab is the browser’s');
  await page.evaluate(() => { window.__most = 0; window.__acm.progress.subscribe(() => (window.__most = Math.max(window.__most, window.__acm.fx.wall, document.querySelector('.mosaic').dataset.is ? 1 : 0))); addEventListener('pagehide', () => sessionStorage.setItem('most', String(window.__most))); });
  await page.click('.ctl-page');
  assert.equal((await isThePage(page, 'journey')).says, null);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('most')), '0', 'nothing but the dark');
}];

CHECKS['home again, it is the visitor’s at once: a hand that goes on has it, and it can be sent anywhere'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  await over(page);
  await up(page);
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'back', { timeout: 6000 });
  // (How long after the world is there again it moves under a hand that has been scrolling on up all the while.)
  const soon = page.evaluate(() => new Promise((done) => {
    const { progress, passage } = window.__acm, from = progress.target;
    let here = 0;
    const off = progress.subscribe(() => {
      if (passage.is !== 'here') return;
      here ||= performance.now();
      if (progress.target > from - 0.0008) return;
      off();
      done(performance.now() - here);
    });
    setTimeout(() => done(-1), 5000);
  }));
  await turned(page, -3600, 20);
  const after = await soon;
  assert.ok(after >= 0 && after < 600, `under the hand after ${Math.round(after)} ms`);
  await wait(700);
  assert.ok((await now(page)).c < 5.6, `and it goes on with it: ${JSON.stringify(await now(page))}`);
  // Sent somewhere else at the very moment it is there: there it is, and there it stays.
  await lastCard(page);
  await over(page, { saver: true });
  await up(page);
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'back', { timeout: 6000 });
  await page.evaluate(() => new Promise((done) => { const off = window.__acm.progress.subscribe(() => { if (window.__acm.passage.is !== 'here') return; off(); window.__acm.teams.domain(2); done(); }); }));
  await wait(1500);
  const s = await now(page);
  assert.ok(Math.abs(s.c - 2) < 0.03 && !s.held && s.end > 5000, `sent to the third of them: ${JSON.stringify(s)}`);
  await turned(page, 400, 20);
  await wait(500);
  assert.ok((await now(page)).c > 2.1, 'and it scrolls from there');
}];

CHECKS['left on the way, and gone up into from the page: at its end, all the same'] = [DESK, async (page) => {
  await enter(page);
  await page.evaluate(() => { window.__kept = 1; window.__acm.intro.at(95); });
  await wait(700);
  await page.click('.ctl-page');
  await isThePage(page, 'journey');
  await home(page);
  assert.equal(await page.evaluate(() => window.__kept), 1, 'the journey the browser had kept');
  await isOnTheLastCard(page, 'at its end');
  // From there like from anywhere: to the rooms, from Explore; and out of them by the bar's link, the dark alone; and Back, where it was.
  await page.keyboard.press('m');
  await page.waitForSelector('.index-chapters');
  await page.click('.index-chapters li:nth-child(6) button');
  await page.waitForFunction(() => !window.__acm.teams.snapshot().inside && window.__acm.store.getState().chapter === 'events' && window.__acm.fx.fade < 0.01, { timeout: 9000 });
  await wait(700);
  await page.click('.ctl-page');
  await isThePage(page, 'journey');
}];

CHECKS['all of it travelled: it is remembered, and the page says so, and how to go back'] = [DESK, async (page) => {
  await enter(page);
  const first = (await now(page)).beat;
  // Nothing before the first frame, however it is asked for; and the first notch on moves it at once.
  await notches(page, 14, -160);
  await wait(500);
  let s = await now(page);
  assert.ok(!s.inside && Math.abs(s.beat - first) < 0.05, `up from the start: ${JSON.stringify(s)}`);
  await page.keyboard.press('p');
  await wait(900);
  s = await now(page);
  assert.ok(!s.inside && Math.abs(s.beat - first) < 0.05, 'P neither');
  await notches(page, 2);
  await wait(700);
  assert.ok((await now(page)).beat > first + 0.3, 'nothing to be made up first');
  await whole(page);
  assert.equal(await page.evaluate(() => localStorage.getItem('acm-ceg-journey')), 'done');
  // (It waits there for as long as one likes.)
  await wait(4000);
  await isOnTheLastCard(page, 'and stays');
  await on(page);
  assert.match((await isThePage(page, 'end')).says, /That was the journey\..*To go back, scroll up\..*Replay the 3D journey/);
  await page.goto(`${base}/archive?again`, { waitUntil: 'load' });
  assert.match(await page.$eval('.page-replay', (e) => e.innerText), /Welcome back\.[\s\S]*Replay the 3D journey/);
  // The way back to its beginning.
  await page.click('.page-replay a');
  await page.waitForFunction(() => location.pathname === '/journey', { timeout: 8000 });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  assert.equal(await page.evaluate(() => 'home' in document.documentElement.dataset), false, 'the loader, and its Enter');
}];

CHECKS['Back from the page, where the browser keeps nothing: the journey opened at its end, and by itself at its last card'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  await over(page);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => location.pathname === '/journey' && !!window.__acm, { timeout: 8000 });
  assert.equal(await page.evaluate(() => 'home' in document.documentElement.dataset && getComputedStyle(document.querySelector('.mosaic')).visibility), 'visible', 'the mosaic, while it is built');
  await comesHome(page, 40000);
  await wait(500);
  await isOnTheLastCard(page, 'back');
  assert.equal(await page.evaluate(() => location.hash), '', 'its end is out of its address');
  // Up out of the page it is the same.
  await over(page, { saver: true });
  await up(page);
  await page.waitForFunction(() => location.pathname === '/journey' && !!window.__acm, { timeout: 8000 });
  await comesHome(page, 40000);
  await wait(500);
  await isOnTheLastCard(page, 'up');
}, { keeps: false }];

CHECKS['Back from the page, where the browser has kept the journey as it was: where it was left'] = [DESK, async (page) => {
  await enter(page);
  // From the middle of the film, and from its end.
  for (const [leave, where] of [[() => page.click('.ctl-page'), 'journey'], [() => on(page), 'end']]) {
    if (where === 'end') await lastCard(page); else await page.evaluate(() => window.__acm.intro.at(95));
    await wait(900);
    // (An iPhone's browser brings a page it has kept back scrolled to its top.)
    const was = await page.evaluate(() => { window.__kept = 1; addEventListener('pagehide', () => scrollTo(0, 0), { once: true }); return window.__acm.progress.target; });
    await leave();
    await isThePage(page, where);
    await page.goBack();
    await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.passage.is === 'here' && !('still' in document.documentElement.dataset), { timeout: 6000 });
    assert.equal(await page.evaluate(() => window.__kept), 1, 'it was kept');
    await wait(900);
    if (where === 'end') await isOnTheLastCard(page, 'at its last card');
    else assert.ok(await page.evaluate(() => Math.abs(window.__acm.intro.snapshot().t - 95) < 0.3 && window.__acm.fx.dusk === 0), `${where}: ${JSON.stringify(await now(page))}`);
    assert.ok(Math.abs((await page.evaluate(() => window.__acm.progress.target)) - was) < 0.002);
    assert.deepEqual(await page.evaluate(() => [location.hash, document.documentElement.hasAttribute('data-gone')]), ['', false]);
    // And the scroll is the visitor's again.
    const before = (await now(page)).target;
    await notches(page, 3, -120);
    await wait(700);
    assert.ok((await now(page)).target < before - 1e-4, 'and it scrolls');
  }
}];

CHECKS['a browser that doesn’t tell where it has been: the journey it came from, by going back; or else opened anew'] = [DESK, async (page) => {
  await page.evaluateOnNewDocument(() => Object.defineProperty(window, 'navigation', { value: undefined }));
  await enter(page);
  await lastCard(page);
  await page.evaluate(() => (window.__kept = 1));
  await over(page);
  await home(page);
  assert.equal(await page.evaluate(() => window.__kept), 1, 'gone back to');
  await over(page, { saver: true });
  // Somewhere else on the way: the one before this is not the journey.
  await page.click('.site-tabs a[href="/team"]');
  await page.waitForFunction(() => location.pathname === '/team', { timeout: 6000 });
  await page.click('.site-mark');
  await page.waitForFunction(() => location.pathname === '/archive' && document.querySelector('.two-ways'), { timeout: 6000 });
  await wait(1400);
  await up(page);
  await page.waitForFunction(() => location.pathname === '/journey' && !!window.__acm === false, { timeout: 8000 });
}];

CHECKS['opened in place at the front door: the same end; up again, and Back, is the journey; and Back again, the door'] = [DESK, async (page) => {
  // (An address with ?debug in it is passed on to /journey: here the journey is told it has one.)
  await page.evaluateOnNewDocument(() => { const { has } = URLSearchParams.prototype; URLSearchParams.prototype.has = function (k) { return k === 'debug' || has.call(this, k); }; });
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('.offer')?.dataset.state === 'film' && !!document.querySelector('.offer-skip'), { timeout: 8000 });
  await page.click('.offer-skip');
  await page.waitForSelector('.offer[data-world="ready"][data-state="choice"]', { timeout: 60000 });
  await wait(900);
  await page.click('.offer-way[data-pill="red"] .offer-pill');
  await page.waitForFunction(() => location.pathname === '/journey' && window.__acm?.store.getState().phase === 'cinematic', { timeout: 15000 });
  await wait(2600);
  // (With its score: this is the one that is entered by the pill. It isn't listened to here.)
  await page.evaluate(() => window.__acm.store.getState().set({ musicOn: false }));
  await lastCard(page);
  for (const back of [() => up(page), () => page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {})]) {
    await over(page, { saver: true });
    await back();
    await page.waitForFunction(() => location.pathname === '/journey' && !!window.__acm, { timeout: 30000 });
    await comesHome(page, 40000);
    await wait(700);
    await isOnTheLastCard(page, 'home');
    assert.equal(await page.evaluate(() => location.pathname + location.hash), '/journey', 'the address is the journey’s again');
  }
  await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForFunction(() => location.pathname === '/' && document.querySelector('.offer')?.dataset.state === 'choice', { timeout: 15000 });
}];

CHECKS['stills, where motion is not wanted: the mosaic comes, and goes, softly and all at once, and nothing in it turns; both ways'] = [PHONE, async (page) => {
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await noted(page);
  // (Whatever in it moves by itself, by name.)
  await page.evaluateOnNewDocument(() => {
    const look = () => {
      const m = document.querySelector('.mosaic'), names = m?.dataset.is ? m.getAnimations({ subtree: true }).map((a) => a.animationName) : [];
      if (names.length) localStorage.setItem('moves', JSON.stringify([...new Set([...JSON.parse(localStorage.getItem('moves') ?? '[]'), ...names])]));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await enter(page);
  await whole(page);
  await page.waitForFunction(() => document.querySelector('.mosaic').dataset.for !== undefined, { timeout: 9000 });
  await page.evaluate(() => (window.__kept = 1));
  await wait(900);
  const softly = async (back, why) => {
    const log = await page.evaluate(() => JSON.parse(sessionStorage.getItem('log'))), [here, there] = back ? ['page', 'journey'] : ['journey', 'page'], at = (d, w) => log.find((l) => l[1] === d && l[2] === w)?.[0], said = `${why}: ${JSON.stringify(log.map(([t, d, w]) => `${t - log[0][0]} ${d} ${w}`))}`;
    assert.ok(at(here, 'stands') - at(here, 'closes') > 120 && at(here, 'stands') - at(here, 'closes') < 400 && at(there, 'opens') >= at(here, 'stands'), said);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('moves'))), ['dissolve-in'], `${why}: nothing in it turns`);
  };
  await over(page);
  await softly(false, 'stills, over');
  await theVerySame(page, 'stills, over');
  // Back up: the page doesn't move under the finger, it goes over.
  await page.evaluate(() => { window.__down = 0; const f = () => { window.__down = Math.max(window.__down, new DOMMatrix(getComputedStyle(document.querySelector('main')).transform).f); requestAnimationFrame(f); }; f(); addEventListener('pagehide', () => localStorage.setItem('down', window.__down)); });
  await home(page);
  await softly(true, 'stills, back');
  await wait(600);
  await isOnTheLastCard(page, 'stills, back');
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('down'), window.__kept]), ['0', 1]);
}];

CHECKS['nothing can be kept, and no page comes: it goes all the same, and the journey comes back'] = [DESK, async (page) => {
  // The site, through a door that can be shut on the pages: they are asked for, and nothing answers.
  let shut = true, asked = 0;
  const waiting = [];
  const door = http.createServer((req, res) => {
    const on = () => req.pipe(http.request(base + req.url, { method: req.method, headers: { ...req.headers, host: new URL(base).host } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on('error', () => res.destroy()));
    if (!shut || !req.url.startsWith('/archive')) return on();
    asked++;
    waiting.push(res);
  });
  await new Promise((done) => door.listen(0, done));
  try {
    await page.evaluateOnNewDocument(() => { for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); });
    await page.goto(`http://localhost:${door.address().port}/journey?debug`, { waitUntil: 'domcontentloaded' });
    await enter(page, '');
    await card(page, 6);
    await wait(900);
    // (What it does is noted from inside: while a page is on its way, the browser answers questions about this one late or not at all.)
    await page.evaluate(() => {
      const seen = (window.__seen = { word: 0, back: 0 }), from = performance.now();
      window.__acm.progress.subscribe(() => {
        const { is } = window.__acm.passage;
        if (is === 'gone') { seen.gone ??= performance.now() - from; seen.word = +getComputedStyle(document.querySelector('.fx-late')).opacity; seen.mosaic = document.querySelector('.mosaic').dataset.is; }
        if (seen.gone && is === 'here' && !seen.back) { seen.back = performance.now() - from - seen.gone; window.stop(); }
      });
    });
    await page.keyboard.press('Space');
    await wait(16000);
    const seen = await page.evaluate(() => window.__seen);
    assert.ok(asked >= 1 && seen.word > 0.9 && seen.mosaic === 'waits' && seen.back > 11000 && seen.back < 15500, `asked ${asked}; ${JSON.stringify(seen)}`);
    await comesHome(page);
    shut = false;
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /^\/archive\/?$/.test(location.pathname) && !!document.querySelector('.site-foot'), { timeout: 8000 });
    await wait(300);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('main')).opacity), '1', 'the page is simply there');
    // And up out of it, by the address alone.
    await wait(900);
    await fling(page, -62);
    await page.waitForFunction(() => location.pathname === '/journey', { timeout: 8000 });
  } finally {
    waiting.forEach((r) => r.destroy());
    door.closeAllConnections();
    door.close();
  }
}, { quiet: true }];

CHECKS['a page that comes in two pieces: what was on the screen stays there until there is as much of the next one; over, and back to a journey opened anew'] = [DESK, async (page) => {
  // The site, through a door that lets either of the two through as far as its first words, and the rest of it a while later. (And neither is kept.)
  const door = http.createServer((req, res) => {
    const asked = http.request(base + req.url, { method: req.method, headers: { ...req.headers, host: new URL(base).host, 'accept-encoding': 'identity' } }, async (r) => {
      if (!/^\/(archive|journey)/.test(req.url) || !/html/.test(r.headers['content-type'] ?? '')) { res.writeHead(r.statusCode, r.headers); return r.pipe(res); }
      const some = [];
      for await (const piece of r) some.push(piece);
      const all = Buffer.concat(some), at = all.indexOf('</script>', all.indexOf('<body')) + 9;
      delete r.headers['content-length'];
      res.writeHead(r.statusCode, { ...r.headers, 'cache-control': 'no-store' });
      res.write(all.subarray(0, at));
      await wait(350);
      res.end(all.subarray(at));
    }).on('error', () => res.destroy());
    req.pipe(asked);
  });
  await new Promise((done) => door.listen(0, done));
  try {
    await page.goto(`http://localhost:${door.address().port}/journey?debug`);
    await enter(page, '');
    await lastCard(page);
    await wait(700);
    const there = await filmed(page, async () => { await on(page); await arrives(page); await wait(250); });
    await isThePage(page, 'end', { saver: true });
    const back = await filmed(page, async () => {
      await up(page);
      await page.waitForFunction(() => location.pathname === '/journey' && document.querySelector('#archive'), { timeout: 8000 });
      await wait(700);
    });
    for (const [why, { seen }] of [['over', there], ['back', back]]) {
      assert.ok(seen.every((f) => f.most > 10), `${why}: never nothing to be seen: ${seen.map((f) => Math.round(f.most))}`);
      nothingFlashes(seen, why);
    }
    await page.waitForFunction(() => !('home' in document.documentElement.dataset) && document.documentElement.dataset.teams === 'inside' && !document.querySelector('.mosaic').dataset.is, { timeout: 30000 });
  } finally {
    door.closeAllConnections();
    door.close();
  }
}, { quiet: true }];

CHECKS['the pages round it: left for another and come back to, it is as it was; and by a link to it, at its top'] = [DESK, async (page) => {
  await enter(page);
  await lastCard(page);
  await over(page);
  await page.evaluate(() => scrollTo(0, 700));
  await wait(400);
  const title = () => page.evaluate(() => Math.round(document.querySelector('.chapter-title').getBoundingClientRect().top)), was = await title();
  const isPlain = async (why) => assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.querySelector('.mosaic')).visibility, ...['arriving', 'held', 'leaving', 'pulled'].filter((m) => m in document.documentElement.dataset)]), ['hidden'], why);
  await page.click('.site-tabs a[href="/events"]');
  await page.waitForFunction(() => location.pathname === '/events', { timeout: 6000 });
  await wait(600);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/archive' && document.querySelector('.two-ways'), { timeout: 6000 });
  await wait(900);
  assert.equal(await title(), was, 'back, and where it was');
  await isPlain('back');
  await page.click('.site-mark');
  await wait(1100);
  assert.equal(await page.evaluate(() => scrollY), 0, 'the mark, pressed at home: its top');
  await page.click('.site-tabs a[href="/team"]');
  await page.waitForFunction(() => location.pathname === '/team', { timeout: 6000 });
  await page.click('.site-mark');
  await page.waitForFunction(() => location.pathname === '/archive' && document.querySelector('.two-ways'), { timeout: 6000 });
  await wait(900);
  assert.equal(await page.evaluate(() => scrollY), 0, 'by a link');
  await isPlain('by a link');
  // Loaded again, it is the page, and nothing before it.
  await page.reload();
  await wait(300);
  await isPlain('loaded again');
}];

CHECKS['with the sound on: it goes with the picture, and comes back with it'] = [DESK, async (page) => {
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
  await page.evaluate(() => window.__acm.store.getState().set({ musicOn: true, phase: 'cinematic' }));
  await wait(700);
  await lastCard(page);
  await page.evaluate(() => { window.__quiet = 1; window.__acm.progress.subscribe(() => (window.__quiet = Math.min(window.__quiet, window.__acm.music.level))); });
  const level = () => page.evaluate(() => window.__acm.music.level);
  // Measure the settled Crew mix, not the tail of the opening-to-Crew interpolation.
  await wait(1200);
  // (A little back beside the Crew, whose cards are heard themselves: MusicDirector.)
  const usual = await level(), isUsual = async (why) => { const is = await level(); assert.ok(Math.abs(is - usual) < 0.02, `${why}: ${is}, and it was ${usual}`); };
  assert.ok(usual > 0.6, `at the last card: ${usual}`);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__acm.fx.wall > 0.55, { timeout: 6000 });
  await page.keyboard.press('Escape');
  await comesHome(page, 4000);
  await wait(200);
  assert.ok((await page.evaluate(() => window.__quiet)) < 0.7 * usual, `going: ${await page.evaluate(() => window.__quiet)}`);
  await isUsual('and back');
  // Gone over into the page and come home to, it plays again. (The browser had kept it.)
  await wait(400);
  await page.keyboard.press('Space');
  await isThePage(page, 'end');
  await home(page);
  await wait(900);
  await isUsual('home');
  assert.equal(await page.evaluate(() => window.__acm.music.running), true, 'and heard');
}, { quiet: true }];

// ─── three at a time, each in a browser of its own (behind another page a page draws nothing) ────────────────────

/** (`quiet`: what the console says isn't looked at. `keeps`: whether this browser keeps the page that is left, to come Back to.) */
const run = async (name, [size, act, { quiet = false, keeps = true } = {}]) => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', ...(keeps ? [] : ['--disable-features=BackForwardCache'])], protocolTimeout: 60000 });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewport(size);
  page.cdp = await line(page);
  sturdy(page);
  const from = Date.now();
  try {
    const says = await act(page);
    if (!quiet) assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}  (${says ? `${says}; ` : ''}${Math.round((Date.now() - from) / 1000)} s)`);
  } catch (e) {
    failures.push(name);
    await page.screenshot({ path: `${out}/failed-${failures.length}.png` }).catch(() => {});
    console.log(`FAIL  ${name}\n      ${String(e.stack ?? e).split('\n').slice(0, 9).join('\n      ')}`);
  } finally {
    await browser.close();
  }
};
const left = Object.entries(CHECKS).filter(([name]) => !only.length || only.some((w) => name.includes(w)));
await Promise.all(Array.from({ length: 3 }, async () => { while (left.length) await run(...left.shift()); }));
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
