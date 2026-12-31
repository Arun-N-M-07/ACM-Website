/**
 * Every test of the site, with one command, against a site that is already running (a production build
 * for preference: npm run build && npm start).
 *
 *   npm run qa -- [http://localhost:3000] [names…]      e.g.  npm run qa -- http://localhost:3100 pages controls
 *
 * Three at a time (each is a browser of its own), then, by themselves, those whose result depends on how
 * busy the computer is. Each has a time limit. What every test said is kept in <out>/<name>.log.
 * It ends with 1 if anything failed.
 */
import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) ?? 'http://localhost:3000').replace(/\/$/, '');
const only = args.filter((a) => !/^https?:/.test(a));
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = process.env.OUT ?? '/tmp/acm-qa';
mkdirSync(out, { recursive: true });

const site = [base];
const journey = [`${base}/journey?debug`];
/** Name, what it is given, and the most seconds it may take. */
const TESTS = [
  // Read as Page, and the way in
  ['photos', site, 180],
  ['pages', site, 180],
  ['event-pages', site, 180],
  ['returning', site, 240],
  ['offer', site, 420],
  ['editorial-crew', site, 240],
  ['events-editorial', site, 720],
  ['browsers', site, 420],
  // The journey
  ['rest', site, 240],
  ['interaction', site, 300],
  ['site-refinements', site, 240],
  ['opening-scroll', [], 30],
  ['current-view-entry', site, 420],
  ['explore-portal', site, 420],
  ['events', site, 600],
  ['events-control', site, 600],
  ['events-hint', site, 420],
  ['events-motion', site, 300],
  ['events-selection', site, 420],
  ['events-way-out', site, 420],
  ['events-visual', site, 420],
  ['crew-portraits', journey, 480],
  ['audio-lifecycle', site, 120],
];
const ALONE = [
  ['controls', site, 420],
  ['clock-strip', site, 180],
  ['ending', site, 480],
  ['beads', site, 300],
  ['ice', site, 300],
  ['sound', site, 300],
  ['phone-pace', site, 180],
  ['mobile-stress', site, 900],
];

const NO_PICTURES = new Set(['photos', 'rest', 'audio-lifecycle', 'phone-pace']);

const run = ([name, given, most]) =>
  new Promise((done) => {
    const log = path.join(out, `${name}.log`);
    const file = openSync(log, 'w');
    const from = Date.now();
    let late = false;
    // (Their pictures and results, for those that keep some.)
    const kept = given.length && !NO_PICTURES.has(name) ? [path.join(out, name)] : [];
    const child = spawn(process.execPath, [path.join(here, `${name}.mjs`), ...given, ...kept], { cwd: root, stdio: ['ignore', file, file] });
    const limit = setTimeout(() => {
      late = true;
      child.kill('SIGKILL');
    }, most * 1000);
    child.on('close', (code) => {
      clearTimeout(limit);
      closeSync(file);
      const ok = code === 0 && !late;
      const seconds = Math.round((Date.now() - from) / 1000);
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(20)} ${String(seconds).padStart(4)} s${late ? `  (stopped: more than ${most} s)` : ''}`);
      if (!ok) console.log(readFileSync(log, 'utf8').trim().split('\n').slice(-12).map((l) => `        ${l.slice(0, 220)}`).join('\n'));
      done({ name, ok });
    });
  });

const up = await fetch(base).then((r) => r.ok, () => false);
if (!up) {
  console.error(`Nothing answers at ${base}. Start the site first: npm run build && npm start`);
  process.exit(1);
}
const wanted = (t) => !only.length || only.includes(t[0]);
const unknown = only.filter((n) => ![...TESTS, ...ALONE].some((t) => t[0] === n));
if (unknown.length) {
  console.error(`No such test: ${unknown.join(', ')}`);
  process.exit(1);
}
const results = [];
const queue = TESTS.filter(wanted);
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) results.push(await run(t));
  }),
);
for (const t of ALONE.filter(wanted)) results.push(await run(t));

const failed = results.filter((r) => !r.ok).map((r) => r.name);
console.log(failed.length ? `\n${failed.length} of ${results.length} failed: ${failed.join(', ')}  (what they said: ${out})` : `\nAll ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
