// Survol 3D de Digital Thread Copilot (effet « 3D page flythrough »).
// Le fil numérique du projet est posé comme une longue page sur une piste qui se courbe vers le haut au loin
// (courbure faite dans le vertex shader, comme les sites Shopify Editions). On la survole chapitre par chapitre :
// exigences → modèle SysML v2 → tests → graphe de connaissances → copilote → évaluation de la v1 → version 2 →
// résultats de la v2 → passage à l'échelle.
// Tout le contenu vient du dépôt du projet (tag v2.0.0 : data/gpca/, data/gpca-xl/, eval/runs/, docs/evaluation/) :
// vrais identifiants, vrais liens, vrais chiffres. three.js, textures dessinées au canvas.
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
// Inter Display ExtraBold réduite aux caractères utiles (scripts/typeface.py), pour les titres en relief
import titleFont from './dtc-title-font.json';
// Liens de référence du cas d'étude agrandi (data/gpca-xl/gold-links.csv, 282 liens)
import XL from './dtc-gpca-xl.json';

export type Lang = 'fr' | 'en';
export interface FlyOptions {
  lang: Lang;
  base: string;                                   // base du site (GitHub Pages), pour les images
  reduced: boolean;                               // prefers-reduced-motion
  onProgress: (p: number, chapter: number) => void;
}
export interface Fly {
  start: (chapter?: number) => void;              // chapitre donné : on y arrive directement, sans le plongeon
  stop: () => void;
  scrollBy: (units: number) => void;
  goChapter: (i: number) => void;
  chapter: () => number;
  dispose: () => void;
}

// ───────── CONFIG ─────────
const W = 12;            // largeur de la piste (unités)
const L = 30;            // longueur d'un chapitre
const CAM_H = 4.3;       // hauteur de la caméra au-dessus de la piste
const LOOK = 10;         // la caméra regarde ce point devant elle
const BEND = 0.0105;     // courbure de la piste au loin (plus grand = elle remonte plus vite)
const BEND_START = 7;    // distance devant la caméra où la piste commence à remonter
const PX = 150;          // pixels de texture par unité (netteté des cartes)
const EASE = 0.075;      // inertie du survol (plus petit = plus doux)

const C = {
  bg: '#070818', ink: '#0d1030', paper: '#f5f6fc',
  teal: '#1fa392', tealL: '#5fe0cc', indigo: '#5c6bc0', indigoL: '#9aa5ff', orange: '#e8894a', orangeL: '#ffb37f',
  violet: '#8b6cff', muted: '#8d92b8',
};
const MONO = "'JetBrains Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace";
const SANS = "'Segoe UI', 'Segoe UI Variable', Inter, Roboto, 'Helvetica Neue', Arial, sans-serif";

// ───────── DONNÉES DU PROJET (data/gpca) ─────────
const REQS: [string, string, string, number, boolean][] = [
  ['R01', 'NoDeliveryWhenOff', 'REQ 6', 21, true],
  ['R02', 'NoDeliveryWhenIdle', 'REQ 14', 22, true],
  ['R03', 'BasalFlowWithinTolerance', 'REQ 40', 27, true],
  ['R04', 'PatientBolusFlowWithinTolerance', 'REQ 42', 28, true],
  ['R05', 'PatientBolusLockout', 'REQ 25', 25, true],
  ['R06', 'OverInfusionPausesDelivery', 'REQ 19', 23, true],
  ['R07', 'UnderInfusionWarning', 'REQ 17', 23, true],
  ['R08', 'EmptyReservoirPausesDelivery', 'REQ 23', 24, true],
  ['R09', 'AirInLinePausesDelivery', 'REQ 21', 24, true],
  ['R10', 'KeepVeinOpenWhenPaused', 'REQ 43', 28, false],
  ['R11', 'PrescriptionWithinDrugLimits', 'REQ 51, 55', 29, true],
  ['R12', 'AudioAlarmOnNotification', 'REQ 72', 32, false],
];
const PARTS: [string, string][] = [
  ['ME02', 'ModeController'], ['ME03', 'InfusionController'], ['ME04', 'BolusManager'], ['ME05', 'AlarmManager'],
  ['ME06', 'PrescriptionManager'], ['ME07', 'DrugLibraryInterface'], ['ME08', 'PumpMechanism'], ['ME09', 'FlowSensor'],
  ['ME10', 'AirInLineSensor'], ['ME11', 'ReservoirSensor'], ['ME12', 'ClinicianInterface'], ['ME13', 'PatientBolusButton'],
  ['ME14', 'AudioNotifier'],
];
const TESTS: [string, string, string, string][] = [
  ['T01', 'R01', 'Aucun débit en mode OFF', 'No flow in OFF mode'],
  ['T02', 'R02', 'Aucun débit en mode IDLE', 'No flow in IDLE mode'],
  ['T03', 'R03', 'Débit basal au débit programmé', 'Basal flow at the programmed rate'],
  ['T04', 'R06', 'Débit basal à la limite de tolérance', 'Basal flow at the limit of the tolerance'],
  ['T05', 'R04', 'Bolus patient au débit programmé', 'Patient bolus at the programmed rate'],
  ['T06', 'R05', 'Bolus refusé pendant le verrouillage', 'Bolus request ignored during the lockout'],
  ['T07', 'R04', 'Bolus accordé après le verrouillage', 'Bolus request granted after the lockout'],
  ['T08', 'R06', 'Sur-perfusion : la perfusion se met en pause', 'Over-infusion pauses the infusion'],
  ['T09', 'R07', 'Sous-perfusion : alerte, la perfusion continue', 'Under-infusion warns, infusion continues'],
  ['T10', 'R08', 'Réservoir vide : pause', 'Empty reservoir pauses the infusion'],
  ['T11', 'R09', 'Air dans la ligne : pause', 'Air in the line pauses the infusion'],
  ['T12', 'R11', 'Prescription hors limites refusée', 'Prescription outside the drug limits is not saved'],
];
// gold-links.csv : satisfies (ME → R), verifies (T → R), depends-on
const SAT = 'ME02>R01 ME03>R01 ME02>R02 ME03>R02 ME03>R03 ME09>R03 ME03>R04 ME04>R04 ME04>R05 ME03>R06 ME05>R06 ME09>R06 ME05>R07 ME09>R07 ME05>R08 ME11>R08 ME05>R09 ME10>R09 ME02>R10 ME03>R10 ME06>R11 ME07>R11 ME05>R12 ME14>R12';
const DEP = 'ME02>ME12 ME03>ME02 ME03>ME05 ME03>ME06 ME03>ME08 ME03>ME09 ME04>ME06 ME04>ME13 ME05>ME09 ME05>ME10 ME05>ME11 ME06>ME07 ME06>ME12 ME14>ME05 R12>R06 R12>R08 R12>R09';
const links = (s: string) => s.split(' ').map((p) => p.split('>') as [string, string]);

// ───────── COURBURE DE LA PISTE (vertex shader) ─────────
const U = { uCamZ: { value: 0 }, uBend: { value: BEND }, uBendStart: { value: BEND_START } };
const BEND_GLSL = /* glsl */ `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  vec4 wPos = modelMatrix * mvPosition;
  float dAhead = max( uCamZ - wPos.z - uBendStart, 0.0 );
  wPos.y += dAhead * dAhead * uBend;
  mvPosition = viewMatrix * wPos;
  gl_Position = projectionMatrix * mvPosition;
`;
function bend<M extends THREE.Material>(m: M): M {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uCamZ;\nuniform float uBend;\nuniform float uBendStart;\n' +
      sh.vertexShader.replace('#include <project_vertex>', BEND_GLSL);
  };
  m.customProgramCacheKey = () => 'bend';
  return m;
}

// ───────── DESSIN CANVAS ─────────
type Ctx = CanvasRenderingContext2D;
function canvasTex(w: number, h: number, draw: (c: Ctx, W: number, H: number) => void, px = PX) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px); cv.height = Math.round(h * px);
  const c = cv.getContext('2d')!;
  c.scale(px / 100, px / 100);                       // on dessine en « centièmes d'unité »
  draw(c, w * 100, h * 100);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
}
function font(c: Ctx, size: number, weight = 600, family = SANS) { c.font = `${weight} ${size}px ${family}`; }
function wrap(c: Ctx, text: string, x: number, y: number, maxW: number, lh: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = word; } else line = t;
  }
  if (line) c.fillText(line, x, y);
  return y + lh;
}
function pill(c: Ctx, text: string, x: number, y: number, fg: string, bg: string, size = 13) {
  font(c, size, 700, MONO);
  const w = c.measureText(text).width + size * 1.2;
  c.fillStyle = bg; rr(c, x, y, w, size * 1.8, size * 0.5); c.fill();
  c.fillStyle = fg; c.fillText(text, x + size * 0.6, y + size * 1.25);
  return x + w + 8;
}
function shadowTex() {
  return canvasTex(2, 2, (c) => {
    const g = c.createRadialGradient(100, 100, 10, 100, 100, 100);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.55, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 200, 200);
  }, 64);
}

// ───────── SCÈNE ─────────
export function createFly(host: HTMLElement, o: FlyOptions): Fly {
  const T = (fr: string, en: string) => (o.lang === 'fr' ? fr : en);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(C.bg);
  host.appendChild(renderer.domElement);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.bg, 38, 95);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);
  const disposables: { dispose: () => void }[] = [];
  const keep = <X extends { dispose: () => void }>(x: X) => { disposables.push(x); return x; };
  const SHADOW = keep(shadowTex());

  const CHAPTERS = [
    { key: 'intro', col: '#151b45' },
    { key: 'req', col: '#0b6f64' },
    { key: 'model', col: '#2d3cb8' },
    { key: 'test', col: '#b45a22' },
    { key: 'graph', col: '#3f2596' },
    { key: 'chat', col: '#0c6670' },
    { key: 'eval', col: '#1f2c86' },
    { key: 'v2', col: '#0b6f64' },
    { key: 'results', col: '#2d3cb8' },
    { key: 'scale', col: '#3f2596' },
    { key: 'end', col: '#151b45' },
  ];
  const N = CHAPTERS.length;
  const TOTAL = N * L;
  const z0 = (i: number) => -i * L;                 // début du chapitre i (la piste avance vers -z)

  // matériau basique courbé, texturé ou coloré
  const mat = (p: THREE.MeshBasicMaterialParameters) => keep(bend(new THREE.MeshBasicMaterial({ fog: true, ...p })));
  const lineMat = (color: string, opacity = 1) => keep(bend(new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, fog: true })));
  const tex = (t: THREE.Texture) => { t.anisotropy = maxAniso; return keep(t); };

  // ── sol sombre quadrillé, autour de la piste
  {
    const t = tex(canvasTex(4, 4, (c) => {
      c.fillStyle = '#080a1d'; c.fillRect(0, 0, 400, 400);
      c.strokeStyle = 'rgba(120,130,220,.16)'; c.lineWidth = 1.2;
      for (let i = 0; i <= 400; i += 100) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 400); c.moveTo(0, i); c.lineTo(400, i); c.stroke(); }
      c.fillStyle = 'rgba(150,160,240,.35)';
      for (let x = 0; x <= 400; x += 100) for (let y = 0; y <= 400; y += 100) c.fillRect(x - 3, y - .6, 6, 1.2), c.fillRect(x - .6, y - 3, 1.2, 6);
    }, 64));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, (TOTAL + 200) / 4);
    const g = keep(new THREE.PlaneGeometry(96, TOTAL + 200, 1, Math.round((TOTAL + 200) * 1.4)));
    const m = new THREE.Mesh(g, mat({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, -0.04, -TOTAL / 2 + 20);
    scene.add(m);
  }

  // ── la piste : un morceau par chapitre, couleur pleine + quadrillage fin + repères
  CHAPTERS.forEach((ch, i) => {
    const next = CHAPTERS[Math.min(N - 1, i + 1)].col;
    const t = tex(canvasTex(W, L, (c, w, h) => {
      // h = longueur ; le haut du canvas (y = 0) est le bout lointain du chapitre
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, ch.col); g.addColorStop(.82, ch.col); g.addColorStop(1, next);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const v = c.createLinearGradient(0, 0, w, 0);           // léger vignettage sur les bords
      v.addColorStop(0, 'rgba(0,0,0,.28)'); v.addColorStop(.12, 'rgba(0,0,0,0)'); v.addColorStop(.88, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)');
      c.fillStyle = v; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1.5;
      for (let x = 0; x <= w; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 0; y <= h; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.45)'; font(c, 15, 500, MONO);
      for (let y = 100; y < h; y += 300) {                        // graduations le long des bords
        const m = ((i * L + (h - y) / 100)).toFixed(1);
        c.fillRect(0, y, 22, 2); c.fillRect(w - 22, y, 22, 2);
        c.fillText(m + ' m', 30, y + 5);
        c.textAlign = 'right'; c.fillText(m + ' m', w - 30, y + 5); c.textAlign = 'left';
      }
    }, 48));
    const g = keep(new THREE.PlaneGeometry(W, L, 1, 90));
    const m = new THREE.Mesh(g, mat({ map: t }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0, z0(i) - L / 2);
    scene.add(m);
  });
  // prolongement de la piste après la fin : elle se fond dans le noir
  {
    const t = tex(canvasTex(W, 6, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, CHAPTERS[N - 1].col); g.addColorStop(1, C.bg);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, 16));
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, 60, 1, 120)), mat({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0, -TOTAL - 30);
    scene.add(m);
  }
  // bords lumineux de la piste
  for (const sx of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let z = 20; z >= -TOTAL - 40; z -= 0.5) pts.push(new THREE.Vector3(sx * W / 2, 0.01, z));
    const g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    scene.add(new THREE.Line(g, lineMat('#aab4ff', .55)));
  }

  // lignes de construction dans les marges : parallèles à la piste, graduations, grands arcs, immeubles en fil de fer
  {
    const along = (x: number, op: number, color = '#c9cff5') => {
      const pts: THREE.Vector3[] = [];
      for (let z = 20; z >= -TOTAL - 50; z -= 1) pts.push(new THREE.Vector3(x, -0.02, z));
      scene.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), lineMat(color, op)));
    };
    for (const sd of [-1, 1]) {
      along(sd * (W / 2 + 0.4), .55); along(sd * (W / 2 + 1.25), .35); along(sd * (W / 2 + 7.6), .22); along(sd * (W / 2 + 18), .14);
    }
    const tick: THREE.Vector3[] = [];
    for (let z = 0; z >= -TOTAL - 40; z -= 2) {
      const long = z % 10 === 0, len = long ? 1.25 : 0.7;
      for (const sd of [-1, 1]) tick.push(new THREE.Vector3(sd * (W / 2 + 0.4), -0.02, z), new THREE.Vector3(sd * (W / 2 + 0.4 + len), -0.02, z));
      if (z % 30 === 0) for (const sd of [-1, 1]) tick.push(new THREE.Vector3(sd * (W / 2 + 1.25), -0.02, z), new THREE.Vector3(sd * (W / 2 + 18), -0.02, z));
    }
    scene.add(new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(tick)), lineMat('#c9cff5', .4)));
    // arcs : de grands cercles centrés sur la piste, visibles seulement dans les marges
    for (let k = 0; k < N; k++) for (const r of [10.5, 15]) {
      const pts: THREE.Vector3[] = [];
      for (let a = 0; a <= 200; a++) { const t = a / 200 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) * r, -0.03, z0(k) - L / 2 + Math.sin(t) * r)); }
      scene.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), lineMat('#8f98e6', .22)));
    }
    // immeubles en fil de fer, comme une ville vue de haut au bord de la piste
    const boxE = (w: number, h: number, d: number) => keep(new THREE.EdgesGeometry(keep(new THREE.BoxGeometry(w, h, d))));
    for (let k = 0; k < N + 1; k++) {
      const sd = k % 2 ? 1 : -1, z = z0(k) - 6 - (k * 7) % 11;
      const grp = new THREE.Group();
      let y = 0;
      [[2.6, 1.4, 2.2], [2, 2.2, 1.7], [1.2, 1.6, 1.1]].forEach(([w, h, d], n) => {
        const l = new THREE.LineSegments(boxE(w, h, d), lineMat('#7b84d6', .55 - n * .1));
        l.position.y = y + h / 2; y += h; grp.add(l);
      });
      grp.position.set(sd * (W / 2 + 12), 0, z); grp.rotation.y = k * 0.7;
      scene.add(grp);
    }
  }
  // ── le fil numérique : un tube qui serpente sur toute la piste, teal → indigo → orange
  const threadCurve = (() => {
    const pts: THREE.Vector3[] = [];
    for (let z = 6; z >= -TOTAL - 60; z -= 3) pts.push(new THREE.Vector3(Math.sin(z * 0.085) * 1.2 + Math.sin(z * 0.023) * 3.6, 0.05, z));
    return new THREE.CatmullRomCurve3(pts);
  })();
  {
    const seg = Math.round(TOTAL * 5.8);
    const g = keep(new THREE.TubeGeometry(threadCurve, seg, 0.045, 6, false));
    const glow = keep(new THREE.TubeGeometry(threadCurve, seg, 0.16, 8, false));
    const cols = [new THREE.Color(C.tealL), new THREE.Color(C.indigoL), new THREE.Color(C.orangeL)];
    for (const geo of [g, glow]) {
      const pos = geo.attributes.position; const arr = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        const f = ((-pos.getZ(k) / 26) % 3 + 3) % 3; const a = Math.floor(f), b = (a + 1) % 3;
        const col = cols[a].clone().lerp(cols[b], f - a);
        arr.set([col.r, col.g, col.b], k * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    scene.add(new THREE.Mesh(g, mat({ vertexColors: true })));
    scene.add(new THREE.Mesh(glow, mat({ vertexColors: true, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  // petites impulsions qui filent le long du fil
  const PULSES = 46;
  const pulseGeo = keep(new THREE.SphereGeometry(0.09, 10, 8));
  const pulses = new THREE.InstancedMesh(pulseGeo, mat({ color: '#ffffff' }), PULSES);
  scene.add(pulses);

  // ── lettres en relief (titres debout) : face avant nette, flancs éclairés
  scene.add(new THREE.AmbientLight('#ffffff', 0.7));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(-5, 7, 6); scene.add(sun);
  const FONT = new FontLoader().parse(titleFont as never);
  const lambert = (p: THREE.MeshLambertMaterialParameters) => keep(bend(new THREE.MeshLambertMaterial({ fog: true, ...p })));
  // texte 3D posé sur la piste (base à y = 0, face avant à z = 0), centré en x, largeur limitée à maxW
  function text3d(str: string, size: number, maxW: number, front: THREE.Material, side: THREE.Material, depth = size * 0.42, gradient = false) {
    const g = keep(new TextGeometry(str, { font: FONT, size, depth, curveSegments: 6, bevelEnabled: true, bevelThickness: size * 0.04, bevelSize: size * 0.018, bevelSegments: 2 }));
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const k = Math.min(1, maxW / (bb.max.x - bb.min.x));
    g.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -bb.max.z);
    g.scale(k, k, 1);
    if (gradient) {                                   // dégradé teal → indigo → orange selon x
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      const a = new THREE.Color(C.tealL), b = new THREE.Color(C.indigoL), c = new THREE.Color(C.orangeL), t = new THREE.Color();
      const half = (bb.max.x - bb.min.x) * k / 2;
      for (let v = 0; v < pos.count; v++) {
        const f = (pos.getX(v) + half) / (2 * half);
        if (f < .55) t.copy(a).lerp(b, f / .55); else t.copy(b).lerp(c, (f - .55) / .45);
        col.set([t.r, t.g, t.b], v * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const m = new THREE.Mesh(g, [front, side]);
    m.userData.w = (bb.max.x - bb.min.x) * k;
    return m;
  }
  // ombre douce derrière un objet debout
  function groundShadow(w: number, d: number, x: number, z: number, opacity = .75) {
    const s = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d, 1, 6)), mat({ map: SHADOW, transparent: true, depthWrite: false, opacity }));
    s.rotation.x = -Math.PI / 2; s.position.set(x, 0.015, z); scene.add(s);
  }

  // ── cartes posées sur la piste (légèrement relevées vers la caméra), avec leur ombre
  const cards: THREE.Object3D[] = [];
  function card(t: THREE.Texture, w: number, h: number, x: number, z: number, opts: { y?: number; tilt?: number; transparent?: boolean; shadow?: boolean } = {}) {
    const { y = 0.35, tilt = 16, transparent = true, shadow = true } = opts;
    const grp = new THREE.Group();
    const geo = keep(new THREE.PlaneGeometry(w, h, 1, Math.max(4, Math.ceil(h * 4))));
    const m = new THREE.Mesh(geo, mat({ map: tex(t), transparent, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2 + THREE.MathUtils.degToRad(tilt);
    // on garde le bord proche posé à la hauteur y : la carte se relève vers le fond
    const rise = Math.sin(THREE.MathUtils.degToRad(tilt)) * h / 2;
    m.position.y = y + rise;
    grp.add(m);
    if (shadow) {
      const sg = keep(new THREE.PlaneGeometry(w * 1.25, h * 1.35, 1, 6));
      const s = new THREE.Mesh(sg, mat({ map: SHADOW, transparent: true, depthWrite: false, opacity: .9 }));
      s.rotation.x = -Math.PI / 2; s.position.set(0.25, 0.012, 0.35);
      grp.add(s);
    }
    grp.position.set(x, 0, z);
    scene.add(grp); cards.push(grp);
    return grp;
  }
  const titles: THREE.Mesh[] = [];
  // titre de chapitre : grandes lettres en relief, debout sur la piste, que l'on survole ; légende à plat devant
  function chapterTitle(i: number, num: string, title: string, sub: string) {
    const Z = z0(i), col = new THREE.Color(CHAPTERS[i].col);
    const side = lambert({ color: col.clone().lerp(new THREE.Color('#ffffff'), .35) });
    const front = mat({ color: '#ffffff' });
    const m = text3d(title, 1.3, W - 2.4, front, side, 0.36);
    m.position.set(0, 0.02, Z - 4.4);
    scene.add(m); titles.push(m);
    groundShadow(m.userData.w * 1.04, 1.6, 0.4, Z - 4.9, .7);
    const cap = tex(canvasTex(10, 0.8, (c, cw) => {
      c.textAlign = 'center';
      font(c, 22, 700, MONO); const n = num + '   ';
      const nw = c.measureText(n).width;
      let fs = 25; font(c, fs, 550); while (c.measureText(sub).width + nw > cw - 30 && fs > 14) { fs -= 1; font(c, fs, 550); }
      const tw = c.measureText(sub).width;
      const x0 = cw / 2 - (nw + tw) / 2; c.textAlign = 'left';
      font(c, 22, 700, MONO); c.fillStyle = C.orangeL; c.fillText(n, x0, 50);
      font(c, fs, 550); c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(sub, x0 + nw, 50);
    }));
    const cm = new THREE.Mesh(keep(new THREE.PlaneGeometry(10, 0.8, 1, 2)), mat({ map: cap, transparent: true }));
    cm.rotation.x = -Math.PI / 2; cm.position.set(0, 0.02, Z - 7.8);
    scene.add(cm);
  }
  // ── légendes des marges : texte HTML net (toujours lisible), placé à côté de la piste et relié par un fil
  // à ce qu'il décrit. Chaque image, on projette l'ancre (dans la marge) et la cible (sur la piste) à l'écran,
  // en appliquant la même courbure que le vertex shader.
  const SVGNS = 'http://www.w3.org/2000/svg';
  const overlay = document.createElement('div'); overlay.className = 'fly-notes';
  const wires = document.createElementNS(SVGNS, 'svg'); wires.setAttribute('class', 'fly-wires');
  overlay.append(wires); host.appendChild(overlay);
  type Note = { el: HTMLElement; line: SVGPolylineElement; dot: SVGCircleElement; ring: SVGCircleElement; side: -1 | 1; z: number; zPhone: number; target: THREE.Vector3; w: number; h: number; x: number; y: number; on: boolean };
  const notes: Note[] = [];
  function note(text: string, side: -1 | 1, z: number, sub = '', target?: THREE.Vector3, zPhone = z) {   // zPhone : autre place sur téléphone
    const el = document.createElement('div');
    el.className = 'fly-note ' + (side < 0 ? 'l' : 'r');
    const b = document.createElement('b'); b.textContent = text; el.append(b);
    if (sub) { const sm = document.createElement('small'); sm.textContent = sub; el.append(sm); }
    overlay.append(el);
    const line = document.createElementNS(SVGNS, 'polyline');
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '3.5');
    const ring = document.createElementNS(SVGNS, 'circle'); ring.setAttribute('r', '7'); ring.setAttribute('class', 'ring');
    wires.append(line, dot, ring);
    notes.push({ el, line, dot, ring, side, z, zPhone, target: target ?? new THREE.Vector3(side * (W / 2 - 0.9), 0.03, z - 0.2), w: 0, h: 0, x: 0, y: 0, on: true });
  }
  const pv = new THREE.Vector3(), av = new THREE.Vector3();
  // point du monde → pixels à l'écran (null s'il est derrière la caméra)
  function toScreen(v: THREE.Vector3, vw: number, vh: number) {
    const d = Math.max(camera.position.z - v.z - BEND_START, 0);
    pv.set(v.x, v.y + d * d * BEND, v.z).project(camera);
    if (pv.z > 1) return null;
    return { x: (pv.x + 1) / 2 * vw, y: (1 - pv.y) / 2 * vh };
  }
  function layoutNotes(fade: number) {
    const vw = host.clientWidth, vh = host.clientHeight, camZ = camera.position.z;
    const shown: Note[] = [];
    const narrow = vw < 760;                              // téléphone : seulement les légendes les plus proches
    const [f0, f1] = narrow ? [13, 19] : [26, 36];
    const menu = narrow ? null : host.parentElement?.querySelector<HTMLElement>('.fly-index');   // les légendes s'effacent avant de passer dessous
    for (const n of notes) {
      const nz = narrow ? n.zPhone : n.z, dist = camZ - nz;
      let a = fade * THREE.MathUtils.smoothstep(dist, 3, 7) * (1 - THREE.MathUtils.smoothstep(dist, f0, f1));
      const anchor = a > 0.01 ? toScreen(av.set(n.side * (W / 2 + 2.2), 0.4, nz), vw, vh) : null;
      if (!anchor) { if (n.on) { n.el.style.opacity = '0'; n.line.style.opacity = n.dot.style.opacity = n.ring.style.opacity = '0'; n.on = false; } continue; }
      if (!n.w) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; }
      // le texte part de l'ancre vers l'extérieur ; on le garde dans l'écran
      n.x = THREE.MathUtils.clamp(n.side < 0 ? anchor.x - n.w : anchor.x, 12, Math.max(12, vw - n.w - 12));
      n.y = anchor.y - n.h;
      a *= THREE.MathUtils.smoothstep(n.y, 60, 96);               // pas sous l'en-tête
      if (menu && n.x < menu.offsetLeft + menu.offsetWidth) a *= 1 - THREE.MathUtils.smoothstep(n.y + n.h, menu.offsetTop - 40, menu.offsetTop);
      if (a < 0.01) { if (n.on) { n.el.style.opacity = '0'; n.line.style.opacity = n.dot.style.opacity = n.ring.style.opacity = '0'; n.on = false; } continue; }
      n.el.style.opacity = String(a); n.on = true;
      shown.push(n);
    }
    // deux légendes du même côté ne se chevauchent pas : on écarte vers le bas
    for (const sd of [-1, 1]) {
      const col = shown.filter((n) => n.side === sd).sort((p, q) => p.y - q.y);
      for (let k = 1; k < col.length; k++) {
        const prev = col[k - 1], n = col[k];
        if (n.y < prev.y + prev.h + 10 && n.x < prev.x + prev.w && prev.x < n.x + n.w) n.y = prev.y + prev.h + 10;
      }
    }
    for (const n of shown) {
      n.el.style.transform = `translate3d(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px, 0)`;
      const op = n.el.style.opacity;
      const t = toScreen(n.target, vw, vh);
      const uy = n.y + n.h;                                // le fil souligne le texte, puis part vers la cible
      const inner = n.side < 0 ? n.x + n.w : n.x, outer = n.side < 0 ? n.x : n.x + n.w;
      if (!t) { n.line.style.opacity = n.dot.style.opacity = n.ring.style.opacity = '0'; continue; }
      const elbow = inner - n.side * 18;
      n.line.setAttribute('points', `${outer.toFixed(1)},${uy.toFixed(1)} ${inner.toFixed(1)},${uy.toFixed(1)} ${elbow.toFixed(1)},${uy.toFixed(1)} ${t.x.toFixed(1)},${t.y.toFixed(1)}`);
      n.dot.setAttribute('cx', t.x.toFixed(1)); n.dot.setAttribute('cy', t.y.toFixed(1));
      n.ring.setAttribute('cx', t.x.toFixed(1)); n.ring.setAttribute('cy', t.y.toFixed(1));
      n.line.style.opacity = n.dot.style.opacity = n.ring.style.opacity = op;
    }
  }
  // objets en fil de fer dans les marges sombres
  const spinners: THREE.Object3D[] = [];
  function wire(geo: THREE.BufferGeometry, x: number, y: number, z: number, color = '#4c56a8') {
    const e = keep(new THREE.EdgesGeometry(keep(geo), 1));
    const l = new THREE.LineSegments(e, lineMat(color, .9));
    l.position.set(x, y, z); scene.add(l); spinners.push(l);
  }
  function label(text: string, color: string, size = 34, w = 1.7, h = 0.5) {
    const t = tex(canvasTex(w, h, (c, cw, ch) => {
      font(c, size, 700, MONO); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(7,8,24,.72)'; const tw = c.measureText(text).width + 18; rr(c, cw / 2 - tw / 2, ch / 2 - size * .72, tw, size * 1.44, 8); c.fill();
      c.fillStyle = color; c.fillText(text, cw / 2, ch / 2 + 1);
    }, 120));
    return new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), mat({ map: t, transparent: true, depthWrite: false }));
  }
  const billboards: THREE.Object3D[] = [];

  // ═════════ 0. OUVERTURE ═════════
  {
    // titre debout en relief, dégradé teal → indigo → orange, curseur orange
    const side = lambert({ vertexColors: true, color: '#8d93c4' });
    const front = mat({ vertexColors: true });
    const l1 = text3d('Digital Thread', 1.55, 11, front, side, 0.75, true);
    const l2 = text3d('Copilot', 1.55, 11, front, side, 0.75, true);
    const cur = text3d('_', 1.55, 3, mat({ color: C.orangeL }), lambert({ color: '#c07a4a' }), 0.75);
    l1.position.set(0, 2.05, -11.5); l2.position.set(-0.75, 0.02, -11.5);
    cur.position.set(l2.userData.w / 2 + 0.05, 0.02, -11.5);
    scene.add(l1, l2, cur);
    groundShadow(12, 3, 0.6, -12.8, .85);
    const sub = tex(canvasTex(10, 2.2, (c, cw) => {
      c.textAlign = 'center';
      font(c, 34, 600); c.fillStyle = '#ffffff';
      c.fillText(T('Un copilote LLM qui suit le fil numérique d’un système', 'An LLM copilot that follows a system’s digital thread'), cw / 2, 50);
      font(c, 22, 500, MONO); c.fillStyle = 'rgba(255,255,255,.7)';
      c.fillText(T('exigences · modèle SysML v2 · tests  →  graphe de connaissances', 'requirements · SysML v2 model · tests  →  knowledge graph'), cw / 2, 100);
      font(c, 20, 600, MONO); c.fillStyle = C.orangeL;
      c.fillText(T('UC3M · projet à trois · version 2 · décembre 2026', 'UC3M · team of three · version 2 · December 2026'), cw / 2, 160);
    }));
    card(sub, 10, 2.2, 0, -6.4, { tilt: 30, y: 0.08, shadow: false });
    note(T('Cas d’étude : pompe à perfusion GPCA', 'Case study: the GPCA infusion pump'), -1, -16, T('pompe médicale, sécurité critique', 'medical pump, safety critical'));
    note(T('L’hypothèse, fixée avant tout essai', 'The hypothesis, fixed before any run'), 1, -19, '50 artefacts · 12 R · 14 ME · 12 T', new THREE.Vector3(3.7, 0.9, -22.5));
    // hypothèse
    const hyp = tex(canvasTex(7.4, 3, (c, cw, ch) => {
      c.fillStyle = 'rgba(8,10,34,.88)'; rr(c, 0, 0, cw, ch, 22); c.fill();
      c.strokeStyle = 'rgba(154,165,255,.5)'; c.lineWidth = 2; rr(c, 1, 1, cw - 2, ch - 2, 22); c.stroke();
      font(c, 19, 700, MONO); c.fillStyle = C.orangeL; c.fillText(T('HYPOTHÈSE', 'HYPOTHESIS'), 30, 46);
      font(c, 25, 500); c.fillStyle = '#eef0ff';
      wrap(c, T('Un LLM limité à des outils déterministes sur un graphe de connaissances cite les bons artefacts : rappel et précision ≥ 0,90, au plus 5 % d’hallucinations, et un meilleur rappel que le même modèle qui lit tout le fil.',
        'An LLM restricted to deterministic tools over a knowledge graph cites the right artifacts: recall and precision ≥ 0.90, at most 5 % hallucination, and a better recall than the same model reading the whole thread.'), 30, 92, cw - 60, 36);
    }));
    card(hyp, 7.4, 3, 0, -22.5);
    wire(new THREE.IcosahedronGeometry(1.6, 1), -11, 2.4, -16);
    wire(new THREE.TorusGeometry(1.4, 0.35, 8, 28), 11.5, 2.2, -24, '#3d4790');
  }

  // ═════════ 1. EXIGENCES ═════════
  {
    const i = 1, Z = z0(i);
    chapterTitle(i, '01', T('Exigences', 'Requirements'), T('12 exigences de sécurité, format EARS, en YAML', '12 safety requirements, EARS pattern, in YAML'));
    REQS.forEach(([id, name, src, page, tested], k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const t = canvasTex(5.1, 1.45, (c, cw, ch) => {
        c.fillStyle = C.paper; rr(c, 0, 0, cw, ch, 16); c.fill();
        c.fillStyle = C.teal; rr(c, 14, 18, 7, ch - 36, 4); c.fill();
        font(c, 26, 800, MONO); c.fillStyle = '#0b7c6f'; c.fillText('GPCA-' + id, 38, 46);
        font(c, 23, 600); c.fillStyle = '#1a1d3a'; c.fillText(name, 38, 84);
        font(c, 16, 500, MONO); c.fillStyle = '#6b7093'; c.fillText(`safety · S1 ${src} · p. ${page}`, 38, 118);
        const lbl = tested ? T('testée', 'tested') : T('sans test, exprès', 'untested, on purpose');
        font(c, 15, 700, MONO); const tw = c.measureText(lbl).width + 22;
        c.fillStyle = tested ? 'rgba(31,163,146,.14)' : 'rgba(232,137,74,.16)'; rr(c, cw - tw - 16, 16, tw, 28, 14); c.fill();
        c.fillStyle = tested ? '#0b7c6f' : '#c0601f'; c.fillText(lbl, cw - tw - 5, 35);
      });
      card(t, 5.1, 1.45, col ? 2.75 : -2.75, Z - 10.2 - row * 2.05, { y: 0.3, tilt: 14 });
    });
    // exemple d'exigence complète
    const ex = tex(canvasTex(8.6, 2.5, (c, cw, ch) => {
      c.fillStyle = 'rgba(6,30,28,.92)'; rr(c, 0, 0, cw, ch, 20); c.fill();
      c.strokeStyle = 'rgba(95,224,204,.55)'; c.lineWidth = 2; rr(c, 1, 1, cw - 2, ch - 2, 20); c.stroke();
      font(c, 19, 600, MONO); c.fillStyle = C.tealL;
      ['- id: "GPCA-R06"', '  name: "OverInfusionPausesDelivery"', '  text: "When the output flow rate exceeds the programmed flow rate', '         by more than the maximum flow tolerance, the pump shall', '         pause the infusion and raise a high-priority alarm."', '  source: {document: "S1", identifiers: ["REQ 19"], page: 23}']
        .forEach((l, k) => { c.fillStyle = k === 0 ? '#ffffff' : k > 1 && k < 5 ? '#d4f7f1' : C.tealL; c.fillText(l, 28, 46 + k * 34); });
    }));
    card(ex, 8.6, 2.5, 0, Z - 24.2, { tilt: 20 });
    note(T('Source : exigences du GPCA (2013)', 'Source: GPCA requirements (2013)'), 1, Z - 9.5, T('reformulées, jamais copiées', 'reworded, never copied'), new THREE.Vector3(5.3, 0.45, Z - 10.6));
    note(T('Relues par deux membres', 'Checked by two members'), -1, Z - 13.5, 'checked_by: FL, EB', new THREE.Vector3(-5.3, 0.45, Z - 14.7));
    note(T('Sans test, exprès', 'Untested, on purpose'), 1, Z - 16, T('R10 et R12, pour la démo du copilote', 'R10 and R12, for the copilot demo'), new THREE.Vector3(5.3, 0.45, Z - 18.6));
    note(T('Une exigence en entier', 'One requirement in full'), -1, Z - 23.5, 'requirements.yaml · GPCA-R06', new THREE.Vector3(-4.3, 0.75, Z - 24.2));
    note(T('Validées par un schéma JSON', 'Validated by a JSON schema'), 1, Z - 22, 'requirements.schema.json', new THREE.Vector3(3.6, 0.75, Z - 24.2));
    note(T('Format EARS', 'EARS pattern'), -1, Z - 18.5, T('« Quand … le système doit … »', '“When … the system shall …”'), new THREE.Vector3(-5.3, 0.45, Z - 18.6));
    wire(new THREE.OctahedronGeometry(1.5), -11.5, 2.2, Z - 12, '#2f8f83');
    wire(new THREE.BoxGeometry(2, 2, 2), 11.5, 2, Z - 26, '#2f8f83');
  }

  // ═════════ 2. MODÈLE SYSML V2 ═════════
  {
    const i = 2, Z = z0(i);
    chapterTitle(i, '02', T('Modèle SysML v2', 'SysML v2 model'), T('architecture logique de la pompe, 14 éléments', 'logical architecture of the pump, 14 elements'));
    // racine + 13 parties, en blocs 3D
    const blockGeo = keep(new THREE.BoxGeometry(2.5, 0.42, 1.05, 1, 1, 3));
    const side = mat({ color: '#1b2470' });
    const mkBlock = (id: string, name: string, accent = C.indigoL) => {
      const top = tex(canvasTex(2.5, 1.05, (c, cw, ch) => {
        c.fillStyle = '#f2f3ff'; c.fillRect(0, 0, cw, ch);
        c.strokeStyle = '#3846b8'; c.lineWidth = 6; c.strokeRect(3, 3, cw - 6, ch - 6);
        c.fillStyle = accent === C.indigoL ? '#3846b8' : accent; c.fillRect(16, 20, 6, ch - 40);
        font(c, 25, 800, MONO); c.fillStyle = '#2a3596'; c.fillText('GPCA-' + id, 34, 46);
        font(c, 19, 600); c.fillStyle = '#23264a'; c.fillText(name, 34, 80);
      }, 140));
      return new THREE.Mesh(blockGeo, [side, side, mat({ map: top }), side, side, side]);
    };
    const root = mkBlock('ME01', 'InfusionPump');
    root.scale.set(1.25, 1.6, 1.25);
    root.position.set(0, 0.34, Z - 23.2);
    scene.add(root);
    const rootLines: THREE.Vector3[] = [];
    PARTS.forEach(([id, name], k) => {
      const col = k % 4, row = Math.floor(k / 4);
      const b = mkBlock(id, name, id === 'ME09' ? C.orange : C.indigoL);
      const x = (col - 1.5) * 2.75, z = Z - 10.3 - row * 3.0;
      b.position.set(x, 0.22, z);
      if (id === 'ME09') b.position.y = 0.5;          // l'élément de l'exemple du copilote, un peu soulevé
      scene.add(b);
      rootLines.push(new THREE.Vector3(x, 0.03, z - 0.55), new THREE.Vector3(x, 0.03, Z - 21.6));
    });
    rootLines.push(new THREE.Vector3(-4.2, 0.03, Z - 21.6), new THREE.Vector3(4.2, 0.03, Z - 21.6), new THREE.Vector3(0, 0.03, Z - 21.6), new THREE.Vector3(0, 0.03, Z - 22.5));
    scene.add(new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(rootLines)), lineMat('#c9cff5', .8)));
    // extrait SysML v2
    const code = tex(canvasTex(5.6, 3.3, (c, cw, ch) => {
      c.fillStyle = 'rgba(9,12,44,.94)'; rr(c, 0, 0, cw, ch, 18); c.fill();
      c.strokeStyle = 'rgba(154,165,255,.5)'; c.lineWidth = 2; rr(c, 1, 1, cw - 2, ch - 2, 18); c.stroke();
      font(c, 15, 600, MONO); c.fillStyle = C.muted; c.fillText('data/gpca/model/gpca.sysml', 24, 34);
      const L1: [string, string][] = [
        ['part def ', "<'GPCA-ME09'> FlowSensor {"], ['  port ', 'flowMeasurement : FlowMeasurementPort;'], ['', '}'],
        ['part ', 'pump : InfusionPump;'], ['requirement ', 'r06 : OverInfusionPausesDelivery;'],
        ['satisfy ', 'r06 by pump.infusionController;'], ['satisfy ', 'r06 by pump.alarmManager;'], ['satisfy ', 'r06 by pump.flowSensor;'],
      ];
      font(c, 18, 600, MONO);
      L1.forEach(([kw, rest], k) => {
        const y = 74 + k * 30; c.fillStyle = C.orangeL; c.fillText(kw, 24, y);
        c.fillStyle = '#e6e9ff'; c.fillText(rest, 24 + c.measureText(kw).width, y);
      });
    }));
    card(code, 5.6, 3.3, 0, Z - 28, { tilt: 22, y: 0.3 });
    note(T('Le capteur de débit de l’exemple', 'The flow sensor of the example'), 1, Z - 11, 'GPCA-ME09 FlowSensor', new THREE.Vector3(5.4, 0.75, Z - 13.3));
    note(T('Racine : la pompe', 'Root: the pump'), -1, Z - 21, 'GPCA-ME01 InfusionPump', new THREE.Vector3(-1.6, 0.85, Z - 23.2));
    note(T('Extrait du vrai fichier SysML v2', 'Excerpt of the real SysML v2 file'), 1, Z - 26.5, T('lu par un parseur SysML v2', 'read by a SysML v2 parser'), new THREE.Vector3(2.8, 0.9, Z - 28));
    note(T('24 liens « satisfait »', '24 “satisfies” links'), -1, Z - 25.5, 'ME → R', new THREE.Vector3(-1.4, 0.5, Z - 27.1));
    note(T('13 parties sous la racine', '13 parts under the root'), -1, Z - 15, 'ModeController · InfusionController …', new THREE.Vector3(-4.1, 0.45, Z - 13.3));
    note(T('4 ports, 17 dépendances', '4 ports, 17 dependencies'), 1, Z - 18, 'FlowCommandPort · AlarmSignalPort …', new THREE.Vector3(4.1, 0.45, Z - 16.3));
    // seringue en fil de fer (la pompe)
    const syringe = new THREE.Group();
    const e1 = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.CylinderGeometry(0.55, 0.55, 3.4, 16, 1, true)), 1)), lineMat('#6d7cff'));
    const e2 = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8)), 1)), lineMat('#6d7cff'));
    const e3 = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.BoxGeometry(1.6, 0.15, 1.6)), 1)), lineMat('#6d7cff'));
    e2.position.y = -2.4; e3.position.y = 1.8;
    syringe.add(e1, e2, e3); syringe.position.set(-11.5, 2.6, Z - 16); syringe.rotation.z = 0.5;
    scene.add(syringe); spinners.push(syringe);
    wire(new THREE.DodecahedronGeometry(1.4), 11.8, 2.4, Z - 24, '#4c56a8');
  }

  // ═════════ 3. TESTS ═════════
  const cubes: { m: THREE.InstancedMesh; base: Float32Array } = { m: null!, base: null! };
  {
    const i = 3, Z = z0(i);
    chapterTitle(i, '03', T('Tests', 'Tests'), T('12 cas de test, exécutés sur un modèle de référence', '12 test cases, run on a reference model'));
    // matrice de couverture exigences × tests : un cube par lien « verifies »
    const GW = 8.1, GH = 8.2;
    const grid = tex(canvasTex(GW, GH, (c) => {
      c.fillStyle = 'rgba(30,12,4,.55)'; rr(c, 0, 0, GW * 100, GH * 100, 22); c.fill();
      font(c, 15, 700, MONO); c.textAlign = 'center';
      for (let r = 0; r < 12; r++) {
        const x = 120 + r * 56 + 28;
        const untested = !REQS[r][4];
        c.fillStyle = untested ? C.orangeL : '#ffd9bf';
        c.fillText(REQS[r][0], x, 36);
        if (untested) { c.setLineDash([6, 5]); c.strokeStyle = C.orangeL; c.lineWidth = 2; c.strokeRect(x - 25, 50, 50, 12 * 56 - 6); c.setLineDash([]); }
      }
      c.textAlign = 'left';
      for (let t = 0; t < 12; t++) {
        c.fillStyle = '#ffd9bf'; c.fillText(TESTS[t][0], 52, 50 + t * 56 + 34);
        for (let r = 0; r < 12; r++) { c.strokeStyle = 'rgba(255,220,190,.16)'; c.lineWidth = 1.5; c.strokeRect(120 + r * 56 + 3, 50 + t * 56 + 3, 50, 50); }
      }
      c.fillStyle = 'rgba(255,255,255,.8)'; font(c, 17, 600); c.fillText(T('R10 et R12 : sans test, exprès, pour la démo du copilote', 'R10 and R12: untested on purpose, for the copilot demo'), 52, 790);
    }, 110));
    const gm = new THREE.Mesh(keep(new THREE.PlaneGeometry(GW, GH, 1, 24)), mat({ map: grid, transparent: true }));
    gm.rotation.x = -Math.PI / 2; gm.position.set(0, 0.02, Z - 11.6);
    scene.add(gm);
    const inst = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.36, 0.36, 0.36)), mat({ color: '#ffb37f' }), 12);
    const base = new Float32Array(12 * 3);
    const dummy = new THREE.Object3D();
    TESTS.forEach(([, r], t) => {
      const ri = REQS.findIndex((q) => q[0] === r);
      const x = gm.position.x - GW / 2 + (120 + ri * 56 + 28) / 100;
      const z = gm.position.z - GH / 2 + (50 + t * 56 + 28) / 100;
      dummy.position.set(x, 0.2, z); dummy.updateMatrix(); inst.setMatrixAt(t, dummy.matrix);
      base.set([x, 0.2, z], t * 3);
    });
    scene.add(inst); cubes.m = inst; cubes.base = base;
    // liste des tests et résultats
    const list = tex(canvasTex(4.6, 6.6, (c, cw, ch) => {
      c.fillStyle = C.paper; rr(c, 0, 0, cw, ch, 18); c.fill();
      font(c, 17, 700, MONO); c.fillStyle = '#b4561f'; c.fillText('results-computed.xml', 24, 40);
      font(c, 26, 800); c.fillStyle = '#1a1d3a'; c.fillText(T('12 / 12 réussis', '12 / 12 passed'), 24, 82);
      TESTS.forEach(([id, r, fr, en], k) => {
        const y = 128 + k * 43;
        c.fillStyle = '#1fa392'; c.beginPath(); c.arc(34, y - 6, 10, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(29, y - 6); c.lineTo(33, y - 2); c.lineTo(40, y - 11); c.stroke();
        font(c, 16, 800, MONO); c.fillStyle = '#c0601f'; c.fillText(id, 54, y);
        font(c, 15, 500); c.fillStyle = '#2a2d4a';
        let s = o.lang === 'fr' ? fr : en; while (c.measureText(s).width > 300 && s.length > 4) s = s.slice(0, -2);
        c.fillText(s === (o.lang === 'fr' ? fr : en) ? s : s + '…', 100, y);
        font(c, 13, 600, MONO); c.fillStyle = '#8a8fb0'; c.fillText('→ ' + r, cw - 58, y);
      });
    }));
    card(list, 4.6, 6.6, 0, Z - 21.5, { tilt: 22, y: 0.45 });
    note(T('12 / 12 réussis', '12 / 12 passed'), -1, Z - 20.5, 'reference_model/pump.py → JUnit XML', new THREE.Vector3(-2.3, 0.9, Z - 21.5));
    note(T('Un lien « vérifie » = un cube', 'One “verifies” link = one cube'), -1, Z - 10, T('tests en lignes, exigences en colonnes', 'tests in rows, requirements in columns'), new THREE.Vector3(-2.5, 0.3, Z - 10.6));
    note(T('Deux colonnes vides', 'Two empty columns'), 1, Z - 13, T('R10 et R12 n’ont pas de test', 'R10 and R12 have no test'), new THREE.Vector3(3.6, 0.1, Z - 12.5));
    note(T('Chaque test cite son exigence', 'Each test cites its requirement'), 1, Z - 20, 'T05 → R04 · T06 → R05', new THREE.Vector3(1.9, 0.9, Z - 21));
    wire(new THREE.TorusGeometry(1.3, 0.5, 6, 18), -11.5, 2.4, Z - 12, '#9c5a34');
    wire(new THREE.IcosahedronGeometry(1.5, 0), 11.5, 2.2, Z - 25, '#9c5a34');
  }

  // ═════════ 4. GRAPHE DE CONNAISSANCES ═════════
  const graph = { nodes: null as THREE.InstancedMesh | null, hi: null as THREE.LineSegments | null, hiMat: null as THREE.LineBasicMaterial | null, base: [] as THREE.Vector3[] };
  {
    const i = 4, Z = z0(i);
    chapterTitle(i, '04', T('Graphe de connaissances', 'Knowledge graph'), T('RDF · ontologie OWL alignée sur OSLC · SHACL', 'RDF · OWL ontology aligned with OSLC · SHACL'));
    // disposition en trois couches, comme les sous-graphes du chat : éléments de modèle, exigences, tests
    const ids: string[] = []; const kind: number[] = []; const P: THREE.Vector3[] = [];
    const rnd = (k: number) => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
    const place = (list: string[], k: number, x0: number, x1: number, y: number) => list.forEach((id, j) => {
      const f = j / (list.length - 1);
      ids.push(id); kind.push(k);
      P.push(new THREE.Vector3(x0 + (x1 - x0) * f + (rnd(j + k * 31) - .5) * .5, y + (rnd(j * 3 + k) - .5) * 0.7, Z - 9.5 - k * 1.5 - rnd(j * 7 + k * 13) * 2.6 - Math.sin(f * Math.PI) * 1.4));
    });
    place(['ME01', ...PARTS.map((p) => p[0])], 0, -5.2, 5.2, 3.3);
    place(REQS.map((r) => r[0]), 1, -4.8, 4.8, 2.1);
    place(TESTS.map((t) => t[0]), 2, -4.6, 4.6, 0.9);
    graph.base = P.map((p) => p.clone());
    const cols = [new THREE.Color(C.indigoL), new THREE.Color(C.tealL), new THREE.Color(C.orangeL)];
    const nodes = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.17, 1)), mat({ color: '#ffffff' }), P.length);
    const d = new THREE.Object3D();
    P.forEach((p, k) => { d.position.copy(p); d.updateMatrix(); nodes.setMatrixAt(k, d.matrix); nodes.setColorAt(k, cols[kind[k]]); });
    scene.add(nodes); graph.nodes = nodes;
    const halo = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.36, 1)), mat({ color: '#ffffff', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false }), P.length);
    P.forEach((p, k) => { d.position.copy(p); d.updateMatrix(); halo.setMatrixAt(k, d.matrix); halo.setColorAt(k, cols[kind[k]]); });
    scene.add(halo);
    const idx = (id: string) => ids.indexOf(id);
    const seg: THREE.Vector3[] = [];
    const all = [...links(SAT), ...links(DEP), ...TESTS.map((t) => [t[0], t[1]] as [string, string]), ...PARTS.map((p) => ['ME01', p[0]] as [string, string])];
    all.forEach(([a, b]) => { const A = idx(a), B = idx(b); if (A >= 0 && B >= 0) seg.push(P[A], P[B]); });
    scene.add(new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(seg)), lineMat('#aab4ff', .28)));
    // chemin d'impact réel : impact(GPCA-ME04) → R04, R05 → T05, T06, T07 (s'allume en boucle)
    const path: [string, string][] = [['ME04', 'R04'], ['ME04', 'R05'], ['T05', 'R04'], ['T07', 'R04'], ['T06', 'R05']];
    const hp: THREE.Vector3[] = []; path.forEach(([a, b]) => hp.push(P[idx(a)], P[idx(b)]));
    graph.hiMat = lineMat('#ffffff', 1);
    graph.hi = new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(hp)), graph.hiMat);
    scene.add(graph.hi);
    // étiquettes de tous les nœuds, toujours tournées vers la caméra
    P.forEach((p, k) => {
      const l = label(ids[k], ['#c4caff', '#a8f3e7', '#ffd2b0'][kind[k]], 30, 1.0, 0.32);
      l.position.set(p.x, p.y + 0.36, p.z); scene.add(l); billboards.push(l);
    });
    const q = label('impact(GPCA-ME04)', '#ffffff', 34, 3.4, 0.5);
    const pm = P[idx('ME04')]; q.position.set(pm.x, pm.y + 0.95, pm.z); scene.add(q); billboards.push(q);
    // légende posée sur la piste
    const leg = tex(canvasTex(9, 1.2, (c) => {
      const items: [string, string][] = [[C.indigoL, T('élément de modèle', 'model element')], [C.tealL, T('exigence', 'requirement')], [C.orangeL, T('cas de test', 'test case')]];
      let x = 20; font(c, 24, 600);
      items.forEach(([col, t]) => { c.fillStyle = col; c.beginPath(); c.arc(x + 14, 58, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(t, x + 38, 66); x += c.measureText(t).width + 90; });
    }));
    card(leg, 9, 1.2, 0, Z - 26.2, { tilt: 10, y: 0.04, shadow: false });
    note(T('Le LLM ne lit jamais le graphe', 'The LLM never reads the graph'), -1, Z - 17, T('il ne peut qu’appeler des outils', 'it can only call tools'), P[idx('R06')]);
    note(T('Chemin d’impact de ME04', 'Impact path of ME04'), -1, Z - 12, '→ R04, R05 → T05, T06, T07', P[idx('ME04')]);
    note(T('Éléments, exigences, tests', 'Elements, requirements, tests'), 1, Z - 12.5, T('50 artefacts, 3 couches', '50 artifacts, 3 layers'), P[idx('ME14')]);
    note(T('10 questions de compétence SPARQL', '10 SPARQL competency questions'), 1, Z - 19, 'ontology/competency-questions/*.rq', P[idx('R11')]);
    note(T('Vérifié par SHACL à chaque build', 'Checked by SHACL at every build'), -1, Z - 23, 'shapes/ · rdflib · pyshacl', new THREE.Vector3(-3.2, 0.1, Z - 26.2));
    wire(new THREE.IcosahedronGeometry(1.7, 2), 11.5, 2.6, Z - 12, '#5d47b8');
    wire(new THREE.OctahedronGeometry(1.3), -11.5, 2.2, Z - 27, '#5d47b8');
  }

  // ═════════ 5. COPILOTE ═════════
  {
    const i = 5, Z = z0(i);
    chapterTitle(i, '05', T('Copilote', 'Copilot'), T('un chat web, des outils déterministes et un garde-fou', 'a web chat, deterministic tools and a guardrail'));
    const chat = tex(canvasTex(5.6, 4.2, (c, cw, ch) => {
      c.fillStyle = '#1e1f26'; rr(c, 0, 0, cw, ch, 20); c.fill();
      c.fillStyle = '#2b2d38'; rr(c, 0, 0, cw, 46, 20); c.fill(); c.fillRect(0, 26, cw, 20);
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(26 + k * 22, 23, 7, 0, 7); c.fill(); });
      font(c, 15, 600, MONO); c.fillStyle = '#9aa0bf'; c.fillText('Chainlit · localhost:8000', 104, 29);
      // question
      font(c, 20, 500); const q = T('Quelles exigences le capteur de débit GPCA-ME09 prend-il en charge ?', 'Which requirements does the flow sensor GPCA-ME09 take care of?');
      c.fillStyle = '#3a3f8f'; rr(c, 120, 70, cw - 140, 78, 16); c.fill();
      c.fillStyle = '#fff'; wrap(c, q, 138, 102, cw - 176, 28);
      // appels d'outils
      let x = 24; x = pill(c, '⚙ trace(GPCA-ME09)', x, 170, '#5fe0cc', 'rgba(31,163,146,.18)', 15); pill(c, '⚙ search', x, 170, '#5fe0cc', 'rgba(31,163,146,.18)', 15);
      font(c, 20, 500); c.fillStyle = '#e8e9f3';
      c.fillText(T('GPCA-ME09 FlowSensor satisfait :', 'GPCA-ME09 FlowSensor satisfies:'), 24, 236);
      x = 24; ['GPCA-R03', 'GPCA-R06', 'GPCA-R07'].forEach((id) => { x = pill(c, id, x, 256, '#aab4ff', '#35374a', 17); });
      font(c, 17, 500); c.fillStyle = '#9aa0bf';
      c.fillText(T('Artefacts cités : chacun est un lien vers son fichier.', 'Cited artifacts: each one links to its file.'), 24, 330);
      c.fillStyle = '#2b2d38'; rr(c, 20, ch - 66, cw - 40, 46, 23); c.fill();
      font(c, 17, 500); c.fillStyle = '#7d8099'; c.fillText(T('Écrivez votre message…', 'Type your message here…'), 44, ch - 36);
    }));
    card(chat, 5.6, 4.2, -2.9, Z - 11, { tilt: 20, y: 0.5 });
    // vraie capture du chat : sous-graphe de traçabilité
    const loader = new THREE.TextureLoader();
    const shot = (file: string, w: number, h: number, x: number, z: number) => {
      const t = loader.load(o.base + '/images/projects/dtc/' + file); t.colorSpace = THREE.SRGBColorSpace;
      card(t, w, h, x, z, { tilt: 20, y: 0.5, transparent: false });
    };
    shot('fly-trace.webp', 5.2, 5.2 * 452 / 831, 3.2, Z - 10.4);
    // outils et garde-fou
    const tools = tex(canvasTex(5.4, 3.6, (c, cw, ch) => {
      c.fillStyle = 'rgba(5,26,30,.94)'; rr(c, 0, 0, cw, ch, 18); c.fill();
      c.strokeStyle = 'rgba(95,224,204,.5)'; c.lineWidth = 2; rr(c, 1, 1, cw - 2, ch - 2, 18); c.stroke();
      font(c, 17, 700, MONO); c.fillStyle = C.tealL; c.fillText(T('OUTILS DÉTERMINISTES', 'DETERMINISTIC TOOLS'), 26, 40);
      const read = ['search', 'trace', 'impact', 'test_results', 'coverage_gaps'];
      const gen = ['draft_test_case', 'propose_architecture', 'traceability_report'];
      let x = 26, y = 62;
      const put = (s: string, fg: string, bg: string) => { font(c, 15, 700, MONO); const w = c.measureText(s).width + 20; if (x + w > cw - 20) { x = 26; y += 40; } pill(c, s, x, y, fg, bg, 15); x += w + 8; };
      read.forEach((s) => put(s, '#d4f7f1', 'rgba(31,163,146,.22)'));
      x = 26; y += 48; font(c, 14, 700, MONO); c.fillStyle = C.orangeL; c.fillText(T('RÉDIGENT UN BROUILLON OU UN RAPPORT', 'DRAFT AN ARTIFACT OR A REPORT'), 26, y); y += 12;
      gen.forEach((s) => put(s, '#ffe3cf', 'rgba(232,137,74,.22)'));
      y += 66; font(c, 18, 600); c.fillStyle = '#fff';
      wrap(c, T('Garde-fou : tout identifiant qu’aucun outil n’a renvoyé est rejeté.', 'Guardrail: any identifier that no tool returned is rejected.'), 26, y, cw - 52, 26);
    }));
    card(tools, 5.4, 3.6, -2.9, Z - 19, { tilt: 20, y: 0.5 });
    // brouillon de test confirmé
    const draft = tex(canvasTex(5.2, 3.6, (c, cw, ch) => {
      c.fillStyle = C.paper; rr(c, 0, 0, cw, ch, 18); c.fill();
      font(c, 16, 700, MONO); c.fillStyle = '#c0601f'; c.fillText('coverage_gaps → GPCA-R12', 26, 40);
      font(c, 22, 700); c.fillStyle = '#1a1d3a'; c.fillText(T('R12 n’a pas de test : brouillon de T13', 'R12 has no test: draft of T13'), 26, 78);
      font(c, 16, 600, MONO); c.fillStyle = '#3b3f66';
      ['- id: "GPCA-T13"', '  verifies: ["GPCA-R12"]', '  title: "Audio alarm on a notification"'].forEach((l, k) => c.fillText(l, 26, 120 + k * 28));
      font(c, 16, 500); c.fillStyle = '#6b7093'; c.fillText(T('vérifié par le schéma, rien n’est écrit avant :', 'checked by the schema, nothing written before:'), 26, 230);
      c.fillStyle = '#1fa392'; rr(c, 26, 252, 170, 50, 25); c.fill();
      font(c, 19, 700); c.fillStyle = '#fff'; c.fillText(T('Confirmer', 'Confirm'), 56, 284);
      c.strokeStyle = '#c4c7dd'; c.lineWidth = 2; rr(c, 210, 252, 150, 50, 25); c.stroke();
      c.fillStyle = '#6b7093'; c.fillText(T('Annuler', 'Cancel'), 246, 284);
    }));
    card(draft, 5.2, 3.6, 3.2, Z - 18.6, { tilt: 20, y: 0.5 });
    shot('fly-impact.webp', 6.4, 6.4 * 408 / 899, 0, Z - 26);
    note(T('La question, en français', 'The question, in plain words'), -1, Z - 10, 'Chainlit · qwen3 via Ollama', new THREE.Vector3(-5.7, 0.9, Z - 11));
    note(T('Vraie capture du chat', 'Real screenshot of the chat'), 1, Z - 9.5, T('sous-graphe de traçabilité', 'traceability subgraph'), new THREE.Vector3(5.8, 0.9, Z - 10.4));
    note(T('Garde-fou', 'Guardrail'), -1, Z - 18, T('aucun identifiant inventé', 'no made-up identifier'), new THREE.Vector3(-5.6, 0.9, Z - 19));
    note(T('Rien n’est écrit sans « Confirmer »', 'Nothing is written without “Confirm”'), 1, Z - 17.5, 'draft_test_case → GPCA-T13', new THREE.Vector3(5.8, 0.9, Z - 18.6));
    note(T('Une commande : docker compose up', 'One command: docker compose up'), 1, Z - 24, T('mode rejeu sans clé', 'replay mode, no key'), new THREE.Vector3(2.6, 0.9, Z - 26));
    note(T('8 outils déterministes en v1', '8 deterministic tools in v1'), -1, Z - 22.5, T('5 lisent, 3 rédigent', '5 read, 3 draft'), new THREE.Vector3(-4.6, 0.9, Z - 19.6));
    wire(new THREE.TorusKnotGeometry(1, 0.28, 64, 6), 11.6, 2.6, Z - 13, '#2b8a90');
    wire(new THREE.IcosahedronGeometry(1.4, 1), -11.6, 2.4, Z - 26, '#2b8a90');
  }

  // ═════════ 6. ÉVALUATION DE LA V1 ═════════
  const bars: THREE.Mesh[] = [];
  const duelGroup = new THREE.Group(), duelTarget = new THREE.Vector3(); scene.add(duelGroup);   // barres du chapitre 9 : resserrées sur téléphone (voir resize)
  {
    const i = 6, Z = z0(i);
    chapterTitle(i, '06', T('Évaluation v1', 'Evaluation v1'), T('20 questions figées avant tout essai · 3 configurations · 180 exécutions', '20 questions frozen before any run · 3 setups · 180 runs'));
    // taux d'hallucination, en barres 3D (v1.0.0)
    const data: [string, string, number, string][] = [
      [T('Copilote', 'Copilot'), '0 %', 0, C.tealL],
      [T('LLM seul', 'LLM alone'), T('81,2 %', '81.2 %'), 81.2, '#ff7a7a'],
      [T('LLM + tout le fil', 'LLM + whole thread'), T('1,0 %', '1.0 %'), 1.0, C.indigoL],
    ];
    data.forEach(([name, val, v, col], k) => {
      const x = (k - 1) * 3.1, z = Z - 12;
      const h = Math.max(0.06, v / 100 * 4);
      const b = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 1, 1.5, 1, 6, 1)), mat({ color: col, transparent: true, opacity: .92 }));
      b.position.set(x, h / 2, z); b.scale.y = h; b.userData.h = h; b.userData.ch = i; scene.add(b); bars.push(b);
      const edges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(b.geometry)), lineMat('#ffffff', .6));
      b.add(edges);
      const lv = label(val, '#ffffff', 46, 2.6, 0.8); lv.position.set(x, h + 0.75, z); scene.add(lv); billboards.push(lv); lv.userData.bar = b;
      const ln = label(name, col, 28, 3.2, 0.5); ln.position.set(x, 0.35, z + 1.25); scene.add(ln); billboards.push(ln);
    });
    const cap = tex(canvasTex(9, 1, (c, cw) => {
      c.textAlign = 'center'; font(c, 26, 700); c.fillStyle = '#fff';
      c.fillText(T('Identifiants inventés (hallucinations), réponse brute', 'Made-up identifiers (hallucination), raw answer'), cw / 2, 60);
    }));
    card(cap, 9, 1, 0, Z - 8.8, { tilt: 8, y: 0.04, shadow: false });
    const met = tex(canvasTex(8.8, 3.5, (c, cw) => {
      c.fillStyle = C.paper; rr(c, 0, 0, cw, 350, 20); c.fill();
      font(c, 17, 700, MONO); c.fillStyle = '#3846b8'; c.fillText(T('COPILOTE V1 · CONFIGURATION C', 'COPILOT V1 · SETUP C'), 28, 42);
      const cols: [string, string, string][] = [
        [T('Rappel', 'Recall'), '0,900', T('seuil 0,90 : oui', 'needs 0.90: yes')],
        [T('Précision', 'Precision'), '0,768', T('seuil 0,90 : non', 'needs 0.90: no')],
        [T('Hallucinations', 'Hallucination'), '0 %', T('5 % au plus : oui', '5 % at most: yes')],
        [T('Temps moyen', 'Mean time'), '30 s', T('LLM + fil : 89 s', 'LLM + thread: 89 s')],
      ];
      cols.forEach(([k, v, s], j) => {
        const x = 28 + j * 210;
        font(c, 17, 600); c.fillStyle = '#6b7093'; c.fillText(k, x, 92);
        font(c, 52, 800); c.fillStyle = '#1a1d3a'; c.fillText(o.lang === 'fr' ? v : v.replace(',', '.'), x, 152);
        font(c, 15, 600, MONO); c.fillStyle = j === 1 ? '#c0601f' : '#1fa392'; c.fillText(s, x, 184);
      });
      c.fillStyle = '#e6e8f5'; c.fillRect(28, 212, cw - 56, 2);
      font(c, 19, 500); c.fillStyle = '#2a2d4a';
      wrap(c, T('Verdict, selon la règle fixée avant les essais : 2 seuils sur 4 atteints, hypothèse rejetée et rapportée telle quelle. Point faible : les questions qui demandent de compter. D’où la version 2.',
        'Verdict, by the rule fixed before the runs: 2 of 4 thresholds met, so the hypothesis is rejected and reported as it is. Weak point: questions that need counting. Hence version 2.'), 28, 252, cw - 56, 28);
    }));
    card(met, 8.8, 3.5, 0, Z - 27.5, { tilt: 20, y: 0.5 });
    note(T('0 % d’identifiants inventés', '0 % made-up identifiers'), -1, Z - 11, T('le copilote, réponse brute', 'the copilot, raw answer'), new THREE.Vector3(-3.1, 0.25, Z - 12));
    note(T('81,2 % sans outils ni graphe', '81.2 % without tools or graph'), -1, Z - 14.5, T('le même modèle, seul', 'the same model, alone'), new THREE.Vector3(-0.75, 2.6, Z - 12));
    note(T('Verdict honnête', 'Honest verdict'), -1, Z - 26.5, T('v1 : hypothèse rejetée', 'v1: hypothesis rejected'), new THREE.Vector3(-4.4, 0.8, Z - 27.5));
    note(T('Runs figés, rejouables', 'Frozen, replayable runs'), 1, Z - 22, 'eval/runs/*.json', new THREE.Vector3(3.6, 0.6, Z - 26.6));
    note(T('1,0 % en lisant tout le fil', '1.0 % reading the whole thread'), 1, Z - 11, T('mais 89 s par réponse', 'but 89 s per answer'), new THREE.Vector3(3.1, 0.3, Z - 12));
    note(T('Rappel 0,900 · précision 0,768', 'Recall 0.900 · precision 0.768'), -1, Z - 19, T('copilote, configuration C', 'copilot, setup C'), new THREE.Vector3(-2.6, 0.6, Z - 27));
    wire(new THREE.BoxGeometry(2.2, 2.2, 2.2), -11.6, 2.4, Z - 24, '#3d4aa0');
    wire(new THREE.DodecahedronGeometry(1.4), 11.6, 2.4, Z - 25, '#3d4aa0');
  }

  // ═════════ 7. VERSION 2 : UN SEUL AGENT QUI CHOISIT SES OUTILS ═════════
  let agentFrame: (time: number) => void = () => {};
  {
    const i = 7, Z = z0(i);
    chapterTitle(i, '07', T('Version 2', 'Version 2'), T('un seul agent, 11 outils, et il choisit lui-même lesquels enchaîner', 'one agent, 11 tools, and it picks which ones to chain by itself'));
    // l'agent au centre, ses 11 outils en cercle ; en orange, les 3 nouveaux
    const RING: [string, boolean][] = [
      ['coverage_matrix', true], ['trace', false], ['impact', false], ['search', false], ['draft_test_case', false], ['test_results', false],
      ['traceability_report', false], ['propose_architecture', false], ['coverage_gaps', false], ['query_graph', true], ['list_artifacts', true],
    ];
    const cz = Z - 14.4, core = new THREE.Vector3(0, 1.5, cz);
    const agent = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.75, 1)), lambert({ color: '#eafffb' }));
    agent.position.copy(core); scene.add(agent);
    const shell = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.IcosahedronGeometry(1.15, 1)), 1)), lineMat(C.tealL, .8));
    shell.position.copy(core); scene.add(shell);
    groundShadow(3.4, 2.6, 0, cz, .8);
    const al = label('agent', '#ffffff', 34, 1.8, 0.5); al.position.set(0, 3.0, cz); scene.add(al); billboards.push(al);
    const toolGeo = keep(new THREE.BoxGeometry(0.62, 0.62, 0.62));
    const at = RING.map(([name, isNew], k) => {
      const a = Math.PI / 2 - 0.29 - k / RING.length * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * 4.5, 0.45, cz + Math.sin(a) * 3.9);
      const b = new THREE.Mesh(toolGeo, lambert({ color: isNew ? C.orangeL : '#7fd9cb' })); b.position.copy(p); b.rotation.y = a; scene.add(b);
      groundShadow(1.3, 1.1, p.x + 0.1, p.z, .7);
      const l = label(name, isNew ? '#ffd2b0' : '#d4f7f1', 24, 3.4, 0.46); l.position.set(p.x, 1.12, p.z); scene.add(l); billboards.push(l);
      scene.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints([core, p])), lineMat('#c9fff5', .22)));
      return p;
    });
    // les vrais appels de l'agent sur Q16 (eval/runs/v2r2-measurement.json) : refusé, puis deux appels qui aboutissent
    const calls: [number, string][] = [[0, '#ff7a7a'], [10, '#ffffff'], [0, '#ffffff']];
    const beamGeo = keep(new THREE.CylinderGeometry(0.05, 0.05, 1, 8, 8)); beamGeo.rotateX(Math.PI / 2);
    const beams = calls.map(([k, col]) => {
      const m = mat({ color: col, transparent: true, opacity: 0, depthWrite: false });
      const b = new THREE.Mesh(beamGeo, m);
      b.position.copy(core).lerp(at[k], .5); b.scale.z = core.distanceTo(at[k]); b.lookAt(at[k]); scene.add(b);
      return m;
    });
    agentFrame = (time) => {
      agent.rotation.y = time * 0.4; shell.rotation.y = -time * 0.25;
      const t = time % 5;                              // 3 appels d'une seconde, puis une pause
      beams.forEach((m, k) => { m.opacity = Math.max(0, 1 - Math.abs(t - k * 1.2 - 0.7) / 0.6); });
    };
    // la même question, en v1 puis en v2 : réponses et appels réels
    const q16 = T('Quelles exigences sont vérifiées par plus d’un test ?', 'Which requirements are verified by more than one test?');
    const answer = (v2: boolean) => tex(canvasTex(5.5, 4.1, (c, cw, ch) => {
      c.fillStyle = '#1e1f26'; rr(c, 0, 0, cw, ch, 20); c.fill();
      c.strokeStyle = v2 ? 'rgba(95,224,204,.8)' : 'rgba(255,255,255,.18)'; c.lineWidth = 3; rr(c, 2, 2, cw - 4, ch - 4, 18); c.stroke();
      font(c, 19, 800, MONO); c.fillStyle = v2 ? C.tealL : '#9aa0bf'; c.fillText(v2 ? 'v2 · Q16' : 'v1 · Q16', 26, 42);
      const rec = T('rappel ', 'recall ') + (v2 ? T('1,000', '1.000') : T('0,000', '0.000'));
      c.textAlign = 'right'; c.fillText(rec, cw - 26, 42); c.textAlign = 'left';
      c.fillStyle = '#3a3f8f'; rr(c, 60, 62, cw - 84, 74, 16); c.fill();
      font(c, 19, 500); c.fillStyle = '#fff'; wrap(c, q16, 78, 92, cw - 120, 27);
      const steps: [string, string, string][] = v2
        ? [['coverage_matrix', T('refusé : liste vide', 'refused: empty list'), '#ff9a9a'], ['list_artifacts', T('exigences avec un test', 'requirements with a test'), '#5fe0cc'], ['coverage_matrix', T('10 exigences', '10 requirements'), '#5fe0cc']]
        : [['coverage_gaps', T('un seul appel, le mauvais outil', 'one call, the wrong tool'), '#ffb37f']];
      steps.forEach(([n, d, col], k) => {
        const y = 156 + k * 40;
        const x = pill(c, `${k + 1} ${n}`, 26, y, col, 'rgba(255,255,255,.08)', 15);
        font(c, 15, 500); c.fillStyle = '#b4b9d6'; c.fillText(d, x + 4, y + 19);
      });
      const y = v2 ? 306 : 250;
      font(c, 19, 600); c.fillStyle = '#fff';
      if (v2) {
        c.fillText(T('2 tests chacune :', '2 test cases each:'), 26, y);
        pill(c, 'GPCA-R06', pill(c, 'GPCA-R04', 26, y + 20, '#aab4ff', '#35374a', 19), y + 20, '#aab4ff', '#35374a', 19);
      } else wrap(c, '“No supporting artifact found.”', 26, y, cw - 52, 28);
    }));
    card(answer(false), 5.5, 4.1, -2.95, Z - 21.9, { tilt: 20, y: 0.4 });
    card(answer(true), 5.5, 4.1, 2.95, Z - 21.9, { tilt: 20, y: 0.4 });
    const also = tex(canvasTex(9.4, 2.3, (c, cw, ch) => {
      c.fillStyle = 'rgba(5,26,30,.94)'; rr(c, 0, 0, cw, ch, 18); c.fill();
      c.strokeStyle = 'rgba(95,224,204,.5)'; c.lineWidth = 2; rr(c, 1, 1, cw - 2, ch - 2, 18); c.stroke();
      font(c, 17, 700, MONO); c.fillStyle = C.tealL; c.fillText(T('AUSSI DANS LA V2', 'ALSO IN V2'), 28, 42);
      const rows: [string, string][] = [
        ['/review', T('tout ce qu’un changement oblige à revoir', 'everything a change forces you to review')],
        ['guardrails', T('instruction cachée dans un artefact : testé', 'instruction hidden in an artifact: tested')],
        ['ingest', T('un fichier change, le graphe suit', 'a file changes, the graph follows')],
        ['ci', T('une exigence « must » non vérifiée bloque la fusion', 'an unverified “must” requirement fails the build')],
      ];
      rows.forEach(([k, d], n) => {
        const y = 82 + n * 38;
        font(c, 19, 700, MONO); c.fillStyle = C.orangeL; c.fillText(k, 28, y);
        font(c, 20, 500); c.fillStyle = '#e4fbf7'; c.fillText(d, 200, y);
      });
    }));
    card(also, 9.4, 2.3, 0, Z - 27.6, { tilt: 22, y: 0.35 });
    note(T('3 nouveaux outils de lecture', '3 new reading tools'), -1, Z - 12, 'coverage_matrix · list_artifacts · query_graph', at[9]);
    note(T('L’agent se corrige', 'The agent corrects itself'), 1, Z - 11.5, T('un appel refusé, puis deux qui aboutissent', 'one refused call, then two that work'), at[0]);
    note(T('v1 : un seul appel par réponse', 'v1: one call per answer'), -1, Z - 20.5, T('60 exécutions sur 60', '60 runs out of 60'), new THREE.Vector3(-5.5, 0.9, Z - 21.9));
    note(T('v2 : il enchaîne les outils', 'v2: it chains tools'), 1, Z - 20.5, T('même modèle, même question', 'same model, same question'), new THREE.Vector3(5.5, 0.9, Z - 21.9));
    note(T('30 pull requests', '30 pull requests'), 1, Z - 26.5, '#178 → #208', new THREE.Vector3(4.5, 0.8, Z - 27.4));
    wire(new THREE.IcosahedronGeometry(1.5, 1), -11.6, 2.4, Z - 24, '#2f8f83');
    wire(new THREE.TorusKnotGeometry(1, 0.28, 64, 6), 11.6, 2.6, Z - 15, '#2f8f83');
  }

  // ═════════ 8. RÉSULTATS DE LA V2 ═════════
  {
    const i = 8, Z = z0(i);
    const num = (v: number) => (o.lang === 'fr' ? v.toFixed(3).replace('.', ',') : v.toFixed(3));
    chapterTitle(i, '08', T('Résultats v2', 'Results v2'), T('mêmes 20 questions, même modèle, même protocole que la v1', 'same 20 questions, same model, same protocol as v1'));
    const H = 3.3, bz = Z - 12.6;                       // hauteur d'une barre à 1,000
    const groups: [string, number, number[]][] = [[T('Rappel', 'Recall'), -2.75, [0.900, 0.896, 1.000]], [T('Précision', 'Precision'), 2.75, [0.768, 0.898, 0.976]]];
    const colr = ['#8d92b8', C.indigoL, C.tealL], names = ['v1', T('v2, tour 1', 'v2, round 1'), T('v2 finale', 'final v2')];
    const barGeo = keep(new THREE.BoxGeometry(1.15, 1, 1.15, 1, 6, 1)), barEdge = keep(new THREE.EdgesGeometry(barGeo));
    groups.forEach(([name, gx, vals]) => {
      vals.forEach((v, k) => {
        const x = gx + (k - 1) * 1.62;
        const b = new THREE.Mesh(barGeo, mat({ color: colr[k], transparent: true, opacity: .93 }));
        b.position.set(x, v * H / 2, bz); b.userData.h = v * H; b.userData.ch = i; scene.add(b); bars.push(b);
        b.add(new THREE.LineSegments(barEdge, lineMat('#ffffff', .6)));
        const lv = label(num(v), '#ffffff', 36, 1.6, 0.6); lv.position.set(x, v * H + 0.75, bz); lv.userData.bar = b; scene.add(lv); billboards.push(lv);
        const ln = label(names[k], colr[k], 21, 1.7, 0.4); ln.position.set(x, 0.3, bz + 0.95); scene.add(ln); billboards.push(ln);
      });
      const gt = tex(canvasTex(5, 0.9, (c, cw) => { c.textAlign = 'center'; font(c, 40, 750); c.fillStyle = '#fff'; c.fillText(name, cw / 2, 60); }));
      const gm = new THREE.Mesh(keep(new THREE.PlaneGeometry(5, 0.9, 1, 2)), mat({ map: gt, transparent: true }));
      gm.rotation.x = -Math.PI / 2; gm.position.set(gx, 0.02, bz + 2.4); scene.add(gm);
    });
    // le seuil de 0,90, fixé avant tout essai : une ligne devant les barres
    const thr = new THREE.Mesh(keep(new THREE.BoxGeometry(11, 0.045, 0.045)), mat({ color: C.orangeL }));
    thr.position.set(0, 0.9 * H, bz + 0.64); scene.add(thr);
    const verdict = tex(canvasTex(10, 4.9, (c, cw, ch) => {
      c.fillStyle = C.paper; rr(c, 0, 0, cw, ch, 20); c.fill();
      const X = [30, 430, 620, 815];
      font(c, 17, 700, MONO); c.fillStyle = '#3846b8'; c.fillText(T('LES 4 SEUILS', 'THE 4 THRESHOLDS'), X[0], 50);
      const head: [string, string][] = [['v1', T('20 questions', '20 questions')], ['v2', T('20 questions', '20 questions')], ['v2', T('10 nouvelles', '10 new ones')]];
      head.forEach(([a, b], k) => { font(c, 24, 800); c.fillStyle = '#1a1d3a'; c.fillText(a, X[k + 1], 44); font(c, 15, 600); c.fillStyle = '#6b7093'; c.fillText(b, X[k + 1], 68); });
      c.fillStyle = 'rgba(31,163,146,.10)'; rr(c, X[2] - 22, 14, 176, ch - 28, 14); c.fill();
      const rows: [string, [string, boolean][]][] = [
        [T('Rappel ≥ 0,90', 'Recall ≥ 0.90'), [[num(.9), true], [num(1), true], [num(.833), false]]],
        [T('Précision ≥ 0,90', 'Precision ≥ 0.90'), [[num(.768), false], [num(.976), true], [num(.906), true]]],
        [T('Inventés ≤ 5 %', 'Made-up ≤ 5 %'), [['0 %', true], ['0 %', true], ['0 %', true]]],
        [T('Mieux que lire tout le fil', 'Better than reading it all'), [[T('p = 0,71', 'p = 0.71'), false], [T('p = 0,016', 'p = 0.016'), true], [T('p = 0,07', 'p = 0.07'), false]]],
      ];
      rows.forEach(([n, vs], k) => {
        const y = 128 + k * 66;
        c.fillStyle = '#e1e4f3'; c.fillRect(30, y - 40, cw - 60, 2);
        font(c, 23, 600); c.fillStyle = '#2a2d4a'; c.fillText(n, X[0], y);
        vs.forEach(([t, ok], j) => {
          const x = X[j + 1], col = ok ? '#0b7c6f' : '#c0601f';
          c.strokeStyle = col; c.lineWidth = 4; c.beginPath();
          if (ok) { c.moveTo(x, y - 8); c.lineTo(x + 7, y - 1); c.lineTo(x + 18, y - 16); } else { c.moveTo(x + 2, y - 16); c.lineTo(x + 16, y - 1); c.moveTo(x + 16, y - 16); c.lineTo(x + 2, y - 1); }
          c.stroke(); font(c, 23, 750); c.fillStyle = col; c.fillText(t, x + 28, y);
        });
      });
      const y = 128 + 4 * 66;
      c.fillStyle = '#1a1d3a'; c.fillRect(30, y - 40, cw - 60, 3);
      font(c, 24, 800); c.fillText(T('Hypothèse', 'Hypothesis'), X[0], y + 8);
      [[T('rejetée', 'rejected'), false], [T('acceptée', 'accepted'), true], [T('rejetée', 'rejected'), false]].forEach(([t, ok], j) => { c.fillStyle = ok ? '#0b7c6f' : '#c0601f'; c.fillText(t as string, X[j + 1], y + 8); });
      font(c, 17, 500); c.fillStyle = '#6b7093'; c.fillText(T('Les 10 nouvelles n’ont jamais servi à régler l’agent : c’est le test le plus sévère.', 'The 10 new ones were never used to tune the agent: the hardest test.'), X[0], y + 54);
    }));
    card(verdict, 10, 4.9, 0, Z - 23.4, { tilt: 24, y: 0.45 });
    note(T('Seuil fixé avant tout essai', 'Threshold set before any run'), -1, Z - 11, '0.90'.replace('.', o.lang === 'fr' ? ',' : '.'), new THREE.Vector3(-5.4, 0.9 * H, bz + 0.64));
    note(T('Compter n’est plus un problème', 'Counting is no longer a problem'), 1, Z - 12, T('rappel en couverture : 0,667 → 1,000', 'coverage recall: 0.667 → 1.000'), new THREE.Vector3(4.9, 2.4, bz));
    note(T('Le prix : 48 s par question', 'The price: 48 s per question'), -1, Z - 18.5, T('30 s en v1, 103 s en lisant tout le fil', '30 s in v1, 103 s reading the whole thread'), new THREE.Vector3(-4.9, 1.1, Z - 23));
    note(T('Limite dite telle quelle', 'Limit stated as it is'), 1, Z - 25.5, T('rappel de 0,833 sur des questions neuves', 'recall of 0.833 on unseen questions'), new THREE.Vector3(4.9, 1.9, Z - 24.6));
    wire(new THREE.OctahedronGeometry(1.5), 11.6, 2.4, Z - 24, '#4c56a8');
    wire(new THREE.BoxGeometry(2, 2, 2), -11.6, 2.2, Z - 26, '#4c56a8');
  }

  // ═════════ 9. PASSAGE À L'ÉCHELLE ═════════
  let growFrame: (k: number) => void = () => {};
  {
    const i = 9, Z = z0(i);
    chapterTitle(i, '09', T('À l’échelle', 'At scale'), T('12 → 60 exigences, 12 → 57 tests, 282 liens : le fil ne tient plus dans le prompt', '12 → 60 requirements, 12 → 57 tests, 282 links: the thread outgrows the prompt'));
    // le vrai graphe agrandi, en voûte que l'on traverse : éléments à gauche, exigences au milieu, tests à droite
    const pairs = [...links(XL.satisfies), ...links(XL.verifies), ...links(XL.dependsOn)];
    const n = (id: string) => Number(id.replace(/\D/g, ''));
    const kindOf = (id: string) => (id.startsWith('ME') ? 0 : id.startsWith('R') ? 1 : 2);
    const ids = [...new Set(pairs.flat())].sort((a, b) => kindOf(a) - kindOf(b) || n(a) - n(b));
    const rnd = (k: number) => { const x = Math.sin(k * 91.7) * 43758.5453; return x - Math.floor(x); };
    const arc = [[178, 132], [122, 58], [48, 2]], cols = [new THREE.Color(C.indigoL), new THREE.Color(C.tealL), new THREE.Color(C.orangeL)];
    const count = [0, 1, 2].map((k) => ids.filter((d) => kindOf(d) === k).length), seen = [0, 0, 0];
    const P = new Map<string, THREE.Vector3>();
    ids.forEach((id, k) => {
      const kd = kindOf(id), f = seen[kd]++ / (count[kd] - 1);
      const a = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(arc[kd][0], arc[kd][1], rnd(k + 3)));
      P.set(id, new THREE.Vector3(Math.cos(a) * 6.3, 0.35 + Math.sin(a) * 3.5, Z - 9.4 - f * 7 - rnd(k * 5) * 0.7));
    });
    const nodes = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.15, 1)), mat({ color: '#ffffff' }), ids.length);
    ids.forEach((id, k) => nodes.setColorAt(k, cols[kindOf(id)]));
    nodes.frustumCulled = false; scene.add(nodes);
    // liens du cas de départ (v1) toujours visibles, les nouveaux apparaissent quand on arrive
    const old = (id: string) => n(id) <= [18, 12, 12][kindOf(id)];
    const seg = (keepOld: boolean) => keep(new THREE.BufferGeometry().setFromPoints(pairs.filter(([a, b]) => (old(a) && old(b)) === keepOld).flatMap(([a, b]) => [P.get(a)!, P.get(b)!])));
    scene.add(new THREE.LineSegments(seg(true), lineMat('#ffffff', .38)));
    const grown = lineMat('#aab4ff', .01); scene.add(new THREE.LineSegments(seg(false), grown));
    const d = new THREE.Object3D();
    growFrame = (g) => {
      ids.forEach((id, k) => {
        const f = old(id) ? 1 : THREE.MathUtils.smoothstep(g * 1.6 - k / ids.length * 0.6, 0, 1);
        const p = P.get(id)!, away = THREE.MathUtils.smoothstep(camera.position.z - p.z, 1.5, 7);   // s'efface en passant tout près
        d.position.copy(p); d.scale.setScalar(Math.max(0.001, (old(id) ? 1.25 : f) * away)); d.updateMatrix(); nodes.setMatrixAt(k, d.matrix);
      });
      nodes.instanceMatrix.needsUpdate = true; grown.opacity = 0.01 + 0.2 * g;
    };
    growFrame(0);
    // le fil en texte, coupé à ce que le modèle peut lire
    const ribbon = tex(canvasTex(10, 2.7, (c, cw, ch) => {
      c.fillStyle = 'rgba(10,6,36,.94)'; rr(c, 0, 0, cw, ch, 18); c.fill();
      font(c, 23, 700); c.fillStyle = '#fff'; c.fillText(T('Sans outils, le modèle ne lit que 62 % du fil', 'Without tools, the model reads only 62 % of the thread'), 30, 46);
      const x0 = 30, w = cw - 60, cut = x0 + w * 0.621;
      for (let k = 0; k < 7; k++) {                    // lignes de texte stylisées, ternes après la coupe
        let x = x0;
        for (let m = 0; x < x0 + w - 8; m++) {
          const len = Math.min(14 + rnd(k * 50 + m) * 46, x0 + w - x);
          c.fillStyle = x + len <= cut ? ['#9aa5ff', '#5fe0cc', '#ffb37f'][(k + m) % 3] : 'rgba(255,255,255,.13)';
          rr(c, x, 72 + k * 19, len, 9, 4); c.fill(); x += len + 8;
        }
      }
      c.fillStyle = '#ff7a7a'; c.fillRect(cut + 2, 62, 4, 142);
      font(c, 17, 600, MONO); c.fillStyle = '#c4caff'; c.fillText(T('66 502 caractères lus', '66,502 characters read'), x0, 238);
      c.textAlign = 'right'; c.fillStyle = '#ff9a9a'; c.fillText(T('coupé sur 107 006', 'cut out of 107,006'), x0 + w, 238);
    }));
    card(ribbon, 10, 2.7, 0, Z - 20.4, { tilt: 10, y: 0.22 });   // presque à plat : il ne cache pas les barres
    // résultats sur le grand fil, en barres 3D : copilote v2 contre le même modèle avec le texte coupé.
    // Rappel et précision vont de 0 à 1 ; le temps a sa propre échelle, en secondes (la plus haute barre = 334 s).
    const H = 3, bz = Z - 28.6; duelGroup.userData.z = bz;
    const fr = (t: string) => (o.lang === 'fr' ? t.replace('.', ',') : t);
    const flat = (w: number, h: number, x: number, z: number, draw: (c: Ctx, cw: number) => void) => {
      const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h, 1, 2)), mat({ map: tex(canvasTex(w, h, draw)), transparent: true }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); duelGroup.add(m);
    };
    const duel: [string, string, number, [number, string][]][] = [
      [T('Rappel', 'Recall'), T('de 0 à 1', 'from 0 to 1'), -3.9, [[0.907, fr('0.907')], [0.476, fr('0.476')]]],
      [T('Précision', 'Precision'), T('de 0 à 1', 'from 0 to 1'), 0, [[0.927, fr('0.927')], [0.306, fr('0.306')]]],
      [T('Temps médian', 'Median time'), T('plus court = mieux', 'shorter is better'), 3.9, [[34.8 / 333.9, '35 s'], [1, '334 s']]],
    ];
    const barGeo = keep(new THREE.BoxGeometry(1.3, 1, 1.3, 1, 6, 1)), barEdge = keep(new THREE.EdgesGeometry(barGeo));
    duel.forEach(([name, sub, gx, vals]) => {
      vals.forEach(([v, text], k) => {
        const x = gx + (k - .5) * 1.75, col = [C.tealL, '#ff7a7a'][k];
        const b = new THREE.Mesh(barGeo, mat({ color: col, transparent: true, opacity: .93 }));
        b.position.set(x, v * H / 2, bz); b.userData.h = v * H; b.userData.ch = i + 0.85; duelGroup.add(b); bars.push(b);   // elles montent une fois le graphe passé
        b.add(new THREE.LineSegments(barEdge, lineMat('#ffffff', .6)));
        const lv = label(text, '#ffffff', 36, 1.6, 0.6); lv.position.set(x, v * H + 0.75, bz); lv.userData.bar = b; duelGroup.add(lv); billboards.push(lv);
        const ln = label([T('copilote v2', 'copilot v2'), T('texte coupé', 'cut text')][k], col, 20, 1.7, 0.4); ln.position.set(x, 0.3, bz + 1.05); duelGroup.add(ln); billboards.push(ln);
      });
      flat(3.8, 1.1, gx, bz + 2.5, (c, cw) => {
        c.textAlign = 'center'; font(c, 36, 750); c.fillStyle = '#fff'; c.fillText(name, cw / 2, 46);
        font(c, 21, 500); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText(sub, cw / 2, 84);
      });
    });
    const thr = new THREE.Mesh(keep(new THREE.BoxGeometry(7.4, 0.045, 0.045)), mat({ color: C.orangeL }));   // seuil de 0,90
    thr.position.set(-1.95, 0.9 * H, bz + 0.72); duelGroup.add(thr);
    flat(10.6, 0.7, 0, bz + 3.75, (c, cw) => {
      c.textAlign = 'center'; font(c, 26, 600); c.fillStyle = C.orangeL;
      c.fillText(T('Les 4 seuils sont atteints (p = 0,0005) : hypothèse acceptée sur le grand fil', 'All 4 thresholds are met (p = 0.0005): hypothesis accepted on the large thread'), cw / 2, 46);
    });
    for (const [id, dy] of [['ME05', .4], ['R06', .4], ['T57', .4]] as [string, number][]) {
      const l = label(id, ['#c4caff', '#a8f3e7', '#ffd2b0'][kindOf(id)], 30, 1.0, 0.32); const p = P.get(id)!; l.position.set(p.x, p.y + dy, p.z); scene.add(l); billboards.push(l);
    }
    note(T('Liens blancs : le fil de la v1', 'White links: the v1 thread'), -1, Z - 10, T('tout le reste est nouveau', 'everything else is new'), P.get('ME05')!);
    note(T('Le vrai graphe, 282 liens', 'The real graph, 282 links'), 1, Z - 13, 'data/gpca-xl/gold-links.csv', P.get('T30')!);
    note(T('Le copilote lit 5 fois moins', 'The copilot reads 5 times less'), -1, Z - 21, T('3 510 tokens contre 17 792, par appel', '3,510 tokens against 17,792, per call'), new THREE.Vector3(-4.6, 0.36, Z - 20.4));
    note(T('Aussi essayé sur une voiture', 'Also tried on a car'), 1, Z - 20, T('Simple Vehicle Model : testé, pas mesuré', 'Simple Vehicle Model: tested, not measured'));
    note(T('Identifiants inventés : 0\u00a0vs\u00a016', 'Made-up identifiers: 0\u00a0vs\u00a016'), 1, Z - 30, T('copilote : 0/297 · texte coupé : 16/953', 'copilot: 0/297 · cut text: 16/953'), duelTarget, Z - 23.4);
  }

  // ═════════ 10. FIN ═════════
  {
    const i = N - 1, Z = z0(i);
    const fin = text3d(T('Le fil complet', 'The whole thread'), 1.6, 11, mat({ vertexColors: true }), lambert({ vertexColors: true, color: '#8d93c4' }), 0.8, true);
    fin.position.set(0, 0.02, Z - 13); scene.add(fin);
    groundShadow(12, 3, 0.6, Z - 14.3, .85);
    const team = tex(canvasTex(9, 2.2, (c, cw) => {
      c.textAlign = 'center';
      font(c, 30, 600); c.fillStyle = '#fff'; c.fillText('Ferdinand Lacroix · Elio Bonnenfant · Séléné Colle Conte', cw / 2, 50);
      font(c, 21, 500); c.fillStyle = 'rgba(255,255,255,.75)';
      c.fillText(T('Digitalisation de l’ingénierie des systèmes complexes, UC3M · 4 sprints Scrum, 63 issues', 'Digitalisation of complex systems engineering, UC3M · 4 Scrum sprints, 63 issues'), cw / 2, 100);
      font(c, 19, 600, MONO); c.fillStyle = C.orangeL; c.fillText('Python · RDF / rdflib · SysML v2 · Chainlit · Ollama · Docker', cw / 2, 160);
    }));
    card(team, 9, 2.2, 0, Z - 9.4, { tilt: 26, y: 0.06, shadow: false });
  }

  // ───────── CAMÉRA, SURVOL ─────────
  const STOPS = CHAPTERS.map((_, k) => (k === 0 ? 0 : k * L + 2.2));
  STOPS[N - 1] = (N - 1) * L + 5;     // fin : on a dépassé les cartes de l'évaluation
  const END = STOPS[N - 1];
  let s = 0, target = 0, intro = 0, raf = 0, running = false;
  let mx = 0, my = 0, pmx = 0, pmy = 0;
  const onMouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } };
  addEventListener('pointermove', onMouse);
  const clock = new THREE.Timer();

  const view = { fov: 55, h: CAM_H, look: LOOK };
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // téléphone : caméra plus haute et champ plus large pour voir toute la largeur de la piste
    const a = w / h;
    view.fov = a < 0.8 ? 76 : a < 1.2 ? 64 : 55;
    view.h = a < 0.8 ? 7.4 : a < 1.2 ? 5.4 : CAM_H;
    view.look = a < 0.8 ? 8.5 : LOOK;
    camera.fov = view.fov;
    titles.forEach((t) => t.scale.setScalar(a < 0.8 ? 0.8 : 1));   // téléphone : titres un peu plus petits
    const k = a < 0.8 ? 0.7 : 1;                                   // et barres du chapitre 9 entières à l'écran
    duelGroup.scale.setScalar(k); duelGroup.position.z = duelGroup.userData.z * (1 - k);
    duelTarget.set(3.03 * k, 0.35 * k, duelGroup.userData.z);
    camera.updateProjectionMatrix();
    notes.forEach((n) => { n.w = 0; });                         // la taille du texte change avec l'écran
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  // préchauffage, pendant l'écran de chargement : on compile tous les shaders et on envoie toutes les textures
  // au GPU maintenant. Sinon three.js le fait au premier affichage de chaque objet, donc en plein plongeon,
  // quand la caméra découvre la piste : l'image se fige quelques dixièmes de seconde, plusieurs fois.
  renderer.compile(scene, camera);
  disposables.forEach((d) => { if (d instanceof THREE.Texture) renderer.initTexture(d); });

  const chapterOf = (v: number) => { let c = 0; STOPS.forEach((st, k) => { if (v >= st - L * 0.45) c = k; }); return c; };
  let lastCh = -1;
  const dum = new THREE.Object3D();
  function frame() {
    raf = running ? requestAnimationFrame(frame) : 0;
    clock.update();
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.getElapsed();
    // ouverture : on plonge d'en haut vers la piste. Le temps du plongeon avance image par image (dt plafonné),
    // pas à l'horloge : une image lente ralentit le plongeon au lieu de le faire sauter.
    if (intro < 1) intro = o.reduced ? 1 : Math.min(1, intro + dt / 2.6);
    const e = 1 - Math.pow(1 - intro, 3);
    s += (target - s) * (o.reduced ? 1 : 1 - Math.pow(1 - EASE, dt * 60));
    pmx += (mx - pmx) * 0.05; pmy += (my - pmy) * 0.05;
    const camZ = 4 - s;
    const h = THREE.MathUtils.lerp(26, view.h, e) - pmy * 0.5;
    camera.position.set(pmx * 0.7, h, camZ + (1 - e) * 6);
    camera.lookAt(pmx * 0.6, THREE.MathUtils.lerp(0, 0.6, e), camZ - THREE.MathUtils.lerp(9, view.look, e));
    U.uCamZ.value = camera.position.z;
    // impulsions le long du fil
    for (let k = 0; k < PULSES; k++) {
      const u = ((time * 0.009 + k / PULSES) % 1);
      threadCurve.getPointAt(1 - u, dum.position); dum.position.y = 0.06;
      dum.scale.setScalar(0.7 + 0.5 * Math.sin(time * 3 + k)); dum.updateMatrix(); pulses.setMatrixAt(k, dum.matrix);
    }
    pulses.instanceMatrix.needsUpdate = true;
    spinners.forEach((w, k) => { w.rotation.y = time * (0.12 + k % 3 * 0.04); w.rotation.x = Math.sin(time * 0.3 + k) * 0.25; });
    // cubes de la matrice : ils respirent
    for (let k = 0; k < 12; k++) {
      const b = cubes.base; dum.position.set(b[k * 3], 0.2 + Math.sin(time * 1.6 + k * 0.7) * 0.06, b[k * 3 + 2]);
      dum.scale.setScalar(1); dum.rotation.set(0, time * 0.4 + k, 0); dum.updateMatrix(); cubes.m.setMatrixAt(k, dum.matrix);
    }
    cubes.m.instanceMatrix.needsUpdate = true; dum.rotation.set(0, 0, 0);
    // graphe : flottement doux et chemin d'impact qui pulse
    if (graph.hiMat) graph.hiMat.opacity = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(time * 1.3)), 2);
    // barres : montent quand on arrive sur le chapitre
    const near = (ch: number) => THREE.MathUtils.clamp((s - (ch * L - 14)) / 10, 0, 1);
    bars.forEach((b) => { b.scale.y = Math.max(0.001, b.userData.h * near(b.userData.ch)); b.position.y = b.scale.y / 2; });
    agentFrame(time);
    growFrame(near(9));
    billboards.forEach((b) => {
      b.quaternion.copy(camera.quaternion);
      b.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(camera.position.z - b.position.z, 3, 6)));   // une étiquette tout près ne cache pas la suite
      const bar = b.userData.bar as THREE.Mesh | undefined;
      if (bar) b.position.y = bar.scale.y + 0.75;
    });
    renderer.render(scene, camera);
    layoutNotes(e);
    const ch = chapterOf(s);
    o.onProgress(s / END, ch);
    if (ch !== lastCh) lastCh = ch;
  }

  return {
    start(k) {
      if (running) return;
      running = true; clock.reset();
      intro = k === undefined ? 0 : 1;
      s = target = k === undefined ? 0 : STOPS[THREE.MathUtils.clamp(k, 0, N - 1)];
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); raf = 0; },
    scrollBy(u) { target = THREE.MathUtils.clamp(target + u, 0, END); },
    goChapter(k) { target = STOPS[THREE.MathUtils.clamp(k, 0, N - 1)]; },
    chapter: () => chapterOf(target),
    dispose() {
      this.stop(); ro.disconnect(); removeEventListener('pointermove', onMouse);
      disposables.forEach((d) => d.dispose()); renderer.dispose(); renderer.domElement.remove(); overlay.remove();
    },
  };
}
