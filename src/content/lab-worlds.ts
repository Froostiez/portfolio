import { experiments } from './experiments';

/** Short texts of the experiments in the two 3D versions of the Lab page: Bocaux (jars) and Matière (matter).
    An experiment missing here still shows in the list. To give it a place in 3D: a line here, a vessel in
    scripts/lab/bocaux/scenes.js (and in the baked scene), a shape in scripts/lab/matiere. */
type Text = { fr: string; en: string };
export const intro: { bocaux: Text; matiere: Text } = {
  bocaux: { fr: 'Entrée du labo', en: 'Lab entrance' },
  matiere: {
    fr: 'Une seule matière, dix-huit expériences. Fais glisser : elle s’effondre et devient la suivante.',
    en: 'One matter, eighteen experiments. Swipe: it collapses and becomes the next one.',
  },
};

export const worldTexts: Record<string, { bocaux: Text; matiere: Text }> = {
  'glace-et-lave': {
    bocaux: { fr: 'Un canyon gelé qui fond sous le curseur : la rivière devient lave.', en: 'A frozen canyon that melts under the cursor: the river turns to lava.' },
    matiere: { fr: 'Un canyon gelé qui fond sous ta main : la rivière devient lave.', en: 'A frozen canyon that melts under your hand: the river turns to lava.' },
  },
  petales: {
    bocaux: { fr: 'Des pétales de cerisier tombent et s’accumulent. Un geste rapide les fait repartir.', en: 'Cherry blossom petals fall and pile up. A quick swipe sends them flying again.' },
    matiere: { fr: 'Des pétales de cerisier tombent et s’accumulent. Un geste rapide les fait repartir.', en: 'Cherry blossom petals fall and pile up. A quick swipe sends them flying again.' },
  },
  concept: {
    bocaux: { fr: 'Une encre bleu-violet que la souris remue.', en: 'Blue-violet ink, stirred by the mouse.' },
    matiere: { fr: 'Une encre bleu-violet que ta main remue.', en: 'Blue-violet ink, stirred by your hand.' },
  },
  raquette: {
    bocaux: { fr: 'Mon TIPE : la tige plie, prend du retard, puis fouette.', en: 'My research project: the shaft bends, lags behind, then whips.' },
    matiere: { fr: 'Mon TIPE : la tige plie, prend du retard, puis fouette.', en: 'My research project: the shaft bends, lags behind, then whips.' },
  },
  foret: {
    bocaux: { fr: 'Une forêt morte, et la même en fleurs. Le curseur ramène la vie.', en: 'A dead forest, and the same one in bloom. The cursor brings life back.' },
    matiere: { fr: 'Une forêt morte, et la même en fleurs. Ta main ramène la vie.', en: 'A dead forest, and the same one in bloom. Your hand brings life back.' },
  },
  'nom-particules': {
    bocaux: { fr: 'Une devise latine en grains de lumière, qui se disperse et se reforme.', en: 'A Latin motto in grains of light that scatters and forms again.' },
    matiere: { fr: 'Une devise latine en grains de lumière, qui se disperse et se reforme.', en: 'A Latin motto in grains of light that scatters and forms again.' },
  },
  'prairie-au-vent': {
    bocaux: { fr: 'Des herbes qui se couchent au passage du curseur, et des lucioles.', en: 'Grass that bends as the cursor passes, and fireflies.' },
    matiere: { fr: 'Des herbes qui se couchent sur ton passage, et des lucioles.', en: 'Grass that bends as you pass, and fireflies.' },
  },
  'intro-sceau': {
    bocaux: { fr: 'Mon sceau de cire, avant qu’il ne saute et ouvre l’enveloppe.', en: 'My wax seal, before it pops and opens the envelope.' },
    matiere: { fr: 'Mon sceau de cire, juste avant qu’il ne saute.', en: 'My wax seal, just before it pops.' },
  },
  'galerie-3d': {
    bocaux: { fr: 'Mes photos en orbite tout autour de soi.', en: 'My photos in orbit all around you.' },
    matiere: { fr: 'Mes photos en orbite tout autour de toi.', en: 'My photos in orbit all around you.' },
  },
  'mcts-fire': {
    bocaux: { fr: 'Un arbre de recherche qui grandit pendant que l’IA cherche à tout brûler.', en: 'A search tree that grows while the AI tries to burn everything.' },
    matiere: { fr: 'Un arbre de recherche qui grandit pendant que l’IA cherche à tout brûler.', en: 'A search tree that grows while the AI tries to burn everything.' },
  },
  'vitre-embuee': {
    bocaux: { fr: 'Le curseur réchauffe le verre, la buée s’évapore, la photo apparaît.', en: 'The cursor warms the glass, the mist evaporates, the photo appears.' },
    matiere: { fr: 'Ta main réchauffe le verre, la buée s’évapore, la photo apparaît.', en: 'Your hand warms the glass, the mist evaporates, the photo appears.' },
  },
  'champ-de-flux': {
    bocaux: { fr: 'Des milliers de fils suivent un champ de vecteurs, et un tourbillon naît sous le curseur.', en: 'Thousands of threads follow a vector field, and a vortex is born under the cursor.' },
    matiere: { fr: 'Des fils qui suivent un champ de vecteurs, sans jamais se croiser.', en: 'Threads that follow a vector field and never cross.' },
  },
  'carte-de-flux': {
    bocaux: { fr: 'Des lignes de niveau qui coulent comme sur une carte. Le curseur y laisse un sillage, un appui long un tourbillon.', en: 'Contour lines that flow as on a map. The cursor leaves a wake, a long press a vortex.' },
    matiere: { fr: 'Une planète de courants, tracée comme une carte. Son cyclone suit ta main.', en: 'A planet of currents, drawn like a map. Its cyclone follows your hand.' },
  },
  'hero-video': {
    bocaux: { fr: 'Une cascade des Alpes derrière le titre.', en: 'An Alpine waterfall behind the title.' },
    matiere: { fr: 'Une cascade des Alpes, arrachée à sa montagne.', en: 'An Alpine waterfall, torn from its mountain.' },
  },
  'champ-de-croix': {
    bocaux: { fr: 'Des × qui pivotent en + autour du curseur. Clin d’œil à Lacroix.', en: 'Every × turns into a + around the cursor. A nod to my surname, Lacroix.' },
    matiere: { fr: 'Des × qui pivotent en + autour de ta main. Clin d’œil à Lacroix.', en: 'Every × turns into a + around your hand. A nod to my surname, Lacroix.' },
  },
  'zoom-infini': {
    bocaux: { fr: 'Un couloir de photos en spirale, sans fin.', en: 'A spiral corridor of photos, without end.' },
    matiere: { fr: 'Un couloir de photos en spirale, sans fin.', en: 'A spiral corridor of photos, without end.' },
  },
  'brush-reveal': {
    bocaux: { fr: 'Un pinceau révèle une seconde image sous la première.', en: 'A brush reveals a second image beneath the first.' },
    matiere: { fr: 'Un pinceau révèle une seconde image sous la première : le désert refleurit.', en: 'A brush reveals a second image beneath the first: the desert blooms again.' },
  },
  'mise-au-point': {
    bocaux: { fr: 'La hauteur du curseur règle la profondeur de champ.', en: 'The cursor height sets the depth of field.' },
    matiere: { fr: 'La hauteur de ta main règle la profondeur de champ.', en: 'The height of your hand sets the depth of field.' },
  },
};

for (const slug of Object.keys(worldTexts)) {
  if (!experiments.some((e) => e.slug === slug)) throw new Error(`The 3D Lab shows the experiment "${slug}", which is not in src/content/experiments.ts`);
}
