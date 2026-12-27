// Checks the content files while the site is built: a missing picture or translation stops the build
// with a clear message, instead of putting a broken card online. Called by src/pages/sitemap.xml.ts.
import { existsSync, readFileSync } from 'node:fs';
import { categories, experiments } from './experiments';
import { photos } from './photos';
import { projects, type ProjectKind } from './projects';

const kinds: ProjectKind[] = ['web', 'android', 'pro', 'course', 'lab'];
const titleStyles = ['vegamon', 'mysteria', 'fire', 'miette', 'dtc'];
const groups = ['brush-reveal', 'galerie', 'flux'];
const hasBlank = (list: string[] = []) => !list.length || list.some((t) => !t?.trim());

/** Width and height written in the header of a .webp file. */
function webpSize(path: string): [number, number] | null {
  const b = readFileSync(path);
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return null;
}

export function checkContent() {
  const errors: string[] = [];
  const text = (who: string, field: string, value?: string) => { if (!value?.trim()) errors.push(`${who}: "${field}" is empty`); };
  const file = (who: string, path?: string) => {
    if (path && !existsSync('public' + path)) errors.push(`${who}: file not found, public${path}`);
    return !!path && existsSync('public' + path);
  };

  for (const p of projects) {
    const who = `projects.ts, ${p.title || 'project without a title'}`;
    text(who, 'title', p.title);
    text(who, 'description', p.description);
    text(who, 'descriptionEn', p.descriptionEn);
    if (!/^\d{4}/.test(p.year ?? '')) errors.push(`${who}: "year" must start with a year, such as 2026`);
    if (!kinds.includes(p.kind)) errors.push(`${who}: "kind" must be one of ${kinds.join(', ')}`);
    if (hasBlank(p.stack)) errors.push(`${who}: "stack" is empty or has an empty item`);
    if (p.titleStyle && !titleStyles.includes(p.titleStyle)) errors.push(`${who}: "titleStyle" must be one of ${titleStyles.join(', ')}`);
    if (p.video && !p.videoPoster) errors.push(`${who}: "videoPoster" is missing, the demo button would have no picture`);
    if (p.link && !/^(https:\/\/|\/)/.test(p.link)) errors.push(`${who}: "link" must start with https:// or with /, not "${p.link}"`);
    if (p.linkLabel || p.linkLabelEn) { text(who, 'linkLabel', p.linkLabel); text(who, 'linkLabelEn', p.linkLabelEn); }
    for (const f of [p.logo, p.logoBack, p.watermark, p.background, p.backgroundAlt, p.titleImage, p.video, p.videoFr, p.videoPoster, p.videoPosterFr]) file(who, f);
    if (p.link?.startsWith('/')) {
      const path = p.link.replace(/\/$/, '');
      const lab = path.match(/^\/lab\/(.+)$/)?.[1];
      const found = lab ? experiments.some((e) => e.slug === lab) : existsSync(`src/pages${path}.astro`) || existsSync(`src/pages${path}/index.astro`);
      if (!found) errors.push(`${who}: no page at ${p.link}`);
    }
  }

  const seen = new Set<string>();
  for (const p of photos) {
    const who = `photos.ts, ${p.file}`;
    if (seen.has(p.file)) errors.push(`${who}: listed twice`);
    seen.add(p.file);
    text(who, 'alt.fr', p.alt?.fr);
    text(who, 'alt.en', p.alt?.en);
    const dir = '/images/photo/';
    if (file(who, `${dir}${p.file}.webp`)) {
      const size = webpSize(`public${dir}${p.file}.webp`);
      if (size && (size[0] !== p.w || size[1] !== p.h)) errors.push(`${who}: w and h say ${p.w} x ${p.h}, the file is ${size[0]} x ${size[1]}`);
    }
    for (const s of ['-thumb', '-thumb-s']) {
      if (!existsSync(`public${dir}${p.file}${s}.webp`)) errors.push(`${who}: thumbnail ${p.file}${s}.webp missing, run python scripts/thumbs.py`);
    }
    for (const v of p.variants ?? []) file(who, `${dir}${v}.webp`);
  }

  const slugs = new Set<string>();
  for (const e of experiments) {
    const who = `experiments.ts, ${e.slug || 'experiment without a slug'}`;
    text(who, 'slug', e.slug);
    if (slugs.has(e.slug)) errors.push(`${who}: slug used twice, one of the pages would disappear`);
    slugs.add(e.slug);
    if (!/^\d{4}-\d{2}/.test(e.date ?? '')) errors.push(`${who}: "date" must look like 2026-12`);
    if (!categories[e.category]) errors.push(`${who}: "category" must be one of ${Object.keys(categories).join(', ')}`);
    if (hasBlank(e.tags)) errors.push(`${who}: "tags" is empty or has an empty item`);
    if (![1, 2, 3].includes(e.stars)) errors.push(`${who}: "stars" must be 1, 2 or 3`);
    if (e.group && !groups.includes(e.group)) errors.push(`${who}: "group" must be one of ${groups.join(', ')}`);
    text(who, 'title', e.title);
    text(who, 'titleEn', e.titleEn);
    text(who, 'description', e.description);
    text(who, 'descriptionEn', e.descriptionEn);
    file(who, e.thumb);
  }

  if (errors.length) throw new Error(`The content is not complete:\n${errors.map((e) => `  - ${e}`).join('\n')}\n`);
}
