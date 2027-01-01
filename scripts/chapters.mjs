#!/usr/bin/env node
/**
 * The pictures Explore shows for the journey's chapters (public/chapters), taken from the journey itself.
 *
 *   npm run chapters -- [http://localhost:3000]
 *
 * With the site running, and Google Chrome. Only to be run when a chapter has come to look different: what it makes is kept
 * in the repository. Each is a frame of the journey with nothing over it, cut close and made small: under 12 KB.
 */
import { mkdirSync, statSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const out = 'public/chapters';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Where each is: a beat of the film, or a place after it. How much of the frame's width is kept, centred where; how much lighter. */
const CHAPTERS = {
  arrival: { beat: -11, keep: 0.86, at: [0.5, 0.52] },
  story: { beat: 13, keep: 0.62, at: [0.47, 0.52] },
  ceg: { beat: 97 },
  ascent: { beat: 147, keep: 0.94 },
  descent: { beat: 169, keep: 0.8, at: [0.5, 0.52] },
  events: { place: () => { const a = window.__acm; a.jump(a.events.hubRest); }, keep: 0.7, at: [0.5, 0.52], light: 1.35 },
  portal: { place: () => { const a = window.__acm; a.jump(a.segments.portal.end - 0.0002); }, keep: 0.62 },
  teams: { key: 'n', keep: 0.86 },
};

mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto(`${base}/journey?debug`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.loader[data-state="ready"]', { timeout: 120000 });
await page.click('[aria-label="Enter silently"]');
await wait(3500);
await page.addStyleTag({ content: '.topbar,.journey-line,.intro-layer,.travel-cue,.evx,.teams-hud,.portal-hold,.domain-detail,.journey-end{display:none!important}.fx-grain{opacity:0!important}' });
for (const [id, { beat, place, key, keep = 1, at = [0.5, 0.5], light = 1 }] of Object.entries(CHAPTERS)) {
  if (beat !== undefined) await page.evaluate((t) => window.__acm.intro.at(t), beat);
  else if (place) await page.evaluate(place);
  else {
    // Through the portal, and on to the first of the Crew.
    await page.keyboard.press(key);
    await page.waitForFunction(() => window.__acm.teams.snapshot().state === 'teamsActive', { timeout: 20000 });
    await wait(2600);
    await page.keyboard.press(key);
  }
  await wait(2800);
  const [w, h] = [Math.round(1280 * keep), Math.round(800 * keep)];
  const edge = (size, kept, middle) => Math.max(0, Math.min(size - kept, Math.round(middle * size - kept / 2)));
  const file = `${out}/${id}.webp`;
  await sharp(await page.screenshot()).extract({ left: edge(1280, w, at[0]), top: edge(800, h, at[1]), width: w, height: h }).resize(400, 250).modulate({ brightness: light }).webp({ quality: 78, effort: 6, smartSubsample: true }).toFile(file);
  console.log(`${file}  ${(statSync(file).size / 1024).toFixed(1)} KB`);
}
await browser.close();
