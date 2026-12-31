/**
 * A phone that can't keep up: what it gives up, and where.
 *
 *   node scripts/qa/phone-pace.mjs [http://localhost:3000]
 *
 * The film's smog asks more of a phone than anything after it, and comes first. A phone made too slow there (every frame held
 * up, and the graphics chip said to be late) must give up something of the smog's own picture, but nothing of what follows:
 * the campus comes at the sharpness it would have had, with everything on. And made too slow everywhere, it is never drawn
 * more coarsely than one and a quarter pixels to one.
 */
import puppeteer from 'puppeteer-core';

const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const failures = [];
let passed = 0;
const check = (ok, what, got) => {
  if (ok) passed++;
  else failures.push(`${what}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'],
});
try {
  const W = 402;
  const page = await browser.newPage();
  page.on('pageerror', (e) => failures.push(`page error: ${e.message}`));
  await page.setViewport({ width: W, height: 740, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
  await page.click('[aria-label="Enter silently"]');
  await wait(1200);

  const now = () =>
    page.evaluate((w) => {
      const c = document.querySelector('.experience-canvas canvas');
      const s = window.__acm.store.getState();
      return { sharp: c.width / w, given: s.degrade, quality: s.quality };
    }, W);
  const go = async (at) => {
    await page.evaluate((at) => window.__acm.jump(at, 0, { fade: false }), at);
    await wait(1500);
  };
  /** Makes every frame late, and the GPU the reason: the page asks how late it is by reading a pixel back. */
  const slow = (on) =>
    page.evaluate((on) => {
      const gl = document.querySelector('.experience-canvas canvas').getContext('webgl2');
      const hold = (ms) => {
        const until = performance.now() + ms;
        while (performance.now() < until);
      };
      window.__slow = on;
      if (!on) return void delete gl.readPixels;
      gl.readPixels = function (...a) {
        hold(24);
        return WebGL2RenderingContext.prototype.readPixels.apply(gl, a);
      };
      const f = () => {
        if (!window.__slow) return;
        hold(26);
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, on);

  // As it is, unhurried.
  await go(0.226);
  const campus = await now();
  check(campus.quality === 'phone' && campus.sharp >= 1.7 && campus.given === 0, 'a phone draws the campus sharp, with everything on', campus);
  await go(0.066);
  const smog = await now();
  check(smog.sharp >= 1.7 && smog.sharp <= campus.sharp && smog.given === 0, 'and the smog no more finely than it can show', smog);

  // Too slow in the smog.
  await slow(true);
  let late = smog;
  for (let k = 0; k < 40 && !(late.sharp < smog.sharp && late.given === 2); k++) {
    await wait(300);
    late = await now();
  }
  check(late.sharp < smog.sharp && late.given === 2, 'too slow in the smog, it gives up something there', late);
  await slow(false);
  await go(0.226);
  const after = await now();
  check(after.sharp === campus.sharp && after.given === 0, 'and nothing of what follows', { before: campus, after });
  await go(0.066);
  const again = await now();
  check(again.sharp <= late.sharp && again.given === 2, 'back in the smog, it remembers', again);

  // Too slow everywhere.
  await go(0.355);
  await slow(true);
  let least = await now();
  for (let k = 0; k < 50 && least.sharp > 1.26; k++) {
    await wait(300);
    least = await now();
  }
  await wait(3000);
  least = await now();
  check(least.sharp >= 1.24, 'too slow everywhere, it is still never drawn more coarsely than 1.25 to one', least);
  await slow(false);
} catch (e) {
  failures.push(String(e));
} finally {
  await Promise.race([browser.close(), wait(3000)]);
}
console.log(`${passed} passed; ${failures.length} failed`);
for (const f of failures) console.log(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
