// Boutons magnétiques : à l'approche du curseur, le bouton se penche vers lui,
// et son texte encore un peu plus. Au relâchement, il revient comme une corde pincée :
// ressort amorti (le texte a son propre ressort, un peu plus souple, qui vibre en décalé).
// À activer avec l'attribut data-magnetic sur un lien ou un bouton.
// Désactivé sur écran tactile et avec prefers-reduced-motion.

// ───────── CONFIG ─────────
const REACH = 70;        // distance d'attraction autour du bouton (px)
const PULL = 0.32;       // part du décalage du curseur appliquée au bouton
const LABEL_PULL = 0.18; // décalage supplémentaire du texte
const MAX = 14;          // décalage maximal du bouton (px)
const STIFF = 0.16;      // raideur du ressort du bouton (plus haut = plus rapide)
const DAMP = 0.78;       // amortissement (1 = jamais amorti, plus bas = moins d'oscillations)
const LABEL_STIFF = 0.13; // ressort du texte, plus souple : il vibre un peu plus longtemps
const LABEL_DAMP = 0.82;

const canHover = matchMedia('(hover: hover) and (pointer: fine)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

type Mag = { el: HTMLElement; label: HTMLElement; x: number; y: number; vx: number; vy: number; lx: number; ly: number; lvx: number; lvy: number; tx: number; ty: number };
const items: Mag[] = [];
let raf = 0;
let px = -1e4, py = -1e4;

function setup() {
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    if (el.dataset.magReady) return;
    el.dataset.magReady = '1';
    // le texte (et l'icône) passent dans un span qui bouge un peu plus que le bouton
    const label = document.createElement('span');
    label.className = 'mag-label';
    while (el.firstChild) label.appendChild(el.firstChild);
    el.appendChild(label);
    items.push({ el, label, x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, lvx: 0, lvy: 0, tx: 0, ty: 0 });
  });
}

let last = 0;
function frame(now: number) {
  // pas de temps fixe (60 Hz) : même vibration sur un écran 60, 120 ou 144 Hz
  const steps = last ? Math.max(1, Math.min(4, Math.round((now - last) / 16.7))) : 1;
  last = now;
  let moving = false;
  for (const m of items) {
    const r = m.el.getBoundingClientRect();
    m.tx = m.ty = 0;
    if (r.width) {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = px - cx, dy = py - cy;
      // distance au bord du bouton (0 dedans)
      const ox = Math.max(0, Math.abs(dx) - r.width / 2), oy = Math.max(0, Math.abs(dy) - r.height / 2);
      const out = Math.hypot(ox, oy);
      if (out < REACH) {
        const k = 1 - 0.3 * out / REACH; // presque constante : en sortant de la zone, le bouton est « lâché » et vibre
        m.tx = Math.max(-MAX, Math.min(MAX, dx * PULL * k));
        m.ty = Math.max(-MAX, Math.min(MAX, dy * PULL * k));
      }
    }
    // ressort amorti : la vitesse suit l'écart à la cible, puis s'amortit
    const ltx = m.tx * LABEL_PULL / PULL, lty = m.ty * LABEL_PULL / PULL;
    for (let i = 0; i < steps; i++) {
      m.vx = (m.vx + (m.tx - m.x) * STIFF) * DAMP;
      m.vy = (m.vy + (m.ty - m.y) * STIFF) * DAMP;
      m.x += m.vx; m.y += m.vy;
      m.lvx = (m.lvx + (ltx - m.lx) * LABEL_STIFF) * LABEL_DAMP;
      m.lvy = (m.lvy + (lty - m.ly) * LABEL_STIFF) * LABEL_DAMP;
      m.lx += m.lvx; m.ly += m.lvy;
    }
    const e = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) + Math.abs(m.vx) + Math.abs(m.vy)
      + Math.abs(ltx - m.lx) + Math.abs(lty - m.ly) + Math.abs(m.lvx) + Math.abs(m.lvy);
    if (e > 0.02) moving = true;
    else { m.x = m.tx; m.y = m.ty; m.lx = ltx; m.ly = lty; m.vx = m.vy = m.lvx = m.lvy = 0; }
    const still = !m.x && !m.y && !m.lx && !m.ly;
    m.el.style.transform = still ? '' : `translate3d(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px, 0)`;
    m.label.style.transform = still ? '' : `translate3d(${m.lx.toFixed(2)}px, ${m.ly.toFixed(2)}px, 0)`;
  }
  raf = moving ? requestAnimationFrame(frame) : 0;
  if (!raf) last = 0;
}

const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
const onMove = (e: PointerEvent) => {
  if (e.pointerType !== 'mouse') return;
  px = e.clientX; py = e.clientY;
  kick();
};
const onLeave = () => { px = py = -1e4; kick(); };

function toggle() {
  const on = canHover.matches && !reduced.matches;
  document.documentElement.classList.toggle('magnetic-on', on);
  if (on) {
    setup();
    addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    addEventListener('scroll', kick, { passive: true });
  } else {
    removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    removeEventListener('scroll', kick);
    onLeave();
  }
}

toggle();
canHover.addEventListener('change', toggle);
reduced.addEventListener('change', toggle);
