#!/usr/bin/env node
/**
 * Which events still need the link to their report (src/content/reports.ts), and whether the ones given can be opened.
 *
 *   npm run reports           says which are missing, and tries each link as somebody who isn't signed in
 *   node scripts/reports.mjs --quiet   (before a build) only what is missing or wrong; nothing is fetched
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const load = async (file) => {
  const { outputText } = ts.transpileModule(readFileSync(join(process.cwd(), file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
};
const { REPORTS, isReportLink } = await load('src/content/reports.ts');
const events = [...readFileSync(join(process.cwd(), 'src/content/events.ts'), 'utf8').matchAll(/^ {4}slug: '([^']+)',\n {4}title: '([^']+)'/gm)].map(([, slug, title]) => ({ slug, title, href: (REPORTS[slug] ?? '').trim() }));

const missing = events.filter((e) => !e.href);
const wrong = events.filter((e) => e.href && !isReportLink(e.href));
const strays = Object.keys(REPORTS).filter((slug) => !events.some((e) => e.slug === slug));
console.log(`[reports] ${events.length - missing.length - wrong.length} of ${events.length} events have their report`);
if (missing.length) console.log(`[reports] no link yet for: ${missing.map((e) => e.title).join(', ')}  (src/content/reports.ts)`);
for (const e of wrong) console.warn(`[reports] ${e.title}: not a Google Drive link, so it isn't shown: ${e.href}`);
for (const slug of strays) console.warn(`[reports] "${slug}" is not an event`);

if (!process.argv.includes('--quiet')) {
  for (const e of events.filter((x) => isReportLink(x.href))) {
    // (Drive answers a stranger with its sign-in page when a file isn't shared with everyone who has the link.)
    const open = await fetch(e.href, { redirect: 'follow' }).then((r) => (r.ok && !/accounts\.google\.com|ServiceLogin/.test(r.url) ? 'opens for anyone' : `can't be opened by everyone (${r.status}): share it with "Anyone with the link"`), () => 'could not be tried (no connection?)');
    console.log(`[reports] ${e.title}: ${open}`);
  }
}
