import { expect, test, type Page } from '@playwright/test';

// What a visitor sees when something goes wrong: never a mute black screen.

async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as any;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
      return type.startsWith('webgl') ? null : get.call(this, type, ...rest);
    } as any;
  });
}

test('silk background falls back to a gradient when the graphics context is lost', async ({ page }) => {
  await page.goto('./projects/');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('.pr canvas')!.getContext('webgl')!;
    gl.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.pr')).toHaveClass(/pr-nogl/);
});

test('silk background is redrawn after a resize with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./projects/');
  await page.waitForTimeout(300);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height + 56 });
  await page.waitForTimeout(400);
  const bright = await page.evaluate(() => new Promise<number>((done) => {
    // the picture is kept only until the next frame: copy it right after a resize event
    dispatchEvent(new Event('resize'));
    const src = document.querySelector<HTMLCanvasElement>('.pr canvas')!;
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d')!; x.drawImage(src, 0, 0, 64, 64);
    done(Math.max(...x.getImageData(0, 0, 64, 64).data.filter((_, i) => i % 4 === 2)));
  }));
  expect(bright).toBeGreaterThan(60);
});

test('tunnel explains itself without WebGL', async ({ page }) => {
  await withoutWebGL(page);
  await page.goto('./photo/');
  await page.locator('[data-tunnel-open]').click();
  await expect(page.locator('.t-fail [data-l="fr"]')).toBeVisible();
  await page.locator('.t-close').click();
  await expect(page.locator('dialog.tunnel')).toBeHidden();
});

test('photo viewer says when a photo cannot be loaded', async ({ page }) => {
  await page.route(/\/images\/photo\/(?!.*-thumb)[^/]+\.webp$/, (r) => r.abort());
  await page.goto('./photo/');
  await page.locator('.shot').first().click();
  await expect(page.locator('.viewer figcaption')).toContainText('n’a pas pu être chargée');
});

test('flow map shows a still picture when the graphics context is lost', async ({ page }) => {
  await page.goto('./lab/carte-de-flux/');
  await expect(page.locator('.still')).toBeHidden();
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('.hero-shell canvas')!.getContext('webgl2')!;
    gl.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.still')).toBeVisible();
  await expect.poll(() => page.locator('.still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('the lab shows its photos without WebGL, or when the graphics context is lost', async ({ page }) => {
  test.setTimeout(240_000);   // without a graphics card the 3D draws about one image per second, or less
  await page.goto('./lab/');
  await page.locator('[data-to="matiere"]').click();
  await expect(page.locator('.matiere.ready')).toBeVisible({ timeout: 90_000 });
  await page.evaluate(() => document.querySelector<HTMLCanvasElement>('.world canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('.photos .why')).toBeVisible({ timeout: 60_000 });
  await withoutWebGL(page);
  for (const version of ['bocaux', 'matiere']) {
    await page.evaluate((v) => localStorage.setItem('lab-version', v), version);
    await page.goto('./about/');
    await page.goto('./lab/');
    await expect(page.locator('.photos .why')).toBeVisible();
    await expect(page.locator('.world')).toHaveCount(1);
  }
});

test('a device too slow for the 3D gets the photos of the lab', async ({ page, isMobile }) => {
  test.setTimeout(240_000);
  if (!isMobile) await page.setViewportSize({ width: 960, height: 600 });
  // the browser announces a graphics card, and still draws slowly: only the speed of the images can tell
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as any;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, o?: any) {
      return get.call(this, type, o && { ...o, failIfMajorPerformanceCaveat: false });
    } as any;
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (k: number) { return k === 0x9246 || k === this.RENDERER ? 'Some card' : read.call(this, k); };
    const next = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => next(() => setTimeout(() => f(performance.now()), 800));
  });
  await page.goto('./lab/');
  await expect(page.locator(isMobile ? '.world.matiere' : '.world.bocaux')).toBeVisible();
  await expect(page.locator('.photos .why')).toBeVisible({ timeout: 120_000 });
  await expect(page.locator('.world')).toHaveCount(1);
});
