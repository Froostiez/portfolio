import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  const own = new URL(baseURL!).origin;
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => { throw new Error(`blocked by the security policy: ${e.effectiveDirective} ${e.blockedURI}`); }));
  page.on('pageerror', (e) => { throw e; });
  await page.route((u) => u.origin !== own && u.protocol.startsWith('http'), (r) => r.abort());
});

test('language switch works and is kept on the next page', async ({ page }) => {
  await page.goto('./about/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.locator('.nav .lang').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.lead[data-l="en"]')).toBeVisible();
  await expect(page.locator('.lead[data-l="fr"]')).toBeHidden();
  await page.goto('./contact/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('phone menu opens, closes with Escape and leads to a page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu button only exists on phones');
  await page.goto('./');
  const burger = page.locator('.nav .burger');
  await burger.click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await expect(burger).toBeFocused();
  await burger.click();
  await page.locator('#mobile-menu a', { hasText: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/?$/);
});

test('every project card is shown and a demo video opens and closes', async ({ page }) => {
  await page.goto('./projects/');
  expect(await page.locator('.card.project').count()).toBeGreaterThanOrEqual(8);
  const demo = page.locator('button.demo').first();
  await demo.scrollIntoViewIfNeeded();
  await demo.click();
  const dialog = page.locator('dialog.player');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('video')).toHaveAttribute('src', /\.mp4$/);
  await dialog.locator('.close').click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/projects\/$/);
});

test('photo viewer opens the full-size photo, moves on and closes', async ({ page }) => {
  await page.goto('./photo/');
  await page.locator('.shot').first().click();
  const viewer = page.locator('dialog.viewer');
  await expect(viewer).toBeVisible();
  const img = viewer.locator('figure img');
  const first = await img.getAttribute('src');
  expect(first).toMatch(/\/images\/photo\/[^/]+\.webp$/);
  expect(first).not.toMatch(/thumb/);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(900);
  await page.keyboard.press('ArrowRight');
  await expect(img).not.toHaveAttribute('src', first!);
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('photo tunnel opens and closes', async ({ page }) => {
  await page.goto('./photo/');
  await page.locator('[data-tunnel-open]').click();
  const tunnel = page.locator('dialog.tunnel');
  await expect(tunnel).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(tunnel).toBeVisible();
  await tunnel.locator('.t-close').click();
  await expect(tunnel).toBeHidden();
});

test('lab filters and cylinder view work', async ({ page }) => {
  await page.goto('./lab/');
  const cards = page.locator('main a[href*="/lab/"]:visible');
  const all = await cards.count();
  expect(all).toBeGreaterThan(0);
  const chip = page.locator('.chip:not([data-cat="all"])').first();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => cards.count()).toBeLessThan(all);
  await page.locator('.chip[data-cat="all"]').click();
  await expect.poll(() => cards.count()).toBe(all);
  await page.locator('button[data-view="cyl"]').click();
  await expect(page.locator('button[data-view="cyl"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cyl-scene')).toBeVisible();
  await page.locator('button[data-view="grid"]').click();
  await expect(page.locator('.cyl-scene')).toBeHidden();
});

test('the 3D project tells each chapter in plain text on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the scene is readable on a computer');
  await page.goto('projects/digital-thread-copilot/');
  const shown = page.locator('.fly-read [data-read]:visible');
  await expect(shown).toHaveCount(1);
  const first = await shown.locator('p:visible').innerText();
  await page.locator('.fly-index button').nth(6).click();
  await expect(shown).toHaveAttribute('data-read', '6', { timeout: 20_000 });
  expect(await shown.locator('p:visible').innerText()).not.toBe(first);
});

test('home says who I am, and one gesture leads to the first project', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.who')).toContainText('Ferdinand Lacroix');
  await expect(page.locator('.who')).toBeInViewport();
  await page.locator('main a[href$="projects"]').click();
  await expect(page).toHaveURL(/\/projects\/?$/);
  await page.locator('.pr-skip').click();
  const card = page.locator('.grid > .project').first();
  await expect(card).toBeInViewport({ ratio: 0.4, timeout: 10_000 });
  // settled just under the menu, not behind it
  const gap = () => page.evaluate(() => document.querySelector('.grid > .project')!.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom);
  await expect.poll(gap, { timeout: 10_000 }).toBeLessThan(40);
  await page.waitForTimeout(1200);
  expect(await gap()).toBeGreaterThanOrEqual(0);
});

test('a phone held sideways also reaches the projects, and home keeps its text clear of the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  for (const [width, height] of [[915, 360], [740, 360]]) {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    const top = await page.locator('h1').evaluate((h) => h.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom);
    expect(top).toBeGreaterThanOrEqual(0);
    await expect(page.locator('main a[href$="projects"]')).toBeInViewport({ ratio: 1 });
    await page.goto('./projects/');
    await page.locator('.pr-skip').click();
    const card = page.locator('.grid > .project').first();
    await expect(card).toHaveCSS('opacity', '1', { timeout: 10_000 });
    await expect(card).toBeInViewport();
  }
});
