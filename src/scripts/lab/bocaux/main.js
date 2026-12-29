import * as T from 'three';
import { HELP, SC, VESSELS } from './scenes.js';
import * as G from './glsl.js';
import { pace } from '../pace.js';

/** Starts the scene in `root`. Everything stops and the memory is freed when `signal` is aborted. See LabWorlds.astro. */
export async function start({ root: box, tr, files, images, from, signal, onMove, onSlow }) {
  const $ = (q) => box.querySelector(q),
    cv = $('.cv');
  const on = (target, type, fn, o) => target.addEventListener(type, fn, { signal, ...o });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
    small = Math.min(innerWidth, innerHeight) < 700;
  const lerp = (a, b, k) => a + (b - a) * k,
    clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
    ss = (x) => {
      x = clamp(x, 0, 1);
      return x * x * (3 - 2 * x);
    },
    R = Math.random;
  const COL = {
    'glace-et-lave': [1, 0.42, 0.16],
    concept: [0.42, 0.3, 1],
    foret: [0.65, 0.95, 0.3],
    petales: [1, 0.45, 0.68],
    'intro-sceau': [1, 0.12, 0.16],
    'nom-particules': [0.5, 0.42, 1],
    raquette: [0.3, 0.92, 0.88],
    'mcts-fire': [1, 0.5, 0.16],
    'prairie-au-vent': [0.35, 0.88, 0.62],
    'champ-de-flux': [0.75, 0.45, 1],
    'vitre-embuee': [1, 0.72, 0.45],
    'zoom-infini': [0.25, 0.42, 1],
    'galerie-3d': [0.45, 0.3, 1],
    'champ-de-croix': [1, 0.34, 0.38],
    'brush-reveal': [1, 0.75, 0.85],
    'mise-au-point': [1, 0.74, 0.42],
    'hero-video': [0.5, 0.75, 1],
    'carte-de-flux': [1, 0.64, 0.25],
  };
  const say = (k) => {
    $('.load i').style.transform = `scaleX(${k})`;
  };

  let gl;
  try {
    gl = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  } catch (e) {}
  if (!gl) throw new Error('no WebGL2');
  let raf = 0,
    stopped = false;
  signal.addEventListener('abort', () => {
    stopped = true;
    cancelAnimationFrame(raf);
    gl.dispose();
    gl.forceContextLoss();
  });
  gl.autoClear = false;
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.debug.checkShaderErrors = import.meta.env.DEV;
  gl.info.autoReset = false;

  // ───────── load ─────────
  const get = async (u) => {
    const r = await fetch(u, { signal });
    if (!r.ok) throw new Error(u);
    return r;
  };
  const meta = await (await get(files + 'lab.json')).json();
  say(0.1);
  // the scene is stored compressed; some servers unpack it on the way
  let bin = await (await get(files + 'lab.bin')).arrayBuffer();
  {
    const h = new Uint8Array(bin, 0, 2);
    if (h[0] == 31 && h[1] == 139) bin = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  signal.throwIfAborted();
  say(0.45);
  const flat = new T.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1);
  flat.needsUpdate = true;
  const texs = [];
  const tex = (u, o = {}) => {
    const t = new T.Texture();
    t.colorSpace = T.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = o.an || 1;
    if (o.wrap) t.wrapS = t.wrapT = o.wrap;
    const p = get(u)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: o.pm ? 'premultiply' : 'none', colorSpaceConversion: 'none' }))
      .then((i) => {
        t.image = i;
        t.flipY = false;
        t.needsUpdate = true;
        t.ok = true;
      })
      .catch((e) => {
        if (!stopped) console.warn(e);
      });
    t.done = p;
    texs.push(p);
    return t;
  };
  const S_ = small ? '_s' : '';

  // ───────── shared uniforms ─────────
  const { lo, sp, m: M, v: V, x: EX } = meta;
  const SD = new T.Vector3(...EX.sd);
  const NB = 1024,
    nz = (() => {
      const n = 256,
        a = new Float32Array(n * n);
      let k = 0.5;
      for (const f of [8, 16, 32, 64]) {
        const g = new Float32Array(f * f).map(R);
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const u = (x / n) * f,
              v = (y / n) * f,
              i = u | 0,
              j = v | 0,
              s = ss(u - i),
              t = ss(v - j),
              q = (a, b) => g[(b % f) * f + (a % f)];
            a[y * n + x] += k * lerp(lerp(q(i, j), q(i + 1, j), s), lerp(q(i, j + 1), q(i + 1, j + 1), s), t);
          }
        k *= 0.5;
      }
      let mn = 9,
        mx = -9;
      for (const v of a) {
        mn = Math.min(mn, v);
        mx = Math.max(mx, v);
      }
      const d = new Uint8Array(n * n * 4);
      a.forEach((v, i) => d.fill(clamp(((v - mn) / (mx - mn)) * 1.25 - 0.125, 0, 1) * 255, i * 4, i * 4 + 4));
      const t = new T.DataTexture(d, n, n);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.magFilter = T.LinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      return t;
    })();
  const SRC = new Uint8Array(bin),
    dec = new Map();
  const arr = (C, e, c = 1, idx = false) => {
    if (dec.has(e[0])) return dec.get(e[0]);
    const s = C.BYTES_PER_ELEMENT,
      n = e[1] / c,
      o = new C(e[1]);
    if (idx) {
      let h = 0;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let b = 0; b < s; b++) v += SRC[e[0] + b * n + i] * 2 ** (8 * b);
        v = h - v;
        o[i] = v;
        if (v >= h) h = v + 1;
      }
    } else
      for (let k = 0; k < c; k++) {
        let p = 0;
        const a = e[0] + k * s * n;
        if (s == 1)
          for (let i = 0; i < n; i++) {
            p += SRC[a + i];
            o[i * c + k] = p;
          }
        else
          for (let i = 0; i < n; i++) {
            p += SRC[a + i] | (SRC[a + n + i] << 8);
            o[i * c + k] = p;
          }
      }
    dec.set(e[0], o);
    return o;
  };
  // masks: what the wall and the ceiling let through
  const mask = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    f(x);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.NoColorSpace;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    return t;
  };
  const blob = (g, x, y, r) => {
    g.beginPath();
    g.ellipse(x, y, r, r * (0.4 + R() * 0.5), R() * 3, 0, 7);
    g.fill();
  };
  const mw = mask(2048, 256, (g) => {
    const X = (x) => ((x + 5) / 38) * 2048,
      Z = (z) => 256 - ((z - 1) / 3.75) * 256;
    for (const w of EX.wx) {
      g.save();
      g.beginPath();
      g.moveTo(X(w - 1), Z(1.32));
      g.lineTo(X(w - 1), Z(3.35));
      for (let k = 0; k <= 24; k++) {
        const a = Math.PI * (1 - k / 24);
        g.lineTo(X(w + Math.cos(a)), Z(3.35 + Math.sin(a)));
      }
      g.lineTo(X(w + 1), Z(1.32));
      g.closePath();
      g.fillStyle = '#fff';
      g.fill();
      g.clip();
      const m = M.panes,
        P = arr(Uint16Array, m.p, 4),
        I = arr(m.w ? Uint32Array : Uint16Array, m.i, 1, true);
      for (let i = 0; i < I.length; i += 3) {
        const v = [0, 1, 2].map((k) => [lo[0] + (P[I[i + k] * 4] / 65535) * sp[0], lo[2] + (P[I[i + k] * 4 + 2] / 65535) * sp[2]]);
        if (Math.abs(v[0][0] - w) > 1.1) continue;
        g.fillStyle = `rgba(0,0,0,${0.3 + ((0.45 * (((v[0][0] * 7.3 + v[0][1] * 3.1) % 1) + 1)) % 1)})`;
        g.beginPath();
        v.forEach((q, k) => g[k ? 'lineTo' : 'moveTo'](X(q[0]), Z(q[1])));
        g.fill();
      }
      g.fillStyle = '#000';
      for (const k of [-0.5, 0, 0.5]) g.fillRect(X(w + k) - 1, 0, 2, 256);
      for (const z of [1.9, 2.5, 3.1, 3.6]) g.fillRect(X(w - 1), Z(z) - 1.5, X(w + 1) - X(w - 1), 3);
      for (let k = 0; k < 26; k++) {
        const a = R() * Math.PI;
        blob(g, X(w + Math.cos(a) * (1 - R() * 0.25)), Z(3.35 + Math.sin(a) * (1 - R() * 0.3) - R() * 0.3), 2 + R() * 4);
      }
      g.restore();
    }
  });
  const mc = mask(2048, 512, (g) => {
    const X = (x) => ((x + 5) / 38) * 2048,
      Y = (y) => 512 - ((y + 5) / 9.5) * 512;
    g.fillStyle = '#fff';
    for (const h of EX.holes) {
      g.beginPath();
      h.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])));
      g.fill();
    }
    g.fillStyle = '#000';
    const h = EX.holes[0];
    for (let k = 0; k < 120; k++) {
      const p = h[(R() * h.length) | 0],
        a = 0.25 + R() * 0.75;
      blob(g, X(4.6 + (p[0] - 4.6) * a), Y(1 + (p[1] - 1) * a), 1.5 + R() * 4.5);
    }
    for (const h of EX.holes.slice(1)) for (let k = 0; k < h.length; k += 5) blob(g, X(h[k][0]), Y(h[k][1]), 1 + R() * 4);
  });
  const glow = new Uint16Array(64 * 3 * 4),
    gT = new T.DataTexture(glow, 64, 3, T.RGBAFormat, T.HalfFloatType);
  gT.minFilter = gT.magFilter = T.LinearFilter;
  const u = (v) => ({ value: v });
  const U = {
    uCam: u(new T.Vector3()),
    uSun: u(new T.Vector3(1, 0.6, 0.3).multiplyScalar(0.85)),
    uSky: u(new T.Vector3(0.27, 0.44, 0.6).multiplyScalar(0.5)),
    uLamp: u(new T.Vector3(1, 0.5, 0.2).multiplyScalar(0.38)),
    uFog: u(new T.Vector3(0.022, 0.04, 0.052)),
    uT: u(0),
    uClip: u(-9),
    uGlow: u(gT),
    uMW: u(mw),
    uMC: u(mc),
    uNoise: u(nz),
    uLo: u(new T.Vector3(...lo)),
    uSp: u(new T.Vector3(...sp)),
    uRes: u(new T.Vector2()),
  };
  const dir = (a) => a.map((x) => x.toFixed(4)).join(','),
    src = (s) =>
      s
        .replace('SDV', dir(EX.sd))
        .replace('MDV', dir(EX.md))
        .replace('NSTEP', small ? '14' : '24');
  const PR = 'precision highp float;precision highp int;precision highp sampler2D;\n',
    mat = (vs, fs, un = {}, o = {}) =>
      new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PR + src(vs), fragmentShader: PR + src(fs), uniforms: { ...U, ...un }, ...o });

  // ───────── the lab ─────────
  const scene = new T.Scene(),
    root = new T.Group();
  scene.add(root);
  const cam = new T.PerspectiveCamera(40, 1, 0.08, 90);
  cam.up.set(0, 0, 1);
  scene.matrixWorldAutoUpdate = true;
  const geos = (n) => {
    const m = M[n],
      A = { position: new T.BufferAttribute(arr(Uint16Array, m.p, 4), 4, true) };
    A.normal = n[0] == 'v' && n[1] <= '9' ? new T.BufferAttribute(arr(Int16Array, m.q, 4), 4, true) : new T.BufferAttribute(arr(Int8Array, m.q, 4), 4, true);
    if (m.u) A.uv = new T.BufferAttribute(arr(Uint16Array, m.u, 2), 2, true);
    if (m.c) for (const k of ['a', 'b', 'c']) A['c' + k] = new T.BufferAttribute(arr(Uint8Array, m[k], 4), 4, true);
    const I = arr(m.w ? Uint32Array : Uint16Array, m.i, 1, true);
    return m.r.map(([s, c, x, y, z, r]) => {
      const g = new T.BufferGeometry();
      for (const k in A) g.setAttribute(k, A[k]);
      g.setIndex(new T.BufferAttribute(I.subarray(s, s + c), 1));
      g.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), r + 0.1);
      return g;
    });
  };
  const an = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const add = (n, m, o = {}) =>
    geos(n).map((g) => {
      const q = new T.Mesh(g, m);
      q.renderOrder = o.order || 0;
      q.userData.lite = !!o.lite;
      root.add(q);
      return q;
    });
  const env = [0, 1, 2].map((i) => tex(files + `tex/env${i}.webp`, { wrap: T.RepeatWrapping })),
    uEnv = u(env[0]);
  for (const n of ['wall', 'furn', 'ceil']) {
    const t = (k) => u(tex(files + `tex/${k}_${n}${S_}.webp`, { an }));
    const a = { atlas: 1 };
    add(n, mat(G.worldV(a), G.worldF(a), { uC0: t('alb'), uA0: t('lmA'), uB0: t('lmB') }, { side: n == 'furn' ? T.DoubleSide : T.FrontSide }));
  }
  const kinds = {
    small: {},
    iron: { lite: 1, d: 1 },
    chalk: { lite: 1 },
    rock: {},
    veg: { sway: 1, leaf: 1, d: 1 },
    float: { flo: 1, d: 1 },
    shroom: { emit: 1 },
    brass: { shine: 1 },
    metal2: { shine: 0.6 },
  };
  for (const n in kinds) {
    const a = kinds[n];
    if (a.shine) a.shine = a.shine.toFixed(1);
    add(n, mat(G.worldV(a), G.worldF(a), a.shine ? { uEnv } : {}, { side: a.d ? T.DoubleSide : T.FrontSide }), { lite: a.lite });
  }
  // outside, panes, water
  const plane = (w, h, pos, rx = 0) => {
    const g = new T.PlaneGeometry(w, h);
    g.rotateX(rx);
    g.translate(...pos);
    return g;
  };
  const pV = `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;in vec3 position;out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`;
  {
    const q = new T.Mesh(plane(120, 40, [14, 24, 12], Math.PI / 2), mat(pV, G.outF, {}, { side: T.DoubleSide }));
    q.frustumCulled = false;
    q.renderOrder = 1;
    root.add(q);
  }
  {
    const f = `${G.HEAD}in vec3 vP,vN;out vec4 o;void main(){if(vP.z<uClip)discard;float a=.04+.25*smoothstep(.4,.85,n1(vP.xz*.35+floor(vP.x*2.)*.17))+.12*n1(vP.xz*1.7);o=vec4(vec3(.85,.52,.36)*a*.4,a*.8);}`;
    add(
      'panes',
      mat(
        G.glassV,
        f,
        { uBob: u(new T.Vector4()), uFs: u(0) },
        {
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          premultipliedAlpha: true,
          blending: T.CustomBlending,
          blendSrc: T.OneFactor,
          blendDst: T.OneMinusSrcAlphaFactor,
        },
      ),
      { order: 2 },
    );
  }
  const PRE = { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor },
    ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor };
  const rip = [...Array(8)].map(() => new T.Vector4(0, 0, -99, 0));
  let ripI = 0;
  const ripple = (x, y, a) => rip[ripI++ % 8].set(x, y, U.uT.value, a);
  const uMir = u(null);
  const water = new T.Mesh(plane(60, 14, [14, -3.5, 0]), mat(pV, G.waterF, { uMir, uRip: u(rip) }, { transparent: true }));
  water.renderOrder = 3;
  water.frustumCulled = false;
  scene.add(water);

  // ───────── vessels ─────────
  const X = V.map((v, i) => {
      const r = VESSELS.find((r) => r[0] == v.slug);
      return {
        ...v,
        mi: i,
        g: v.g ?? i % 3,
        sc: r[1],
        tex: r[2] || [],
        col: COL[v.slug],
        C: new T.Vector3(...v.c),
        E: 0,
        s2: 0,
        vs: 0,
        hov: 0,
        k: i * 3.7,
        int: 1,
        on: 0,
      };
    }).sort((a, b) => a.c[0] - b.c[0]),
    N = X.length;
  X.forEach((x, i) => (x.i = i));
  const by = (s) => X.find((x) => x.slug == s);
  const img = {};
  const imgT = (n) => img[n] || (img[n] = n == 'mot' ? mot() : tex(images + `${n}.webp`, { wrap: T.MirroredRepeatWrapping, pm: 1 }));
  const mot = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 1024, 1024);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '800 158px Inter,system-ui,Arial,sans-serif';
    ['PER', 'ASPERA', 'AD', 'ASTRA'].forEach((t, i) => x.fillText(t, 512, 512 + (i - 1.5) * 172, 500));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.NoColorSpace;
    return t;
  };
  const fsq = (() => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(9), 3));
    return g;
  })();
  for (const x of X) {
    x.bob = new T.Vector4();
    x.fw = new T.Vector3(0, -1, 0);
    x.rt = new T.Vector3(1, 0, 0);
    x.up = new T.Vector3(0, 0, 1);
    x.un = {
      uCen: u(x.C.clone()),
      uFw: u(x.fw),
      uRt: u(x.rt),
      uUp: u(x.up),
      uCol: u(new T.Vector3(...x.col)),
      uS: u(new T.Vector2()),
      uM: u(new T.Vector2(9, 9)),
      uSc: u(x.s),
      uE: u(0),
      uW: u(x.R / x.s),
      uLv: u(x.lv),
      uFlip: u(x.flip || 0),
      uDep: u(x.slug == 'zoom-infini' ? 0.55 : x.slug == 'vitre-embuee' ? 0.12 : x.slug == 'mise-au-point' ? 0.2 : 0),
      uGain: u(1),
      uOn: u(0),
      uHov: u(0),
      uR0: u(x.R),
      uFull: u(0),
      uMask: u(1),
      uFa: u(0),
      uMap: u(new T.Vector4()),
      uA: u(flat),
      uB: u(flat),
      uEnv: u(env[x.C.x < 10.2 ? 0 : x.C.x < 19 ? 1 : 2]),
      uBob: u(x.bob),
      uFs: u(0),
      uT: u(0),
    };
    x.un.uSc.value *= { 'zoom-infini': 1.35, 'nom-particules': 0.8, raquette: 0.74, 'intro-sceau': 0.86, 'galerie-3d': 1.1, 'mcts-fire': 0.74 }[x.slug] || 1;
    x.gain = { 'brush-reveal': 0.5, 'glace-et-lave': 0.85, 'vitre-embuee': 0.8, 'hero-video': 0.8, 'intro-sceau': 1.5, petales: 1.5, foret: 1 }[x.slug] || 1.3;
    x.sW = x.R / x.un.uSc.value;
    x.un.uW.value = x.sW;
    const gs = geos('v' + x.mi);
    const back = mat(G.glassV, G.backF, { ...x.un, uT: U.uT }, { ...PRE, side: T.BackSide, depthWrite: false });
    x.back = gs.map((g) => {
      const q = new T.Mesh(g, back);
      q.renderOrder = 5;
      root.add(q);
      return q;
    });
    x.gs = gs;
    x.make = () => {
      if (x.mat) return;
      const d = { kind: x.kind, lv: x.lv < 9, crt: x.slug == 'hero-video', mirror: x.slug == 'zoom-infini' };
      const f = G.vesselF(HELP, SC[x.sc], d);
      x.tex.forEach((n, k) => (x.un[k ? 'uB' : 'uA'].value = imgT(n)));
      if (x.sc == 'devise') x.un.uA.value = imgT('mot');
      x.mat = mat(G.glassV, f, x.un, { ...PRE, side: T.FrontSide });
      x.mesh = x.gs.map((g) => {
        const q = new T.Mesh(g, x.mat);
        q.renderOrder = 6;
        q.visible = false;
        root.add(q);
        return q;
      });
    };
  }
  // the light a vessel lets through falls on its bench, or on the water
  for (const x of X) {
    if (x.flip) continue;
    const b = x.C.z < 1.95 && x.C.y > 0.4 && ((x.C.x > 1.7 && x.C.x < 7.75) || (x.C.x > 11.35 && x.C.x < 16.6) || (x.C.x > 23.95 && x.C.x < 27.4)),
      z = b ? 0.928 : 0.004,
      h = x.R * 2.6,
      y0 = b ? 0.09 : x.C.y - h * 1.6,
      y1 = b ? 0.97 : x.C.y + h;
    const g = new T.PlaneGeometry(h * 2.2, y1 - y0);
    g.translate(x.C.x + (b ? 0.1 : 0.4) * x.R, (y0 + y1) / 2, z);
    const q = new T.Mesh(g, mat(pV, G.caF, x.un, { ...ADD }));
    q.renderOrder = 4;
    root.add(q);
  }
  // one full screen quad, used while diving
  let full = null;
  const setFull = (x) => {
    if (full) scene.remove(full);
    full = new T.Mesh(fsq, mat(x.mat.vertexShader, x.mat.fragmentShader, { ...x.un, uFs: u(1) }, { ...PRE, depthTest: false, depthWrite: false }));
    full.renderOrder = 20;
    full.frustumCulled = false;
    full.material.vertexShader = x.mat.vertexShader;
    full.material.fragmentShader = x.mat.fragmentShader;
    scene.add(full);
  };

  // ───────── small living things ─────────
  {
    const n = EX.flame.length,
      g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('off', new T.InstancedBufferAttribute(new Float32Array(EX.flame.flat()), 3));
    g.instanceCount = n;
    const q = new T.Mesh(
      g,
      mat(
        `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform vec3 uCam;uniform float uT;in vec3 position,off;out vec2 vU;out vec3 vP;out float vF;void main(){float s=fract(sin(dot(off.xy,vec2(12.9,78.2)))*437.5);vF=.75+.25*sin(uT*(7.+s*5.)+s*40.)*sin(uT*3.1+s*9.);vec3 f=off-uCam;vec3 r=normalize(cross(f,vec3(0,0,1)));vU=position.xy;vec3 p=off+r*position.x*.026+vec3(0,0,position.y*.105*(.85+.2*vF)-.018);p.x+=sin(uT*4.+s*30.)*.006*position.y*position.y;vP=p;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`,
        `precision highp float;in vec2 vU;in vec3 vP;in float vF;out vec4 o;uniform float uClip;void main(){if(vP.z<uClip)discard;float y=vU.y;float w=.62*pow(max(y*(1.02-y)*(1.6-y)*1.25,0.),.62);float d=smoothstep(w,w*.25,abs(vU.x));vec3 c=mix(vec3(1.,.32,.05),vec3(1.,.82,.45),smoothstep(.85,.1,y))*d*5.5*vF;c+=vec3(.1,.2,1.)*smoothstep(.2,0.,y)*d*.5;o=vec4(c,1.);}`,
        {},
        { ...ADD, side: T.DoubleSide },
      ),
    );
    q.frustumCulled = false;
    q.renderOrder = 8;
    root.add(q);
  }
  {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(EX.bulb.flat()), 3));
    const q = new T.Points(
      g,
      mat(
        `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform vec2 uRes;uniform float uT;in vec3 position;out float vF;out vec3 vP;void main(){float s=fract(sin(dot(position.xy,vec2(12.9,78.2)))*437.5);vF=s>.9?step(.35,fract(sin(floor(uT*9.)*.7+s*70.)*43.))*.9+.1:.8+.2*sin(uT*.7+s*40.);if(s<.12)vF=.03;vP=position;vec4 c=viewMatrix*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*c;gl_PointSize=max(1.5,.062*projectionMatrix[1][1]*uRes.y*.5/-c.z);}`,
        `precision highp float;in float vF;in vec3 vP;uniform float uClip;out vec4 o;void main(){if(vP.z<uClip)discard;vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float a=smoothstep(1.,.0,d);o=vec4(mix(vec3(1.,.42,.12),vec3(1.,.8,.5),a)*a*(1.+a*6.)*vF,1.);}`,
        {},
        ADD,
      ),
    );
    q.frustumCulled = false;
    q.renderOrder = 8;
    root.add(q);
  }
  {
    const n = small ? 700 : 1500,
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).map(R), 3));
    const q = new T.Points(
      g,
      mat(
        `${G.HEAD}uniform mat4 projectionMatrix,viewMatrix;uniform vec2 uRes;in vec3 position;out vec3 vC;void main(){vec3 s=position;vec3 p=vec3(s.x*14.,-3.6+s.y*6.8,.1+s.z*4.9)+vec3(sin(uT*.13+s.y*40.)*.5+uT*.02,sin(uT*.1+s.z*50.)*.4,sin(uT*.09+s.x*60.)*.5+uT*-.008);p.x=uCam.x-7.+mod(p.x-uCam.x+7.,14.);p.z=.1+mod(p.z-.1,4.9);float v=sunAt(p,0.),w=skyAt(p,0.);float d=length(p-uCam);vec4 c=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*c;float sz=(.004+.009*s.x*s.x);float ps=sz*projectionMatrix[1][1]*uRes.y*.5/-c.z;gl_PointSize=clamp(ps*2.,1.3,16.);float tw=.55+.45*sin(uT*(.8+s.y*2.)+s.z*90.);vC=(uSun*v*3.2+PALE*w*1.3+uSky*.06)*tw*smoothstep(.35,1.1,d)*min(1.,ps);}`,
        `precision highp float;in vec3 vC;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vC*smoothstep(1.,.1,d),1.);}`,
        {},
        ADD,
      ),
    );
    q.frustumCulled = false;
    q.renderOrder = 9;
    scene.add(q);
  }
  {
    const n = small ? 90 : 170,
      g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 0, -0.55, 0.12, 1, 0, 0, 0, 0.55, 0.12]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('off', new T.InstancedBufferAttribute(new Float32Array(n * 4).map(R), 4));
    g.instanceCount = n;
    const q = new T.Mesh(
      g,
      mat(
        `${G.HEAD}uniform mat4 projectionMatrix,viewMatrix,modelMatrix;in vec3 position;in vec4 off;out vec3 vC,vP;mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
 void main(){float sp=.035+.03*off.w;float t=fract(off.x+uT*sp);bool tree=off.y<.75;vec3 b=tree?vec3(2.7+5.4*off.z,-.9+3.*off.w,4.75):vec3(-4.+36.*off.z,-1.8+4.*off.w,5.1);float f=min(1.,t*1.5);vec3 p=b+vec3(sin(t*17.+off.z*20.)*.28+t*.5,cos(t*13.+off.w*20.)*.2-t*.35,-(b.z-.018)*f);float fl=step(1.,t*1.5);if(fl>.5)p.xy+=vec2(1.,-.3)*(t*1.5-1.)*.35;
 float a=off.w*40.+uT*(1.+off.z*2.)*(1.-fl);vec3 q=position*(.022+.022*off.z)*smoothstep(.7,1.9,distance(p,uCam));q=rz(off.x*6.3+a*.3*(1.-fl))*(fl>.5?q:rx(a)*rz(a*.7)*q);p+=q;vP=p;vec3 n=normalize(rx(a)*vec3(0,.3,1));vec3 al=tree?mix(vec3(.75,.34,.48),vec3(.95,.7,.78),off.z):vec3(.32,.3,.08);vC=al*(uSky*.6+uSun*sunAt(p,0.)*1.6+PALE*skyAt(p,0.)*1.1+glowAt(p.x,0.)*.12+glowAt(p.x,1.)*.12)*smoothstep(0.,.04,t)*smoothstep(1.,.93,t);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`,
        `precision highp float;in vec3 vC,vP;uniform float uClip;out vec4 o;void main(){if(vP.z<uClip)discard;o=vec4(vC,1.);}`,
        {},
        { side: T.DoubleSide },
      ),
    );
    q.frustumCulled = false;
    root.add(q);
  }
  // the Tesla coils still work, now and then
  const arcs = calm
    ? []
    : [
        [8.55, 2.2, 2.24],
        [23.0, 2.25, 2.24],
      ].map((a, j) => {
        const P = [],
          I = [];
        for (let s = 0; s < 4; s++)
          for (let i = 0; i <= 30; i++) {
            const o = P.length / 3;
            P.push(i / 30, -1, s, i / 30, 1, s);
            if (i < 30) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
        g.setIndex(I);
        const un = { uP: u(new T.Vector3(...a)), uQ: u(new T.Vector3(...a)), uK: u(0), uSeed: u(0) };
        const q = new T.Mesh(
          g,
          mat(
            `${G.HEAD}uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform vec3 uP,uQ;uniform float uK,uSeed;in vec3 position;out float vS,vT;out vec3 vP;
 vec3 path(float t,float s){float k=floor(uT*17.+s*.4)*.37+uSeed+s*.21;vec3 e=uQ+(s>.5?vec3(n1(vec2(s*.3,uSeed))-.5,n1(vec2(s*.7,uSeed+.3))-.5,n1(vec2(s*.5,uSeed+.6))-.5)*1.5:vec3(0.));float L=distance(uP,e);vec3 w=vec3(n1(vec2(t*.10*L,k)),n1(vec2(t*.10*L+.33,k)),n1(vec2(t*.10*L+.66,k)))-.5;vec3 w2=vec3(n1(vec2(t*.42*L,k+.2)),n1(vec2(t*.42*L+.33,k)),n1(vec2(t*.42*L+.66,k)))-.5;return mix(uP,e,t)+(w*1.1+w2*.32)*sin(t*3.1416)*min(1.,L*.6);}
 void main(){float t=position.x,s=position.z;vec3 p=path(t,s),q=path(t+.02,s);vec3 d=normalize(cross(q-p,p-uCam));p+=d*position.y*(.042-.024*step(.5,s))*(1.-.5*t);vS=position.y;vT=t*step(.5,s);vP=p;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`,
            `precision highp float;uniform float uK,uClip;in float vS,vT;in vec3 vP;out vec4 o;void main(){if(vP.z<uClip)discard;float c=1.-abs(vS);vec3 k=vec3(.35,.45,1.)*pow(max(c,0.),1.5)*1.4+vec3(1.)*smoothstep(.72,.95,c)*7.;o=vec4(k*uK*(1.-vT*.8),1.);}`,
            un,
            { ...ADD, side: T.DoubleSide },
          ),
        );
        q.frustumCulled = false;
        q.visible = false;
        q.renderOrder = 8;
        root.add(q);
        return { q, un, a, next: 2 + j * 2.5 + R() * 2, t: 9, j };
      });
  // the crystal ball keeps its rings turning
  const rings = [];
  {
    const x = X.find((x) => x.slug == 'galerie-3d');
    [
      [0.7, 0.017],
      [0.78, 0.013],
      [0.86, 0.02],
    ].forEach(([r, w], k) => {
      const g = new T.TorusGeometry(r, w, 8, 96);
      const q = new T.Mesh(
        g,
        mat(
          `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform mat4 uOwn;in vec3 position,normal;out vec3 vP,vN;void main(){vP=(uOwn*vec4(position,1.)).xyz;vN=mat3(uOwn)*normal;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(vP,1.);}`,
          `${G.HEAD}${G.ENV}in vec3 vP,vN;out vec4 o;void main(){if(vP.z<uClip)discard;vec3 N=normalize(vN),V=normalize(vP-uCam);vec3 al=mix(vec3(.12,.12,.08),vec3(.6,.37,.13),smoothstep(.3,.6,n1(vP.xz*2.)));float s=sunAt(vP,0.);vec3 R=reflect(V,N);vec3 c=al*(uSky*.6+uSun*s*3.*max(dot(N,-SD),0.)+PALE*skyAt(vP,0.)*1.6*max(dot(N,-MD),0.)+vec3(.3,.2,.75)*.35)+envAt(R,2.)*al*1.6+uSun*s*pw(dot(R,-SD),30.)*2.;o=vec4(air(c,vP),1.);}`,
          { uEnv: u(env[2]), uOwn: u(new T.Matrix4()) },
          {},
        ),
      );
      q.frustumCulled = false;
      q.userData = {
        ax: new T.Vector3(
          ...[
            [1, 0.3, 0.2],
            [0.2, 1, 0.4],
            [0.5, -0.4, 1],
          ][k],
        ).normalize(),
        sp: [0.32, -0.24, 0.17][k],
        c: x.C,
      };
      root.add(q);
      rings.push(q);
    });
  }
  // the waterfall that leaves its screen
  {
    const x = X.find((x) => x.slug == 'hero-video'),
      nx = 16,
      ny = 26,
      P = [],
      I = [],
      W = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const t = j / ny,
          a = i / nx - 0.5;
        const w = lerp(1.02, 0.62, ss(t * 1.4));
        const fy = t < 0.22 ? -0.05 - 0.22 * ss(t / 0.22) : -0.27 - 0.16 * (t - 0.22),
          z = t < 0.22 ? x.C.z - 0.36 - 0.1 * (t / 0.22) ** 2 : lerp(x.C.z - 0.46, 0, (t - 0.22) / 0.78);
        P.push(x.C.x + a * w, x.C.y + fy - 0.05 * Math.cos(a * 3), z);
        W.push(a + 0.5, t);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(W), 2));
    g.setIndex(I);
    const q = new T.Mesh(
      g,
      mat(
        `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;in vec3 position;in vec2 uv;out vec2 vU;out vec3 vP;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
        `${G.HEAD}in vec2 vU;in vec3 vP;out vec4 o;void main(){if(vP.z<uClip)discard;float y=vU.y;float f=n1(vec2(vU.x*.9,y*.22-uT*.42))*.6+n1(vec2(vU.x*2.3,y*.5-uT*.71))*.4;float e=smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x);float a=smoothstep(.34,.62,f+.18*(1.-y))*e*smoothstep(0.,.05,y);a=max(a,smoothstep(.93,1.,y)*.6*e);vec3 c=mix(vec3(.16,.3,.55),vec3(.75,.88,1.),f)*(uSky*1.6+vec3(.18,.28,.42)+uSun*sunAt(vP,0.)*1.4);o=vec4(c*a,a*.8);}`,
        {},
        { ...PRE, side: T.DoubleSide, depthWrite: false },
      ),
    );
    q.frustumCulled = false;
    q.renderOrder = 7;
    root.add(q);
  }

  // ───────── picture ─────────
  const RT = (o = {}) =>
    new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
  const main = RT({ depthBuffer: true, samples: small ? 2 : 4 });
  main.depthTexture = new T.DepthTexture(4, 4);
  main.depthTexture.type = T.UnsignedIntType;
  const mir = RT({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }),
    airT = RT(),
    airB = RT(),
    dn = [...Array(6)].map(() => RT()),
    upT = [...Array(5)].map(() => RT());
  uMir.value = mir.texture;
  const post = (fs, un) => {
    const m = mat(`precision highp float;${G.quadV}`, fs, un, { depthTest: false, depthWrite: false });
    const s = new T.Scene(),
      q = new T.Mesh(fsqPost, m);
    q.frustumCulled = false;
    s.add(q);
    return { s, m, un };
  };
  const fsqPost = (() => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      return g;
    })(),
    oc = new T.Camera();
  const gG = [...Array(6)].map(() => new T.Vector4()),
    gC = [...Array(6)].map(() => new T.Vector3());
  const pAir = post(G.airF, { uDepth: u(main.depthTexture), uInv: u(new T.Matrix4()), uG: u(gG), uGc: u(gC), uAmt: u(1) }),
    pDn = post(G.downF, { uX: u(null), uPxl: u(new T.Vector2()) }),
    pUp = post(G.upF, { uX: u(null), uY: u(null), uPxl: u(new T.Vector2()), uK: u(0.6) }),
    pEnd = post(G.endF, {
      uX: u(main.texture),
      uBl: u(upT[0].texture),
      uAir: u(airB.texture),
      uSoft: u(upT[1].texture),
      uDepth: u(main.depthTexture),
      uFoc: u(4),
      uDof: u(1),
      uNear: u(cam.near),
      uFar: u(cam.far),
      uFade: u(0),
    });
  const pass = (p, t) => {
    gl.setRenderTarget(t);
    gl.render(p.s, oc);
  };
  let W,
    H,
    scale = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5),
    pw,
    ph,
    tall;
  const size = () => {
    W = innerWidth;
    H = innerHeight;
    tall = W / H < 0.85;
    pw = Math.max(2, Math.round(W * scale));
    ph = Math.max(2, Math.round(H * scale));
    gl.setPixelRatio(1);
    gl.setSize(pw, ph, false);
    main.setSize(pw, ph);
    mir.setSize(pw >> 1, ph >> 1);
    airT.setSize(Math.ceil(pw / 3), Math.ceil(ph / 3));
    airB.setSize(Math.ceil(pw / 6), Math.ceil(ph / 6));
    let a = pw,
      b = ph;
    dn.forEach((t, i) => {
      a = Math.max(1, a >> 1);
      b = Math.max(1, b >> 1);
      t.setSize(a, b);
      if (i < 5) upT[i].setSize(a, b);
    });
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    stops = null;
  };

  // ───────── the walk ─────────
  let stops = null;
  const AZ = [-0.22, 0.2, -0.3, 0.14, -0.3, 0.26, -0.2, 0.24, 0.14, -0.28, 0.18, 0.2, -0.26, -0.22, 0.24, -0.2, 0.3, -0.16],
    DZ = [-0.2, 0.22, 0.12, -0.75, 0.24, -0.45, -0.1, 0.16, 0.28, 0.1, -0.2, -0.25, -0.05, -0.5, 0.26, 0.2, -0.2, -0.1];
  const mkStops = () => {
    const t = Math.tan(((tall ? 54 : 40) * Math.PI) / 360),
      as = W / H;
    stops = [
      tall
        ? { p: new T.Vector3(2.0, -7.2, 1.1), g: new T.Vector3(5.3, 1.2, 2.35), f: 58 }
        : { p: new T.Vector3(1.6, -5.4, 0.95), g: new T.Vector3(6.3, 1.4, 2.32), f: 54 },
    ];
    X.forEach((x, i) => {
      const s = Math.max(1.25 * x.s, x.R);
      let d = Math.max(s / ((s > 0.9 ? 0.62 : 0.5) * t), (x.R * 1.05) / (0.66 * t * as));
      d = clamp(d, 2.4, 6.2);
      const a = AZ[i],
        dir = new T.Vector3(Math.sin(a), -Math.cos(a), 0);
      const p = x.C.clone().addScaledVector(dir, d);
      p.z = clamp(x.C.z + DZ[i], 0.62, 3.6);
      const rt = new T.Vector3(Math.cos(a), Math.sin(a), 0),
        g = x.C.clone();
      if (tall) g.z -= d * t * 0.17;
      else g.addScaledVector(rt, -d * t * as * 0.2);
      stops.push({ p, g });
    });
    stops.forEach((s) => (s.f ??= tall ? 54 : 40));
  };
  let pos = 0,
    aim = 0,
    fade = 0,
    intro = calm || from ? 0 : 1;
  const eye = new T.Vector3(),
    look = new T.Vector3(),
    par = [0, 0];
  const place = (dt, E) => {
    if (!stops) mkStops();
    const n = stops.length - 1;
    pos += (aim - pos) * (1 - Math.exp(-dt * (calm ? 20 : 2.6)));
    pos = clamp(pos, 0, n);
    const i = Math.min(n - 1, Math.floor(pos)),
      f = pos - i,
      e = ss(f),
      a = stops[i],
      b = stops[i + 1];
    eye.lerpVectors(a.p, b.p, e);
    look.lerpVectors(a.g, b.g, e);
    const h = Math.sin(Math.PI * f);
    eye.y -= h * 0.45;
    const fv = lerp(a.f, b.f, e);
    if (Math.abs(fv - cam.fov) > 0.01) {
      cam.fov = fv;
      cam.updateProjectionMatrix();
    }
    const px = ptr.x < 0 ? 0 : ptr.x / W - 0.5,
      py = ptr.y < 0 ? 0 : ptr.y / H - 0.5,
      t = U.uT.value;
    par[0] = lerp(par[0], px, 1 - Math.exp(-dt * 2.5));
    par[1] = lerp(par[1], py, 1 - Math.exp(-dt * 2.5));
    const c = calm ? 0 : 1;
    eye.x += c * (par[0] * 0.42 + Math.sin(t * 0.21) * 0.05);
    eye.z += c * (-par[1] * 0.2 + Math.sin(t * 0.17 + 1) * 0.03);
    look.x += c * par[0] * 0.12;
    if (intro > 0) {
      intro = Math.max(0, intro - dt / 5);
      const k = ss(intro);
      eye.z = lerp(eye.z, 0.22, k);
      eye.y -= k * 0.9;
      eye.x -= k * 0.7;
      look.z += k * 0.5;
    }
    if (dive >= 0) {
      const x = X[dive],
        q = x.C.clone().addScaledVector(x.fw, Math.max(x.R * 1.6, 0.8));
      eye.lerp(q, E * 0.8);
      look.lerp(x.C, Math.min(1, E * 1.6));
    }
    cam.position.copy(eye);
    cam.lookAt(look);
    cam.updateMatrixWorld();
  };

  // ───────── hands ─────────
  const ptr = { x: -1, y: -1, down: 0, vx: 0, vy: 0 };
  let moved = 0,
    way = 1,
    dive = -1,
    dv = 0,
    dvT = 0,
    snap = 0;
  const list = $('.ticks');
  const cur = () => Math.round(pos) - 1;
  const mkT = (i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span></span>';
    b.onclick = () => {
      if (dive >= 0) shut();
      aim = i;
      snap = 0;
    };
    list.append(b);
    return b;
  };
  const ticks = [mkT(0), ...X.map((x, i) => mkT(i + 1))];
  const open = (i) => {
    if (dive >= 0 || i < 0) return;
    const x = X[i];
    x.make();
    x.mesh.forEach((m) => (m.visible = true));
    dive = i;
    dvT = 1;
    aim = i + 1;
    setFull(x);
    writeIn();
    $('.inside a').href = tr(x.slug).href;
    box.classList.add('dive');
  };
  const writeIn = () => {
    const x = tr(X[dive].slug);
    $('.inside h2').textContent = x.title;
    $('.inside p').textContent = x.text;
  };
  const shut = () => {
    dvT = 0;
    box.classList.remove('dive');
    cv.focus({ preventScroll: true });
  };
  $('.back').onclick = shut;
  $('.enter').onclick = () => (cur() < 0 ? (aim = 1) : open(cur()));
  const hit = () => {
    if (ptr.x < 0) return -1;
    let b = -1,
      bd = 1e9;
    for (const x of X) {
      const q = x.scr;
      if (!q || q.z <= 0) continue;
      const dx = (ptr.x - q.x) / (q.u * Math.max(x.R / x.s, 0.6)),
        dy = (ptr.y - q.y) / (q.u * 1.25);
      if (dx * dx + dy * dy < 1.05 && q.z < bd) {
        bd = q.z;
        b = x.i;
      }
    }
    return b;
  };
  cv.addEventListener('pointerdown', (e) => {
    ptr.down = 1;
    moved = 0;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    cv.classList.add('drag');
  });
  cv.addEventListener('pointermove', (e) => {
    const dx = e.clientX - ptr.x,
      dy = e.clientY - ptr.y;
    if (ptr.x >= 0) {
      ptr.vx += dx;
      ptr.vy += dy;
    }
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    if (ptr.down && dive < 0) {
      moved += Math.abs(dx) + Math.abs(dy);
      const m = -(Math.abs(dx) > Math.abs(dy) ? dx : dy) / (tall ? W * 0.62 : W * 0.34);
      if (m) way = m;
      aim = clamp(aim + m, -0.12, N + 0.12);
      snap = 0.12;
    }
  });
  const up = (e) => {
    if (!ptr.down) return;
    ptr.down = 0;
    cv.classList.remove('drag');
    if (e.type == 'pointerup' && moved < 9 && dive < 0) {
      const b = hit();
      if (b >= 0) {
        if (b == cur()) open(b);
        else aim = b + 1;
      } else stir(e.clientX, e.clientY, 1);
    }
    if (e.pointerType != 'mouse') ptr.x = ptr.y = -1;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => {
    if (!ptr.down) ptr.x = ptr.y = -1;
  });
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const k = (e.deltaMode ? 30 : 1) * (e.deltaY + e.deltaX);
      if (dive >= 0) {
        if (k > 40) shut();
        return;
      }
      if (k) way = k;
      aim = clamp(aim + clamp(k * 0.0032, -0.5, 0.5), -0.1, N + 0.1);
      snap = 0.2;
    },
    { passive: false },
  );
  on(window, 'keydown', (e) => {
    if (document.documentElement.classList.contains('menu-open')) return;
    if (e.key == 'Escape' && dive >= 0) return shut();
    if (dive >= 0 || e.target.closest?.('button,a')) return;
    const a = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
    if (a) {
      e.preventDefault();
      aim = clamp(Math.round(aim) + a, 0, N);
    } else if (e.key == 'Enter' || e.key == ' ') {
      e.preventDefault();
      $('.enter').click();
    }
  });
  // what is written on the page, in the language of the moment
  const write = () => {
    const x = X[cur()],
      s = x && tr(x.slug);
    box.classList.toggle('in0', !x);
    $('.name').textContent = s ? s.title : '';
    $('.cat').textContent = s ? s.cat : '';
  };
  const relabel = () => {
    ticks.forEach((b, i) => {
      const t = i ? tr(X[i - 1].slug).title : tr('').title;
      b.firstChild.textContent = t;
      b.setAttribute('aria-label', t);
    });
    write();
    if (dive >= 0) writeIn();
  };
  const ray = new T.Raycaster(),
    wp = new T.Plane(new T.Vector3(0, 0, 1), 0),
    hp = new T.Vector3();
  const stir = (x, y, a) => {
    ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, cam);
    if (ray.ray.intersectPlane(wp, hp) && hp.y < 3 && hp.distanceTo(eye) < 9) ripple(hp.x, hp.y, a);
  };

  // ───────── one frame ─────────
  let lastRip = 0,
    shown = -9;
  const v4 = new T.Vector3(),
    tmpM = new T.Matrix4(),
    q4 = new T.Quaternion();
  const frame = (dt) => {
    const t = (U.uT.value += dt * (calm ? 0.35 : 1));
    U.uRes.value.set(pw, ph);
    dv += Math.sign(dvT - dv) * Math.min(Math.abs(dvT - dv), dt / (calm ? 0.2 : 1.5));
    if (!dvT && dv <= 0 && dive >= 0) {
      dive = -1;
      if (full) {
        scene.remove(full);
        full = null;
      }
    }
    const E = dv < 0.5 ? 4 * dv ** 3 : 1 - (-2 * dv + 2) ** 3 / 2;
    if (!ptr.down && dive < 0) {
      if ((snap -= dt) < 0) aim += (clamp(way > 0 ? Math.ceil(aim - 0.12) : Math.floor(aim + 0.12), 0, N) - aim) * (1 - Math.exp(-dt * 5));
    }
    place(dt, E);
    U.uCam.value.copy(cam.position);
    const c = cur();
    if (c !== shown) {
      shown = c;
      write();
      onMove(X[c]?.slug ?? '');
      ticks.forEach((b, i) => b.setAttribute('aria-current', i == c + 1));
    }
    // vessels
    const proj = ph / scale / 2 / Math.tan((cam.fov * Math.PI) / 360),
      hv = dive < 0 ? hit() : -1;
    cv.classList.toggle('hot', hv >= 0);
    for (const x of X) {
      const un = x.un;
      x.C.set(...x.c);
      if (x.i == 0) {
        x.bob.z = Math.sin(t * 0.6) * 0.045;
        x.C.z += x.bob.z;
      }
      un.uCen.value.copy(x.C);
      if (x.kind != 'flat') {
        x.fw.set(cam.position.x - x.C.x, cam.position.y - x.C.y, 0).normalize();
      } else if (x.tilt) {
        x.fw.set(0, -Math.cos(x.tilt), -Math.sin(x.tilt));
        x.up.set(0, -Math.sin(x.tilt), Math.cos(x.tilt));
      }
      if (x.kind != 'flat') x.rt.set(-x.fw.y, x.fw.x, 0);
      v4.copy(x.C).applyMatrix4(cam.matrixWorldInverse);
      const z = -v4.z;
      v4.applyMatrix4(cam.projectionMatrix);
      x.scr = { x: (v4.x * 0.5 + 0.5) * W, y: (0.5 - v4.y * 0.5) * H, z, u: (proj * un.uSc.value) / Math.max(z, 0.1) };
      const near = Math.abs(x.scr.x - W / 2) < W * 1.1;
      if (near && z > 0 && z < 16 && !x.mat) want.push(x);
      const ins = hv == x.i || dive == x.i;
      x.hov = lerp(x.hov, ins ? 1 : 0, 1 - Math.exp(-dt * 5));
      if (ins) x.vs += (ptr.vx / x.scr.u) * 0.1;
      x.vs = clamp(x.vs, -3, 3);
      x.vs += (-46 * x.s2 - 3.1 * x.vs) * dt;
      x.s2 = clamp(x.s2 + x.vs * dt, -0.34, 0.34);
      x.E = Math.max(x.E * Math.exp(-dt * 1.7), clamp((Math.abs(x.vs) - 0.35) * 0.8, 0, 1));
      un.uS.value.set(x.s2, 0);
      un.uE.value = x.E;
      un.uHov.value = x.hov;
      un.uT.value = t + x.k;
      const fx = x.flip ? -1 : 1;
      if (ins && ptr.x >= 0 && dive < 0) un.uM.value.set((ptr.x - x.scr.x) / x.scr.u, (-(ptr.y - x.scr.y) / x.scr.u) * fx);
      else if (dive != x.i) un.uM.value.set(9, 9);
      x.int = 0.8 + 0.12 * Math.sin(t * 0.9 + x.i * 1.7) + 0.5 * x.hov + (x.i == c ? 0.35 : 0) + x.E * 0.5;
      if (x.sc == 'arbre') x.int *= 0.85 + 0.3 * Math.sin(t * 11) * Math.sin(t * 7.3);
      if (x.mesh?.[0].visible && x.tex.every((n) => img[n]?.ok)) x.on = Math.min(1, x.on + dt * 0.8);
      un.uGain.value = lerp(x.gain, 1.2, dive == x.i ? E : 0);
      un.uOn.value = ss(x.on);
      un.uW.value = dive == x.i ? lerp(x.sW, (W / H) * 1.2, E) : x.sW;
    }
    for (const a of arcs) {
      a.t += dt;
      if ((a.next -= dt) < 0) {
        a.next = 3.5 + R() * 5;
        a.t = 0;
        a.len = 0.45 + R() * 0.5;
        a.un.uSeed.value = R() * 9;
        const b = (R() < 0.5 ? -1 : 1) * (0.8 + R() * 0.9);
        a.un.uQ.value.set(a.a[0] + b, a.a[1] - 0.5 + R() * 0.8, a.a[2] - 0.5 + R() * 1.6);
      }
      const k = a.t < a.len ? ss(a.t * 12) * ss((a.len - a.t) * 6) : 0;
      a.k = k;
      a.un.uK.value = k * (0.6 + 0.4 * Math.sin(t * 61) * Math.sin(t * 43));
      a.q.visible = k > 0;
    }
    // coloured light of the vessels, spread along the lab
    for (let k = 0; k < 64; k++) {
      const wx = -5 + ((k + 0.5) / 64) * 38;
      for (let q = 0; q < 3; q++) {
        let r = 0,
          g = 0,
          b = 0,
          w = 0;
        for (let i = 0; i < N; i++) {
          const x = X[i];
          if (x.g != q) continue;
          const dx = x.c[0] - wx,
            a = 1 / (dx * dx + 0.35) ** 2;
          w += a;
          r += a * x.col[0] * x.int;
          g += a * x.col[1] * x.int;
          b += a * x.col[2] * x.int;
        }
        for (const a of arcs)
          if (a.k) {
            const e = a.k * 1.5 * w * Math.exp(-((a.a[0] - wx) ** 2) * 0.35);
            r += e * 0.5;
            g += e * 0.62;
            b += e;
          }
        const o = (q * 64 + k) * 4,
          s = 0.2 / w;
        glow[o] = T.DataUtils.toHalfFloat(r * s);
        glow[o + 1] = T.DataUtils.toHalfFloat(g * s);
        glow[o + 2] = T.DataUtils.toHalfFloat(b * s);
        glow[o + 3] = 15360;
      }
    }
    gT.needsUpdate = true;
    [...X]
      .sort((a, b) => a.C.distanceToSquared(cam.position) - b.C.distanceToSquared(cam.position))
      .slice(0, 6)
      .forEach((x, i) => {
        gG[i].set(x.C.x, x.C.y, x.C.z, x.R * x.R * 0.55);
        gC[i].set(...x.col).multiplyScalar(x.int * x.R * 2);
      });
    uEnv.value = env[cam.position.x < 10.2 ? 0 : cam.position.x < 19 ? 1 : 2];
    for (const r of rings) {
      const d = r.userData;
      q4.setFromAxisAngle(d.ax, t * d.sp * (1 + 2 * by('galerie-3d').hov));
      r.material.uniforms.uOwn.value.compose(d.c, q4, v4.set(1, 1, 1));
    }
    if (t - lastRip > 0.45) {
      lastRip = t + R() * 0.9;
      if (R() < 0.55) {
        const a = by('hero-video').c;
        ripple(a[0] + (R() - 0.5) * 0.5, a[1] - 0.45, 0.7);
      } else ripple(cam.position.x + (R() - 0.5) * 7, -1.6 + R() * 3.6, 0.35 + R() * 0.4);
    }
    if (!ptr.down && ptr.x >= 0 && Math.hypot(ptr.vx, ptr.vy) > 14 && t - stirT > 0.16) {
      stirT = t;
      stir(ptr.x, ptr.y, 0.4);
    }
    ptr.vx *= 0.5;
    ptr.vy *= 0.5;
    if (full && dive >= 0) {
      const x = X[dive],
        un = x.un,
        q = x.scr,
        cx = lerp(q.x, W / 2, E),
        cy = lerp(q.y, H / 2, E),
        u0 = lerp(q.u, Math.max(H / 2.36, tall ? H / 2.36 : 0), ss((E - 0.25) / 0.75)),
        rm = lerp(q.u * Math.max(x.R / un.uSc.value, 0.8) * 0.97, Math.hypot(W, H) * 0.78, ss((dv - 0.42) / 0.58));
      un.uFa.value = ss((dv - 0.2) / 0.22);
      un.uMap.value.set(cx * scale, (H - cy) * scale, 1 / (u0 * scale), 1 / (u0 * scale));
      un.uMask.value = Math.max(1, rm * scale);
      un.uFull.value = ss((dv - 0.8) / 0.2);
      full.visible = dv > 0.2;
      if (ptr.x >= 0) un.uM.value.set((ptr.x - cx) / u0, -(ptr.y - cy) / u0);
      else un.uM.value.set(9, 9);
    }
    // mirror, picture, air, bloom
    const t1 = n_++;
    if (dv < 0.97 && (!half || t1 % 2 == 0)) {
      root.scale.z = -1;
      root.updateMatrixWorld(true);
      U.uClip.value = 0;
      U.uCam.value.z *= -1;
      water.visible = false;
      if (full) full.visible = false;
      root.children.forEach((m) => {
        if (m.userData.lite) m.visible = false;
      });
      gl.setRenderTarget(mir);
      gl.setClearColor(0x05080b, 1);
      gl.clear();
      gl.render(scene, cam);
      root.scale.z = 1;
      root.updateMatrixWorld(true);
      U.uClip.value = -9;
      U.uCam.value.z *= -1;
      water.visible = true;
      if (full) full.visible = dv > 0.2;
      root.children.forEach((m) => {
        if (m.userData.lite) m.visible = true;
      });
    }
    root.visible = dv < 0.995;
    water.visible = root.visible;
    gl.setRenderTarget(main);
    gl.setClearColor(0x05080b, 1);
    gl.clear();
    gl.render(scene, cam);
    root.visible = true;
    pAir.un.uInv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    pAir.un.uAmt.value = 1 - ss((dv - 0.4) / 0.5);
    pass(pAir, airT);
    pDn.un.uX.value = airT.texture;
    pDn.un.uPxl.value.set(1 / airT.width, 1 / airT.height);
    pass(pDn, airB);
    let s = main.texture,
      a = pw,
      b = ph;
    dn.forEach((d) => {
      pDn.un.uX.value = s;
      pDn.un.uPxl.value.set(1 / a, 1 / b);
      pass(pDn, d);
      s = d.texture;
      a = d.width;
      b = d.height;
    });
    for (let i = 4; i >= 0; i--) {
      const src = i == 4 ? dn[5] : upT[i + 1];
      pUp.un.uX.value = src.texture;
      pUp.un.uY.value = dn[i].texture;
      pUp.un.uPxl.value.set(1 / src.width, 1 / src.height);
      pUp.un.uK.value = i == 1 ? 0.35 : 0.62;
      pass(pUp, upT[i]);
    }
    fade = Math.min(1, fade + dt * 0.5);
    const fo = c >= 0 ? X[Math.max(0, c)].C.distanceTo(cam.position) : 6.4;
    pEnd.un.uFoc.value = lerp(pEnd.un.uFoc.value, fo, 1 - Math.exp(-dt * 3));
    pEnd.un.uDof.value = (small ? 0.8 : 1) * (1 - ss((dv - 0.3) / 0.4));
    pEnd.un.uFade.value = ss(fade);
    pass(pEnd, null);
    gl.info.reset();
  };
  let stirT = 0,
    n_ = 0,
    half = small;
  const want = [];
  const warm = async () => {
    while (want.length && !stopped) {
      const x = want.shift();
      if (x.mat) continue;
      x.make();
      try {
        await gl.compileAsync(scene, cam);
      } catch (e) {}
      if (stopped) return;
      x.mesh.forEach((m) => (m.visible = true));
    }
  };
  size();
  on(window, 'resize', size);
  let last = 0,
    slow = 0,
    cnt = 0,
    acc = 0,
    busy = false;
  const watch = pace();
  const loop = (n) => {
    if (stopped) return;
    const dt = clamp((n - last) / 1000 || 0.016, 0.001, 0.05);
    const raw = n - last;
    last = n;
    if (!document.hidden && !document.documentElement.classList.contains('menu-open')) {
      frame(dt);
      if (want.length && !busy) {
        busy = true;
        warm().finally(() => (busy = false));
      }
      const verdict = watch(raw);
      if (verdict == 'slow') onSlow?.();
      if (stopped) return;
      if (verdict && scale > 0.6) {
        half = true;
        scale = 0.6;
        size();
      }
      if (fade >= 1 && raw < 200) {
        acc += raw;
        if (++cnt == 45) {
          const m = acc / cnt;
          acc = cnt = 0;
          if (m > 21) half = true;
          if (m > 21 && scale > 0.6) {
            scale = Math.max(0.6, scale * (m > 32 ? 0.78 : 0.88));
            size();
          }
        }
      }
    }
    if (!(import.meta.env.DEV && self.__stop)) raf = requestAnimationFrame(loop);
  };
  await Promise.race([document.fonts?.load('800 158px Inter'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  await Promise.all(texs.map((p, i) => p.then(() => say(0.45 + (0.5 * (i + 1)) / texs.length))));
  signal.throwIfAborted();
  {
    const i = X.findIndex((x) => x.slug == from);
    if (i >= 0) pos = aim = i + 1;
  }
  relabel();
  say(1);
  $('.load').classList.add('off');
  box.classList.add('ready');
  // test aid, not in the published site: counts the pixels that hold no valid number, at each step of the picture
  if (import.meta.env.DEV) {
    const bad = () => {
      const o = {};
      for (const [k, t] of Object.entries({ mir, main, airT, dn0: dn[0], up0: upT[0] })) {
        const a = new Uint16Array(t.width * t.height * 4);
        gl.readRenderTargetPixels(t, 0, 0, t.width, t.height, a);
        let n = 0,
          hi = 0,
          neg = 0;
        for (let i = 0; i < a.length; i += 4) {
          let b = 0,
            h = 0,
            g = 0;
          for (let c = 0; c < 3; c++) {
            const v = a[i + c];
            if ((v & 0x7c00) == 0x7c00) b = 1;
            else if (v & 0x8000 && v & 0x7fff) g = 1;
            else if (v > 0x5640) h = 1;
          }
          n += b;
          hi += h;
          neg += g;
        }
        o[k] = [n, hi, neg, a.length / 4];
      }
      return o;
    };
    self.__lab = {
      frame,
      bad,
      X,
      view: (p, g, f) => {
        size();
        mkStops();
        stops[0] = { p: new T.Vector3(...p), g: new T.Vector3(...g) };
        if (f) {
          cam.fov = f;
          cam.updateProjectionMatrix();
        }
      },
      intro: (v) => {
        intro = v;
      },
      arc: (v) => {
        for (const a of arcs) {
          a.next = 0;
          a.fix = 1;
        }
      },
      to: (v) => {
        aim = v;
      },
      go: (v) => {
        fade = 1;
        pos = aim = v;
        par[0] = par[1] = 0;
      },
      open,
      shut,
      ptr,
      want,
      warm: () => {
        for (const x of want.splice(0)) {
          x.make();
          x.mesh.forEach((m) => (m.visible = true));
        }
      },
      count: () => {
        const r = gl.info.reset;
        gl.info.reset = () => {};
        r.call(gl.info);
        frame(0.001);
        const o = { calls: gl.info.render.calls, tris: gl.info.render.triangles, geo: gl.info.memory.geometries, tex: gl.info.memory.textures };
        gl.info.reset = r;
        return o;
      },
      gl,
      scene,
      U,
      get dive() {
        return dv;
      },
      P: pEnd.un,
    };
  }
  raf = requestAnimationFrame(loop);
  return {
    relabel,
    goTo: (slug) => {
      const i = X.findIndex((x) => x.slug === slug);
      if (i >= 0 && i !== cur()) {
        if (dive >= 0) shut();
        aim = i + 1;
        snap = 0;
      }
    },
  };
}
