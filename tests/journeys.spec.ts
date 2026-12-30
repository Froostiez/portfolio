import { expect, test, type Page } from '@playwright/test';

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

test('Escape closes the phone menu even before its opening starts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu button only exists on phones');
  await page.goto('./');
  // both in the same task, before the browser draws: what a slow device sometimes does
  await page.locator('.nav .burger').evaluate((b: HTMLButtonElement) => { b.click(); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await page.locator('.nav .burger').click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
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

// Without a graphics card the 3D draws about one image per second, or less: a smaller window and long limits.
const slow3d = async (page: Page, isMobile: boolean) => {
  test.setTimeout(240_000);
  if (!isMobile) await page.setViewportSize({ width: 960, height: 600 });
};

test('the lab opens in 3D, and the switch changes version and stops the previous one', async ({ page, isMobile }) => {
  await slow3d(page, isMobile);
  const [first, second] = isMobile ? ['matiere', 'bocaux'] : ['bocaux', 'matiere'];
  const heavy: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/scenes/bocaux/')) heavy.push(r.url()); });
  // the tests have no graphics card: as a visitor who chose the 3D on a past visit
  await page.addInitScript((v) => { if (!localStorage.getItem('lab-version')) localStorage.setItem('lab-version', v); }, first!);
  await page.goto('./lab/#foret');
  await expect(page.locator('[data-to="photos"]')).toBeVisible();
  await expect(page.locator(`.world.${first}.ready`)).toBeVisible({ timeout: 90_000 });
  if (isMobile) expect(heavy, 'the jars are not downloaded on a phone').toEqual([]);
  await page.locator(`[data-to="${second}"]`).click();
  await expect(page.locator('.world')).toHaveCount(1);
  await expect(page.locator(`.world.${second}.ready`)).toBeVisible({ timeout: 90_000 });
  await expect(page).toHaveURL(/#foret$/);   // same experiment in the other version
  // the photos are offered on every device, and stop the 3D
  await page.locator('[data-to="photos"]').click();
  await expect(page.locator('.world')).toHaveCount(1);
  await expect(page.locator('.photos')).toBeVisible();
  await expect(page.locator('.photos .why')).toBeHidden();
  await page.locator('[data-to="liste"]').click();
  await expect(page.locator('.world')).toHaveCount(0);
  await expect(page.locator('.lab-grid')).toBeVisible();
  await page.goto('./about/');
  await page.goto('./lab/');   // the last choice is kept
  await expect(page.locator('.lab-grid')).toBeVisible();
  await expect(page.locator('.world')).toHaveCount(0);
});

test('an experiment opens from the matter version', async ({ page, isMobile }) => {
  await slow3d(page, isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });   // short transformations: software WebGL draws few frames per second
  await page.goto('./lab/');
  await page.locator('[data-to="matiere"]').click();
  await expect(page.locator('.matiere.ready')).toBeVisible({ timeout: 90_000 });
  await page.locator('.matiere .open').click();
  await page.locator('.matiere .panel button', { hasText: 'Pétales' }).click();
  await expect(page).toHaveURL(/#petales$/, { timeout: 90_000 });
  await page.locator('.matiere .enter').click();
  await page.locator('.matiere .dl').click();
  await expect(page).toHaveURL(/\/lab\/petales\/$/);
});

test('without a graphics card the lab opens as photos, and a vessel opens its experiment', async ({ page, isMobile }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (/\/scenes\/(?!photos)/.test(r.url())) asked.push(r.url()); });
  await page.goto('./lab/');
  const vessel = page.locator('.photos a[data-slug="petales"]');
  await expect(page.locator('.photos')).toBeVisible();
  await expect(page.locator('.photos a')).toHaveCount(18);
  await expect(page.locator('.photos .why')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 'nothing to scroll').toBeLessThanOrEqual(0);
  if (isMobile) {
    await expect(vessel).not.toBeInViewport();
    const at = page.locator('.photos .at'), next = page.locator('.photos .turn button').last();
    await expect(at).toHaveText('1 / 18');
    while (!(await vessel.evaluate((a) => Math.abs(a.getBoundingClientRect().left + a.getBoundingClientRect().width / 2 - innerWidth / 2) < 2))) {
      const before = await at.textContent();
      await next.click();
      await expect(at).not.toHaveText(before!);
      await page.waitForTimeout(500);   // the vessel comes to rest
    }
  } else {   // every vessel is in sight
    for (const a of await page.locator('.photos a').all()) await expect(a).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.locator('.photos .wide').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(vessel).toBeInViewport({ ratio: 0.9 });
  expect(asked, 'nothing of the 3D is downloaded').toEqual([]);
  await vessel.click();
  await expect(page).toHaveURL(/\/lab\/petales\/$/);
});

test('the picture of the lab grows under the wheel and goes back by itself', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone shows one photo per vessel');
  test.setTimeout(120_000);   // the zoom advances frame by frame: long without a graphics card
  await page.addInitScript(() => localStorage.setItem('lab-version', 'photos'));
  await page.goto('lab/');
  const world = page.locator('.photos'), vessel = page.locator('.photos a[data-slug="foret"]');
  const width = () => page.locator('.photos .wide').evaluate((i) => i.getBoundingClientRect().width);
  await expect(world).toBeVisible();
  const whole = await width();

  await vessel.hover();
  await page.mouse.wheel(0, -400);
  await expect.poll(width).toBeGreaterThan(whole * 1.5);
  await expect(world).not.toHaveClass(/zoomed/, { timeout: 40_000 });
  expect(await width()).toBeCloseTo(whole, 0);

  // press and hold: the picture grows until the button is let go, and the vessel does not open
  await page.mouse.down();
  await expect.poll(width).toBeGreaterThan(whole * 1.5);
  await page.mouse.up();
  await expect(world).not.toHaveClass(/zoomed/, { timeout: 40_000 });
  await expect(page).toHaveURL(/lab\/$/);

  await vessel.click();
  await expect(page).toHaveURL(/lab\/foret\/$/);
});

test('lab filters and cylinder view work', async ({ page, isMobile }) => {
  await page.goto('./lab/#liste');
  if (isMobile) {   // folded behind one button on a phone
    await expect(page.locator('.controls')).toBeHidden();
    await page.locator('.fold').click();
  }
  const cards = page.locator('main a[href*="/lab/"]:visible');
  const all = await cards.count();
  expect(all).toBeGreaterThan(0);
  const chip = page.locator('.chip:not([data-cat="all"])').first();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => cards.count()).toBeLessThan(all);
  if (isMobile) await expect(page.locator('.fold .on')).toHaveText('1');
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

test('the opening of the home page never brings a scrollbar', async ({ page }) => {
  test.setTimeout(120_000);   // the opening advances frame by frame: long without a graphics card
  // sizes read on every frame: a scrollbar would shift the page, then vanish when the opening ends
  await page.addInitScript(() => {
    const w = window as unknown as { extra: number; frames: number };
    w.extra = w.frames = 0;
    const read = () => {
      if (document.querySelector('.site-opening.ready')) {
        w.frames++;
        for (const e of [document.documentElement, document.body]) w.extra = Math.max(w.extra, e.scrollHeight - e.clientHeight);
      }
      requestAnimationFrame(read);
    };
    read();
  });
  await page.goto('./');
  await expect(page.locator('.site-opening')).toHaveCount(0, { timeout: 90_000 });
  const { extra, frames } = await page.evaluate(() => { const w = window as unknown as { extra: number; frames: number }; return { extra: w.extra, frames: w.frames }; });
  expect(frames).toBeGreaterThan(5);
  expect(extra).toBe(0);
});

test('home says who I am, and one gesture leads to the first project', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Escape'); // skips the opening of the first visit
  await expect(page.locator('.site-opening')).toHaveCount(0);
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

test('long card texts open in place on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a computer shows the whole text');
  for (const path of ['./lab/#liste', './projects/']) {
    await page.goto(path);
    // not in a slide that waits off screen: which texts are cut depends on the font of the system
    const more = page.locator('.read-more:not([inert] *):visible').first();
    const text = more.locator('xpath=preceding-sibling::p[@data-l="fr"]');
    const cut = await text.evaluate((p) => p.clientHeight);
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(await text.evaluate((p) => p.clientHeight)).toBeGreaterThan(cut);
    expect(await text.evaluate((p) => p.scrollHeight - p.clientHeight)).toBeLessThan(4);
    await expect(page).toHaveURL(new RegExp(path.slice(1) + '$')); // the card did not open
  }
});

test('the video hero plays the version made for the screen', async ({ page, isMobile }) => {
  await page.goto('./lab/hero-video/');
  const video = page.locator('.video-hero video');
  await expect(video).toHaveAttribute('src', isMobile ? /cascade-portrait\.mp4$/ : /cascade\.mp4$/);
  await page.locator('[data-clip="ski"]').click();
  await expect(video).toHaveAttribute('src', isMobile ? /ski-portrait\.mp4$/ : /ski\.mp4$/);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 10_000 }).toBeGreaterThan(1);
});

test('flow map answers to a long press and leads to the other flow field', async ({ page }) => {
  await page.goto('./lab/carte-de-flux/');
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  await page.mouse.down();
  await expect(page.locator('.hero-shell')).toHaveClass(/learned/); // the vortex started, the help text leaves
  await page.mouse.up();
  await page.locator('.twin').click();
  await expect(page).toHaveURL(/lab\/champ-de-flux/);
  await page.locator('.twin').click();
  await expect(page).toHaveURL(/lab\/carte-de-flux/);
});
