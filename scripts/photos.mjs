#!/usr/bin/env node
/**
 * The site's photographs, cut to the sizes they are shown at.
 *
 *   npm run photos            (also runs by itself before `dev` and `build`)
 *   npm run photos -- --all   cut every one again
 *
 * The photographs under public/media are kept as they were supplied — some are 6000 pixels wide — and are never sent to a
 * visitor. This makes the files that are: AVIF, and WebP for the browsers without it, at a few widths each, in
 * public/photos; and the tables the pages read (src/content/generated: photos.json, what was cut; photos-tiny.json, each
 * photograph in sixteen pixels. components/editorial/Photo).
 *
 * They are made here, once, and kept in the repository, rather than by the server when somebody first asks for them: that
 * first visitor waited for a 6000-pixel photograph to be opened, resized and encoded, once for every size and format.
 *
 * Every file's name carries a mark of its photograph and of these settings, so browsers may keep it for good (next.config):
 * change either, and it is a new file. Only what has changed is cut again.
 *
 * To add a photograph: put it in one of the folders below, and run this.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const root = process.cwd();
const publicDir = join(root, 'public');
const outDir = join(publicDir, 'photos');
const tableFile = join(root, 'src', 'content', 'generated', 'photos.json');
const tinyFile = join(root, 'src', 'content', 'generated', 'photos-tiny.json');

/** Close to the original at the size it is shown (SSIM 0.95 – 0.98), at about a third of the bytes. */
const AVIF = { quality: 60, effort: 6, chromaSubsampling: '4:2:0' };
const WEBP = { quality: 80, effort: 6, smartSubsample: true };
/** Bumped when the way they are cut changes, so that every one is cut again. */
const RECIPE = 1;

/**
 * The crew's wall shows each face close: 1.8 times nearer, about the face (its place found once, by scripts/crew-portraits).
 * That is cut here, so that the two thirds of the photograph outside the frame are not sent to be hidden.
 */
const CREW_CLOSER = 1.8;
const faces = (() => {
  const file = join(root, 'src', 'content', 'generated', 'crew-portraits.json');
  const members = existsSync(file) ? Object.values(JSON.parse(readFileSync(file, 'utf8')).members) : [];
  return new Map(members.map((m) => [m.source.file, m.face]));
})();

/** Where the photographs are, and the widths each kind is needed at (never wider than the photograph itself). */
const FOLDERS = [
  { dir: 'media/explore/gallery', as: 'gallery', widths: [400, 800, 1200, 1600] },
  { dir: 'media/events', as: 'event', widths: [400, 800, 1200, 1600] },
  { dir: 'media/about', as: 'about', widths: [400, 800, 1200, 1600] },
  { dir: 'media/team/Faculty', as: 'faculty', widths: [400, 800, 1200] },
  { dir: 'media/crew/originals', as: 'crew', widths: [200, 400, 800], crop: (file, w, h) => closer(faces.get(file), w, h) },
];

function closer(face, w, h) {
  if (!face) return null;
  const width = Math.round(w / CREW_CLOSER);
  const height = Math.round(h / CREW_CLOSER);
  return { left: Math.round(face.cx * (w - width)), top: Math.round(face.cy * (h - height)), width, height };
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const table = {};
const tinies = {};
const wanted = new Set();
const jobs = [];
const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
const before = read(tableFile);
const tinyBefore = read(tinyFile);
const all = process.argv.includes('--all');

for (const folder of FOLDERS) {
  const dir = join(publicDir, folder.dir);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    if (!/\.(jpe?g|png|webp|avif)$/i.test(file) || file.startsWith('.')) continue;
    const src = `/${folder.dir}/${file}`;
    const bytes = readFileSync(join(dir, file));
    const mark = createHash('sha256').update(bytes).update(JSON.stringify([RECIPE, AVIF, WEBP, folder.widths, folder.crop ? [CREW_CLOSER, faces.get(file) ?? null] : 0])).digest('hex').slice(0, 8);
    const id = `${folder.as}-${slug(basename(file, extname(file)))}-${mark}`;
    const was = before[src];
    const files = (widths) => widths.flatMap((w) => [`${id}-${w}.avif`, `${id}-${w}.webp`]);
    if (!all && was?.id === id && tinyBefore[src] && files(was.widths).every((f) => existsSync(join(outDir, f)))) {
      table[src] = was;
      tinies[src] = tinyBefore[src];
      files(was.widths).forEach((f) => wanted.add(f));
    } else {
      table[src] = tinies[src] = null; // (keeps the order)
      jobs.push({ src, bytes, id, folder, file, files });
    }
  }
}

if (jobs.length) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    // (sharp comes with Next. Without it, what is already cut still serves.)
    console.warn(`[photos] sharp is not installed: ${jobs.length} photograph(s) not cut — ${jobs.map((j) => j.file).join(', ')}`);
    process.exit(0);
  }
  sharp.concurrency(2);
  mkdirSync(outDir, { recursive: true });
  const cut = async ({ src, bytes, id, folder, file, files }) => {
    // Turned the way it was taken; then the frame.
    let photo = sharp(await sharp(bytes).rotate().toBuffer());
    let { width, height } = await photo.metadata();
    const frame = folder.crop?.(file, width, height);
    if (frame) {
      photo = sharp(await photo.extract(frame).png().toBuffer());
      ({ width, height } = frame);
    }
    const widths = [...new Set(folder.widths.map((w) => Math.min(w, width)))];
    for (const w of widths) {
      const at = photo.clone().resize(w, null, { kernel: 'lanczos3' });
      await Promise.all([at.clone().avif(AVIF).toFile(join(outDir, `${id}-${w}.avif`)), at.clone().webp(WEBP).toFile(join(outDir, `${id}-${w}.webp`))]);
    }
    // The photograph in sixteen pixels: what stands in its place until it comes.
    const tiny = await photo.clone().resize(16).webp({ quality: 40 }).toBuffer();
    files(widths).forEach((f) => wanted.add(f));
    table[src] = { id, w: width, h: height, widths };
    tinies[src] = `data:image/webp;base64,${tiny.toString('base64')}`;
  };
  const queue = [...jobs];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await cut(j); }));
}

// What no photograph uses any more goes (only this script's own files are here).
if (existsSync(outDir)) for (const f of readdirSync(outDir)) if (/-[0-9a-f]{8}-\d+\.(avif|webp)$/.test(f) && !wanted.has(f)) rmSync(join(outDir, f));

mkdirSync(join(root, 'src', 'content', 'generated'), { recursive: true });
for (const [file, data] of [[tableFile, table], [tinyFile, tinies]]) {
  const text = `{\n${Object.entries(data).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`;
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
}
console.log(`[photos] ${Object.keys(table).length} photograph(s), ${jobs.length} cut now`);
