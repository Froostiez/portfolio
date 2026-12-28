import { experiments } from './experiments';

/** Where each vessel stands on the still picture of the lab (public/scenes/photos/lab-*.webp), for devices too slow
    for the 3D. Centre x, centre y, width and height, in thousandths of the width (x, w) and of the height (y, h).
    A phone shows one vessel at a time in front of room.webp: <slug>.webp (800 x 1280) and <slug>-s.webp (400 x 640) are the vessel
    alone, cut out, with its reflection. Its water line is always at 78 % of the height. */
export const spots: Record<string, [x: number, y: number, w: number, h: number]> = {
  'brush-reveal': [81, 482, 79, 90],
  'intro-sceau': [422, 460, 72, 136],
  'vitre-embuee': [837, 668, 142, 241],
  foret: [274, 465, 96, 114],
  'nom-particules': [551, 338, 117, 195],
  'galerie-3d': [500, 679, 91, 110],
  'zoom-infini': [152, 677, 120, 168],
  'mcts-fire': [752, 430, 96, 140],
  raquette: [660, 501, 84, 211],
  concept: [157, 462, 86, 118],
  'glace-et-lave': [99, 364, 122, 142],
  'champ-de-croix': [839, 339, 93, 101],
  'mise-au-point': [677, 663, 100, 115],
  'prairie-au-vent': [836, 480, 104, 100],
  'champ-de-flux': [353, 464, 75, 116],
  'carte-de-flux': [905, 451, 94, 138],
  petales: [397, 314, 91, 148],
  'hero-video': [316, 655, 123, 112],
};

for (const slug of Object.keys(spots)) {
  if (!experiments.some((e) => e.slug === slug)) throw new Error(`The photos of the Lab show the experiment "${slug}", which is not in src/content/experiments.ts`);
}
