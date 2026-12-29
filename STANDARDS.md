# Standards

What this site must keep true. `npm run build` and `npm test` check most of the first two groups; they also run
on every pull request, and a failure stops the deployment. The lines marked (by eye) have no automatic check.

## Quality

- Every page opens on a phone (412 px) and a computer with no error, no broken file and no sideways scroll.
- No text under 12 px on a phone, except inside a lab experiment.
- No WCAG AA defect found by axe on a phone, one `<h1>` and one `<main>` per page.
- Home says who I am, and one gesture leads from the projects intro to the first project, clear of the menu.
- Every sentence exists in French and in English (`data-l="fr"` / `data-l="en"`); the menu and page names stay in English (by eye).
- An effect that cannot run (no WebGL, file not loaded) shows a still version or a clear message.
- Reduced motion is respected (by eye).
- A project, photo or experiment with a missing file or field stops the build with a clear message.

## Security

- No secret in the repository (by eye).
- No GPS position in published photos or videos.
- `npm audit` reports 0 vulnerability.
- No call to another site while a page loads: fonts, scripts and images come from this site.
- Every page carries a content security policy without `unsafe` scripts (`astro.config.mjs`).
- GitHub Actions are pinned to a full commit; only the deploy job may publish.

## Performance

Measured by hand with Lighthouse (mobile, median of 3 runs) before merging a change that adds weight.

| Measure | Limit |
| --- | --- |
| Main content visible (LCP) | 2.5 s |
| Layout shift (CLS) | 0.02 |
| Weight of the photo page, at opening | 2 MB |
| Weight of the about page | 1.3 MB |
| Weight of the projects page | 1.2 MB |
| Weight of the home page | 0.4 MB |
| Weight of the lab page, on a phone | 0.3 MB |
| Weight of the lab page, on a computer (jars in 3D, loaded once the page is shown) | 11 MB |
| Weight of the lab page in photos (chosen, or device too slow for the 3D) | 0.6 MB (1 MB on a very dense screen, or once zoomed in) |
| Animations on a recent phone | 50 frames per second |
| Build | 10 s |

- Full-size photos are never recompressed. Only thumbnails are generated (`scripts/thumbs.py`).
- 3D code and heavy media load when they are needed, not at the start.
