// Read as Page, as a small website: every page by itself, the way between them, and none of the journey.
//   node scripts/qa/pages.mjs [base] [out-dir]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-pages'] = process.argv;
mkdirSync(out, { recursive: true });
const PAGES = [
  ['/archive', 'Home', 'ACM-CEG'], ['/about', 'About', 'About the chapter'], ['/events', 'Events', 'Programmes & events'], ['/gallery', 'Gallery', 'Gallery'], ['/team', 'Team', 'Team'],
  ['/alumni', 'Alumni', 'Alumni & office bearers'], ['/newsletter', 'Newsletter', "Stack'D"], ['/faq', 'FAQ', 'Frequently asked'], ['/contact', 'Contact', 'Get in touch'],
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const failures = [];
const check = async (name, run) => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  try {
    await run(page, context, errors);
    assert.deepEqual(errors, [], 'no errors in the console');
    console.log(`ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 12).join('\n      ')}`);
  } finally {
    await context.close();
  }
};
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
/** An address without the slash the plain-files site (npm run build:files) has at the end of every one. */
const bare = (a) => a?.replace(/([^/])\/(?=$|[#?])/, '$1');
/** A link to it, written either way. */
const link = (path) => `a:is([href="${path}"], [href="${path}/"])`;
const seen = (page) => page.evaluate(() => ({ path: location.pathname.replace(/(.)\/$/, '$1'), h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()), here: [...document.querySelectorAll('.site-tabs [aria-current]')].map((a) => a.textContent.replace(/^\d+/, '').trim()), title: document.title, wide: document.documentElement.scrollWidth - innerWidth, y: scrollY }));
/** Text as it is read: one space at a time. */
const plain = (s) => s.replace(/\s+/g, ' ').trim();

await Promise.all([
  check('each page by its own address: its title, its tab, nothing wider than the screen, on eight screens', async (page) => {
    for (const [path, tab, h1] of PAGES) {
      for (const [w, h] of [[320, 568], [390, 780], [768, 1024], [844, 390], [900, 700], [1024, 768], [1440, 900], [1920, 1080]]) {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 900 });
        if (w === 320) assert.equal((await page.goto(base + path, { waitUntil: 'load' })).status(), 200);
        await wait(40);
        const s = await seen(page);
        assert.deepEqual([s.path, s.h1, s.here, s.wide], [path, [h1], [tab], 0], `${path} at ${w}x${h}`);
        const cut = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,p,a,dd,li,span,label')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.skip-link'); }).map((e) => e.textContent.slice(0, 40)));
        assert.deepEqual(cut, [], `${path} at ${w}x${h}: nothing runs off the side`);
      }
      const head = await page.evaluate(() => ({ title: document.title, description: document.querySelector('meta[name=description]')?.content, canonical: document.querySelector('link[rel=canonical]')?.href, og: document.querySelector('meta[property="og:url"]')?.content, image: document.querySelector('meta[property="og:image"]')?.content, crumbs: document.querySelectorAll('main').length }));
      assert.ok(head.title.includes('ACM-CEG') && head.description?.length > 40 && bare(head.canonical)?.endsWith(path) && bare(head.og)?.endsWith(path) && head.image, `${path}: says what it is to a search engine and a share card: ${JSON.stringify(head)}`);
    }
  }),

  check('the tabs go from page to page without loading a page again; Back, Forward and Reload are where they should be', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/archive`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => (window.__same = true));
    for (const [path, tab, h1] of PAGES.slice(1)) {
      await page.evaluate(() => scrollTo(0, 600));
      await page.click(`.site-tabs ${link(path)}`);
      await page.waitForFunction((h1) => document.querySelector('h1')?.textContent.trim() === h1, { timeout: 5000 }, h1);
      const s = await seen(page);
      assert.deepEqual([s.path, s.here, s.y, await page.evaluate(() => window.__same)], [path, [tab], 0, true], `to ${path}: at its top, in the same document`);
      assert.ok((await page.title()).includes('ACM-CEG'));
    }
    await page.click('.site-mark');
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/archive' && !!document.querySelector('.chapter-title'), { timeout: 5000 });
    // Back is where you left it: at the list, some way down the page.
    const left = await page.$eval('.page-list', (e) => { scrollTo(0, Math.round(e.getBoundingClientRect().top + scrollY - 200)); return scrollY; });
    assert.ok(left > 400);
    await wait(120);
    await page.click(`.page-list ${link('/events/prodigy')}`);
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/events/prodigy', { timeout: 5000 });
    await page.goBack();
    await page.waitForFunction(() => location.pathname.replace(/(.)\/$/, '$1') === '/archive', { timeout: 5000 });
    await wait(400);
    assert.ok(Math.abs((await seen(page)).y - left) < 60, `Back returns to the same place on the page (${(await seen(page)).y}, not ${left})`);
    await page.goto(`${base}/alumni`, { waitUntil: 'networkidle0' });
    await page.reload({ waitUntil: 'networkidle0' });
    assert.deepEqual((await seen(page)).here, ['Alumni']);
  }),

  check('on a phone: a menu that says where you are, opens, closes four ways, and leads everywhere', async (page) => {
    await page.setViewport(PHONE);
    await page.goto(`${base}/events`, { waitUntil: 'networkidle0' });
    const menu = () => page.evaluate(() => { const b = document.querySelector('.site-menu'), t = document.querySelector('.site-tabs'), r = b.getBoundingClientRect(); return { says: b.innerText.trim(), open: t.matches(':popover-open'), shown: getComputedStyle(t).display !== 'none', w: r.width, h: r.height }; });
    let m = await menu();
    assert.deepEqual([m.says, m.open, m.shown], ['Events', false, false]);
    assert.ok(m.w >= 44 && m.h >= 44, `big enough for a thumb: ${m.w}x${m.h}`);
    await page.tap('.site-menu');
    await wait(80);
    m = await menu();
    assert.deepEqual([m.says, m.open], ['Close', true]);
    await page.screenshot({ path: `${out}/menu.png` });
    const rows = await page.$$eval('.site-tabs a', (l) => l.map((a) => { const r = a.getBoundingClientRect(); return { label: a.textContent, h: r.height, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; }));
    assert.equal(rows.length, 9);
    assert.ok(rows.every((r) => r.h >= 44 && r.inside), `every page, in reach at once: ${JSON.stringify(rows)}`);
    // (Nothing behind it moves: `clip`, `hidden` — what the page may be scrolled by is nothing.)
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), 'hidden', 'the page behind the menu stays where it is');
    await page.tap('.site-menu'); await wait(60); assert.equal((await menu()).open, false, 'the button again');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), 'hidden', 'and is let go with it');
    await page.tap('.site-menu'); await wait(60); await page.keyboard.press('Escape'); await wait(60); assert.equal((await menu()).open, false, 'Escape');
    await page.tap('.site-menu'); await wait(60); await page.tap(`.site-tabs ${link('/events')}`); await wait(120); assert.equal((await menu()).open, false, 'the page it is already on');
    await page.tap('.site-menu'); await wait(60); await page.tap(`.site-tabs ${link('/contact')}`);
    await page.waitForFunction(() => document.querySelector('h1')?.textContent === 'Get in touch', { timeout: 5000 });
    m = await menu();
    assert.deepEqual([m.says, m.open], ['Contact', false], 'choosing a page closes it');
    // On its side, and on the smallest phone, every page is still in the menu.
    for (const [w, h] of [[844, 390], [320, 568]]) {
      await page.setViewport({ ...PHONE, width: w, height: h });
      await page.tap('.site-menu'); await wait(80);
      assert.ok(await page.$eval('.site-tabs', (t) => { t.scrollTop = 9999; const r = t.querySelector('a[href^="/contact"]').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }), `${w}x${h}: the last page can be reached`);
      await page.keyboard.press('Escape'); await wait(60);
      const bar = await page.$$eval('.site-bar > *', (l) => l.filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
      assert.ok(bar.every(([, right], i) => !bar[i + 1] || right <= bar[i + 1][0] + 0.5), `${w}x${h}: nothing in the bar touches: ${JSON.stringify(bar)}`);
    }
  }),

  check('on a phone, either way up, and a tablet: words to be read, nothing at the edge, no word broken, room for a thumb', async (page) => {
    for (const path of [...PAGES.map((p) => p[0]), '/events/prodigy', '/events/open-source-mentorship-program']) {
      await page.setViewport(PHONE);
      await page.goto(base + path, { waitUntil: 'load' });
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      for (const [w, h] of [[320, 568], [360, 640], [390, 760], [430, 932], [667, 375], [844, 390], [956, 440], [768, 1024]]) {
        await page.setViewport({ ...PHONE, width: w, height: h, deviceScaleFactor: 1 });
        await wait(40);
        const wrong = await page.evaluate(() => {
          const out = [], say = (what, e) => out.push(`${what}: “${e.textContent.trim().slice(0, 40)}”`);
          const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.skip-link, .sr-only'); };
          for (const e of document.querySelectorAll('.publication *')) {
            const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
            if (!own.length || !seen(e)) continue;
            const style = getComputedStyle(e), size = parseFloat(style.fontSize), at = document.createRange();
            if (size < 13) say(`type of ${size}`, e);
            for (const text of own) {
              for (const { index, 0: word } of text.textContent.matchAll(/[^\s\u00a0\/–-]+/g)) {
                at.setStart(text, index); at.setEnd(text, index + word.length);
                const parts = [...at.getClientRects()].filter((r) => r.width);
                if (new Set(parts.map((r) => Math.round(r.top))).size > 1) say(`“${word}” broken`, e);
                if (parts.some((r) => r.left < 13 || r.right > innerWidth - 13)) say('at the very edge', e);
              }
            }
            if (e.tagName === 'P' && e.textContent.length > 90 && !e.closest('.site-foot')) {
              const line = parseFloat(style.lineHeight) / size, wide = e.getBoundingClientRect().width;
              if (size < 16 || line < 1.4 || wide < 240) say(`a paragraph of ${size}px, ${line.toFixed(2)} apart, ${Math.round(wide)}px wide`, e);
            }
          }
          for (const e of document.querySelectorAll('.publication :is(a, button, summary), .page-kinds label')) {
            // (A panel that is a link altogether is pressed anywhere on it; the credits are a line of words.)
            if (!seen(e) || e.closest('.page-event h2, .chapter-foot')) continue;
            if (e.getBoundingClientRect().height < 43.5) say(`${Math.round(e.getBoundingClientRect().height)}px for a thumb`, e);
          }
          return [...new Set(out)];
        });
        assert.deepEqual(wrong, [], `${path} at ${w}x${h}`);
      }
    }
  }),

  check('on a laptop and a desktop: one column, everything on its few lines, words to be read, soft corners', async (page, _, errors) => {
    await page.goto(`${base}/events`, { waitUntil: 'load' });
    const events = await page.$$eval('.page-event h2 a', (l) => l.map((a) => a.getAttribute('href').replace(/(.)\/$/, '$1')));
    assert.equal(events.length, 9);
    let edges = 0, paragraphs = 0, corners = 0;
    const wrong = [];
    for (const [path, done] of [...PAGES.map((p) => [p[0]]), ...events.map((e) => [e]), ['/archive', 'done'], ['/archive', 'end'], ['/no-such-page']]) {
      await page.goto(base + path, { waitUntil: 'load' });
      // (Whoever has done the journey is offered it again, at the top; and whoever comes straight from its end.)
      await page.evaluate((done) => { if (done) document.documentElement.dataset[done === 'end' ? 'from' : 'journey'] = done; document.querySelectorAll('details').forEach((d) => { d.open = true; }); }, done);
      for (const [w, h] of [[1280, 800], [1440, 900], [1728, 1117], [1920, 1080]]) {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
        await wait(40);
        const now = await page.evaluate(() => {
          const out = [], say = (what, e) => out.push(`${what}: ${e.className ? `.${String(e.className).split(' ')[0]}` : e.tagName.toLowerCase()} “${(e.textContent.trim() || e.alt || '').slice(0, 40)}”`);
          const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.skip-link, .sr-only'); };
          const near = (a, b) => Math.abs(a - b) < 1.5;
          // (The team, and the head of the home page, are as the chapter first set them, and are to stay so: in their own type, on lines of their own. They keep to the page's edges, and their corners are the page's.)
          const own = (e) => !!e.closest('.chapter-faculty, .crew-people, .chapter-mast') || (!!document.querySelector('.page-body > .chapter-faculty') && e.matches('h1, .page-subhead'));
          const clamp = (a, x, b) => Math.min(b, Math.max(a, x)), vw = document.documentElement.clientWidth, gap = clamp(16, 0.015 * vw, 32), text = clamp(18, 8 + 0.01 * vw, 26);
          for (const e of document.querySelectorAll('.chapter-faculty, .crew-people')) { const r = e.getBoundingClientRect(), bar = [...document.querySelectorAll('.site-mark, .site-journey')].map((x) => x.getBoundingClientRect()); if (seen(e) && !(near(r.left, bar[0].left) && near(r.right, bar[1].right))) say('out of the column', e); }
          // The column, as the bar says where it is: in the middle of the screen, with room at its sides.
          const bar = [...document.querySelectorAll('.site-mark, .site-journey, .lost header a')].map((e) => e.getBoundingClientRect());
          const left = bar[0].left, right = bar.at(-1).right, wide = right - left, middle = (document.documentElement.clientWidth - left - right) / 2;
          if (!near(left, Math.max(gap, (vw - 1940) / 2)) || Math.abs(middle) > 1) out.push(`the page is from ${left} to ${right}, of ${vw}`);
          const title = document.querySelector('h1'), at = document.createRange();
          at.selectNodeContents(title);
          if (!near(at.getBoundingClientRect().left, left)) say(`the title begins ${Math.round(at.getBoundingClientRect().left - left)}px in`, title);
          // The chapter's name, and what is said round it, exactly as they were first set (October 2026), and are to stay: where, how large, in what type and ink.
          if (title.matches('.chapter-title')) {
            const of = (q) => document.querySelector(`.chapter-mast ${q}`), box = (q) => { const r = document.createRange(); r.selectNodeContents(of(q)); return r.getBoundingClientRect(); }, is = (e) => getComputedStyle(e);
            const first = [['.chapter-title', clamp(58, 0.17 * vw, 350), 0.86, -0.075, 'rgb(210, 208, 201)'], ['.chapter-whose', clamp(26, 0.036 * vw, 64), 1.03, -0.045, 'rgb(210, 208, 201)'], ['.publication-label', clamp(16, 0.0135 * vw, 24), 1.12, -0.025, 'rgb(137, 136, 131)']];
            for (const [q, size, pace, between, ink] of first) {
              const e = is(of(q)), now = parseFloat(e.fontSize);
              if (!/^"?Geist/.test(e.fontFamily) || e.fontWeight !== '600' || !near(now, size) || Math.abs(parseFloat(e.lineHeight) / now - pace) > 0.01 || Math.abs(parseFloat(e.letterSpacing) / now - between) > 0.002 || e.color !== ink) say(`isn’t as it was: ${e.fontFamily.slice(0, 20)} ${e.fontWeight} ${e.fontSize}/${e.lineHeight} ${e.letterSpacing} ${e.color}`, of(q));
            }
            const line = of('.publication-kicker').getBoundingClientRect(), foot = document.querySelector('.site-bar').getBoundingClientRect().bottom, name = title.getBoundingClientRect();
            const placed = { 'under the bar': [line.top - foot, clamp(32, 0.05 * vw, 96)], 'under the college': [name.top - line.bottom, clamp(36, 0.05 * vw, 96)], 'under the name': [of('.chapter-whose').getBoundingClientRect().top - name.bottom, 32], 'since when': [box('.publication-label').left, left], whose: [box('.chapter-whose').left, left + (wide + 2 * gap) / 3] };
            for (const [what, [is, was]] of Object.entries(placed)) if (!near(is, was)) say(`${what}: ${Math.round(is)}, and it was ${Math.round(was)}`, title);
          }
          // Its lines: its own edges, its half, its thirds and its quarters, with one gap between them.
          const lines = [1, 2, 3, 4].flatMap((n) => Array.from({ length: n }, (_, k) => left + (k * (wide + gap)) / n));
          const root = document.querySelector('.publication, .lost'), page = getComputedStyle(root).backgroundColor;
          const filled = (e) => { const c = getComputedStyle(e).backgroundColor; return c !== 'rgba(0, 0, 0, 0)' && c !== page; };
          const panel = (e) => { let p = e.parentElement; while (p !== root && !filled(p)) p = p.parentElement; return p === root ? null : p; };
          // (In a row of buttons only the first is on a line; what is in a button is in the middle of it.)
          const inRow = (e) => { const row = e.closest('.event-acts, .page-kinds, .lost ul, .publication-links, .page-list-kind'); return row && !near(e.getBoundingClientRect().left, row.getBoundingClientRect().left); };
          const begins = new Set();
          for (const e of document.querySelectorAll('main :is(h1, h2, h3, h4, p, dl, ul, ol, li, figure, img, details, section, article, a, button, span), footer :is(nav, ul, li, a, p)')) {
            const words = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), box = filled(e) || e.matches('img');
            if (!seen(e) || own(e) || inRow(e) || !(box || (words && e.matches('h1, h2, h3, h4, p')))) continue;
            const r = e.getBoundingClientRect(), p = panel(e), line = lines.findIndex((x) => near(x, r.left));
            if (line >= 0) begins.add(Math.round(r.left - left));
            // (Or ends at the column's right edge, as a count beside a title does.)
            if (line >= 0 || near(r.right, right)) continue;
            // In a panel: at the panel's own margin, at either side; in the middle of a button; or in a column of the list that the panel is.
            const inside = p?.getBoundingClientRect(), pad = p && parseFloat(getComputedStyle(p).paddingLeft);
            if (!p || !(near(r.left, inside.left + pad) || near(r.right, inside.right - pad) || p.matches('a, button') || e.matches('li > *'))) say(`begins ${Math.round(r.left - left)}px in, on no line`, e);
          }
          if (!begins.size) out.push('nothing was found on the page');
          // One size, and every other so many steps from it, a step being a fifth: whatever the window, what is read, what is said beside it and the titles over it are in proportion. (The bar is a row of buttons, with a size of its own.)
          const steps = [1 / 1.44, 1 / 1.2, 1, 1.2, 1.44, 2.074, 3.583].map((n) => n * text), known = (size) => steps.some((n) => Math.abs(n - size) < 0.35);
          for (const e of document.querySelectorAll('main :is(h1, h2, h3, h4, p, a, dt, dd, li, span, strong, small, time, summary, figcaption, address), .site-foot :is(a, p)')) {
            if (!seen(e) || own(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            const size = parseFloat(getComputedStyle(e).fontSize);
            if (!known(size)) say(`is ${size}px, a size of its own beside ${text}`, e);
            const over = e.matches('h2, h3, h4, summary, .page-list-title, .event-step-title') && e.nextElementSibling, under = over && [over, ...over.querySelectorAll('*')].filter((x) => seen(x) && [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((x) => parseFloat(getComputedStyle(x).fontSize));
            if (under?.length && !e.nextElementSibling.matches('h1, h2, h3') && Math.max(...under.slice(0, 1)) > size + 0.4) say(`is ${size}px, and what it heads is ${Math.max(...under)}px`, e);
          }
          // Words that are read: at a size and a pace for it, in lines the eye finds its way back from.
          let read = 0;
          for (const e of document.querySelectorAll('main p')) {
            if (!seen(e) || own(e) || e.textContent.length < 100) continue;
            const s = getComputedStyle(e), size = parseFloat(s.fontSize), pace = parseFloat(s.lineHeight) / size, columns = parseInt(s.columnCount) || 1, box = e.getBoundingClientRect(), rows = new Map();
            for (const t of e.childNodes) if (t.nodeType === 3) for (const { index, 0: word } of t.textContent.matchAll(/\S+\s*/g)) {
              at.setStart(t, index); at.setEnd(t, index + word.trimEnd().length);
              const r = at.getClientRects()[0], row = `${Math.round(r.top)} ${Math.floor(((r.left - box.left) / box.width) * columns)}`;
              rows.set(row, (rows.get(row) ?? 0) + word.length);
            }
            const most = Math.max(...rows.values());
            read++;
            if (!(near(size, text) || near(size, 1.2 * text)) || pace < 1.4 || +s.fontWeight > 500 || most > 81) say(`to be read, at ${size}px, ${pace.toFixed(2)} apart, weight ${s.fontWeight}, ${most} letters to a line`, e);
          }
          // Corners: never square, never a pill. (A circle is one.)
          let round = 0;
          for (const e of document.querySelectorAll('.publication *, .lost *')) {
            if (!seen(e) || !(filled(e) || e.matches('.photo'))) continue;
            // (A photograph may have its corners from the frame it fills.)
            const holds = e.matches('.photo') && e.closest('figure, .crew-photo-wall button'), frame = holds && getComputedStyle(holds).overflow === 'hidden' ? holds : e;
            const r = frame.getBoundingClientRect(), most = Math.min(r.width, r.height) / 2, corner = Math.min(most, parseFloat(getComputedStyle(frame).borderTopLeftRadius) * (getComputedStyle(frame).borderTopLeftRadius.endsWith('%') ? most / 50 : 1));
            round++;
            if (near(r.width, r.height) && corner > most - 1 && r.width < 40) continue;
            if (corner < 5 || corner > 16) say(`a corner of ${Math.round(corner)}px`, e);
          }
          // Nothing for ornament: no numbers before names, no capitals.
          for (const e of document.querySelectorAll('main *, footer *')) if (seen(e) && !own(e) && (getComputedStyle(e).textTransform === 'uppercase' || [...e.childNodes].some((n) => n.nodeType === 3 && /^0\d($| ·)/.test(n.textContent.trim())))) say('ornament', e);
          return { out: [...new Set(out)], begins: begins.size, read, round };
        });
        wrong.push(...now.out.map((what) => `${path}${done ? (done === 'end' ? ', from the journey,' : ', come back to,') : ''} at ${w}x${h}: ${what}`));
        edges = Math.max(edges, now.begins); paragraphs += now.read; corners += now.round;
      }
    }
    assert.ok(!wrong.length, `${wrong.length} things, on ${new Set(wrong.map((x) => x.split(/[ ,]/)[0])).size} pages. Some of them:\n${wrong.filter((_, i) => i % Math.ceil(wrong.length / 9) === 0).join('\n')}`);
    assert.ok(paragraphs > 120 && corners > 800, `there was something to look at: ${paragraphs} paragraphs, ${corners} corners`);
    console.log(`      (at most ${edges} left edges on a page; ${paragraphs} paragraphs and ${corners} corners looked at)`);
    errors.length = 0; // (The browser notes the page there isn't.)
  }),

  check('pressed with the mouse, nothing keeps a ring; by keyboard there is one, whole', async (page) => {
    await page.setViewport(DESK);
    const ring = () => page.evaluate(() => {
      const e = document.activeElement, of = e.matches('input') ? e.nextElementSibling : e, s = getComputedStyle(of), r = of.getBoundingClientRect(), out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
      return !e.matches('body') && e.matches(':focus-visible') ? { on: e.textContent.trim(), style: s.outlineStyle, whole: r.top - out >= 0 && r.left - out >= 0, round: parseFloat(s.borderTopLeftRadius) } : null;
    });
    // (The next key, or coming back to the window, is when it showed: a white box round the tab, cut off by the top of the screen.)
    for (const [at, press] of [['/about', '.site-tabs a[href^="/team"]'], ['/gallery', '.page-kinds label:nth-of-type(3)'], ['/faq', 'summary'], ['/events/codher', '.event-pager a:last-child']]) {
      await page.goto(base + at, { waitUntil: 'networkidle0' });
      await page.click(press);
      await wait(400);
      await page.keyboard.press('Shift');
      await page.keyboard.press('ArrowDown');
      await wait(80);
      assert.equal(await ring(), null, `${at}: ${press}`);
    }
    await page.goto(`${base}/team`, { waitUntil: 'networkidle0' });
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab');
      if (!i) continue; // (The way past the bar.)
      const r = await ring();
      assert.ok(r && r.style === 'solid' && r.whole && r.round >= 5, `by keyboard: ${JSON.stringify(r)}`);
    }
  }),

  check('the bar stays at the top; by keyboard, past it or along it', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/about`, { waitUntil: 'networkidle0' });
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to the content');
    await page.keyboard.press('Enter');
    await wait(80);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'content');
    await page.reload({ waitUntil: 'networkidle0' });
    const order = [];
    // Silent pages have no sound button; the journey link follows the nine editorial tabs.
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); order.push(bare(await page.evaluate(() => document.activeElement.getAttribute('href') ?? document.activeElement.getAttribute('aria-label')))); }
    assert.deepEqual(order, ['#content', '/archive', ...PAGES.map((p) => p[0]), '/journey']);
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.equal(ring, 'solid', 'the keyboard’s place is shown');
    await page.evaluate(() => scrollTo(0, 1500));
    await wait(80);
    assert.equal(await page.$eval('.site-bar', (b) => b.getBoundingClientRect().top), 0);
    await page.goto(`${base}/team#crew`, { waitUntil: 'networkidle0' });
    await wait(200);
    const under = await page.evaluate(() => document.querySelector('#crew').getBoundingClientRect().top - document.querySelector('.site-bar').getBoundingClientRect().bottom);
    assert.ok(under >= 0 && under < 140, `a place on a page isn’t under the bar (${under})`);
    // A domain of the crew's by its own address, on a laptop and on a phone: its name and its people are what is seen.
    for (const size of [DESK, PHONE]) {
      await page.setViewport(size);
      await page.goto('about:blank');
      await page.goto(`${base}/team#events-and-functioning`, { waitUntil: 'networkidle0' });
      await wait(200);
      const to = await page.evaluate(() => { const shown = (l) => l.find((e) => e.getClientRects().length), h = shown([document.getElementById('events-and-functioning'), document.querySelector('[data-domain="events-and-functioning"] h3')]), at = document.createRange(); at.selectNodeContents(h); return { says: h.textContent, name: at.getBoundingClientRect().top - document.querySelector('.site-bar').getBoundingClientRect().bottom, face: shown([...document.querySelectorAll('img[alt="Ananyalakshmi V K"]')]).getBoundingClientRect().top < innerHeight }; });
      assert.ok(/^(04)?Events and Functioning$/i.test(to.says) && to.name >= 0 && to.name < 140 && to.face, `${size.width}: ${JSON.stringify(to)}`);
    }
  }),

  check('addresses shared before still arrive: /archive#faq is /faq, an event’s its page, a domain’s the team', async (page) => {
    for (const [from, to] of [['about', '/about'], ['programmes', '/events'], ['prodigy-events', '/events/prodigy'], ['gallery', '/gallery'], ['team', '/team'], ['alumni', '/alumni'], ['newsletter', '/newsletter'], ['faq', '/faq'], ['contact', '/contact'], ['codher', '/events/codher'], ['marketing', '/team#marketing'], ['constructor', '/archive#constructor']]) {
      await page.goto('about:blank');
      await page.goto(`${base}/archive#${from}`, { waitUntil: 'load' }).catch(() => {});
      await page.waitForFunction((to) => location.pathname.replace(/(.)\/$/, '$1') + location.hash === to && document.readyState === 'complete', { timeout: 6000 }, to);
    }
  }),

  check('the gallery, one kind at a time, by press and by keyboard', async (page) => {
    await page.setViewport(DESK);
    await page.goto(`${base}/gallery`, { waitUntil: 'networkidle0' });
    const shown = () => page.$$eval('.chapter-gallery figure', (l) => l.filter((f) => f.getBoundingClientRect().height).map((f) => f.dataset.category));
    assert.equal((await shown()).length, 15);
    for (const kind of ['events', 'workshops', 'competitions', 'social']) {
      const label = await page.evaluateHandle((k) => document.querySelector(`.page-kinds input[value="${k}"]`).closest('label'), kind);
      const n = await label.evaluate((l) => +l.querySelector('small').textContent);
      await label.click();
      const now = await shown();
      assert.equal(now.length, n);
      assert.ok(now.every((k) => k === kind), kind);
    }
    await page.focus('.page-kinds input[value="social"]');
    await page.keyboard.press('ArrowRight');
    assert.equal((await shown()).length, 15, 'the arrow keys go round to all of them');
  }),

  check('none of the journey is asked for, and little script', async (page) => {
    const client = await page.createCDPSession();
    await client.send('Network.enable');
    const got = {};
    client.on('Network.responseReceived', (e) => { got[e.requestId] = { url: e.response.url, type: e.type, len: 0 }; });
    client.on('Network.loadingFinished', (e) => { if (got[e.requestId]) got[e.requestId].len = e.encodedDataLength; });
    await page.setViewport(DESK);
    for (const [path] of PAGES) {
      for (const k of Object.keys(got)) delete got[k];
      await page.goto(base + path, { waitUntil: 'networkidle0' });
      const list = Object.values(got);
      assert.deepEqual(list.filter((r) => /\.(mp3|mp4|webm|glb|gltf)|\/data\/|\/models\/|\/audio\/|campus/.test(r.url)).map((r) => r.url), [], path);
      assert.equal(await page.$('canvas'), null, `${path}: no canvas`);
      const code = await page.evaluate(async () => (await Promise.all([...document.scripts].filter((s) => s.src).map((s) => fetch(s.src).then((r) => r.text())))).join('\n'));
      assert.ok(!/WebGLRenderer|ScrollTrigger|lenis-smooth/.test(code), `${path}: no 3D or scroll engine in its script`);
    }
    await client.detach();
  }),

  check('without script: everything is there to read, and the links lead on', async (page) => {
    await page.setJavaScriptEnabled(false);
    await page.setViewport(DESK);
    for (const [path, , h1] of PAGES) {
      await page.goto(base + path, { waitUntil: 'load' });
      const html = await page.content();
      assert.ok(html.includes(h1.replace('&', '&amp;')) && html.includes('site-tabs'), path);
    }
    await Promise.all([page.waitForNavigation(), page.click(`.site-tabs ${link('/team')}`)]);
    assert.ok(bare(page.url()).endsWith('/team'));
  }),

  check('nothing the chapter says was lost: every line of the complete edition is on a page', async (page) => {
    // (The complete edition is what a browser without WebGL is given at /journey.)
    await page.evaluateOnNewDocument(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await page.goto(`${base}/journey`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.fallback === 'true', { timeout: 15000 });
    const all = await page.evaluate(() => ({ lines: [...document.querySelectorAll('#archive :is(p,dt,dd,li > span,li > strong,li > a,h2,h3,h4,summary,figcaption,address > span,time)')].filter((e) => !e.querySelector('p,li')).map((e) => e.textContent), links: [...document.querySelectorAll('#archive a')].map((a) => a.getAttribute('href')).filter((h) => !h.startsWith('#')), photos: [...document.querySelectorAll('#archive img[data-photo]')].map((i) => i.dataset.photo) }));
    all.links = all.links.map(bare);
    const slugs = [...new Set(all.links.filter((h) => h.startsWith('/events/')))];
    const have = { text: '', links: new Set(), photos: new Set() };
    for (const path of [...PAGES.map((p) => p[0]), ...slugs]) {
      const html = await (await fetch(base + path)).text();
      const got = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style').forEach((s) => s.remove()); return { text: d.body.textContent, links: [...d.querySelectorAll('a')].map((a) => a.getAttribute('href')), photos: [...d.querySelectorAll('img[data-photo]')].map((i) => i.dataset.photo) }; }, html);
      have.text += ` ${plain(got.text)}`;
      got.links.forEach((l) => have.links.add(bare(l)));
      got.photos.forEach((l) => have.photos.add(l));
    }
    const lines = [...new Set(all.lines.map(plain).filter(Boolean))];
    assert.ok(lines.length > 200, `${lines.length} lines`);
    assert.deepEqual(lines.filter((l) => !have.text.includes(l)), [], 'every line');
    assert.deepEqual([...new Set(all.links)].filter((l) => !have.links.has(l)), [], 'every link');
    assert.deepEqual([...new Set(all.photos)].filter((l) => !have.photos.has(l)), [], 'every photograph');
    console.log(`      (${lines.length} lines, ${new Set(all.links).size} links, ${new Set(all.photos).size} photographs)`);
  }),

  check('found: the pages are in the sitemap', async () => {
    const map = await (await fetch(`${base}/sitemap.xml`)).text();
    for (const [path] of PAGES) assert.ok(new RegExp(`${path}/?</loc>`).test(map), path);
  }),
]);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join('; ')}` : '\nall passed');
process.exit(failures.length ? 1 : 0);
