# Ferdinand Lacroix · Portfolio & Lab

My personal website: an online resume with an interactive hero, my projects, my photos and a lab of visual experiments.

**Live: [froostiez.github.io/portfolio](https://froostiez.github.io/portfolio/)**

[Version française plus bas](#version-française)

## Pages

- **Home**: a brush reveals a flower meadow under a dark image as you move the mouse or your finger.
- **[Projects](https://froostiez.github.io/portfolio/projects/)**: opens with a scroll reveal over dark silk, then the cards: web apps, games, an Android app, course and professional projects, with demo videos and links. The Digital Thread Copilot card opens a [3D flythrough](https://froostiez.github.io/portfolio/projects/digital-thread-copilot/) of the whole project, version 2 included, and RacketLab has its own [detailed page](https://froostiez.github.io/portfolio/projects/racketlab/) with 3D tennis balls.
- **[Lab](https://froostiez.github.io/portfolio/lab/)**: eighteen experiments (canvas, WebGL, three.js, fluid simulation, live Monte Carlo tree search, a wax seal intro), to explore in an abandoned 3D laboratory where each jar holds one, as a single cloud of grains that takes the shape of each, in photos for a lighter visit, or as a list to sort and filter. Devices too slow for the 3D open on the photos.
- **[Photo](https://froostiez.github.io/portfolio/photo/)**: a mosaic of my photos with a full-screen viewer and a hyperspace tunnel mode.
- **[About](https://froostiez.github.io/portfolio/about/)**: background, skills, languages, a liquid portrait that reveals a hidden photo under the cursor, and a 3D resume sheet that flips between French and English.
- **[Contact](https://froostiez.github.io/portfolio/contact/)**: email and social links over a full-screen black and white portrait.
- **404**: a "404" made of dust in a glass capsule, which the cursor scatters like smoke.

The site is bilingual (French and English), works on phones and desktops, and respects the "reduce motion" setting.

## Stack

- [Astro](https://astro.build/) (static site) and TypeScript
- Canvas 2D, WebGL2 and [three.js](https://threejs.org/) for the effects
- Deployed to GitHub Pages by GitHub Actions on every push to `main`

## Run it locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm test          # check every page of dist/ (once before: npx playwright install chromium)
```

## Structure

```
src/
  pages/        one file per page (home, projects, photo, about, contact, lab, 404, sitemap)
  layouts/      shared frame (meta tags, link previews)
  components/   navigation, home hero, lab heroes and page effects
  content/      data: projects, lab experiments, photos
  scripts/      shared scripts (magnetic buttons, 3D flythrough)
  assets/       bundled fonts
  styles/       global styles
public/         images, videos, resumes, favicon, link preview images
scripts/og.py   generates the link preview images (Python, Pillow)
scripts/add-photo.py  adds a photo to the gallery (Python, Pillow)
scripts/thumbs.py  generates the missing photo thumbnails (Python, Pillow)
tests/          opens every page on a phone and a computer, and follows the main paths
```

Adding a project, an experiment or a photo mostly means adding an entry in `src/content/`. For a photo, `python scripts/add-photo.py path/to/photo.jpg` does everything: files, thumbnails and entry. The build stops with a clear message when something is missing.

What the site must keep true is written in [STANDARDS.md](STANDARDS.md).

## License

The code is public to show my work. The photos, videos, logos and resumes are personal: please do not reuse them without my permission.

---

## Version française

Mon site personnel : un CV en ligne avec un hero interactif, mes projets, mes photos et un lab d'expériences visuelles.

**En ligne : [froostiez.github.io/portfolio](https://froostiez.github.io/portfolio/)**

### Pages

- **Accueil** : un pinceau révèle une prairie fleurie sous une image sombre, au mouvement de la souris ou du doigt.
- **[Projets](https://froostiez.github.io/portfolio/projects/)** : une ouverture au scroll sur un fond de soie sombre, puis les cartes : applications web, jeux, app Android, projets de cours et projet pro, avec démos vidéo et liens. La carte Digital Thread Copilot ouvre un [survol 3D](https://froostiez.github.io/portfolio/projects/digital-thread-copilot/) de tout le projet, version 2 comprise, et RacketLab a sa propre [page détaillée](https://froostiez.github.io/portfolio/projects/racketlab/) avec des balles de tennis en 3D.
- **[Lab](https://froostiez.github.io/portfolio/lab/)** : dix-huit expériences (canvas, WebGL, three.js, simulation de fluide, recherche Monte Carlo en direct, intro au sceau de cire), à explorer dans un laboratoire abandonné en 3D où chaque bocal en contient une, sous la forme d'un seul nuage de grains qui les devient toutes, en photos pour une visite plus légère, ou en liste à trier et filtrer. Les appareils trop lents pour la 3D s'ouvrent sur les photos.
- **[Photo](https://froostiez.github.io/portfolio/photo/)** : mosaïque de mes photos avec visionneuse plein écran et mode tunnel hyperespace.
- **[À propos](https://froostiez.github.io/portfolio/about/)** : parcours, compétences, langues, un portrait liquide qui révèle une photo cachée sous le curseur, et un CV en 3D qui se retourne entre français et anglais.
- **[Contact](https://froostiez.github.io/portfolio/contact/)** : e-mail et réseaux sur un portrait noir et blanc plein écran.
- **404** : un « 404 » en poussière dans une capsule de verre, que le curseur disperse comme de la fumée.

Le site est bilingue (français et anglais), pensé pour le téléphone comme pour l'ordinateur, et respecte le réglage « réduire les animations ».

### Stack

- [Astro](https://astro.build/) (site statique) et TypeScript
- Canvas 2D, WebGL2 et [three.js](https://threejs.org/) pour les effets
- Déploiement sur GitHub Pages par GitHub Actions à chaque push sur `main`

### Lancer le projet

Il faut Node.js 22 ou plus récent. Les commandes sont les mêmes que plus haut : `npm install`, `npm run dev` (http://localhost:4321), `npm run build`, `npm run preview`, `npm test`.

### Structure

Voir le schéma de la partie anglaise. Ajouter un projet, une expérience ou une photo revient surtout à ajouter une entrée dans `src/content/`. Pour une photo, `python scripts/add-photo.py chemin/photo.jpg` fait tout : fichiers, vignettes et entrée. Si quelque chose manque, le build s'arrête avec un message clair.

Ce que le site doit toujours respecter est écrit dans [STANDARDS.md](STANDARDS.md) (en anglais).

### Licence

Le code est public pour montrer mon travail. Les photos, vidéos, logos et CV sont personnels : merci de ne pas les réutiliser sans mon accord.
