// Casque de ski 3D (three.js) pour le portrait liquide : un casque VIDE, calé sur la tête de la photo
// d'identité, dont on voit la doublure sombre par l'ouverture du visage (comme le casque du site de Lando Norris).
// Rendu dans un canvas 2D qui contient : la photo, la tête effacée (fond gris), puis le casque par-dessus.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ───────── CONFIG (coordonnées en part de l'image : x de gauche à droite, y de haut en bas) ─────────
const TOP = 0.11, BOTTOM = 0.705;     // haut du casque (au-dessus des cheveux) et bas (sous le menton)
const CX = 0.505;                      // centre horizontal (les yeux sont à 0.52, 0.40)
const WIDTH = 0.62;                    // largeur du casque, en part de la largeur de l'image
const DEPTH = 1.2;                     // profondeur relative à la largeur
const EYES = 0.40;                     // hauteur des yeux : centre de la fenêtre de la visière
const SHELL = 0x1f3a5f;                // bleu nuit, comme la veste
const ACCENT = 0xc8e03c;               // vert anis, comme le liseré de la capuche
const TILT = 0.16;                     // rotation max (radians) quand le curseur bouge
const HEAD = { x: 0.47, y: 0.32, rx: 0.47, ry: 0.28 };  // zone effacée (tête et cheveux) autour du casque

export type Helmet = { canvas: HTMLCanvasElement; draw(tx: number, ty: number): void };

export function createHelmet(base: HTMLImageElement, W = 800): Helmet {
  const H = Math.round(W * base.height / base.width), A = H / W;

  // ── fond : la photo avec la tête remplacée par le fond gris (dégradé échantillonné sur les bords) ──
  const plate = document.createElement('canvas'); plate.width = W; plate.height = H;
  const pc = plate.getContext('2d', { willReadFrequently: true })!;
  pc.drawImage(base, 0, 0, W, H);
  const px = (x: number, y: number) => { const d = pc.getImageData(Math.round(x * (W - 1)), Math.round(y * (H - 1)), 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
  const light = px(0.5, 0.015), dark = px(0.02, 0.4);
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  const bc = bg.getContext('2d')!;
  const g = bc.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, W * 0.62);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  bc.fillStyle = g; bc.fillRect(0, 0, W, H);
  // masque elliptique doux de la tête
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const mc = m.getContext('2d')!;
  mc.save(); mc.translate(HEAD.x * W, HEAD.y * H); mc.scale(1, (HEAD.ry * H) / (HEAD.rx * W));
  const mg = mc.createRadialGradient(0, 0, HEAD.rx * W * 0.85, 0, 0, HEAD.rx * W);
  mg.addColorStop(0, '#000'); mg.addColorStop(1, 'rgba(0,0,0,0)');
  mc.fillStyle = mg; mc.beginPath(); mc.arc(0, 0, HEAD.rx * W, 0, Math.PI * 2); mc.fill(); mc.restore();
  mc.globalCompositeOperation = 'source-in'; mc.drawImage(bg, 0, 0);
  pc.drawImage(m, 0, 0);

  // ── scène three.js : la largeur de l'image fait 1 unité au plan z = 0 ──
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const fov = 22, dist = (A / 2) / Math.tan((fov / 2) * Math.PI / 180);
  const camera = new THREE.PerspectiveCamera(fov, 1 / A, 0.1, 20); camera.position.set(0, 0, dist);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1.5, 2, 2.5); scene.add(key);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const fill = new THREE.PointLight(0xfff4e8, 0.18, 0, 0); fill.position.set(0, 0, 0.9); scene.add(fill);   // éclaire un peu l'intérieur

  // coque intégrale : sphère coupée en bas, fenêtre arrondie à hauteur des yeux
  const CUT = 0.8 * Math.PI, yb = Math.cos(CUT);              // bas de la coque (sous le menton)
  const RY = ((BOTTOM - TOP) * A) / (1 - yb), RX = WIDTH / 2;   // demi-axes (unités = largeur d'image)
  const cyWorld = (0.5 - TOP) * A - RY;                         // centre de la sphère
  const WY = ((0.5 - EYES) * A - cyWorld) / RY;                 // hauteur des yeux sur la sphère unité
  const WX = 0.7, WH = 0.25;                                     // demi-largeur, demi-hauteur de la fenêtre
  const inOpening = (x: number, y: number, z: number) => z > 0 && (x / WX) ** 4 + ((y - WY) / WH) ** 4 < 1;
  const shellGeo = (() => {
    const s = new THREE.SphereGeometry(1, 180, 130, 0, Math.PI * 2, 0, CUT).toNonIndexed();
    const p = s.attributes.position, n = s.attributes.normal, keep: number[] = [], nor: number[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (inOpening(cx, cy, cz)) continue;
      for (let k = 0; k < 3; k++) { keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); nor.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k)); }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  })();
  const helmet = new THREE.Group();
  helmet.add(new THREE.Mesh(shellGeo, new THREE.MeshPhysicalMaterial({ color: SHELL, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 })));
  // doublure : même coque un peu plus petite, vue de l'intérieur ; mousse noire, un peu plus claire près de la fenêtre
  const innerGeo = shellGeo.clone(); innerGeo.scale(0.88, 0.9, 0.88);
  const ip = innerGeo.attributes.position, colors: number[] = [];
  for (let i = 0; i < ip.count; i++) {
    const x = ip.getX(i) / 0.88, y = ip.getY(i) / 0.9, z = ip.getZ(i) / 0.88;
    const near = z > 0 ? Math.max(0, 1 - Math.abs((x / WX) ** 4 + ((y - WY) / WH) ** 4 - 1) * 1.5) : 0;
    const v = 0.003 + 0.05 * near ** 3 + 0.012 * Math.max(0, y) + 0.008 * Math.max(0, -z);   // valeurs linéaires : très sombres à l’écran
    colors.push(v, v, v * 1.08);
  }
  innerGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  helmet.add(new THREE.Mesh(innerGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.04, side: THREE.BackSide })));
  // joint en caoutchouc autour de la fenêtre et du bas
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.65 });
  const onShell = (x: number, y: number, r = 0.985) => new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).multiplyScalar(r);
  const win: THREE.Vector3[] = [];
  for (let i = 0; i < 160; i++) {
    const t = (i / 160) * Math.PI * 2, c = Math.cos(t), s2 = Math.sin(t);
    win.push(onShell(WX * Math.sign(c) * Math.abs(c) ** 0.5, WY + WH * Math.sign(s2) * Math.abs(s2) ** 0.5));
  }
  helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(win, true), 320, 0.038, 12, true), rubber));
  const rb = Math.sin(CUT) * 0.985, ring: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; ring.push(new THREE.Vector3(Math.sin(a) * rb, yb * 0.985, Math.cos(a) * rb)); }
  helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 200, 0.05, 12, true), new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.5 })));   // bas vert anis
  // aérations de la mentonnière
  const slot = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 });
  for (const y of [WY - WH - 0.2, WY - WH - 0.3, WY - WH - 0.4]) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 16; i++) pts.push(onShell(-0.16 + 0.32 * i / 16, y, 1.0));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 8), slot));
  }
  // visière irisée relevée au-dessus de la fenêtre (comme les lunettes de la photo capuche)
  const visorGeo = new THREE.SphereGeometry(1.025, 96, 32, Math.PI / 2 - 0.8, 1.6, Math.acos(Math.min(0.99, WY + WH + 0.04)), 2 * WH);
  const visor = new THREE.Mesh(visorGeo, new THREE.MeshPhysicalMaterial({
    color: 0x15151c, metalness: 0.95, roughness: 0.06, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [250, 900], side: THREE.DoubleSide,
  }));
  visor.rotation.x = -0.5;   // relevée
  helmet.add(visor);

  helmet.scale.set(RX, RY, RX * DEPTH);
  helmet.position.set(CX - 0.5, cyWorld, 0);
  scene.add(helmet);

  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  return {
    canvas,
    draw(tx: number, ty: number) {
      helmet.rotation.set(-ty * TILT * 0.6, tx * TILT, 0);
      renderer.render(scene, camera);
      ctx.drawImage(plate, 0, 0);
      ctx.drawImage(renderer.domElement, 0, 0);
    },
  };
}
