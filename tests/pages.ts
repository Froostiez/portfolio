import { readFileSync } from 'node:fs';

// Every page of the built sitemap, relative to the base path, plus the 404 page.
// A new lab experiment is therefore tested without touching this file.
const base = (process.env.BASE ?? '/').replace(/\/?$/, '/');
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
export const pages = [
  ...[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => './' + new URL(m[1]).pathname.slice(base.length)),
  './this-page-does-not-exist/',
];
