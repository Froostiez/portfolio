import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { pages } from './pages';

test('the sitemap lists every built page', () => {
  const built = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
  expect(pages.length).toBe(built.length);
});

/** True when a video holds a position box, or an image the camera data (EXIF) that can hold one. */
function mayTellWhere(path: string) {
  const s = readFileSync(path, 'latin1');
  // "loci" and "©xyz" are the two places where phones and editors write the position of a video
  if (path.endsWith('.mp4')) return /loci\0\0\0\0|\xa9xyz/.test(s) || /[+-]\d{2}\.\d{3,}[+-]\d{3}\.\d{3,}/.test(s);
  if (!path.endsWith('.webp')) return s.slice(0, 65536).includes('Exif\0\0') || s.includes('eXIf');
  const b = Buffer.from(s, 'latin1');
  for (let at = 12; at + 8 <= b.length; at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) % 2)) {
    if (b.toString('latin1', at, at + 4) === 'EXIF') return true;
  }
  return false;
}

test('published photos and videos do not tell where they were taken', () => {
  const media = readdirSync('dist', { recursive: true }).map(String).filter((f) => /\.(mp4|webp|jpe?g|png)$/i.test(f));
  expect(media.length).toBeGreaterThan(0);
  expect(media.filter((f) => mayTellWhere(`dist/${f}`))).toEqual([]);
});

for (const path of pages) {
  test(`opens without error: ${path}`, async ({ page, baseURL }) => {
    const is404 = path.includes('does-not-exist');
    const problems: string[] = [];
    const own = new URL(baseURL!).origin;
    page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(`console: ${m.text()}`);
    });
    // anything the security policy blocks is a broken feature
    await page.exposeFunction('reportBlocked', (what: string) => problems.push(`blocked by the security policy: ${what}`));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window as any).reportBlocked(`${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`)));
    page.on('response', (r) => {
      const main = r.request().isNavigationRequest();
      if (r.url().startsWith(own) && r.status() >= 400 && !(is404 && main)) problems.push(`${r.status()} ${r.url()}`);
    });
    // a page must not call any other site on its own (fonts, trackers...)
    await page.route((u) => u.origin !== own && u.protocol.startsWith('http'), (r) => {
      problems.push(`call to another site: ${r.request().url()}`);
      return r.abort();
    });

    const res = await page.goto(path, { waitUntil: 'load' });
    expect(res!.status()).toBe(is404 ? 404 : 200);
    await page.waitForTimeout(1200); // let the effects start

    await expect(page).toHaveTitle(/Ferdinand Lacroix/);
    const policy = await page.locator('meta[http-equiv="content-security-policy" i]').getAttribute('content');
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toMatch(/script-src[^;]*unsafe/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}
