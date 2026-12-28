import { pace } from '../pace.js';
import * as E from './engine.js';
import { F, FONT, PX, cvs, dist, fill, mask } from './shapes.js';

const { sin, cos, sqrt, abs, min, max, hypot, exp, round, PI } = Math;
const { shV, shF, grV, grF, FS, skF, bgF, dnF, blF, ryF, duV, duF, cpF } = E;
const lp = (a, b, k) => a + (b - a) * k,
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };

/** Starts the scene in `root`. Everything stops and the memory is freed when `signal` is aborted. See LabWorlds.astro. */
export async function start({ root, tr, images, from, signal, onMove, onSlow }) {
  const $ = (q) => root.querySelector(q),
    cv = $('.cv'),
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = E.SCENES.map((s) => ({ ...s })),
    N = S.length;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  let raf = 0,
    stopped = false;
  let crew = [];
  signal.addEventListener('abort', () => {
    stopped = true;
    cancelAnimationFrame(raf);
    crew.forEach((w) => w.terminate());
    crew = [];
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  const on = (target, type, fn, o) => target.addEventListener(type, fn, { signal, ...o });

  // ───────── interface ─────────
  const ti = $('.ti'),
    de = $('.de'),
    side = $('.side'),
    panel = $('.panel');
  let shown = -1;
  S.forEach((s, i) => {
    if (!i) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.onclick = () => goTo(i);
    side.append(b);
    s.b = b;
    const l = document.createElement('li'),
      a = document.createElement('button');
    a.type = 'button';
    a.append(document.createElement('span'), document.createElement('small'));
    a.onclick = () => {
      panel.close();
      goTo(i);
    };
    l.append(a);
    $('.all').append(l);
    s.l = a;
  });
  const write = () => {
    const s = S[max(0, shown)],
      x = tr(s.slug);
    ti.textContent = x.title;
    de.textContent = x.text;
  };
  const relabel = () => {
    for (const s of S)
      if (s.b) {
        const x = tr(s.slug);
        s.b.textContent = x.title;
        s.l.children[0].textContent = x.title;
        s.l.children[1].textContent = x.text;
        s.b.setAttribute('aria-label', x.title);
      }
    write();
    if (dive) $('.dt').textContent = tr(S[inside].slug).title;
  };
  const say = (i) => {
    if (i == shown) return;
    shown = i;
    const box = $('.info'),
      before = ti.textContent;
    box.classList.remove('in');
    void box.offsetWidth;
    write();
    $('.enter').hidden = !i;
    if (ti.textContent !== before) box.classList.add('in'); // the page already shows the first text
    S.forEach((q, j) => q.b && q.b.setAttribute('aria-current', j == i));
    $('.count').textContent = i ? `${i} / ${N - 1}` : '';
    onMove(S[i].slug);
  };
  $('.open').onclick = () => panel.showModal();
  $('.close').onclick = () => panel.close();
  panel.onclick = (e) => {
    if (e.target == panel) panel.close();
  };
  let api = {},
    inside = 0;
  const goTo = (i) => api.go && api.go(i);

  const HF = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  const mk = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
    const u = {},
      ty = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const q = gl.getActiveUniform(p, i),
        m = q.name.replace('[0]', '');
      u[m] = gl.getUniformLocation(p, q.name);
      ty[m] = q.type;
    }
    return { p, u, ty };
  };
  const use = (P, o) => {
    gl.useProgram(P.p);
    let t = 0;
    for (const k in P.u) {
      const v = o[k],
        l = P.u[k];
      if (v === undefined) continue;
      switch (P.ty[k]) {
        case gl.FLOAT:
          gl.uniform1f(l, v);
          break;
        case gl.INT:
          gl.uniform1i(l, v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(l, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(l, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(l, v);
          break;
        case gl.FLOAT_MAT3:
          gl.uniformMatrix3fv(l, false, v);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(l, false, v);
          break;
        default:
          gl.activeTexture(gl.TEXTURE0 + t);
          gl.bindTexture(P.ty[k] == gl.SAMPLER_2D_ARRAY || P.ty[k] == 0x8dc1 ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v);
          gl.uniform1i(l, t++);
      }
    }
  };
  const P = {
    sh: mk(shV, shF),
    gr: mk(grV, grF),
    sk: mk(FS, skF),
    bg: mk(FS, bgF),
    dn: mk(FS, dnF),
    bl: mk(FS, blF),
    cp: mk(FS, cpF),
    ry: mk(FS, ryF),
    du: mk(duV, duF),
  };
  const quad = gl.createVertexArray(),
    none = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, i, f, t, m = gl.LINEAR) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texStorage2D(gl.TEXTURE_2D, 1, i, w, h);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, m],
      [gl.TEXTURE_MAG_FILTER, m],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return x;
  };
  const rt = (w, h, dep) => {
    w = max(2, w | 0);
    h = max(2, h | 0);
    const f = gl.createFramebuffer(),
      t = tex(w, h, HF ? gl.RGBA16F : gl.RGBA8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let d;
    if (dep) {
      d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    }
    return { f, t, w, h, d };
  };
  const free = (r) => {
    if (r) {
      gl.deleteFramebuffer(r.f);
      gl.deleteTexture(r.t);
      r.d && gl.deleteRenderbuffer(r.d);
    }
  };
  const SM = 1024,
    sf = gl.createFramebuffer(),
    st = tex(SM, SM, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sf);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, st, 0);
  gl.drawBuffers([gl.NONE]);

  // grains
  const small = min(innerWidth, innerHeight) < 700,
    W = small ? 400 : 600,
    NP = W * W;
  let use1 = 1; // share of the grains drawn, lowered when the device struggles
  const arr = (i, l) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, i, W, W, l);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
    return t;
  };
  const tP = arr(gl.RGBA16F, N),
    tC = arr(gl.RGBA8, N * 3);
  await Promise.all(
    ['atlas', 'p50', 'sceau'].map(async (k) => {
      const i = new Image();
      i.src = images + k + '.webp';
      await i.decode();
      const w = i.width,
        h = i.height;
      PX[k] = cvs(w, h, (x) => x.drawImage(i, 0, 0));
      if (k == 'p50') PX.flou = cvs(48, 32, (x) => x.drawImage(i, 0, 0, 48, 32));
    }),
  );
  try {
    await Promise.race([
      Promise.all([document.fonts.load('900 300px Inter', 'LAB'), document.fonts.load('800 100px Inter', 'PER')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) {}
  {
    const im = cvs(760, 300, (x) => {
      x.font = '900 330px ' + FONT;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('LAB', 380, 162, 740);
    });
    PX.lab = { ...mask(im), D: dist(im) };
    PX.devise = mask(
      cvs(2200, 170, (x) => {
        x.font = '800 176px ' + FONT;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('PER ASPERA AD ASTRA ✦', 1100, 93, 2140);
      }),
    );
  }
  const QH = W >> 2,
    QN = QH * W;
  const store = (i, d, k = 0) => {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tP);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, k * QH, i, W, QH, 1, gl.RGBA, gl.FLOAT, d[0]);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tC);
    for (let n = 0; n < 3; n++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, k * QH, i * 3 + n, W, QH, 1, gl.RGBA, gl.UNSIGNED_BYTE, d[n + 1]);
    S[i].ok = k + 1;
  };
  const all = (i) => {
    const f = F[S[i].f]();
    for (let k = 0; k < 4; k++) store(i, fill(f, QN), k);
  };
  const next = (w) => {
    if (w.busy) return;
    const c = S.map((s, i) => i)
      .filter((i) => !S[i].ok && !S[i].run)
      .sort((x, y) => abs(x - b) - (x > b ? 0.5 : 0) - (abs(y - b) - (y > b ? 0.5 : 0)))[0];
    if (c == null) return;
    S[c].run = 1;
    w.busy = 1;
    w.postMessage({ i: c, f: S[c].f, n: QN });
  };
  const hire = () => {
    try {
      for (let k = 0; k < ((navigator.hardwareConcurrency || 2) > 5 ? 2 : 1); k++) {
        const w = new Worker(new URL('./shapes.worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => {
          if (stopped) return;
          const d = e.data;
          store(d.i, d.r, d.k);
          if (d.k > 2) {
            w.busy = 0;
            next(w);
          }
        };
        w.onerror = () => {
          crew = crew.filter((x) => x != w);
          S.forEach((s) => {
            if (!s.ok) s.run = 0;
          });
        };
        w.postMessage({ PX });
        crew.push(w);
      }
    } catch (e) {
      crew = [];
    }
  };

  // sizes
  let w,
    h,
    dpr,
    cap = small ? 1.7 : 1.5,
    T = {},
    wide;
  const size = () => {
    w = innerWidth;
    h = innerHeight;
    wide = w / h > 1;
    dpr = min(devicePixelRatio || 1, cap);
    const X = (cv.width = max(2, round(w * dpr))),
      Y = (cv.height = max(2, round(h * dpr)));
    for (const k in T) free(T[k]);
    const k = small ? 0.4 : 0.5;
    T = {
      m: rt(X, Y, 1),
      r: rt(X * 0.5, Y * 0.5, 1),
      y: rt(X / 4, Y / 4),
      s: rt(X * k * 0.8, Y * k * 0.8),
      b1: rt(X / 4, Y / 4),
      b2: rt(X / 4, Y / 4),
      c1: rt(X / 12, Y / 12),
      c2: rt(X / 12, Y / 12),
    };
    skyN = 0;
  };
  let skyN = 0;
  size();
  on(window, 'resize', size);

  // state: a -> b, progress m
  // m moves at a smoothed speed vm; dir -1 = back to a; tg = position wanted by the finger
  let a = -1,
    b = 0,
    m = 0,
    auto = 1,
    vm = 0,
    dir = 1,
    tg = null,
    queue = null,
    t = 0,
    yaw = 0,
    pit = 0,
    vy = 0,
    heat = 0,
    push = 0,
    dive = 0,
    diveT = 0,
    last = 0,
    frameN = 0;
  const mo = [0, 0.1, 0.6],
    pt = { x: 0, y: 0, on: 0, down: 0, seen: -9 },
    ri = new Float32Array(20).fill(-99);
  let riN = 0;
  const ripple = (X, Z, k) => {
    ri.set([X, Z, t, k], riN * 4);
    riN = (riN + 1) % 5;
  };
  const step = (d) => {
    const c = auto && dir > 0 ? b : a;
    const base = queue ?? (c < 0 ? b : c);
    const n = base + d;
    if (n < 0 || n >= N) return;
    api.go(n);
  };
  api.go = (i) => {
    if (dive) leave();
    tg = null;
    if (m > 0 || a < 0) {
      auto = 1;
      if (i == b) {
        dir = 1;
        queue = null;
      } else if (i == a) {
        dir = -1;
        queue = null;
      } else queue = i;
      return;
    }
    if (i == a) return;
    b = i;
    dir = 1;
    auto = 1;
    ripple(0, uC[2], 1.2);
  };
  const enter = () => {
    const i = m > 0.5 || (auto && dir > 0) ? b : a;
    if (i < 1 || dive) return;
    diveT = 1;
    dive = 0.0001;
    root.classList.add('dive');
    inside = i;
    const x = tr(S[i].slug);
    $('.dt').textContent = x.title;
    $('.dl').href = x.href;
  };
  const leave = () => {
    diveT = 0;
    root.classList.remove('dive');
  };
  $('.enter').onclick = enter;
  $('.back').onclick = () => {
    leave();
    cv.focus();
  };
  $('.prev').onclick = () => step(-1);
  $('.next').onclick = () => step(1);

  // gestures: sideways = transform, up and down or press = stroke the matter
  let g0 = null;
  const setP = (e) => {
    pt.x = (e.clientX / w) * 2 - 1;
    pt.y = 1 - (e.clientY / h) * 2;
    pt.seen = t;
    pt.on = 1;
  };
  const now = () => performance.now();
  cv.onpointerdown = (e) => {
    setP(e);
    g0 = { x: e.clientX, y: e.clientY, t: e.timeStamp, mode: 0, l: e.clientX, lt: e.timeStamp, v: 0, touch: e.pointerType == 'touch' };
    pt.down = 1;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
  };
  cv.onpointermove = (e) => {
    const ox = pt.x,
      oy = pt.y;
    setP(e);
    const g = g0;
    if (g && !g.mode && hypot(e.clientX - g.x, e.clientY - g.y) > 10) {
      g.mode = abs(e.clientX - g.x) > abs(e.clientY - g.y) * 1.2 && (!g.touch || e.timeStamp - g.t < 450) && !dive ? 1 : 2;
      if (g.mode == 1) {
        g.m0 = m;
        g.sg = m > 0 ? (b > a ? 1 : -1) : 0;
        g.was = dir;
        g.lock = a < 0;
      }
    }
    if (!g || g.mode != 1) {
      heat = min(1, heat + hypot(((pt.x - ox) * w) / h, pt.y - oy) * 0.35 * (pt.down ? 1 : 0.5));
      if (g) {
        g.l = e.clientX;
        g.lt = e.timeStamp;
      }
      return;
    }
    // finger speed in px/ms, then wanted position: the cloud joins it at its own pace, it never jumps
    const dt = max(1, e.timeStamp - g.lt);
    g.v = lp(g.v, (g.l - e.clientX) / dt, 0.6);
    g.l = e.clientX;
    g.lt = e.timeStamp;
    g.d = (g.x - e.clientX) / min(w * 0.8, 760);
    if (g.lock) return;
    auto = 0;
    tg = g.sg ? cl(g.m0 + g.d * g.sg) : cl(g.d, -1, 1);
  };
  const up = (e) => {
    if (!g0) return;
    const g = g0;
    g0 = null;
    pt.down = 0;
    if (g.touch) {
      pt.on = 0;
      pt.seen = t;
    }
    if (e.timeStamp - g.lt > 90) g.v = 0;
    if (g.mode == 1) {
      const d = g.d || 0,
        f = abs(g.v) > 0.35 ? Math.sign(g.v) : 0,
        go = f ? (f == Math.sign(d) ? f : 0) : abs(d) > 0.3 ? Math.sign(d) : 0;
      tg = null;
      if (g.lock) {
        if (go > 0) step(1);
        return;
      }
      if (g.sg) {
        // a transformation was already on its way
        auto = 1;
        dir = g.was;
        if (go == g.sg) {
          const n = (queue ?? b) + go;
          dir = 1;
          if (g.was > 0 && n >= 0 && n < N && abs(n - b) < 4) queue = n;
        } else if (go) {
          dir = -1;
          queue = null;
        } else dir = m > 0.5 ? 1 : -1;
        return;
      }
      const n = a + go;
      if (go && n >= 0 && n < N) {
        if (m > 0 && b != n) {
          dir = -1;
          queue = n;
          auto = 1;
        } else {
          if (b != n) vm = 0;
          b = n;
          dir = 1;
          auto = 1;
        }
      } else if (m > 0) {
        dir = -1;
        auto = 1;
      }
      return;
    }
    if (!g.mode && e.type == 'pointerup') {
      if (dive) leave();
      else {
        const q = [wx(pt.x), wy(pt.y)];
        hypot(q[0], q[1] * 0.9) < 1.3 ? enter() : ripple(q[0], 6, 1.4);
      }
    }
  };
  cv.onpointerup = cv.onpointercancel = up;
  cv.onpointerleave = () => {
    if (!pt.down) pt.on = 0;
  };
  let wa = 0,
    wt = 0;
  on(
    cv,
    'wheel',
    (e) => {
      e.preventDefault();
      const n = performance.now(),
        d = (abs(e.deltaY) > abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 30 : 1);
      if (dive) {
        if (abs(d) > 20 && dive > 0.8) leave();
        return;
      }
      if (n - wt > 220) wa = 0;
      wt = n;
      if (n < wl) return;
      wa += d;
      if (abs(wa) > 45) {
        step(wa > 0 ? 1 : -1);
        wa = 0;
        wl = n + 650;
      }
    },
    { passive: false },
  );
  let wl = 0;
  on(window, 'keydown', (e) => {
    if (panel.open || document.documentElement.classList.contains('menu-open')) return;
    if (e.key == 'Escape') return leave();
    const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (k) {
      e.preventDefault();
      step(k);
    } else if (e.key == 'Enter' && e.target == cv) enter();
  });
  const uC = [3.5, -0.5, 7, -0.95],
    wx = (x) => (((x * w) / h) * uC[2]) / uC[0],
    wy = (y) => ((y - uC[1]) * uC[2]) / uC[0] + uC[3];
  const Ld = [-0.5, 0.68, 0.54],
    nrm = (v) => {
      const l = hypot(...v);
      return v.map((x) => x / l);
    },
    cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const Lz = nrm(Ld),
    Lx = nrm(cross([0, 1, 0], Lz)),
    Ly = cross(Lz, Lx),
    uL = [Lx[0], Ly[0], Lz[0], Lx[1], Ly[1], Lz[1], Lx[2], Ly[2], Lz[2]];
  // tiny figure on the water, for scale
  const sky = new Float32Array(16);
  let cloud = 0.5;
  const pass = (p, r, o) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null);
    gl.viewport(0, 0, r ? r.w : cv.width, r ? r.h : cv.height);
    use(p, o);
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const ease = (x) => x * x * (3 - 2 * x);
  const frame = (dt) => {
    t += dt * (calm ? 0.3 : 1);
    frameN++;
    // progress
    if (tg != null && !g0?.sg) {
      const k = Math.sign(tg),
        n = a + k;
      if (m <= 0 && k && abs(tg) > 0.02 && n >= 0 && n < N && b != n) {
        b = n;
        vm = 0;
      }
    }
    const need = S[b].ok,
      on = b != a;
    let want = 0;
    const kick = 1 - ss(0.03, 0.2, dir > 0 || tg != null ? m : 1);
    if (tg != null) {
      const goal = g0?.sg ? tg : Math.sign(tg) == Math.sign(b - a) ? abs(tg) : 0;
      const V = 0.6 + 0.8 * kick;
      want = cl((goal - m) * 9, -0.7, V);
    } else if (auto) want = dir * (calm ? 1.4 : a < 0 ? 0.28 : queue != null ? 0.75 : dir < 0 ? 0.6 : 0.36 + 0.7 * kick);
    vm += (want - vm) * (1 - exp(-dt * (calm ? 30 : 9)));
    if (on && need) {
      m = cl(m + vm * dt);
      if ((m <= 0 && vm < 0) || (m >= 1 && vm > 0)) vm = auto && queue != null ? abs(vm) : 0;
    } else vm = 0;
    if (auto && tg == null && on && (dir > 0 ? m >= 1 : m <= 0)) {
      if (dir > 0) a = b;
      else b = a;
      m = 0;
      auto = 0;
      dir = 1;
      const q = queue;
      queue = null;
      if (q != null && q != a) {
        const v = vm;
        api.go(q);
        vm = v;
      } else vm = 0;
    }
    if (crew.length) crew.forEach(next);
    else if (!need) all(b);
    else if (m == 0) {
      const c = [b + 1, b - 1].find((i) => i >= 0 && i < N && !S[i].ok);
      if (c != null) all(c);
    }
    say(max(0, m > 0.45 || a < 0 ? b : a));
    const E = a < 0 ? m : m;
    // gaze and hand
    const idle = !pt.on || (!pt.down && t - pt.seen > 6) || g0?.mode == 1 || (g0?.touch && !g0.mode && now() - g0.t < 140),
      K = 1 - exp(-dt * (idle ? 1.6 : 9));
    const cur = S[m > 0.5 ? b : max(a, 0)].f;
    const tx = idle ? sin(t * 0.43) * 0.62 : cl(wx(pt.x), -2.4, 2.4),
      ty = idle ? 0.05 + sin(t * 0.31 + 1) * 0.62 : cl(wy(pt.y), -1.6, 1.9);
    mo[0] = lp(mo[0], tx, K);
    mo[1] = lp(mo[1], ty, K);
    const rev = { vitre: 0.4, brush: 0.75, glace: 0.68 }[cur] || 0.62;
    mo[2] = lp(mo[2], idle ? rev * 1.12 : rev, K);
    const soft = { glace: 0.15, foret: 0.15, brush: 0.1, vitre: 0.05, croix: 0, point: 0, carte: 0 }[cur] ?? 0.75;
    push = lp(push, idle ? 0 : soft, 1 - exp(-dt * 5));
    heat *= exp(-dt * 1.6);
    yaw = lp(yaw, (calm ? 0 : sin(t * 0.27) * 0.42) + (idle ? 0 : pt.x * 0.42), 1 - exp(-dt * 2.2));
    pit = lp(pit, idle ? 0 : -pt.y * 0.1, 1 - exp(-dt * 2.2));
    dive += (diveT - dive) * (1 - exp(-dt * (diveT ? 1.9 : 3.2)));
    if (!diveT && dive < 0.004) dive = 0;
    // framing
    const as = w / h,
      pw = sin(PI * m) ** 2;
    uC[0] = min(wide ? 4 : 3, as * 5);
    uC[1] = wide ? -0.56 : -0.1;
    if (!wide) uC[1] = lp(-0.2, -0.06, cl((0.62 - as) / 0.2));
    uC[2] = 7 + 0.7 * pw * (calm ? 0 : 1) - dive * 5.2;
    uC[3] = lp(-0.95, 0, dive);
    const oy = (uC[1] = lp(uC[1], 0, dive));
    const A = S[max(a, 0)].sky,
      B = S[b].sky,
      sm = ease(cl(m * 1.3 - 0.15));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) sky[i * 4 + j] = lp(A[i * 3 + j], B[i * 3 + j], a < 0 ? 1 : sm);
    // the clouds dissolve, move while nobody sees them, then form again: nothing sweeps the lake
    const hid = a < 0 || a == b ? 0 : ss(0.04, 0.4, m) * (1 - ss(0.6, 0.96, m)),
      drift = a < 0 ? 1 : ss(0.42, 0.58, m);
    cloud = lp(lp(A[12], B[12], a < 0 ? 1 : sm), -0.25, hid);
    const xt = (j) => lp(A[j], B[j], a < 0 ? 1 : sm),
      mn = [xt(13) * (wide ? 1 : 0.35), xt(14) * (wide ? 1 : 1.1), xt(15) * (wide ? 1 : 0.8), xt(16)],
      ia = max(a, 0);
    mn[0] = lp(mn[0], 0, dive);
    mn[1] = lp(mn[1], 0.07, dive);
    mn[2] = lp(mn[2], 0.2, dive);
    const uYM = (1 - uC[1]) / uC[0] + 0.01,
      n = (NP * use1) | 0,
      uRad = (small ? 0.0086 : 0.0066) / sqrt(use1),
      okA = a < 0 ? 4 : S[a].ok || 4,
      okB = S[b].ok || 4,
      sz = (i, k) => (i < 0 ? 1 : (S[i].sz = lp(S[i].sz || sqrt(4 / k), sqrt(4 / k), 1 - exp(-dt * 4)))),
      uSA = sz(a, okA),
      uSB = a == b ? uSA : sz(b, okB),
      base = {
        uCam: uC,
        uAs: as,
        uT: t,
        uP: tP,
        uC: tC,
        uW: W,
        uA: a,
        uB: b,
        uNA: okA * QN,
        uNB: okB * QN,
        uSA,
        uSB,
        uM: m,
        uYaw: yaw,
        uPit: pit,
        uHeat: heat,
        uPush: push,
        uDive: dive,
        uCalm: calm ? 1 : 0,
        uMo: mo,
        uL,
        uRad,
        uSh: st,
        uSky: sky,
        uCl: cloud,
        uYM,
        uMn: mn,
        uPk: xt(17),
        uWarp: lp(ia, b, drift) * 1.9,
        uHd: hid,
        uMan: [wide ? 0.235 : 0.105, -0.0285],
      };
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    // shadow
    gl.bindFramebuffer(gl.FRAMEBUFFER, sf);
    gl.viewport(0, 0, SM, SM);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(none);
    use(P.sh, { ...base, uRad: uRad * 1.25 });
    gl.drawArrays(gl.POINTS, 0, (n * 0.6) | 0);
    // reflection
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.r.f);
    gl.viewport(0, 0, T.r.w, T.r.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(P.gr, { ...base, uA1: 1, uH: T.r.h, uFlip: 1, uRad: uRad * 1.45 });
    gl.drawArrays(gl.POINTS, 0, (n * 0.5) | 0);
    gl.disable(gl.DEPTH_TEST);
    if (skyN-- <= 0 || m > 0 || dive) {
      pass(P.sk, T.s, base);
      skyN = 3;
    }
    pass(P.bg, T.m, { ...base, uS: T.s.t, uR: T.r.t, uRi: ri });
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(none);
    use(P.gr, { ...base, uA1: 0, uH: T.m.h, uFlip: 0 });
    gl.drawArrays(gl.POINTS, 0, n);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    use(P.du, { ...base, uH: T.m.h });
    gl.drawArrays(gl.POINTS, 0, wide ? 70 : 40);
    gl.disable(gl.BLEND);
    // glow and rays
    pass(P.dn, T.b1, { uS: T.m.t, uD: [1 / T.m.w, 1 / T.m.h], uTh: 1.05 });
    pass(P.ry, T.y, { uS: T.b1.t, uT: t, uSun: [((mn[0] * uC[0]) / as) * 0.5 + 0.5, (mn[1] * uC[0] + uC[1]) * 0.5 + 0.5] });
    pass(P.bl, T.b2, { uS: T.b1.t, uD: [1 / T.b1.w, 0] });
    pass(P.bl, T.b1, { uS: T.b2.t, uD: [0, 1 / T.b1.h] });
    pass(P.dn, T.c1, { uS: T.b1.t, uD: [1 / T.b1.w, 1 / T.b1.h], uTh: -1 });
    pass(P.bl, T.c2, { uS: T.c1.t, uD: [1.4 / T.c1.w, 0] });
    pass(P.bl, T.c1, { uS: T.c2.t, uD: [0, 1.4 / T.c1.h] });
    pass(P.cp, null, {
      uS: T.m.t,
      uB1: T.b1.t,
      uB2: T.c1.t,
      uT: t,
      uAs: as,
      uRy: T.y.t,
      uRk: lp(0.15, 0.4, mn[3]),
      uMc: [sky[8], sky[9], sky[10]],
      uFl: cl(sin(PI * cl(dive * 1.05))) * 0.07,
      uFc: [sky[8], sky[9], sky[10]],
    });
    cv.classList.toggle('hot', !idle && hypot(mo[0], mo[1] * 0.9) < 1.3 && shown > 0);
  };
  // starts on the experiment of the address, if any
  const f0 = S.findIndex((s) => s.slug && s.slug == from);
  if (f0 > 0) b = f0;
  relabel();
  hire();
  crew.forEach(next);
  for (let k = 0; !S[b].ok && k < 900; k++) {
    $('.load').style.setProperty('--p', 1 - exp(-k / 40));
    if (!crew.length) all(b);
    await new Promise((r) => setTimeout(r, 16));
    signal.throwIfAborted();
  }
  root.classList.add('ready');
  let ac = 0,
    an = 0,
    slow = 0; // frames in a row that took too long: a device without a graphics card, not a short pause
  const watch = pace();
  const loop = (n) => {
    if (stopped) return;
    const d = (n - last) / 1000 || 0.016;
    last = n;
    if (!document.hidden && !panel.open && !document.documentElement.classList.contains('menu-open')) {
      if (watch(d * 1000) == 'slow') onSlow?.();
      if (stopped) return;
      slow = d > 0.12 ? slow + 1 : 0;
      // a very slow device keeps the real pace, with fewer images, and drops to the lightest drawing at once
      frame(min(slow > 3 ? 0.25 : 0.05, d));
      if (slow > 3 && S[b].ok > 3 && (use1 > 0.45 || cap > 1)) {
        use1 = 0.4;
        cap = 1;
        size();
        ac = an = 0;
      } else if (d < 0.4) {
        ac += d;
        an++;
      }
      if (ac > 1.5) {
        const f = an / ac;
        if (S[b].ok > 3 && f < 48) {
          if (use1 > 0.45) use1 *= 0.8;
          else if (cap > 1) {
            cap = max(1, cap - 0.25);
            size();
          }
        }
        ac = an = 0;
      }
    }
    if (!(import.meta.env.DEV && window.__stop)) raf = requestAnimationFrame(loop);
  };
  // test aid, not in the published site
  if (import.meta.env.DEV)
    window.__p = {
      frame,
      S,
      set: (A, B, M) => {
        a = A;
        b = B;
        m = M;
        auto = 0;
        tg = null;
        vm = 0;
        dir = 1;
      },
      pt,
      mo,
      wx,
      wy,
      size,
      get dive() {
        return dive;
      },
      setDive: (v) => {
        dive = v;
        diveT = v ? 1 : 0;
      },
      st: () => ({ a, b, m, auto, queue, dive, dir, vm }),
    };
  raf = requestAnimationFrame(loop);
  return {
    relabel,
    goTo: (slug) => {
      const i = S.findIndex((s) => s.slug === slug);
      if (i > 0 && i !== shown) goTo(i);
    },
  };
}
