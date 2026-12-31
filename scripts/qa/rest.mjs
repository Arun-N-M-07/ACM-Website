/**
 * Nothing is drawn that nobody can see. The 3D world stops while something covers all of it (Explore,
 * the text version, a dossier on a small screen, an event's record), draws again the moment it is
 * uncovered, from the same place, and is never left blank by a turn of the device in between. At the
 * front door nothing runs once the journey behind it is ready, and a hidden page costs nothing.
 *
 *   node scripts/qa/rest.mjs [http://localhost:3100]
 */
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const base = (process.argv[2] || 'http://localhost:3100').replace(/\/$/, '');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (ok, name, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

/** Counts what is drawn, and the frames asked for. */
const counters = () => {
  window.__draws = 0;
  window.__frames = 0;
  for (const P of [WebGL2RenderingContext.prototype]) {
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const own = P[k];
      P[k] = function (...a) {
        window.__draws++;
        return own.apply(this, a);
      };
    }
  }
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (f) => {
    window.__frames++;
    return raf.call(window, f);
  };
};
const over = async (page, key, ms = 800) => {
  const from = await page.evaluate((k) => window[k], key);
  await wait(ms);
  return (await page.evaluate((k) => window[k], key)) - from;
};

async function journey(name, viewport) {
  const page = await (await browser.createBrowserContext()).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument(counters);
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 90000 });
  await page.click('[aria-label="Enter silently"]');
  await wait(3500);
  const store = (patch) => page.evaluate((p) => window.__acm.store.getState().set(p), patch);
  const at = () => page.evaluate(() => window.__acm.progress.value);
  await page.evaluate(() => window.__acm.jump(window.__acm.events.hubRest));
  await wait(2500);
  check((await over(page, '__draws')) > 1000, `${name}: the Events wall is drawn`);
  const before = await at();
  for (const [what, open, shut] of [
    ['Explore', { menuOpen: true }, { menuOpen: false }],
    ['the text version', { textVersionOpen: true }, { textVersionOpen: false }],
  ]) {
    await store(open);
    await wait(1100);
    const under = await over(page, '__draws');
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    check(under === 0 && moving === 0, `${name}: under ${what} nothing is drawn, and nothing moves`, `${under} draws, ${moving} animations`);
    await store(shut);
    await wait(150);
    const again = await over(page, '__draws', 500);
    check(again > 500, `${name}: ${what} shut, the world is drawn again`, `${again} draws in half a second`);
  }
  check(Math.abs((await at()) - before) < 1e-4, `${name}: …from the same place`);

  // Turned while it is covered: drawn at the new size, then at rest again.
  await store({ menuOpen: true });
  await wait(1100);
  const from = await page.evaluate(() => window.__draws);
  await page.setViewport({ ...viewport, width: viewport.height, height: viewport.width });
  await wait(2200);
  const turned = (await page.evaluate(() => window.__draws)) - from;
  const after = await over(page, '__draws');
  check(turned > 100 && after === 0, `${name}: turned under Explore, it is drawn once more at its new size and rests`, `${turned}, then ${after}`);
  await page.setViewport(viewport);
  await wait(1200);
  await store({ menuOpen: false });
  await wait(900);

  // An event's record, over the whole screen: with the world taken away altogether, not one pixel changes.
  // (In the page itself, as it is under a finger, it covers it when its round top edge is off the top of the screen: its first screen, and that edge.)
  await page.evaluate(() => {
    const a = window.__acm, E = a.events;
    window.__up = () => Math.max(E.track.read.start, E.track.unfold.start + (E.record.screen + 1) / E.span);
    E.room(6);
    a.jump(E.track.read.start);
  });
  await wait(300);
  await page.evaluate(() => window.__acm.jump(window.__up() + 0.001));
  await wait(2300);
  const view = await page.evaluate(() => window.__acm.events.snapshot?.().view ?? null);
  const record = await over(page, '__draws');
  check(record === 0, `${name}: under an event's record nothing is drawn`, `${record} draws${view ? `, unfold ${view.unfold}` : ''}`);
  for (const part of [0.001, 0.5, 0.999]) {
    await page.evaluate((k) => {
      const a = window.__acm, from = window.__up();
      a.jump(from + (a.events.track.read.end - from) * k);
    }, part);
    await wait(1500);
    const shot = async (hidden) => {
      await page.evaluate((h) => {
        document.querySelector('.stage').style.visibility = h ? 'hidden' : '';
        document.documentElement.style.background = h ? '#f0f' : '';
        document.body.style.background = h ? '#f0f' : '';
      }, hidden);
      await wait(120);
      return sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    };
    const [a, b] = [await shot(false), await shot(true)];
    await shot(false);
    let n = 0;
    for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
    check(n < a.length / 3 / 2000, `${name}: the record covers all of the screen, ${Math.round(part * 100)}% of the way down`, `${n} pixels of the world`);
  }
  await page.keyboard.press('Escape');
  // (It travels back up the record first.)
  const out = await page.waitForFunction(() => window.__acm.events.snapshot().view.unfold < 1, { timeout: 12000 }).then(() => true, () => false);
  check(out && (await over(page, '__draws', 500)) > 300, `${name}: out of the record, the world is drawn again`);
  await wait(2000);

  // A dossier: the whole of a small screen, a panel beside the world on a wide one.
  await page.evaluate(() => {
    const a = window.__acm;
    a.jump(a.events.hubRest);
    a.store.getState().set({ dossier: 'prodigy' });
  });
  await wait(1900);
  const dossier = await over(page, '__draws');
  const fills = viewport.width <= 980;
  check(fills ? dossier === 0 : dossier > 500, `${name}: ${fills ? 'under a dossier nothing is drawn' : 'beside a dossier the world goes on'}`, `${dossier} draws`);
  await store({ dossier: null });
  await wait(300);
  check((await over(page, '__draws', 500)) > 300, `${name}: the dossier shut, the world is there`);
  check(!errors.length, `${name}: no errors`, errors.slice(0, 2).join(' | '));
  await page.close();
}

async function text(name, viewport) {
  // The text version asked for while the journey is still loading: it goes on loading behind it.
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport(viewport);
  await page.goto(`${base}/journey?debug#archive`, { waitUntil: 'domcontentloaded' });
  const ready = await page
    .waitForFunction(() => ['ready', 'cinematic'].includes(window.__acm?.store.getState().phase), { timeout: 90000 })
    .then(() => true, () => false);
  check(ready, `${name}: the journey finishes loading behind the text version`);
  await page.close();
}

async function door(name, viewport) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument(counters);
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await wait(700);
  await page.click('.offer-skip');
  await page.waitForSelector('.offer[data-world="ready"]', { timeout: 90000 });
  // (It is put to sleep a few seconds after the last of it has been prepared.)
  await wait(7000);
  const frames = await over(page, '__frames', 2000);
  const draws = await over(page, '__draws', 1000);
  check(draws === 0, `${name}: the journey, ready behind the front door, draws nothing`, `${draws} draws`);
  check(frames < 40, `${name}: nor does it ask for frames`, `${frames} in two seconds`);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  // (A strike already on its way ends by itself.)
  await wait(2600);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  check(running === 0, `${name}: hidden, nothing on it moves`, `${running} animations running`);
  await page.close();
}

const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LAPTOP = { width: 1440, height: 900 };
await Promise.all([
  journey('laptop', LAPTOP),
  journey('phone', PHONE).then(() => text('phone', PHONE)),
]);
await door('laptop', LAPTOP);
await door('phone', PHONE);

console.log(failed ? `\n${failed} failed` : '\nAll passed');
await browser.close();
process.exit(failed ? 1 : 0);
