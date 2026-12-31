// Measure presented frames, not rAF callbacks: run alone against a production server.
// node scripts/qa/transition-pace.mjs [base] [output prefix]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const [, , base = 'http://localhost:4100', out = '/tmp/acm-dissolve/baseline'] = process.argv;
mkdirSync(path.dirname(out), { recursive: true });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
for (const [device, size] of [['retina', { width: 1496, height: 939, deviceScaleFactor: 2 }], ['phone', { width: 402, height: 740, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  try {
    const page = await browser.newPage();
    await page.setViewport(size);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const marks = () => addEventListener('DOMContentLoaded', () => {
      const m = document.querySelector('.mosaic');
      if (m) new MutationObserver(() => performance.mark('qa-' + (m.dataset.is ?? 'away'))).observe(m, { attributes: true, attributeFilter: ['data-is'] });
    });
    await page.evaluateOnNewDocument(marks);
    await page.goto(base + '/journey?debug', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.loader[data-state="ready"]', { timeout: 60000 });
    await page.click('[aria-label="Enter silently"]');
    await page.waitForFunction(() => window.__acm?.store.getState().phase === 'cinematic');
    await page.evaluate(() => window.__acm.teams.domain(6));
    await page.waitForFunction(() => Math.abs(window.__acm.teams.snapshot().c - 6) < 0.01 && !!document.querySelector('.passage-surface'));
    await pause(1500);
    const cdp = await browser.target().createCDPSession();
    await cdp.send('Tracing.start', { categories: 'viz,cc,gpu,blink,blink.user_timing,devtools.timeline,disabled-by-default-devtools.timeline.frame', transferMode: 'ReturnAsStream' });
    const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
    await page.keyboard.press('Space');
    await page.waitForFunction(() => location.pathname === '/archive' && document.readyState === 'complete' && !document.documentElement.hasAttribute('data-arriving'), { timeout: 15000 });
    await pause(100);
    await cdp.send('Tracing.end');
    const { stream } = await complete;
    let trace = '';
    for (;;) { const r = await cdp.send('IO.read', { handle: stream }); trace += r.data; if (r.eof) break; }
    await cdp.send('IO.close', { handle: stream });
    writeFileSync(out + '-' + device + '.trace.json', trace);
    const events = JSON.parse(trace).traceEvents;
    const phases = [];
    for (const [name, a, b] of [['cover', 'qa-closes', 'qa-stands'], ['reveal', 'qa-opens', 'qa-away']]) {
      const start = events.find((e) => e.name === a)?.ts, end = events.find((e) => e.name === b && e.ts > start)?.ts;
      assert.ok(start && end, `${device}: ${name} markers`);
      const frames = [...new Set(events.filter((e) => e.name === 'Display::DrawAndSwap' && e.ts >= start && e.ts <= end && e.ph !== 'E').map((e) => e.ts))].sort((a, b) => a - b);
      const gaps = frames.slice(1).map((t, i) => (t - frames[i]) / 1000).filter((g) => g > 1).sort((a, b) => a - b);
      assert.ok(gaps.length > 10, `${device}: enough presented frames to measure ${name}`);
      const paints = events.filter((e) => e.name === 'Paint' && e.ts >= start && e.ts <= end && e.dur);
      phases.push({ name, frames: frames.length, p95: gaps[Math.floor(gaps.length * .95)] ?? null, worst: gaps.at(-1) ?? null, over33ms: gaps.filter((g) => g > 33.4).length, paints: paints.length, paintMs: +paints.reduce((s, e) => s + e.dur / 1000, 0).toFixed(2) });
    }
    assert.deepEqual(errors, []);
    results.push({ device, phases });
    console.log(JSON.stringify(results.at(-1)));
  } finally { await browser.close(); }
}
writeFileSync(out + '.json', JSON.stringify(results, null, 2));
