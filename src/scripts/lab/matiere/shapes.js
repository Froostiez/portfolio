// ───────── shapes: each function puts ONE grain in O ─────────
// O: 0-2 position, 3 k (free parameter), 4-6 normal, 7 id (0..255), 8-10 colour, 11 own light (0..1), 12-14 second colour, 15 size
export const O = new Float32Array(16);
const R = Math.random,
  TAU = 6.283185,
  { sin, cos, sqrt, abs, min, max, pow, hypot, floor, exp, PI } = Math;
export const hx = (s) => [1, 3, 5].map((i) => parseInt(s.substr(i, 2), 16) / 255),
  lp = (a, b, k) => a + (b - a) * k,
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
const mx = (a, b, k) => [lp(a[0], b[0], k), lp(a[1], b[1], k), lp(a[2], b[2], k)];
const h1 = (n) => {
    const s = sin(n * 127.1) * 43758.5453;
    return s - floor(s);
  },
  h2 = (x, y) => h1(x + y * 57.31);
const ns = (x, y) => {
  const i = floor(x),
    j = floor(y);
  let f = x - i,
    g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return lp(lp(h2(i, j), h2(i + 1, j), f), lp(h2(i, j + 1), h2(i + 1, j + 1), f), g);
};
const fb = (x, y) => 0.5 * ns(x, y) + 0.27 * ns(x * 2.1 + 3, y * 2.1) + 0.15 * ns(x * 4.3, y * 4.3 + 7) + 0.08 * ns(x * 8.7, y * 8.7);
const pos = (x, y, z) => {
    O[0] = x;
    O[1] = y;
    O[2] = z;
  },
  nor = (x, y, z) => {
    const l = hypot(x, y, z) || 1;
    O[4] = x / l;
    O[5] = y / l;
    O[6] = z / l;
  };
const col = (c, e = 0, d = c) => {
    O[8] = c[0];
    O[9] = c[1];
    O[10] = c[2];
    O[11] = e;
    O[12] = d[0];
    O[13] = d[1];
    O[14] = d[2];
  },
  ext = (k, id = 0, s = 1) => {
    O[3] = k;
    O[7] = id;
    O[15] = s;
  };
const tube = (a, b, r0, r1 = r0) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = hypot(...d) || 1,
    u = abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0];
  let e = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const m = hypot(...e);
  e = e.map((v) => v / m);
  const f = [(d[1] * e[2] - d[2] * e[1]) / l, (d[2] * e[0] - d[0] * e[2]) / l, (d[0] * e[1] - d[1] * e[0]) / l],
    k = R(),
    t = R() * TAU,
    c = cos(t),
    s = sin(t),
    r = lp(r0, r1, k),
    n = [0, 1, 2].map((i) => e[i] * c + f[i] * s);
  pos(...[0, 1, 2].map((i) => a[i] + d[i] * k + n[i] * r));
  nor(...n);
  return k;
};
const ball = (x, y, z, r) => {
  const u = R() * 2 - 1,
    t = R() * TAU,
    q = sqrt(1 - u * u);
  pos(x + q * cos(t) * r, y + u * r, z + q * sin(t) * r);
  nor(q * cos(t), u, q * sin(t));
};
const box = (x, y, z, a, b, c) => {
  const A = b * c,
    B = a * c,
    C = a * b,
    q = R() * (A + B + C),
    s = R() < 0.5 ? -1 : 1,
    u = R() * 2 - 1,
    v = R() * 2 - 1;
  if (q < A) {
    pos(x + s * a, y + u * b, z + v * c);
    nor(s, 0, 0);
  } else if (q < A + B) {
    pos(x + u * a, y + s * b, z + v * c);
    nor(0, s, 0);
  } else {
    pos(x + u * a, y + v * b, z + s * c);
    nor(0, 0, s);
  }
};
const rx = (a) => {
    const c = cos(a),
      s = sin(a);
    for (const i of [0, 4]) {
      const y = O[i + 1],
        z = O[i + 2];
      O[i + 1] = c * y - s * z;
      O[i + 2] = s * y + c * z;
    }
  },
  rz = (a) => {
    const c = cos(a),
      s = sin(a);
    for (const i of [0, 4]) {
      const y = O[i],
        z = O[i + 1];
      O[i] = c * y - s * z;
      O[i + 1] = s * y + c * z;
    }
  };
const mv = (x, y, z) => {
  O[0] += x;
  O[1] += y;
  O[2] += z;
};
// relief : tire un point sur une surface y=h(x,z), les pentes raides reçoivent autant de grains que le plat
const relief = (h, X, Z, ok) => {
  let x,
    z,
    a,
    gx,
    gz,
    n = 0;
  const e = 0.012;
  do {
    x = (R() * 2 - 1) * X;
    z = (R() * 2 - 1) * Z;
    if (ok && !ok(x, z)) {
      a = 0;
      continue;
    }
    a = h(x, z);
    gx = (h(x + e, z) - a) / e;
    gz = (h(x, z + e) - a) / e;
    n = sqrt(1 + gx * gx + gz * gz);
  } while (R() * 4.5 > n || (ok && !ok(x, z)));
  pos(x, a, z);
  const j = R() * 0.02 * (n > 2 ? 1 : 0);
  O[1] -= j;
  nor(-gx, 1, -gz);
  return n;
};
export const cvs = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  f(x);
  return x.getImageData(0, 0, w, h);
};
// masque -> pixels pleins + pixels de bord avec leur normale
export const mask = (im, ch = 3, th = 128) => {
  const { width: w, height: h, data: d } = im,
    m = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + ch] > th ? 1 : 0),
    f = [],
    e = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (m(x, y)) {
        f.push(x, y);
        if (!(m(x - 1, y) && m(x + 1, y) && m(x, y - 1) && m(x, y + 1))) {
          let a = 0,
            b = 0;
          for (let j = -4; j < 5; j++)
            for (let i = -4; i < 5; i++)
              if (m(x + i, y + j)) {
                a -= i;
                b += j;
              }
          const l = hypot(a, b) || 1;
          e.push(x, y, a / l, b / l);
        }
      }
  return { f, e, w, h };
};
// distance au bord du masque, en pixels (pour biseauter)
export const dist = (im, ch = 3) => {
  const { width: w, height: h, data: d } = im,
    D = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) D[i] = d[i * 4 + ch] > 128 ? 1e3 : 0;
  const g = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (D[i]) D[i] = min(D[i], g(x - 1, y) + 1, g(x, y - 1) + 1, g(x - 1, y - 1) + 1.41, g(x + 1, y - 1) + 1.41);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (D[i]) D[i] = min(D[i], g(x + 1, y) + 1, g(x, y + 1) + 1, g(x + 1, y + 1) + 1.41, g(x - 1, y + 1) + 1.41);
    }
  return D;
};
// écart entre les deux germes les plus proches : nul sur les fissures
const vor = (x, y) => {
  const i = floor(x),
    j = floor(y);
  let a = 9,
    b = 9;
  for (let v = -1; v < 2; v++)
    for (let u = -1; u < 2; u++) {
      const X = i + u + h2(i + u, j + v) - x,
        Y = j + v + h2(i + u + 31, j + v + 7) - y,
        d = sqrt(X * X + Y * Y);
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
  return b - a;
};
const rid = (x, y) => {
  let a = 0.5,
    s = 0;
  for (let i = 0; i < 4; i++) {
    const n = 1 - abs(ns(x, y) * 2 - 1);
    s += a * n * n;
    x = x * 2.07 + 4.3;
    y = y * 2.07 + 1.7;
    a *= 0.48;
  }
  return s;
};
const FL = [hx('#ff8fc0'), hx('#ffffff'), hx('#b79bff'), hx('#ffc1dc'), hx('#ffe27a')];
export const FONT = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const VIO = hx('#8f6bff'),
  ROS = hx('#ff9cc8'),
  CYA = hx('#7fd4ff'),
  BLA = hx('#f4efff'),
  ORA = hx('#ff7a1f');
// decoded pictures, filled once at loading (main thread) or received by the worker
export const PX = {};
const px = (im, u, v) => {
  const x = (cl(u, 0, 0.999) * im.width) | 0,
    y = (cl(v, 0, 0.999) * im.height) | 0,
    i = (y * im.width + x) * 4;
  return [im.data[i] / 255, im.data[i + 1] / 255, im.data[i + 2] / 255];
};
const tile = (n, u, v) => px(PX.atlas, ((n % 4) + 0.01 + u * 0.98) / 4, (((n >> 2) & 1) + 0.01 + v * 0.98) / 2);

export const F = {
  lab() {
    const m = PX.lab,
      D = m.D,
      w = m.w,
      Z = 0.27,
      s = 2.56 / 760,
      V = 1.42,
      Y0 = 0.1,
      X = (x) => (x - 380) * s,
      Y = (y) => (150 - y) * s * V + Y0,
      cr = (x, y) => ss(0.085, 0.0, vor(x * 2.5 + 3 + 0.5 * fb(x * 4, y * 4), y * 2.5 + 0.5 * fb(y * 4 + 9, x * 4)));
    const zf = (x, y) => {
      const d = D[(y | 0) * w + (x | 0)] || 0,
        a = X(x),
        b = Y(y),
        k = max(0, 1 - d / 15);
      return Z + 0.13 * (fb(a * 2.1 + 4, b * 2.1 + 1) - 0.5) + 0.05 * (rid(a * 3.3, b * 3.3 + 2) - 0.4) - 0.1 * k * k - 0.085 * cr(a, b);
    };
    return () => {
      const q = R();
      let x,
        y,
        c = 0,
        fl = 0;
      if (q < 0.62) {
        const i = (((R() * m.f.length) / 2) | 0) * 2;
        x = m.f[i] + R();
        y = m.f[i + 1] + R();
        const z = zf(x, y),
          e = 1.6,
          gx = (zf(x + e, y) - zf(x - e, y)) / (2 * e * s),
          gy = (zf(x, y + e) - zf(x, y - e)) / (2 * e * s * V);
        pos(X(x), Y(y), z);
        nor(cl(-gx, -2, 2), cl(gy, -2, 2), 1);
        c = cr(X(x), Y(y));
        fl = 1;
      } else if (q < 0.94) {
        const i = (((R() * m.e.length) / 4) | 0) * 4,
          z = (R() * 2 - 1) * (Z - 0.06);
        x = m.e[i] + R();
        y = m.e[i + 1] + R();
        const u = X(x) + Y(y) * 0.8;
        c = cr(u + 3, z * 1.3);
        const b = 0.05 * (fb(u * 3, z * 4) - 0.5) - 0.05 * c;
        pos(X(x) + m.e[i + 2] * b, Y(y) + m.e[i + 3] * b, z);
        nor(m.e[i + 2] + (fb(u * 7, z * 8) - 0.5), m.e[i + 3] + (fb(u * 7 + 5, z * 8) - 0.5), fb(u * 7, z * 8 + 9) - 0.5);
        fl = m.e[i + 3] > 0.4;
      } else {
        const i = (((R() * m.f.length) / 2) | 0) * 2;
        pos(X(m.f[i]), Y(m.f[i + 1]), -Z + 0.04);
        nor(0, 0, -1);
      }
      const n = fb(O[0] * 6 + 3, O[1] * 6),
        gl = pow(c, 1.6),
        hot = mx(hx('#ff4f9c'), hx('#c9a6ff'), ss(-0.7, 1, O[1] + (n - 0.5)));
      if (fl && R() < 0.3) {
        const f = R() < 0.42,
          st = f ? FL[(h2(floor(O[0] * 34), floor(O[1] * 34)) * 5) | 0] : mx(hx('#3f8a45'), hx('#b4e07a'), R());
        const l = f ? 0.055 + 0.03 * R() : 0.06 * R();
        O[4] = O[4] * 0.6;
        O[5] = O[5] * 0.6 + 0.35;
        O[6] *= 0.8;
        col(hx('#2a2438'), 0, st);
        ext(l, 1, f ? 1.15 : 0.8);
        return;
      }
      col(
        gl > 0.12 ? mx(hx('#2a1c3a'), hot, cl(gl * 1.4)) : mx(hx('#1e1a2a'), hx('#6d6284'), n * 0.9 + 0.12 * R()),
        gl > 0.12 ? cl(gl) * 0.8 : 0,
        gl > 0.4 ? hot : mx(hx('#2f6a3a'), hx('#8cc564'), n),
      );
      ext(0);
    };
  },

  glace() {
    const riv = (z) => 0.3 * sin(z * 3.1 + 0.7) + 0.05 * sin(z * 9),
      vx = 0.3,
      vz = -0.46,
      E = (a) => 1.2 + 0.2 * (ns(cos(a) * 2.2 + 4, sin(a) * 2.2 + 4) - 0.5) + 0.05 * (ns(a * 9 + 30, 2) - 0.5),
      ok = (x, z) => hypot(x, z * 1.38) < E(Math.atan2(z * 1.38, x));
    const h = (x, z) => {
      const d = abs(x - riv(z)),
        n = fb(x * 3 + 5, z * 3 + 2),
        c = ss(0.12, 0.24, d + n * 0.1 - 0.04),
        t = c * (0.1 + 0.62 * n + 0.3 * ss(0.3, 0.95, abs(x) - z * 0.3)),
        te = (floor(t * 6) + ss(0.6, 1, (t * 6) % 1)) / 6,
        vd = hypot(x - vx, (z - vz) * 1.15),
        an = Math.atan2(z - vz, x - vx),
        v = max(0, 1.2 - 1.75 * vd + 0.17 * (rid(an * 2.1 + 9, vd * 3) - 0.45) * ss(0.02, 0.3, vd));
      return max(lp(t, te, 0.75) * 0.72, vd < 0.08 ? v - (0.08 - vd) * 2.6 : v) + 0.03 * n * c - 0.02;
    };
    const zf = (() => {
        let z = 0.3;
        while (ok(riv(z), z)) z += 0.005;
        return z - 0.004;
      })(),
      xf = riv(zf),
      yf = h(xf, zf),
      V = (x, z) => hypot(x - vx, (z - vz) * 1.15);
    return () => {
      const q = R();
      if (q < 0.035) {
        pos((R() * 2 - 1) * 1.2, R() * 1.7 - 0.3, (R() * 2 - 1) * 0.8);
        nor(0, 1, 0);
        col(BLA, 0.25, ORA);
        ext(R(), 1, 0.8);
        return;
      }
      if (q < 0.12) {
        const x = R() * 2 - 1,
          k = R(),
          st = ns(x * 9 + 20, 3);
        pos(
          xf + x * (0.12 + 0.05 * k),
          yf - (k < 0.08 ? 0 : pow((k - 0.08) / 0.92, 1.15) * (1.06 + yf)) * (0.8 + 0.2 * st),
          zf - 0.03 + 0.1 * sqrt(k) + 0.03 * st + 0.02 * R(),
        );
        nor(x + (ns(x * 20, k * 3) - 0.5) * 1.6, 0.2, 1);
        col(mx(hx('#58aef0'), hx('#f4fbff'), pow(st, 1.3) + 0.25 * R()), 0.55, mx(hx('#ff3d05'), hx('#ffd75a'), pow(ns(x * 7 + 3, 9), 2) * 1.5));
        ext(k, 2);
        return;
      }
      let x, y, z;
      if (q < 0.66) {
        relief(h, 1.32, 0.95, ok);
        x = O[0];
        y = O[1];
        z = O[2];
      } else {
        const a = R() * TAU,
          v = pow(R(), 0.85),
          r0 = E(a),
          x0 = r0 * cos(a),
          z0 = (r0 * sin(a)) / 1.38,
          yt = h(x0 * 0.985, z0 * 0.985),
          co = (u, w) => pow(ns(u * 13 + 50, w * 1.6), 0.7) * 0.6 + 0.4 * ns(u * 5 + 9, w * 6),
          g = (u, w) => pow(1 - w, 0.58) * (1 + 0.3 * (co(u, w) - 0.6)),
          r = g(a, v);
        y = lp(yt, -0.82 - 0.12 * ns(a * 6 + 20, 1), v);
        x = x0 * r;
        z = z0 * r;
        pos(x, y, z);
        const e = (g(a + 0.03, v) - r) / 0.03 / r,
          f = (g(a, min(0.98, v + 0.03)) - r) / 0.03;
        nor(cos(a) + sin(a) * e * 1.3, f * 0.9, sin(a) - cos(a) * e * 1.3);
      }
      const up = O[5],
        d = abs(x - riv(z)),
        w = q < 0.66 && d < 0.135 && y < 0.07 && V(x, z) > 0.3,
        r = fb(x * 5 + y * 3, z * 5 + y * 6),
        vd = V(x, z),
        ck = ss(0.09, 0, vor(x * 4.5 + y * 2, z * 4.5 - y * 3.5)),
        fl = vd < 0.62 ? pow(1 - abs(ns(Math.atan2(z - vz, x - vx) * 2.6 + 7, vd * 3) * 2 - 1), 7) * ss(0.62, 0.3, vd) : 0;
      let A,
        B,
        e = 0;
      if (w) {
        const k = ss(0.07, 0, vor(x * 6, z * 6));
        A = mx(hx('#4aa7ee'), hx('#ffffff'), k * 0.9 + 0.2 * r);
        B = mx(hx('#ff3c04'), hx('#ffdb5c'), pow(r, 1.5) * 1.7);
        e = 0.7;
      } else {
        A = mx(mx(hx('#26335c'), hx('#7f9ccf'), r), hx('#f6faff'), ss(0.5, 0.78, up + 0.3 * (r - 0.5) + (y > 0.6 ? 0.35 : 0)));
        B = mx(hx('#120d0d'), hx('#4a3029'), r);
        const l = max(ck * (0.35 + r) * ss(0.2, -0.3, y - 0.35), fl * 1.5);
        if (l > 0.2) {
          B = mx(B, mx(hx('#ff4a0c'), hx('#ffc044'), l - 0.3), cl(l * 1.3));
          e = cl(l) * 0.75;
        }
        if (vd < 0.075) {
          B = hx('#ffd060');
          e = 1;
        }
      }
      col(A, e, B);
      ext(w ? 1 : 0, 0);
    };
  },

  petales() {
    const P = (u, v, b) => {
      const L = 1.12 * u,
        w = 0.5 * sin(min(1, u) * 2.62) * (1 - 0.12 * u),
        x = L - (u > 0.86 ? (1 - abs(v)) * 0.95 * (u - 0.86) : 0),
        y = v * w;
      return [x, y, 0.5 * pow(u, 1.7) - 0.33 * v * v * u + 0.05 * sin(v * 9 + b) * u * u + 0.03 * sin(u * 14) * u];
    };
    return () => {
      const q = R();
      if (q < 0.13) {
        const id = 1 + ((R() * 70) | 0),
          u = sqrt(R()),
          v = R() * 2 - 1,
          w = 0.05 * sin(u * 2.7);
        pos(u * 0.13 - 0.065, v * w, 0.05 * u * u - 0.03 * v * v);
        nor(0, 0.2 * v, 1);
        col(mx(hx('#ff8fbf'), BLA, u), 0.08);
        ext(h1(id), id, 0.8);
        return;
      }
      if (q < 0.2) {
        const i = (R() * 34) | 0,
          a = i * 2.399,
          l = 0.13 + 0.2 * h1(i),
          k = R(),
          r = l * k;
        if (R() < 0.4) {
          ball(l * cos(a), l * sin(a), 0.26 + 0.1 * h1(i + 5), 0.017);
          col(hx('#ffc86a'), 0.16);
        } else {
          pos(r * cos(a) + (R() - 0.5) * 0.008, r * sin(a) + (R() - 0.5) * 0.008, 0.04 + k * (0.22 + 0.1 * h1(i + 5)));
          nor(cos(a), sin(a), 0.6);
          col(hx('#ff5f9e'), 0.12);
        }
      } else {
        const i = (R() * 5) | 0,
          u = pow(R(), 0.55),
          v = R() * 2 - 1,
          e = 0.01,
          p = P(u, v, i),
          a = P(u + e, v, i),
          b = P(u, v + e, i),
          A = a.map((t, j) => t - p[j]),
          B = b.map((t, j) => t - p[j]);
        pos(p[0] + 0.03, p[1], p[2] - (i % 2) * 0.03);
        nor(A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]);
        if (O[6] < 0) {
          O[4] *= -1;
          O[5] *= -1;
          O[6] *= -1;
        }
        rz((i * TAU) / 5 + 0.314);
        const ve = pow(abs(sin(v * 13 + u * 2)), 14) * 0.5;
        col(mx(mx(hx('#f0307f'), hx('#ffa6cd'), ss(0.05, 0.42, u)), hx('#fff0f6'), cl(ss(0.4, 1, u) * 0.85 - ve * 0.7)), 0.05);
      }
      ext(O[2]);
      rx(-0.34);
      mv(0, 0.08, -0.1);
    };
  },

  concept() {
    const V = [
      [0.42, -0.42, 0.33, 2.5],
      [0.17, 0.42, 0.17, 1.3],
    ]; // anneaux tourbillons : rayon, hauteur, cœur, force. Calculé tête en bas puis retourné
    const adv = (la, y, t) => {
      let r = (0.015 + la * 0.03 + 0.01 * sin(y * 4 + la)) * (0.35 + 0.65 * ss(1.3, 0.4, y)),
        Y = y,
        tt = t;
      const lob = 1 + 0.045 * sin(t * 8 + la * 0.2) + 0.05 * sin(t * 3 + 1),
        T = 1.45 + 0.1 * la,
        n = 30,
        d = T / n;
      for (let i = 0; i < n; i++) {
        let vr = 0,
          vy = -0.12;
        for (const v of V) {
          const a = r - v[0] * lob,
            b = Y - v[1],
            k = v[3] * exp((-0.75 * (a * a + b * b)) / (v[2] * v[2]));
          vr -= b * k;
          vy += a * k;
        }
        r = max(0.004, r + vr * d);
        Y += vy * d;
        tt += 0.16 * d * sin(Y * 4 + la);
      }
      const g = 1 + 0.045 * sin(tt * 16 + Y * 5) * ss(0.1, 0.6, r) + 0.05 * sin(tt * 3 + Y * 5);
      return [r * g * cos(tt) * 1.12 + 0.05 * sin(Y * 4), -Y - 0.02 + 0.03 * cos(tt * 8) * ss(0.3, 0.8, r), r * g * sin(tt) * 1.12 + 0.05 * cos(Y * 3.3)];
    };
    return () => {
      const q = R();
      if (q < 0.16) {
        const i = (R() * 26) | 0,
          k = R(),
          a = (i * TAU) / 26 + 0.3 * h1(i),
          rr = 0.5 + 0.28 * h1(i + 3),
          L = 0.75 + 0.7 * h1(i + 7),
          t = R() * TAU,
          w = 0.011 * (1 - k * 0.8) * (1 + 0.7 * pow(max(0, sin(k * 40 + i)), 3));
        pos(
          rr * (1 - 0.45 * k) * cos(a + k * 0.7) + 0.05 * k * sin(k * 9 + i) + w * cos(t),
          0.34 - k * L,
          rr * (1 - 0.45 * k) * sin(a + k * 0.7) + 0.05 * k * cos(k * 8 + i) + w * sin(t),
        );
        nor(cos(t), 0.1, sin(t));
        col(mx(hx('#c48bff'), hx('#63d6ff'), k), 0.16 + 0.2 * k);
        ext(0.35 + 0.65 * k, 0, 0.75);
        return;
      }
      const la = floor(pow(R(), 0.75) * 8),
        y = 1.22 - R() * 1.95,
        t = R() * TAU,
        p = adv(la, y, t),
        a = adv(la, y + 0.012, t),
        b = adv(la, y, t + 0.02),
        A = a.map((v, i) => v - p[i]),
        B = b.map((v, i) => v - p[i]);
      pos(...p);
      nor(A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]);
      if (O[6] < 0) {
        O[4] *= -1;
        O[5] *= -1;
        O[6] *= -1;
      }
      const c = la / 7,
        ri = pow(0.5 + 0.5 * sin(t * 16 + y * 4), 3);
      col(mx(mx(hx('#2a12d0'), hx('#b04dff'), ss(0.0, 0.55, c + 0.15 * ri)), hx('#8fe8ff'), ss(0.6, 1, c) * 0.8), 0.04 + 0.1 * c + 0.06 * ri);
      ext(cl((0.3 - p[1]) / 1.6) * 0.8, 0, 0.95);
    };
  },

  raquette() {
    return () => {
      let q = R();
      if (q < 0.13) {
        const a = R() * TAU,
          k = pow(R(), 1.3),
          g = R() < 0.72;
        pos(g ? cos(a) * 0.46 : (R() - 0.5) * 0.02, g ? 0.66 + sin(a) * 0.57 : -0.5 + R() * 0.6, 0);
        nor(0, 0, 1);
        col(mx(hx('#ff8ec6'), hx('#8d6bff'), k), 0.55);
        ext(k, 2, 0.62 * (1 - k * 0.75));
        return;
      }
      q = (q - 0.13) / 0.87;
      if (q < 0.23) {
        const w = R(),
          c = [0, 0, 0];
        if (w < 0.25) {
          ball(0, 0, 0, 0.075);
          O[1] = min(O[1], 0.03);
          col(hx('#fff6ea'));
          if (O[1] > -0.01 && O[1] < 0.02) col(ROS, 0.3);
        } else {
          const i = (R() * 16) | 0,
            a = (i * TAU) / 16,
            k = R(),
            v = R() * 2 - 1,
            r = 0.06 + 0.15 * k,
            wd = k < 0.35 ? 0.004 : 0.034 * sqrt(1 - pow((k - 0.68) / 0.34, 4) * 0.9),
            t = a + (v * wd) / r;
          pos(r * cos(t), 0.03 + 0.36 * k + (abs(v) < 0.12 ? 0.004 : 0), r * sin(t));
          nor(cos(a), -0.35, sin(a));
          col(mx(hx('#dcd6ff'), BLA, k), 0.06);
          if (abs(k - 0.3) < 0.012 || abs(k - 0.45) < 0.012) {
            pos((0.06 + 0.15 * k) * cos(R() * TAU), 0.03 + 0.36 * k, (0.06 + 0.15 * k) * sin(R() * TAU));
            const l = hypot(O[0], O[2]);
            O[0] *= (0.06 + 0.15 * k) / l;
            O[2] *= (0.06 + 0.15 * k) / l;
          }
        }
        ext(R(), 1, 0.85);
        return;
      }
      if (q < 0.5) {
        const a = R() * TAU,
          t = R() * TAU,
          r = 0.028;
        const x = cos(a),
          y = sin(a);
        pos((0.45 + r * cos(t)) * x, 0.66 + (0.56 + r * cos(t)) * y, r * 1.5 * sin(t));
        nor(cos(t) * x, cos(t) * y, sin(t));
        const s = abs(((a * 3) / PI) % 1);
        col(s < 0.08 ? hx('#ff5f9e') : hx('#6d4bff'), 0);
      } else if (q < 0.72) {
        let a, b;
        const v = R() < 0.5;
        do {
          a = R() * 2 - 1;
          b = R() * 2 - 1;
          if (v) a = (floor(a * 10) + 0.5) / 10;
          else b = (floor(b * 12) + 0.5) / 12;
        } while (a * a + b * b > 0.97);
        pos(a * 0.44 + (R() - 0.5) * 0.005, 0.66 + b * 0.55 + (R() - 0.5) * 0.005, (R() - 0.5) * 0.012 + (v ? 0.006 : -0.006) * sin((a * 10 + b * 12) * PI));
        nor(0, 0.3, 1);
        col(BLA, 0.1);
        ext(O[1], 0, 0.5);
        return;
      } else if (q < 0.82) {
        tube([0, -0.55, 0], [0, 0.12, 0], 0.019, 0.016);
        col(hx('#d9d2ff'));
        if (R() < 0.16) {
          const k = R(),
            s = R() < 0.5 ? -1 : 1;
          tube([0, 0.02, 0], [s * 0.12, 0.15, 0], 0.018, 0.022);
          col(hx('#6d4bff'));
        }
      } else {
        const k = tube([0, -1.18, 0], [0, -0.55, 0], 0.05, 0.044),
          g = sin(O[1] * 70 + Math.atan2(O[2], O[0]));
        col(mx(hx('#c23a78'), hx('#ffb3d4'), g * 0.5 + 0.5));
        if (k < 0.05) {
          O[0] *= 1.18;
          O[2] *= 1.18;
          col(BLA);
        }
      }
      ext(O[1]);
    };
  },

  foret() {
    const SG = [],
      LF = [];
    let sd = 5;
    const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
      nz = (v) => {
        const l = hypot(...v);
        return v.map((x) => x / l);
      };
    const grow = (p, d, l, w, n, t) => {
      const q = p.map((v, i) => v + d[i] * l);
      SG.push([p, q, w, w * 0.8, n]);
      if (n >= 6) LF.push([q, t]);
      if (n >= 7) return;
      const j = (k) => nz([d[0] + (r() - 0.5) * k, d[1] + (r() - 0.5) * k * 0.6 + 0.12, d[2] + (r() - 0.5) * k]);
      if (n < 3) {
        grow(q, j(0.32), l * 0.96, w * 0.82, n + 1, t);
        if (n > 0 && r() < 0.75) grow(q, j(1.9), l * 0.5, w * 0.36, 4, t);
      } else for (let i = 0, m = 2 + (r() < 0.45); i < m; i++) grow(q, j(1.35), l * (0.7 + 0.16 * r()), w * 0.62, n + 1, t);
    };
    [
      [-0.86, -0.36, 1, 0],
      [0.9, -0.42, 1.06, 1],
      [-0.42, -0.92, 1.02, 1],
      [0.5, -0.96, 0.98, 0],
      [-1.1, 0.3, 0.62, 1],
      [1.12, 0.32, 0.6, 0],
    ].forEach((t) => grow([t[0], -1.06, t[1]], nz([(r() - 0.5) * 0.16, 1, (r() - 0.5) * 0.16]), 0.34 * t[2], 0.085 * t[2], 0, t[3]));
    const cu = [];
    let CT = 0;
    for (const s of SG) cu.push((CT += hypot(s[0][0] - s[1][0], s[0][1] - s[1][1], s[0][2] - s[1][2]) * (s[2] + 0.012)));
    const pth = (x, z) => abs(x - 0.05 * sin(z * 6)),
      G = (x, z) => -1.04 + 0.16 * fb(x * 2.5 + 3, z * 2.5) - 0.05 * ss(0.25, 0.1, pth(x, z)),
      ok = (x, z) => x * x + z * z * 1.3 < 1.78;
    const GR = [hx('#2f7d3f'), hx('#b0de6c')],
      arch = () => {
        const L = 0.95,
          A = PI * 0.42,
          s = R() * (2 * L + A),
          W = 0.13,
          D = 0.14;
        let cx, cy, tx, ty, f;
        if (s < L) {
          cx = -0.42;
          cy = -1 + s;
          tx = 0;
          ty = 1;
          f = s * 7;
        } else if (s < L + A) {
          const a = PI - (s - L) / 0.42;
          cx = 0.42 * cos(a);
          cy = -0.05 + 0.42 * sin(a);
          tx = sin(a);
          ty = -cos(a);
          f = (s - L) * 7.6 + 3;
        } else {
          cx = 0.42;
          cy = -1 + s - L - A;
          tx = 0;
          ty = 1;
          f = (s - L - A) * 7;
        }
        const nx = ty,
          ny = -tx,
          b = floor(f),
          fr = f - b,
          rd = 0.03 * pow(abs(fr * 2 - 1), 5),
          jt = (h1(b + (s > L ? 31 : 0)) - 0.5) * 0.05,
          w = W + jt - rd,
          u = R() * 2 - 1,
          v = R() * 2 - 1,
          sg = R() < 0.5 ? -1 : 1;
        if (R() < 0.52) {
          pos(cx + nx * w * u, cy + ny * w * u, sg * (D + jt * 0.6 - rd));
          nor(tx * (fr * 2 - 1) * 0.5, ty * (fr * 2 - 1) * 0.5, sg);
        } else {
          pos(cx + nx * w * sg, cy + ny * w * sg, D * v);
          nor(nx * sg + tx * (fr * 2 - 1) * 0.5, ny * sg + ty * (fr * 2 - 1) * 0.5, 0);
        }
        return [fr, b];
      };
    return () => {
      const q = R();
      if (q < 0.2) {
        const [f, b] = arch(),
          n = fb(O[0] * 7 + 3, O[1] * 7 + O[2] * 5),
          n2 = fb(O[0] * 7 + 3.4, O[1] * 7 + O[2] * 5),
          n3 = fb(O[0] * 7 + 3, O[1] * 7 + 0.4 + O[2] * 5),
          jn = f < 0.05 || f > 0.96;
        O[4] += (n - n2) * 2.4;
        O[5] += (n - n3) * 2.4;
        const c = mx(hx('#4f4a60'), hx('#b9b2c9'), n * 0.8 + 0.25 * h1(b)).map((v) => (jn ? v * 0.3 : v)),
          iv = ns(O[0] * 7, O[1] * 6 + 4) > 0.5;
        col(c, 0, iv ? mx(...GR, n) : mx(c, hx('#d8cfa8'), 0.4));
        ext(0);
      } else if (q < 0.265) {
        arch();
        const d = R();
        if (O[1] > 0.05 && d < 0.72) {
          const k = R(),
            x = floor(O[0] * 26) / 26;
          O[0] = x * 1.02 + (R() - 0.5) * 0.03 * (1 - k * 0.7);
          O[1] -= k * (0.15 + 0.32 * h1(x * 26));
          O[2] = (O[2] > 0 ? 1 : -1) * (0.16 + 0.03 * R());
          col(hx('#777084'), 0.03, mx(hx('#8d66f5'), hx('#eadcff'), k * 0.6 + 0.4 * R()));
        } else {
          const o = 0.035 * R();
          O[0] += O[4] * o;
          O[1] += O[5] * o;
          O[2] += O[6] * o;
          nor(O[4] + R() - 0.5, O[5] + R() - 0.2, O[6] + R() - 0.5);
          col(hx('#555555'), 0, mx(...GR, R()));
        }
        ext(0, 1);
      } else if (q < 0.44) {
        relief(G, 1.34, 1.17, ok);
        const n = ns(O[0] * 9, O[2] * 9),
          p = pth(O[0], O[2]) < 0.13,
          sl = ss(0.12, 0.02, vor(O[0] * 6, O[2] * 8)),
          b = R();
        if (!p && b < 0.4) {
          const f = b < 0.13;
          O[1] += 0.035 + 0.02 * R();
          nor(R() - 0.5, 1, R() - 0.5 + 0.3);
          col(hx('#3b3645'), 0, f ? FL[(h2(floor(O[0] * 22), floor(O[2] * 22)) * 5) | 0] : mx(...GR, R()));
          ext(0, 1, f ? 1.1 : 0.7);
          return;
        }
        col(mx(hx('#26232e'), hx('#6b6476'), p ? 0.9 - 0.8 * sl : n * 0.7), 0, p ? mx(hx('#d5c79d'), hx('#5d5a40'), sl) : mx(hx('#2a6a35'), hx('#8fcb5c'), n));
        ext(0);
      } else if (q < 0.5) {
        const a = R() * TAU,
          t = pow(R(), 0.5),
          x = 1.33 * t * cos(a),
          z = 1.33 * t * sin(a) * 0.87,
          g = (X, Z) => -1.05 - 0.42 * pow(1 - min(1, hypot(X, Z / 0.87) / 1.33), 0.8) * (0.35 + 1.1 * ns(X * 6 + 3, Z * 6)) - 0.02,
          y = g(x, z);
        pos(x, y, z);
        nor((g(x + 0.02, z) - y) / 0.02 + cos(a) * 0.6, -0.7, (g(x, z + 0.02) - y) / 0.02 + sin(a) * 0.6);
        col(mx(hx('#1f1b25'), hx('#4a4252'), R()), 0, hx('#5b4030'));
        ext(0);
      } else if (q < 0.71) {
        const v = R() * CT;
        let a = 0,
          b = SG.length - 1;
        while (a < b) {
          const m = (a + b) >> 1;
          cu[m] < v ? (a = m + 1) : (b = m);
        }
        const s = SG[a];
        tube(s[0], s[1], s[2], s[3]);
        if (s[4] == 0) {
          const an = Math.atan2(O[6], O[4]),
            k = pow(max(0, (-0.8 - O[1]) / 0.25), 1.6) * 0.09 * (0.5 + 0.5 * sin(an * 5 + s[0][0] * 9));
          O[0] += O[4] * k;
          O[2] += O[6] * k;
        }
        const g = ns(O[0] * 34 + O[2] * 30, O[1] * 5);
        O[4] += (g - 0.5) * 0.8;
        col(mx(hx('#1f1b28'), hx('#8b8397'), g), 0, mx(hx('#3d261c'), hx('#b08358'), g));
        ext(0, 0, s[4] > 5 ? 0.7 : 1);
      } else if (q < 0.725) {
        pos((R() * 2 - 1) * 1.2, -1 + R() * 2, (R() * 2 - 1) * 0.9);
        nor(0, 1, 0);
        col(hx('#8a8595'), 0, hx('#ffe9a0'));
        ext(R(), 2, 0.7);
      } else {
        const c = LF[(R() * LF.length) | 0],
          u = R() * 2 - 1,
          t = R() * TAU,
          l = sqrt(1 - u * u),
          d = 0.12 * pow(R(), 0.45);
        pos(c[0][0] + l * cos(t) * d, c[0][1] + u * d * 0.75, c[0][2] + l * sin(t) * d);
        nor(l * cos(t) + (R() - 0.5) * 0.7, u + 0.25, l * sin(t) + (R() - 0.5) * 0.7);
        const k = 0.5 + 0.5 * u;
        col(hx('#4a4652'), 0.02, c[1] ? mx(hx('#f2619e'), hx('#ffeaf3'), R() * 0.55 + k * 0.45) : mx(hx('#2a7a3e'), hx('#cdeb86'), R() * 0.45 + k * 0.5));
        ext(0, 1, 1.1);
      }
    };
  },

  devise() {
    const m = PX.devise,
      W = m.w,
      H = m.h,
      Rr = [1.27, 0.93, 0.63];
    return () => {
      const q = R();
      if (q < 0.07) {
        const u = R() * 2 - 1,
          t = R() * TAU,
          l = sqrt(1 - u * u);
        let d = [l * cos(t), u, l * sin(t)];
        const s = pow(max(abs(d[0]), abs(d[1]), abs(d[2])), 22),
          r = 0.1 + 0.34 * s * R();
        pos(d[0] * r, d[1] * r + 0.04, d[2] * r);
        nor(...d);
        col(mx(hx('#fff3d6'), hx('#b69cff'), r * 2.4), 0.8);
        ext(0, 9);
        return;
      }
      if (q < 0.1) {
        const t = R() * TAU,
          r = 1.36 + 0.05 * (R() - 0.5) * R();
        pos(r * cos(t), (R() - 0.5) * 0.01, r * sin(t));
        nor(0, 1, 0);
        col(R() < 0.5 ? CYA : BLA, 0.5);
        ext(R(), 8, 0.55);
        return;
      }
      const i = ((z) => (z < 0.48 ? 0 : z < 0.8 ? 1 : 2))(R()),
        ed = R() < 0.4,
        Q = Rr[i],
        th = 0.035 * Q;
      let x,
        y,
        rr,
        n = 0;
      if (ed) {
        const j = (((R() * m.e.length) / 4) | 0) * 4;
        x = m.e[j] + R();
        y = m.e[j + 1] + R();
        rr = Q - th * R();
        n = [m.e[j + 2], m.e[j + 3]];
      } else {
        const j = (((R() * m.f.length) / 2) | 0) * 2;
        x = m.f[j] + R();
        y = m.f[j + 1] + R();
        rr = R() < 0.65 ? Q : Q - th;
      }
      const a = (x / W) * TAU + 0.6 + i * 2,
        c = sin(a),
        d = -cos(a);
      pos(-c * rr, ((H / 2 - y) / W) * TAU * Q * 1.18, d * rr);
      if (n) nor(-cos(a) * n[0], n[1], -sin(a) * n[0]);
      else nor(-c * (rr == Q ? 1 : -1), 0, d * (rr == Q ? 1 : -1));
      col(mx([hx('#8f62ff'), hx('#5aa8ff'), hx('#ff8ec6')][i], BLA, ed ? 0.5 : 0.18), ed ? 0.24 : 0.15);
      ext(0, i + 1);
    };
  },

  prairie() {
    const N = 2300,
      g = (x, z) => -0.98 + 0.42 * max(0, 1 - (x * x + z * z * 1.5) / 1.61) + 0.06 * fb(x * 3, z * 3),
      ok = (x, z) => x * x + z * z * 1.5 < 1.61;
    return () => {
      const q = R();
      if (q < 0.17) {
        relief(g, 1.27, 1.1, ok);
        col(mx(hx('#1d2b2a'), hx('#3d5a3a'), R()), 0);
        ext(0);
        return;
      }
      if (q < 0.185) {
        const i = (R() * 40) | 0;
        pos((h1(i) * 2 - 1) * 1.15, -0.35 + h1(i + 4) * 1.3, (h1(i + 8) * 2 - 1) * 0.7);
        const r = 0.02 * R();
        mv(r * (R() - 0.5), r * (R() - 0.5), r * (R() - 0.5));
        nor(0, 1, 0);
        col(hx('#ffe08a'), 1);
        ext(h1(i + 2), 2 + (i % 200), 1.3);
        return;
      }
      if (q < 0.27) {
        const a = R() * TAU,
          t = pow(R(), 0.5),
          x = 1.36 * t * cos(a),
          z = 1.36 * t * sin(a) * 0.8,
          u = (X, Z) => -0.99 - 0.44 * pow(1 - min(1, hypot(X, Z / 0.8) / 1.28), 0.75) * (0.3 + 1.2 * ns(X * 6 + 3, Z * 6)),
          y = u(x, z);
        pos(x, y, z);
        nor((u(x + 0.02, z) - y) / 0.02 + cos(a) * 0.6, -0.7, (u(x, z + 0.02) - y) / 0.02 + sin(a) * 0.6);
        col(mx(hx('#2a1f2c'), hx('#6b4f56'), R()));
        ext(0);
        return;
      }
      const b = (R() * N) | 0;
      let r = sqrt(h1(b)) * 1.24,
        a = h1(b + 0.37) * TAU,
        x = r * cos(a),
        z = r * sin(a) * 0.8;
      const H = (0.34 + 0.5 * pow(h1(b + 0.71), 1.6)) * (1 - 0.25 * r),
        k = pow(R(), 0.85),
        fl = h1(b + 0.13),
        hd = fl > 0.8 && k > 0.86,
        w = 0.012 * (1 - k),
        ba = h1(b + 0.5) * TAU;
      pos(x + cos(ba) * k * k * 0.13 + (R() * 2 - 1) * w, g(x, z) + H * k, z + sin(ba) * k * k * 0.13);
      nor(sin(ba) + (R() - 0.5) * 0.6, 0.55, abs(cos(ba)) + 0.3);
      if (hd) {
        const t = (k - 0.86) / 0.14,
          f = 0.03 * sin(t * 3) * (0.6 + 0.4 * R()),
          c = R() * TAU;
        mv(f * cos(c), 0, f * sin(c));
        nor(cos(c), 0.5, sin(c));
        col(fl > 0.93 ? mx(hx('#ff7db4'), BLA, t * 0.7) : fl > 0.87 ? hx('#b79bff') : hx('#ffe6b0'), 0.12);
      } else col(mx(hx('#245046'), mx(hx('#8fd06a'), hx('#f2e08a'), h1(b + 0.9)), k * k * 0.9 + 0.05), 0.02);
      ext(k, 1);
    };
  },

  sceau() {
    const im = PX.sceau,
      w = im.width,
      m = mask(im, 3, 240),
      s = 2.24 / 420,
      cx = w / 2,
      cy = w / 2 - 4,
      lu = (x, y) => {
        x = cl(x | 0, 0, w - 1);
        y = cl(y | 0, 0, w - 1);
        const i = (y * w + x) * 4;
        return (im.data[i] + im.data[i + 1] + im.data[i + 2]) / 765;
      };
    const cr = (y) => 0.09 * sin(y * 3 + 1) + 0.06 * (abs(((y * 2.3 + 9) % 1) * 2 - 1) - 0.5) + 0.03 * (abs(((y * 6.1 + 9) % 1) * 2 - 1) - 0.5),
      z = (r) => (r > 0.8 ? 0.13 * sqrt(max(0, 1 - pow((r - 0.93) / 0.2, 2))) + 0.02 : 0.05);
    return () => {
      const q = R();
      if (q < 0.1) {
        const y = (R() * 2 - 1) * 0.98,
          l = R();
        pos(cr(y) + (R() - 0.5) * 0.02, y, (R() - 0.5) * 0.12);
        nor(0, 0, 1);
        col(mx(hx('#ffb03a'), hx('#fff2c0'), R()), 1);
        ext(l, 3, 0.9);
        return;
      }
      let x,
        y,
        c,
        e = 0;
      if (q < 0.72) {
        const i = (((R() * m.f.length) / 2) | 0) * 2,
          X = m.f[i] + R(),
          Y = m.f[i + 1] + R();
        x = (X - cx) * s;
        y = (cy - Y) * s;
        const r = hypot(x, y) / 1.1;
        pos(x, y, z(r));
        const gx = lu(X + 2, Y) - lu(X - 2, Y),
          gy = lu(X, Y + 2) - lu(X, Y - 2),
          L = lu(X, Y);
        const rim = r > 0.8 ? (r - 0.9) * 4 : 0;
        nor((x / r) * rim - gx * 6, (y / r) * rim + gy * 6, 1);
        O[2] += r < 0.78 ? ss(0.28, 0.4, L) * 0.05 : 0;
        c = px(im, X / w, Y / w).map((v, j) => cl(v * (j ? 1 : 1.25)));
      } else if (q < 0.88) {
        const i = (((R() * m.e.length) / 4) | 0) * 4;
        x = (m.e[i] + R() - cx) * s;
        y = (cy - m.e[i + 1] - R()) * s;
        const t = R() * PI - PI / 2;
        pos(x + m.e[i + 2] * 0.05 * cos(t), y + m.e[i + 3] * 0.05 * cos(t), 0.13 * sin(t));
        nor(m.e[i + 2] * cos(t), m.e[i + 3] * cos(t), sin(t));
        c = hx('#b3233c');
      } else if (q < 0.94) {
        y = (R() * 2 - 1) * 1.05;
        x = cr(y);
        const sd = R() < 0.5 ? -1 : 1;
        pos(x + sd * 0.004, y, (R() * 2 - 1) * 0.1);
        nor(-sd, 0, 0.3);
        c = hx('#ff9a4a');
        e = 0.5;
        col(c, e);
        ext(0, sd > 0 ? 1 : 2);
        return;
      } else {
        const i = (((R() * m.f.length) / 2) | 0) * 2;
        x = (m.f[i] - cx) * s;
        y = (cy - m.f[i + 1]) * s;
        pos(x, y, -0.1);
        nor(0, 0, -1);
        c = hx('#7d1428');
      }
      col(c, e);
      ext(0, x > cr(y) ? 1 : 2);
      mv(0, 0, 0);
    };
  },

  galerie() {
    const n = 24;
    return () => {
      const q = R();
      if (q < 0.012) {
        const u = R() * 2 - 1,
          t = R() * TAU,
          r = 0.17 * pow(R(), 0.5),
          l = sqrt(1 - u * u);
        pos(l * cos(t) * r, u * r, l * sin(t) * r);
        nor(l * cos(t), u, l * sin(t));
        col(mx(VIO, BLA, R()), 0.55);
        ext(0, 1, 0.7);
        return;
      }
      const i = (R() * n) | 0,
        y = 0.9 - (1.8 * (i + 0.5)) / n,
        rr = sqrt(1 - y * y),
        a = i * 2.39996,
        s = 0.27,
        p = R() * 2 - 1,
        w = R() * 2 - 1,
        fr = max(abs(p), abs(w)) > 0.945,
        bk = R() < 0.12;
      const nx = cos(a) * rr,
        nz = sin(a) * rr,
        ux = sin(a),
        uz = -cos(a),
        vx = -y * cos(a),
        vy = rr,
        vz = -y * sin(a),
        M = 1.14 - (bk ? 0.03 : 0);
      pos(nx * M + ux * p * s + vx * w * s, y * M + vy * w * s + 0.03, nz * M + uz * p * s + vz * w * s);
      nor(nx * (bk ? -1 : 1), y * (bk ? -1 : 1), nz * (bk ? -1 : 1));
      col(bk ? hx('#3a3154') : fr ? hx('#ffffff') : tile((i * 5) % 8, (p * 0.5) / 0.93 + 0.5, 0.5 - (w * 0.5) / 0.93), bk ? 0.03 : fr ? 0.04 : 0.3);
      ext(0);
    };
  },

  mcts() {
    const S = [];
    let sd = 11;
    const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
      g = (p, d, l, n, f) => {
        const q = p.map((v, i) => v + d[i] * l);
        if (n) S.push([p, q, n, f]);
        if (n > 6) return;
        const m = n ? 2 + (r() < 0.3 ? 1 : 0) : 9,
          fi = (r() * m) | 0;
        for (let i = 0; i < m; i++) {
          let e;
          if (!n) {
            const y = 1 - (2 * (i + 0.5)) / m,
              R0 = sqrt(1 - y * y);
            e = [R0 * cos(i * 2.399), y, R0 * sin(i * 2.399)];
          } else e = d.map((v) => v + (r() - 0.5) * 1.45);
          const k = hypot(...e);
          g(
            n ? q : p,
            e.map((v) => v / k),
            n ? l * (0.7 + 0.12 * r()) : 0.4,
            n + 1,
            f && (n ? i == fi : i % 3 == 1),
          );
        }
      };
    g([0, 0.04, 0], [0, 0, 0], 0.4, 0, true);
    const cum = [];
    let T = 0;
    for (const s of S) cum.push((T += 0.32 * pow(0.62, s[2]) * (s[3] ? 9 : 1) + 0.012));
    return () => {
      const q = R();
      if (q < 0.05) {
        ball(0, 0.04, 0, 0.1);
        col(hx('#ff9a3a'), 0.6);
        ext(0);
        return;
      }
      if (q < 0.1) {
        pos((R() - 0.5) * 0.5, R() * 0.4, (R() - 0.5) * 0.5);
        nor(0, 1, 0);
        col(ORA, 0.9);
        ext(R(), 1, 0.8);
        return;
      }
      const v = R() * T;
      let a = 0,
        b = S.length - 1;
      while (a < b) {
        const m = (a + b) >> 1;
        cum[m] < v ? (a = m + 1) : (b = m);
      }
      const s = S[a],
        w = 0.024 * pow(0.72, s[2]) * (s[3] ? 2.1 : 1);
      let k = 1;
      if (R() < 0.22) {
        ball(...s[1], 0.034 * pow(0.76, s[2]) * (s[3] ? 1.7 : 1));
      } else k = tube(s[0], s[1], w, w * 0.75);
      col(
        s[3] ? mx(ORA, hx('#ffe08a'), R() * 0.6) : mx(mx(hx('#6a4bd8'), hx('#79c8ff'), s[2] / 8), hx('#c9b4ff'), k == 1 ? 0.5 : 0),
        s[3] ? 0.9 : k == 1 ? 0.1 : 0.03,
      );
      ext((s[2] - 1 + k) / 8, s[3] ? 2 : 0, s[3] || s[2] < 5 ? 1 : 0.8);
    };
  },

  vitre() {
    const W = 0.82,
      H = 1.12,
      im = PX.p50,
      B = PX.flou,
      D = [];
    for (let i = 0; i < 190; i++) {
      const z = pow(h1(i), 3);
      D.push([(h1(i + 0.2) * 2 - 1) * W * 0.95, (h1(i + 0.4) * 2 - 1) * H * 0.95, 0.008 + 0.034 * z, i]);
    }
    const uv = (x, y) => [0.5 + x / (2 * H * 1.5), 0.5 - y / (2 * H)];
    return () => {
      const q = R();
      let c, b;
      if (q < 0.56) {
        const x = (R() * 2 - 1) * W,
          y = (R() * 2 - 1) * H;
        pos(x, y, 0.004 * (R() - 0.5));
        nor((R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 1);
        const u = uv(x, y);
        c = px(im, ...u);
        b = px(B, ...u);
        const tr =
            ss(0.09, 0.03, abs(((x * 4.3 + 9) % 1) - 0.5 + 0.12 * sin(y * 5 + floor(x * 4.3) * 3))) *
            (h1(floor(x * 4.3 + 9)) > 0.55 && y < h1(floor(x * 4.3 + 9) + 4) * 1.6 - 0.4 ? 1 : 0),
          n = fb(x * 3 + 2, y * 3);
        const f = mx(b, hx('#c4cbdc'), 0.42 + 0.3 * n);
        col(
          mx(f, c, tr * 0.8),
          0.3,
          c.map((v) => cl(v * 1.12)),
        );
        ext(0, 1);
      } else if (q < 0.64) {
        const d = D[(R() * 190) | 0],
          u = R(),
          t = R() * TAU,
          s = sqrt(u) * d[2];
        pos(d[0] + s * cos(t), d[1] + s * 1.25 * sin(t) + (sin(t) > 0 ? d[2] * 0.4 * (1 - u) : 0), 0.012 + sqrt(1 - u) * d[2] * 0.8);
        nor(s * cos(t), s * sin(t), sqrt(1 - u) * d[2]);
        c = px(im, ...uv(d[0] - s * cos(t) * 5, d[1] - s * sin(t) * 5));
        col(mx(mx(c, hx('#dfe8f8'), 0.35), BLA, ss(0.2, -0.8, cos(t) - sin(t))), 0.3);
        ext(h1(d[3] + 0.9), d[2] > 0.02 ? 2 : 3, 0.7);
      } else {
        const p = R();
        if (p < 0.36) {
          const s = R() < 0.5 ? -1 : 1;
          box(s * (W + 0.07), 0, 0, 0.07, H + 0.14, 0.1);
        } else if (p < 0.62) {
          const s = R() < 0.5 ? -1 : 1;
          box(0, s * (H + 0.07), 0, W + 0.14, 0.07, 0.1);
        } else if (p < 0.74) box(0, 0.28, 0, W, 0.024, 0.04);
        else if (p < 0.84) box(0, 0, 0, 0.024, H, 0.04);
        else box(0, -H - 0.18, 0.1, W + 0.24, 0.05, 0.2);
        const g = ns(O[0] * 3 + O[2] * 20, O[1] * 3);
        col(mx(hx('#6b4a3a'), hx('#c79a78'), g));
        ext(0, 0, 1.5);
      }
      mv(0, 0.1, 0);
    };
  },

  flux() {
    const n = 36000,
      P = new Float32Array(n * 3),
      f = (x, y, z) => [
        (z - 0.7) * x - 3.5 * y,
        3.5 * x + (z - 0.7) * y,
        0.6 + 0.95 * z - (z * z * z) / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x * x * x,
      ],
      d = 0.012;
    let x = 0.1,
      y = 0.0,
      z = 0;
    for (let i = -600; i < n; i++) {
      const A = f(x, y, z),
        B = f(x + (A[0] * d) / 2, y + (A[1] * d) / 2, z + (A[2] * d) / 2);
      x += B[0] * d;
      y += B[1] * d;
      z += B[2] * d;
      if (i % 3000 == 0) {
        x = 0.1 + R() * 0.5;
        y = 0;
        z = R() * 1.2;
      }
      if (i >= 0) {
        P[i * 3] = x;
        P[i * 3 + 1] = z - 0.65;
        P[i * 3 + 2] = y;
      }
    }
    return () => {
      let i;
      do i = (R() * (n - 1)) | 0;
      while (i % 3000 < 60 || i % 3000 > 2997);
      const g = R(),
        a = i * 3,
        j = 0.0045,
        p = [0, 1, 2].map((q) => lp(P[a + q], P[a + 3 + q], g) * 0.86),
        t = R() * TAU,
        r = hypot(p[0], p[2]);
      pos(p[0] + j * cos(t), p[1] * 1.1 + 0.02 + j * sin(t), p[2] + (R() - 0.5) * j * 2);
      nor(p[0] / (r + 0.1), p[1], p[2] / (r + 0.1));
      col(r < 0.2 ? mx(hx('#ffffff'), ROS, r * 5) : mx(ROS, mx(VIO, hx('#58d8ff'), ss(0.6, 1.2, r)), ss(0.18, 0.7, r)), 0.1);
      ext((i + g) / 300, 0, 0.7);
    };
  },

  cascade() {
    const PK = [
        [-0.46, -0.36, 1.0, 1.9],
        [0.45, -0.42, 0.82, 1.9],
        [-0.02, -0.58, 0.62, 1.7],
        [-0.86, -0.12, 0.42, 1.9],
        [0.84, -0.16, 0.38, 1.9],
      ],
      pk = (x, z) => {
        let m = 0;
        for (const k of PK) {
          const X = x - k[0],
            Z = (z - k[1]) * 1.15,
            d = hypot(X, Z),
            a = Math.atan2(Z, X);
          m = max(m, k[2] - k[3] * d * (0.82 + 0.5 * rid(a * 1.4 + k[0] * 9 + 8, d * 1.5)));
        }
        return m > 0 ? m + 0.16 * (rid(x * 5 + 2, z * 5 + 3) - 0.4) * min(1, m * 4) : 0;
      },
      top = (x, z) => {
        const n = fb(x * 2.6 + 8, z * 2.6),
          d = hypot(x, (z + 0.45) * 1.2);
        return 0.2 + 0.16 * n + pk(x, z) - 0.12 * ss(0.2, 0.05, abs(x - 0.03)) * ss(-0.5, 0.3, z);
      },
      E = (a) => 1.12 + 0.16 * (ns(cos(a) * 2.5 + 5, sin(a) * 2.5 + 5) - 0.5) - 0.1 * exp(-pow((a - PI / 2) * 5, 2)),
      ok = (x, z) => hypot(x, z * 1.35) < E(Math.atan2(z * 1.35, x));
    const T = [];
    for (let i = 0; T.length < 64 && i < 1600; i++) {
      const x = (h1(i) * 2 - 1) * 1.05,
        z = (h1(i + 0.5) * 2 - 1) * 0.75;
      if (ok(x * 1.12, z * 1.12) && abs(x - 0.03) > 0.2 && top(x, z) < 0.5) T.push([x, z, 0.13 + 0.12 * h1(i + 0.2)]);
    }
    return () => {
      const q = R();
      if (q < 0.3) {
        relief(top, 1.25, 0.95, ok);
        const y = O[1],
          u = O[5],
          w = abs(O[0] - 0.03) < 0.13 && O[2] > -0.35;
        const n = ns(O[0] * 8, O[2] * 8);
        col(
          w
            ? mx(hx('#bfe6ff'), BLA, n)
            : y > 0.56 - 0.2 * n && u > 0.3
              ? hx('#ffffff')
              : u > 0.62 && y < 0.5
                ? mx(hx('#5f9a58'), hx('#b8d77f'), n)
                : mx(hx('#5d5a78'), hx('#a9a3bd'), n),
        );
        ext(0);
      } else if (q < 0.58) {
        const a = R() * TAU,
          v = pow(R(), 0.8),
          r0 = E(a),
          x0 = r0 * cos(a),
          z0 = (r0 * sin(a)) / 1.35,
          yt = top(x0 * 0.98, z0 * 0.98),
          r = pow(1 - v, 0.62) * (1 + 0.35 * (ns(a * 4 + 9, v * 7) - 0.5)),
          y = lp(yt, -0.72, v);
        pos(x0 * r, y, z0 * r);
        const e = ns(a * 4 + 9.3, v * 7) - ns(a * 4 + 9, v * 7),
          g = ns(a * 4 + 9, v * 7 + 0.3) - ns(a * 4 + 9, v * 7);
        nor(cos(a) - sin(a) * -e * 3, -0.45 * v - g * 2.5, sin(a) + cos(a) * -e * 3);
        const n = ns(a * 3, y * 13);
        col(mx(hx('#4a4664'), hx('#b7aec6'), n));
        if (v < 0.06) col(hx('#6fa75c'));
        ext(0);
      } else if (q < 0.66) {
        const t = T[(R() * T.length) | 0],
          b = top(t[0], t[1]),
          k = R(),
          l = floor(k * 4) / 4,
          a = R() * TAU,
          r = (1 - k) * 0.3 * t[2] + 0.25 * t[2] * (0.25 - (k - l)) * (1 - k) * 2;
        pos(t[0] + r * cos(a), b + 0.02 + k * t[2] * 1.25, t[1] + r * sin(a));
        nor(cos(a), 0.5, sin(a));
        col(mx(hx('#1f4a3c'), hx('#5c9a62'), R() * 0.8));
        ext(0);
      } else if (q < 0.93) {
        const x = R() + R() - 1;
        pos(x, 0, R() - 0.5);
        nor(x * 0.5, 0.2, 1);
        col(mx(hx('#9fd4ff'), hx('#ffffff'), R()), 0.2);
        ext(R(), 1, 0.95);
      } else {
        const a = R() * TAU,
          r = sqrt(R()) * 0.5;
        const v = pow(R(), 2.6) * 0.42 * (1 - r * 1.7);
        pos(r * cos(a) + 0.03, -1.24 + v, r * sin(a) * 0.6 + 0.72);
        nor(cos(a) * 0.8, 0.5 + R(), sin(a) * 0.8);
        col(mx(hx('#9cc4ea'), BLA, ns(a * 5 + r * 9, v * 20)), 0.02);
        ext(R(), 2, 0.8);
      }
    };
  },

  croix() {
    return () => {
      const a = 0.088,
        t = 0.021,
        z = 0.026,
        v = R() < 0.5;
      if (v) box(0, 0, 0, t, a, z);
      else box(0, 0, 0, a, t, z);
      const id = (R() * 169) | 0;
      col(mx(hx('#51448c'), hx('#8a7bd0'), h1(id)), 0, mx(hx('#ff86bb'), hx('#fff0f7'), h1(id + 3) * 0.7));
      ext(0, id);
    };
  },

  zoom() {
    return () => {
      const id = (R() * 30) | 0;
      const p = R() * 2 - 1,
        q = R() * 2 - 1,
        b = R();
      if (b < 0.16) {
        box(0, 0, -0.05, 1.0, 1.0, 0.05);
        col(hx('#8f86b0'), 0);
        ext(0, id);
        return;
      }
      const f = max(abs(p), abs(q)) > 0.93;
      pos(p, q, 0);
      nor(0, 0, 1);
      col(f ? hx('#ffffff') : tile((id * 3) % 8, 0.5 + p / 1.8, 0.5 - q / 1.8), f ? 0.04 : 0.32);
      ext(1, id);
    };
  },

  brush() {
    const g = (x, z) => -0.92 + 0.74 * exp(-(x * x * 1.5 + z * z * 2.2)) + 0.13 * fb(x * 3.4 + 1, z * 3.4 + 6) + 0.05 * pow(ns(x * 11, z * 11), 3) - 0.035,
      ok = (x, z) => x * x + z * z * 1.4 < 1.72,
      W = [hx('#9c5f33'), hx('#f0bd84')],
      Y = -0.13,
      s = 1.12;
    const hoop = (k, w) => {
      const a = lp(PI * 1.02, -0.02 * PI, k);
      return [w * cos(a), 0, 0, a];
    };
    const chair = () => {
      const q = R();
      let c = 1;
      if (q < 0.16) {
        const l = (R() * 4) | 0,
          x = l & 1 ? -1 : 1,
          z = l & 2 ? -1 : 1;
        tube([x * 0.25, -0.02, z * 0.22], [x * 0.21, 0.24, z * 0.19], 0.018, 0.02);
      } else if (q < 0.36) {
        pos(R() * 2 - 1, 0, R() * 2 - 1);
        let x = O[0],
          z = O[2];
        const u = R() < 0.7,
          e = pow(abs(x), 6) + pow(abs(z), 6);
        x *= 0.21;
        z *= 0.2;
        const y = 0.27 + (u ? 0.055 * pow(max(0, 1 - e), 0.3) : -0.01);
        pos(x, y, z + 0.01);
        nor(x * 3 * e, u ? 1 : -1, z * 3 * e);
        col(hx('#fff4e4'));
        return;
      } else if (q < 0.44) {
        const a = R() * TAU,
          t = R() * TAU;
        tube([cos(a) * 0.215, 0.245, sin(a) * 0.205], [cos(a + 0.1) * 0.215, 0.245, sin(a + 0.1) * 0.205], 0.02);
      } else if (q < 0.58) {
        const k = R() * PI,
          sd = R() < 0.5 ? -1 : 1,
          a = k,
          b = k + 0.1;
        const P = (t) => [sd * (0.225 + 0.035 * sin(t)), 0.24 + 0.2 * pow(sin(min(t, PI)), 0.55), 0.2 * cos(t)];
        tube(P(a), P(min(b, PI)), 0.021);
      } else if (q < 0.68) {
        const sd = R() < 0.5 ? -1 : 1,
          i = (R() * 7) | 0,
          z = -0.15 + i * 0.05;
        tube([sd * 0.225, 0.25, z], [sd * 0.25, 0.4, z], 0.007);
      } else {
        const r = R(),
          L = (t) => {
            const x = cos(t),
              y = sin(t);
            return [0.235 * Math.sign(x) * pow(abs(x), 0.55), 0.3 + 0.42 * pow(max(0, y), 0.6), -0.17 - 0.1 * pow(max(0, y), 0.6) - 0.03 * (1 - x * x) * 0];
          };
        if (r < 0.4) {
          const t = R() * PI;
          tube(L(t), L(min(PI, t + 0.08)), 0.02);
        } else {
          let u, v;
          do {
            u = R() * 2 - 1;
            v = R();
            if (R() < 0.5) u = (floor(u * 9) + 0.5) / 9;
            else v = (floor(v * 15) + 0.5) / 15;
          } while (v > pow(max(0, 1 - pow(abs(u), 3.6)), 0.34));
          pos(u * 0.225, 0.27 + v * 0.43, -0.17 - 0.1 * v - 0.05 * (1 - u * u));
          nor(0, 0.25, 1);
        }
      }
      col(mx(...W, ns(O[0] * 40, O[1] * 40 + O[2] * 30) * 0.8 + 0.2), 0.02);
    };
    return () => {
      const q = R();
      if (q < 0.24) {
        chair();
        for (let i = 0; i < 3; i++) O[i] *= s;
        mv(0, Y, 0);
        ext(0);
        return;
      }
      if (q < 0.62) {
        relief(g, 1.33, 1.13, ok);
        const n = ns(O[0] * 14, O[2] * 14);
        col(mx(hx('#1b161d'), hx('#5a4c58'), n), 0, mx(hx('#4f8f3c'), hx('#c6e07a'), n));
        ext(0);
        return;
      }
      if (q < 0.7) {
        const i = (R() * 150) | 0,
          a = h1(i) * TAU,
          r = sqrt(h1(i + 0.3)) * 1.25,
          x = r * cos(a),
          z = r * sin(a) * 0.84;
        const c = 0.012 + 0.035 * pow(h1(i + 0.6), 3);
        ball(x, g(x, z) + c * 0.4, z, c);
        O[1] += (O[1] - g(x, z)) * 0.6 * h1(i + 0.8);
        col(mx(hx('#2a222a'), hx('#6b5a64'), R() * 0.7), 0, hx('#8aa060'));
        ext(0);
        return;
      }
      if (q < 0.79) {
        const a = R() * TAU,
          r = 1.31 * pow(R(), 0.45),
          x = r * cos(a),
          z = (r * sin(a)) / 1.18;
        pos(x, -0.86 - 0.42 * (1 - pow(r / 1.31, 2)) * pow(ns(x * 4 + 3, z * 4), 0.7) - 0.05 * R(), z);
        nor(cos(a), -0.7, sin(a));
        col(mx(hx('#1b161d'), hx('#57475a'), R()), 0, hx('#6d5040'));
        ext(0);
        return;
      }
      const i = (R() * 1500) | 0,
        a = h1(i) * TAU,
        r = sqrt(h1(i + 0.31)) * 1.29,
        x = r * cos(a),
        z = r * sin(a) * 0.84,
        H = 0.05 + 0.08 * h1(i + 0.7),
        y = g(x, z);
      if (r < 0.3 && z < 0.25) {
        relief(g, 1.33, 1.13, ok);
        col(hx('#2a222a'), 0, hx('#8fc25a'));
        ext(0);
        return;
      }
      if (R() < 0.4) {
        pos(x + (R() - 0.5) * 0.012, y + H * R(), z);
        nor(0, 0.6, 1);
        col(hx('#221c24'), 0, hx('#79b04a'));
      } else {
        const t = R() * TAU,
          l = 0.022 * sqrt(R());
        pos(x + l * cos(t), y + H + 0.4 * l, z + l * sin(t));
        nor(cos(t) * 0.4, 1, 0.5);
        col(hx('#3a303a'), 0.04, l < 0.007 ? hx('#ffd95a') : [hx('#ff8fc0'), hx('#ffffff'), hx('#b79bff'), hx('#ffb9d8')][i & 3]);
      }
      ext(y, 1);
    };
  },

  // planète de courants : direction sur la sphère seulement, tout le reste (lignes de niveau, relief, cyclone) est calculé à chaque image
  carte() {
    return () => {
      const q = R(),
        u = R() * 2 - 1,
        t = R() * TAU,
        l = sqrt(1 - u * u);
      pos(l * cos(t), u, l * sin(t));
      nor(O[0], O[1], O[2]);
      if (q < 0.58) {
        col(hx('#a78fff'), 0.2, ROS);
        ext(0, 1, 0.72);
      } else if (q < 0.72) {
        col(mx(hx('#0c0818'), hx('#1d1333'), R()), 0);
        ext(0, 2, 1.85);
      } else if (q < 0.94) {
        // anneau : lignes serrées, une division sombre aux deux tiers
        let i;
        do i = (R() * 15) | 0;
        while (i == 9);
        const r = 0.86 + i * 0.0262 + (R() - 0.5) * 0.006;
        pos(r, 0, 0);
        col(
          mx(mx(hx('#ffd9a8'), ROS, ss(0.86, 1, r)), VIO, ss(1.02, 1.2, r)).map((v) => v * (0.42 + 0.25 * h1(i))),
          0.05 + 0.07 * h1(i + 3),
        );
        ext(R(), 3, 0.62);
      } else {
        pos((R() * 9) | 0, 0, 0);
        col(mx(VIO, BLA, R() * 0.4), 0.2);
        ext(R(), 4, 0.6);
      }
    };
  },
  point() {
    return () => {
      const q = R();
      if (q < 0.3) {
        const p = R(),
          a = R() * TAU;
        let r, z;
        if (p < 0.5) {
          z = (R() * 2 - 1) * 0.26;
          const kn = abs(z) < 0.14 ? 0.018 * (sin(a * 90) > 0 ? 1 : 0) : 0;
          r = 1.2 + kn;
          pos(r * cos(a), r * sin(a), z);
          nor(cos(a), sin(a), 0);
          col(abs(z - 0.2) < 0.012 ? hx('#ff5f7f') : mx(hx('#2a2536'), hx('#75698f'), kn * 40), abs(z - 0.2) < 0.012 ? 0.5 : 0);
        } else if (p < 0.8) {
          const s = R() < 0.72 ? 1 : -1;
          r = lp(1.02, 1.2, sqrt(R()));
          pos(r * cos(a), r * sin(a), s * 0.26);
          nor(0, 0, s);
          const tk = (((a / TAU) * 60) % 1 < 0.1 && r > 1.13) || (((a / TAU) * 12) % 1 < 0.04 && r > 1.09);
          col(tk ? BLA : hx('#38314a'), tk ? 0.35 : 0);
        } else {
          z = (R() * 2 - 1) * 0.26;
          pos(1.02 * cos(a), 1.02 * sin(a), z);
          nor(-cos(a), -sin(a), 0);
          col(hx('#4b4160'));
        }
        ext(0, 0);
        return;
      }
      if (q < 0.72) {
        const b = 1 + ((R() * 9) | 0),
          t = R(),
          a = t * 2.3 - 0.12,
          ed = R() < 0.12,
          w = sqrt(1 - pow(abs(t * 2 - 1), 7)),
          r = 0.87 + (ed ? (R() < 0.5 ? -1 : 1) : R() * 2 - 1) * 0.17 * w;
        pos(r * cos(a), r * sin(a), (R() - 0.5) * 0.006);
        nor(0.25 * cos(a + 1), 0.25 * sin(a + 1), 1);
        col(mx(hx('#6a5d92'), hx('#d3c7f4'), pow(0.5 + 0.5 * sin(r * 160), 2) * 0.35 + (ed ? 0.6 : 0)), ed ? 0.06 : 0);
        ext(t, b);
        return;
      }
      const i = 10 + ((R() * 30) | 0),
        u = R() * 2 - 1,
        t = R() * TAU,
        l = sqrt(1 - u * u);
      pos(l * cos(t), l * sin(t), u);
      nor(l * cos(t), l * sin(t), u);
      col([hx('#ffd9a0'), hx('#ff8db8'), hx('#a78bff'), hx('#8fe3ff')][i & 3], 0.55);
      ext(sqrt(R()), i);
    };
  },
};
// draws NP grains of a shape, packed for the textures: position, then normal, colour, second colour
export const fill = (f, NP) => {
  const p = new Float32Array(NP * 4),
    c = [0, 1, 2].map(() => new Uint8Array(NP * 4)),
    [A, B, C] = c,
    q = (v) => (v < 0 ? 0 : v > 1 ? 255 : (v * 255 + 0.5) | 0);
  for (let k = 0; k < NP * 4; k += 4) {
    O[3] = 0;
    O[7] = 0;
    O[15] = 1;
    f();
    p[k] = O[0];
    p[k + 1] = O[1];
    p[k + 2] = O[2];
    p[k + 3] = O[3];
    A[k] = q(O[4] * 0.5 + 0.5);
    A[k + 1] = q(O[5] * 0.5 + 0.5);
    A[k + 2] = q(O[6] * 0.5 + 0.5);
    A[k + 3] = O[7];
    B[k] = q(O[8]);
    B[k + 1] = q(O[9]);
    B[k + 2] = q(O[10]);
    B[k + 3] = q(O[11]);
    C[k] = q(O[12]);
    C[k + 1] = q(O[13]);
    C[k + 2] = q(O[14]);
    C[k + 3] = q(O[15] * 0.5);
  }
  return [p, ...c];
};
