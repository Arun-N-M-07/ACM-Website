// Regression: real originals, responsive faculty, and one continuous portal walk.
// Images only: node scripts/qa/explore-portal.mjs BASE OUT [PREVIOUS_BUILD] images
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-explore-portal-qa', baseline, mode = 'all'] = process.argv;
mkdirSync(out, { recursive: true });
const photoNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16];
const faculty = [
  ['ranjani.jpeg', 'RP_Mam.jpg', 'Dr. Ranjani Parthasarathi'],
  ['bama.png', 'BAMA_MAM.png', 'Dr. Bama Srinivasan'],
  ['Arockia Xavier.png', 'ANNIE_MAM.png', 'Dr. R Arockia Xavier Annie'],
];
const passed = [], errors = [], observations = [], limitations = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
assert.deepEqual(readdirSync('gallery').sort(), photoNumbers.map((i) => `${i}.jpg`).sort());
for (const n of photoNumbers) assert.equal(hash(`gallery/${n}.jpg`), hash(`public/media/explore/gallery/${n}.jpg`));
for (const [source, dest] of faculty) {
  try { assert.equal(hash(`Faculty heads/${source}`), hash(`public/media/team/Faculty/${dest}`)); }
  catch (error) {
    if (error.code !== 'EPERM') throw error;
    limitations.push(`macOS denied re-reading ${source} for checksum comparison; its installed copy is tested below`);
  }
}
passed.push(`Original asset checksums match (${18 - limitations.length} readable source files)`);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const snap = (p) => p.evaluate(() => {
  const a = window.__acm, s = a.segments.portal;
  return { ...a.events.snapshot(), y: scrollY, span: a.events.span, u: (a.progress.value - s.start) / (s.end - s.start), camera: a.teams.camera(), columns: [-1, 0, 1].map((i) => a.scene.getObjectByName(`matrix-column-${i}`).position.toArray()) };
});
async function enter(p, url) {
  await p.goto(`${url}/journey?debug`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.loader[data-state="ready"]', { timeout: 240000 });
  await p.click('[aria-label="Enter silently"]'); await wait(500);
}
async function jump(p, u) {
  await p.evaluate((u) => { const a = window.__acm, s = a.segments.portal; a.jump(s.start + (s.end - s.start) * u, 0, { fade: false }); }, u);
  await wait(350);
}
try {
  const views = mode === 'images'
    ? [[1440, 900, false], [768, 1024, true], [390, 844, true], [320, 568, true], [844, 390, true]]
    : [[1440, 900, false], [390, 844, true], [844, 390, true]];
  for (const [width, height, touch] of views) {
    const p = await browser.newPage(), label = `${width}x${height}`;
    await p.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
    p.on('response', (r) => { if (r.status() >= 400) errors.push(`${label}: ${r.status()} ${r.url()}`); });
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`${label}: ${m.text()}`); });
    // The Gallery and the Team are pages of their own; an older build has both on its one page.
    const read = async (from) => {
      const apart = (await fetch(`${from}/gallery`)).ok;
      const part = async (path, selector) => {
        const response = await p.goto(`${from}${apart ? path : '/archive'}`, { waitUntil: 'domcontentloaded' });
        assert.ok([200, 304].includes(response.status()), `${path} loads, or is served from its valid cache`);
        await p.evaluate(() => document.fonts.ready);
        // Exercise actual lazy loading for every supplied slot, not just its src attribute.
        for (const el of await p.$$(`${selector} img`)) {
          await el.scrollIntoView();
          await p.waitForFunction((img) => img.complete && img.naturalWidth > 0, { timeout: 30000 }, el);
        }
        const found = await p.evaluate((selector) => {
          const size = (el) => el && parseFloat(getComputedStyle(el).fontSize);
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            items: Array.from(document.querySelectorAll(`${selector} > *`)).map((el) => {
              const img = el.querySelector('img'), r = img?.getBoundingClientRect(), name = el.querySelector('h3'), role = el.querySelector('header p'), bio = el.querySelector(':scope > p');
              return {
                photo: img?.dataset.photo ?? null, file: img?.currentSrc ?? null, alt: img?.alt ?? null, category: el.dataset.category ?? null, caption: el.querySelector('figcaption')?.textContent ?? null,
                width: r?.width, height: r?.height, natural: img && img.width && img.height ? [Number(img.getAttribute('width')), Number(img.getAttribute('height'))] : null, fit: img && getComputedStyle(img).objectFit, from: img && getComputedStyle(img).objectPosition,
                name: name?.textContent ?? null, nameSize: size(name), family: name && getComputedStyle(name).fontFamily, role: role?.textContent ?? null, roleSize: size(role), bio: bio?.textContent ?? null, bioSize: size(bio),
              };
            }),
          };
        }, selector);
        return found;
      };
      const gallery = await part('/gallery', '.chapter-gallery');
      await p.$eval('.chapter-gallery', (e) => e.scrollIntoView()); await wait(100);
      if (from === base) await p.screenshot({ path: `${out}/${label}-gallery.png` });
      const team = await part('/team', '.chapter-faculty');
      await p.$eval('.chapter-faculty', (e) => e.scrollIntoView()); await wait(100);
      if (from === base) await p.screenshot({ path: `${out}/${label}-faculty.png` });
      return { gallery: gallery.items, faculty: team.items, overflow: gallery.overflow || team.overflow };
    };
    const previous = baseline ? await read(baseline) : null;
    const photos = await read(base);
    // (The width a file was cut at is in its name: no more than a step of the sizes over what its place needs.)
    const cutAt = (f) => Number(f.file.match(/-(\d+)\.\w+$/)[1]);
    const forItsPlace = (f) => cutAt(f) <= Math.max(400, f.width * 2.1) && cutAt(f) >= Math.min(f.natural[0], f.width) * 0.95;
    assert.equal(photos.gallery.length, photoNumbers.length);
    assert.equal(new Set(photos.gallery.map((g) => g.photo)).size, photoNumbers.length, 'Every photograph once');
    for (const [i, n] of photoNumbers.entries()) {
      const g = photos.gallery[i];
      assert.ok(g.photo && new RegExp(`(^|\\D)${n}$`).test(g.photo.replace(/\.\w+$/, '')), `Photograph ${n} in its place: ${g.photo}`);
      assert.match(g.file, /\/photos\/[^/]+\.(avif|webp)$/, 'The cut photograph, never the original');
      assert.ok(g.alt && g.caption && g.category, `Photograph ${n} has its words`);
      assert.ok(Math.abs(g.width / g.height - 4 / 3) < 0.01 && g.fit === 'cover', `Photograph ${n} fills its place in the grid, undistorted`);
      assert.ok(forItsPlace(g), `Photograph ${n}: a size for its place (${cutAt(g)} px for ${Math.round(g.width)})`);
    }
    assert.equal(photos.faculty.length, faculty.length);
    for (const [i, [, , name]] of faculty.entries()) {
      const f = photos.faculty[i];
      assert.equal(f.name, name); assert.equal(f.alt, name);
      assert.match(f.file, /\/photos\/[^/]+\.(avif|webp)$/, 'The cut portrait, never the original');
      assert.ok(f.width >= 96 && f.width <= width, 'A portrait within its page');
      // Whole, as it was taken; or, on a wide page, where the three are one shape, square: never distorted, and what a taller one has too much (a seventh of it, at most) is taken from its foot, never from the face.
      const whole = f.fit === 'contain' || Math.abs(f.width / f.height - f.natural[0] / f.natural[1]) < 0.012;
      const footOnly = width > 1000 && Math.abs(f.width - f.height) < 1 && f.fit === 'cover' && f.from === '50% 0%' && f.natural[0] <= f.natural[1] && f.natural[0] / f.natural[1] > 0.85;
      assert.ok(whole || footOnly, `Original image ratio; no face crop/distortion (${f.width}×${f.height} of ${f.natural}, ${f.fit} ${f.from})`);
      assert.ok(forItsPlace(f), `${name}: a size for its place (${cutAt(f)} px for ${Math.round(f.width)})`);
      assert.ok(f.nameSize >= 22, 'Faculty name is a prominent heading');
      assert.ok(f.role && f.roleSize >= 10 && f.roleSize < f.nameSize);
      if (f.bio) assert.ok(f.bioSize >= 14, 'Biography at reading size');
    }
    if (previous) {
      // (An older build said a photograph's category twice where it has no caption of its own.)
      const words = ({ alt, caption }) => ({ alt, caption: caption.replace(/^(\d+)\s*·?\s*/, '$1 ').replace(/ (.+)\1$/, ' $1') });
      assert.deepEqual(photos.gallery.map(words), previous.gallery.map(words), 'Retained photo order, captions, categories and alt text');
      const person = ({ name, role, bio, family }) => ({ name, role, bio, family });
      assert.deepEqual(photos.faculty.map(person), previous.faculty.map(person), 'Faculty order/content/font family preserved');
    }
    assert.equal(photos.overflow, false);
    observations.push({ label, faculty: photos.faculty.map(({ name, width, height, nameSize }) => ({ name, width, height, nameSize })) });
    passed.push(`${label}: exactly 15 loaded photos, none missing or twice, their words, sizes for their places, native-ratio faculty portraits and names, no overflow`);

    if (mode === 'images') {
      await enter(p, base);
      await p.keyboard.press('t'); await p.waitForFunction(() => document.documentElement.dataset.archive === 'open');
      assert.equal(await p.$$eval('#archive .chapter-gallery figure img', (items) => items.length), 15);
      await p.$eval('#archive .chapter-faculty', (e) => e.scrollIntoView());
      await p.waitForFunction(() => Array.from(document.querySelectorAll('#archive .chapter-faculty img')).every((img) => img.complete && img.naturalWidth > 0));
      await p.screenshot({ path: `${out}/${label}-explore-faculty.png` });
      passed.push(`${label}: Explore text-version uses the same clean gallery and faculty renderer`);
      await p.close();
      continue;
    }

    // Optional existing build comparison: geometry and pose path, not screenshots or guessed offsets.
    let old;
    if (baseline) {
      await enter(p, baseline);
      old = await p.evaluate(() => {
        const a = window.__acm, s = a.segments.portal, pose = (u) => a.events.pose(s.start + (s.end - s.start) * u);
        return { poses: Array.from({ length: 1001 }, (_, i) => pose(i / 1000)), total: 180 / (a.events.track.arrival.end - a.events.track.arrival.start), segments: a.segments };
      });
    }
    await enter(p, base);
    const authored = await p.evaluate(() => {
      const a = window.__acm, s = a.segments.portal, total = 180 / (a.events.track.arrival.end - a.events.track.arrival.start);
      return { poses: Array.from({ length: 1001 }, (_, i) => a.events.pose(s.start + (s.end - s.start) * i / 1000)), total, segments: a.segments };
    });
    assert.ok(Math.abs((authored.segments.portal.end - authored.segments.portal.start) * authored.total - 197.4) < 1e-7);
    if (old) {
      for (const [id, s] of Object.entries(authored.segments)) {
        const length = (s.end - s.start) * authored.total, previous = (old.segments[id].end - old.segments[id].start) * old.total;
        assert.ok(Math.abs(length - previous * (id === 'portal' ? 0.94 : 1)) < 1e-7, `${id}: only the portal's physical scroll length changes`);
      }
      for (let i = 0; i <= 320; i++) for (const k of Object.keys(authored.poses[i])) assert.ok(Math.abs(authored.poses[i][k] - old.poses[i][k]) < 1e-9, `Opening choreography unchanged: ${i} ${k}`);
      for (let i = 350; i <= 1000; i++) {
        const next = authored.poses[i];
        // Locate the same point on the old path by its depth, then compare every other pose channel.
        let j = 0; while (j < 999 && old.poses[j + 1].z > next.z) j++;
        const a = old.poses[j], b = old.poses[j + 1], t = Math.abs(b.z - a.z) > 1e-12 ? (next.z - a.z) / (b.z - a.z) : 0;
        for (const k of Object.keys(next)) assert.ok(Math.abs(next[k] - (a[k] + (b[k] - a[k]) * t)) < 0.0001, `Same physical camera path: ${i} ${k}`);
      }
    }
    for (let i = 321; i <= 699; i++) assert.ok(authored.poses[i].z < authored.poses[i - 1].z, `No interior depth dead zone at ${i / 1000}`);
    const steps = [508, 510, 512].map((i) => authored.poses[i - 1].z - authored.poses[i + 1].z);
    assert.ok(Math.min(...steps) > 0.1 && Math.max(...steps) / Math.min(...steps) < 1.1, 'No intermediate ease-to-zero at the former approach pause');
    passed.push(`${label}: same opening/path/end pose; 6% shorter portal only; continuous intermediate velocity`);

    for (const [name, start, deltas, gap] of [
      ['slow', 0.36, [12, 12, 12, 12, 12], 100],
      ['normal', 0.39, [60, 60, 60], 70],
      ['fast', 0.36, [120, 120, 120, 120, 120], 35],
      ['reverse', 0.62, [-120, -120, -120], 35],
    ]) {
      await jump(p, start); const before = await snap(p);
      for (const deltaY of deltas) { await p.mouse.wheel({ deltaY }); await wait(gap); }
      await wait(1600); const stopped = await snap(p);
      await wait(400); const held = await snap(p);
      const input = deltas.reduce((a, b) => a + b, 0);
      // A landscape screen's shorter passage can end during the large fling. Its existing
      // terminal gate must stop it there, rather than allowing unrequested Crew entry.
      const expected = Math.min(input, (before.lockMax - before.target) * before.span);
      assert.ok(Math.abs(stopped.y - before.y - expected) <= 2, `${label} ${name}: constant physical input gain up to the existing terminal gate`);
      assert.ok(Math.abs(stopped.target - stopped.value) < 1e-9, 'No stacked camera-progress smoothing');
      assert.equal(stopped.y, held.y); assert.equal(stopped.value, held.value);
      assert.ok(Math.sign(stopped.camera.z - before.camera.z) === -Math.sign(input));
      observations.push({ label, name, input, expected, actual: stopped.y - before.y, stoppedAt: stopped.u });
    }
    for (const u of [0.25, 0.4, 0.55, 0.66]) {
      await jump(p, u); const first = await snap(p);
      await jump(p, 0.1); await jump(p, u); const reentered = await snap(p);
      assert.deepEqual(reentered.columns, first.columns);
      assert.ok(Math.abs(first.value - reentered.value) < 1e-9);
    }
    if (touch) {
      await jump(p, 0.4); const before = await snap(p);
      const cdp = await p.createCDPSession(), x = width * 0.9, y = height * 0.8;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 10 }] }); await wait(60); }
      // Pause the finger before release to isolate position control from native fling momentum.
      await wait(250); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(600); const after = await snap(p);
      assert.ok(after.y > before.y && after.camera.z < before.camera.z, 'Touch moves through the same physical passage');
      await cdp.detach();
    }
    await jump(p, 0.55); const beforeResize = await snap(p);
    await p.setViewport({ width: height, height: width, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }); await wait(800);
    const afterResize = await snap(p);
    assert.ok(Math.abs(beforeResize.value - afterResize.value) < 0.00005, 'Orientation retains normalized navigation');
    assert.deepEqual(beforeResize.columns, afterResize.columns, 'Architecture remains locked in world space on resize');
    await p.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }); await wait(650);
    await jump(p, 0.55); await p.screenshot({ path: `${out}/${label}-portal.png` });
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await wait(1000);
    await jump(p, 0.9); await wait(650);
    const still = await snap(p); await wait(400); const held = await snap(p);
    assert.deepEqual(still.camera, held.camera, 'Reduced-motion portal is stable');
    assert.equal((await p.evaluate(() => window.__acm.teams.snapshot())).inside, false, 'No forced Crew progression');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.experience-canvas canvas').length), 1);
    await p.keyboard.press('t'); await p.waitForFunction(() => document.documentElement.dataset.archive === 'open');
    assert.equal(await p.$$eval('#archive .chapter-gallery img', (imgs) => imgs.length), 15, 'Explore text version uses the same mapped photos');
    passed.push(`${label}: slow/normal/fast/stop/reverse/re-entry, resize, reduced motion, shared Explore renderer${touch ? ', native touch' : ''}`);
    await p.close();
  }
  assert.deepEqual(errors, [], 'No runtime/console errors or failed requests');
} finally {
  await browser.close();
  writeFileSync(`${out}/results.json`, JSON.stringify({ passed, errors, limitations, observations }, null, 2));
  console.log(JSON.stringify({ passed: passed.length, errors, limitations, observations }, null, 2));
}
// (Said: it needn't wait for the browser to have gone.)
process.exit(process.exitCode ?? 0);
