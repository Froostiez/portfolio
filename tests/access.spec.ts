import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { pages } from './pages';

// Measured on the phone, where text is the smallest and the screen the most crowded.
for (const path of [...pages, './lab/#liste']) {
  test(`readable and accessible: ${path}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    await page.goto(path, { waitUntil: 'load' });
    await page.waitForTimeout(2500); // entrance effects done

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? ''})`))).toEqual([]);

    expect(await page.locator('main').count(), 'one main area').toBe(1);
    expect(await page.locator('h1').count(), 'one main title').toBe(1);

    if (/^\.\/lab\/[^/]+\//.test(path)) return; // the experiments choose their own sizes
    const small = await page.evaluate(() => {
      const found: string[] = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const text = (walk.currentNode as Text).data.trim(), el = walk.currentNode.parentElement!;
        if (!text || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || el.getBoundingClientRect().width < 2) continue;
        if (parseFloat(getComputedStyle(el).fontSize) < 12) found.push(text.slice(0, 40));
      }
      return found;
    });
    expect(small, 'texts under 12 px').toEqual([]);
  });
}
