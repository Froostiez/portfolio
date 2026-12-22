import { defineConfig } from '@playwright/test';

// Tests run on the built site (npm run build first), under the same base path as GitHub Pages.
const base = (process.env.BASE ?? '/').replace(/\/?$/, '/');
const port = 4329;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  timeout: 45_000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${port}${base}`,
    locale: 'fr-FR',
    launchOptions: {
      executablePath: process.env.CHROME_PATH || undefined,
      // software WebGL: the 3D pages run without a graphics card
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [
    // Pixel 9 width
    { name: 'phone', use: { viewport: { width: 412, height: 785 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --ignore-lock`,
    url: `http://localhost:${port}${base}`,
    reuseExistingServer: false,
  },
});
