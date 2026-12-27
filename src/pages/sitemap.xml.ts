// Sitemap pour Google : toutes les pages du site (sans la 404).
// Généré au build, servi à /portfolio/sitemap.xml. À déclarer une fois dans Google Search Console.
import type { APIRoute } from 'astro';
import { checkContent } from '../content/check';
import { experiments } from '../content/experiments';

const pages = ['/', '/projects/', '/projects/racketlab/', '/projects/digital-thread-copilot/', '/lab/', '/photo/', '/about/', '/contact/', ...experiments.map((e) => `/lab/${e.slug}/`)];

export const GET: APIRoute = ({ site }) => {
  checkContent(); // stops the build when a picture or a translation is missing
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = pages.map((p) => `  <url><loc>${new URL(base + p, site).href}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
