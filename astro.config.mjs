import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

// browsers read line endings as \n: same hash on Windows and on GitHub
const inlineHash = (file) =>
  `sha256-${createHash('sha256').update(readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n')).digest('base64')}`;

// SITE et BASE sont définis automatiquement par le workflow GitHub Pages.
// En local, les valeurs par défaut suffisent.
export default defineConfig({
  site: process.env.SITE ?? 'http://localhost:4321',
  base: process.env.BASE ?? '/',
  security: {
    // Content Security Policy, written in a meta tag of each built page: the browser only runs the
    // scripts and loads the files of this site. Astro adds the hashes of its own inline code.
    csp: {
      directives: [
        "default-src 'none'",
        "img-src 'self' data: blob:",   // blob: textures inside the 3D racket file
        "font-src 'self'",
        "media-src 'self'",
        "connect-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ],
      scriptDirective: {
        resources: ["'self'"],
        hashes: [inlineHash('./src/scripts/lang-init.js'), inlineHash('./src/scripts/opening-init.js')],
      },
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
});
