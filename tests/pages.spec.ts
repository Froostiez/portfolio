import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { pages } from './pages';

test('the sitemap lists every built page', () => {
  const built = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
  expect(pages.length).toBe(built.length);
});

test('published videos do not hold a GPS position', () => {
  const videos = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.mp4'));
  expect(videos.length).toBeGreaterThan(0);
  const located = videos.filter((f) => /[+-]\d{2}\.\d{3,}[+-]\d{3}\.\d{3,}/.test(readFileSync(`dist/${f}`, 'latin1')));
  expect(located).toEqual([]);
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
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}
