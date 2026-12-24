// Большой уровень: газ с самогравитацией, давлением и рождением звёзд. Единица длины условная, масса — в массах Солнца.
import { SP, Star, evolve, merge, limits, metallicity, PRIMORDIAL, NUCLEAR } from './stellar.js';

export const G0 = 9, KS = .1225;            // G в единицах игры; c² = KS·T
export const NC = SP.length, BOUND = 300;
const { sqrt, min, max, random, floor, cbrt, PI, hypot, cos, sin } = Math, clamp = (x, a, b) => min(b, max(a, x));
const H = 6, H2 = H * H, WK = 315 / (64 * PI * H ** 9), GK = -45 / (PI * H ** 6);
export const jeansMass = (T, rho, g) => g > 0 ? 2.92 * (KS * T) ** 1.5 / ((G0 * g) ** 1.5 * sqrt(rho)) : Infinity;
export const freeFall = (rho, g) => sqrt(3 * PI / (32 * G0 * g * rho));

export class Universe {
  constructor(cap = 3000, emit = () => {}) {
    this.cap = cap; this.emit = emit; this.g = 1; this.Tgas = 10; this.nuc = { ...NUCLEAR }; this.accretion = true; this.t = 0; this.tick = 0; this.stars = []; this.years = 0;
    const a = k => new Float32Array(cap * k); this.n = 0; this.x = a(3); this.v = a(3); this.a = a(3); this.ag = a(3); this.m = a(1); this.T = a(1); this.rho = a(1); this.c = a(NC); this.age = a(1); this.life = a(1); this.metal = 0; this.well = null; this.halo = 1;
    this.tree = { cx: new Float32Array(cap * 4), cy: new Float32Array(cap * 4), cz: new Float32Array(cap * 4), m: new Float32Array(cap * 4), s: new Float32Array(cap * 4), kid: new Int32Array(cap * 32), leaf: new Int32Array(cap * 4), n: 0 }; this.next = new Int32Array(cap); this.head = new Map();
    this.made = Object.fromEntries(SP.map(k => [k, 0])); this.log = { sn: 0, stars: 0 };
  }
  // ------------------------------------------------------------------ вещество
  addGas(x, y, z, vx, vy, vz, m, comp, T = this.Tgas) {
    if (this.n >= this.cap) { this.recycle(); if (this.n >= this.cap) return -1; } const i = this.n++, j = i * 3; this.x[j] = x; this.x[j + 1] = y; this.x[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.ag[j] = this.ag[j + 1] = this.ag[j + 2] = 0; this.m[i] = m; this.T[i] = T; this.age[i] = 0; this.rho[i] = 0;
    const s = comp.reduce((p, q) => p + q, 0) || 1; for (let k = 0; k < NC; k++) this.c[i * NC + k] = comp[k] / s; return i;
  }
  recycle() {                              // места нет: сливаем далёкую частицу с соседкой
    let b = -1, d = 0; for (let i = 0; i < this.n; i += 1 + floor(random() * 6)) { const q = this.x[i * 3] ** 2 + this.x[i * 3 + 1] ** 2 + this.x[i * 3 + 2] ** 2; if (q > d) { d = q; b = i; } } if (b < 0) return; let c = -1, e = 1e18;
    for (let i = 0; i < this.n; i++) { if (i === b) continue; const q = (this.x[i * 3] - this.x[b * 3]) ** 2 + (this.x[i * 3 + 1] - this.x[b * 3 + 1]) ** 2 + (this.x[i * 3 + 2] - this.x[b * 3 + 2]) ** 2; if (q < e) { e = q; c = i; } } if (c < 0) return; this.blend(c, b); this.kill(b);
  }
  blend(i, j) { const mi = this.m[i], mj = this.m[j], M = mi + mj; for (let k = 0; k < 3; k++) { this.x[i * 3 + k] = (this.x[i * 3 + k] * mi + this.x[j * 3 + k] * mj) / M; this.v[i * 3 + k] = (this.v[i * 3 + k] * mi + this.v[j * 3 + k] * mj) / M; } for (let k = 0; k < NC; k++) this.c[i * NC + k] = (this.c[i * NC + k] * mi + this.c[j * NC + k] * mj) / M; this.T[i] = (this.T[i] * mi + this.T[j] * mj) / M; this.m[i] = M; }
  kill(i) { const l = --this.n; if (i === l) return; for (const [a, k] of [[this.x, 3], [this.v, 3], [this.a, 3], [this.ag, 3], [this.m, 1], [this.T, 1], [this.rho, 1], [this.c, NC], [this.age, 1]]) for (let q = 0; q < k; q++) a[i * k + q] = a[l * k + q]; }
  comp(i) { return Array.from(this.c.subarray(i * NC, i * NC + NC)); }
  cloud({ M = 200, R = 55, n = floor(this.cap * .62), comp = PRIMORDIAL, spin = .35, turb = .8, x = 0, y = 0, z = 0 } = {}) {
    n = min(n, this.cap - this.n); if (n < 1) return; const m = M / n, vs = sqrt(G0 * max(.05, this.g) * M / R), W = spin * vs / R;
    const w = Array.from({ length: 10 }, () => [0, 1, 2].map(() => (random() - .5) * 2)), ph = w.map(() => random() * 6.28);       // крупные вихри: из них рождаются волокна
    for (let i = 0; i < n; i++) {
      let px, py, pz; do { px = random() * 2 - 1; py = random() * 2 - 1; pz = random() * 2 - 1; } while (px * px + py * py + pz * pz > 1); py *= 1 - .35 * min(1, spin); px *= R; py *= R; pz *= R;
      let tx = 0, ty = 0, tz = 0; w.forEach((k, q) => { const s = sin((k[0] * px + k[1] * py + k[2] * pz) * (.05 + q * .012) + ph[q]) / (1 + q * .25); tx += k[1] * s; ty += k[2] * s; tz += k[0] * s; }); const tv = turb * vs * .42;
      this.addGas(x + px, y + py, z + pz, -pz * W + tx * tv, ty * tv, px * W + tz * tv, m, comp);
    }
  }
  addStar(m, comp, o) { const s = new Star(m, comp, { born: this.t, ...o }); if (m < .013 * this.g ** -1.5 || m < .013 && !(this.g > 0)) { s.stage = 'planet'; s.T = 600; s.R = .1; s.Tc = 1e4; } this.stars.push(s); return s; }
  removeStar(s) { this.stars = this.stars.filter(q => q !== s); }
  clear() { this.n = 0; this.stars = []; this.t = 0; this.years = 0; this.made = Object.fromEntries(SP.map(k => [k, 0])); this.log = { sn: 0, stars: 0 }; }
  eject(s, ej, m, speed, T, cone = null) {  // выброс вещества
    const n = clamp(floor(m / .12), 24, floor(this.cap * .14)); if (m <= 0) return; while (this.n + n > this.cap && this.n) this.recycle(); const tot = ej.reduce((a, b) => a + b, 0) || 1;
    for (let i = 0; i < n; i++) {
      const q = (i + .5) / n, u = 1 - 2 * q, th = i * 2.39996, r = sqrt(1 - u * u), d = [r * cos(th), u, r * sin(th)], k = speed * (.45 + .75 * random()), R0 = this.rAcc(s) + 1.5 + random(); if (cone) { const z = d[1]; d[0] *= cone; d[2] *= cone; d[1] = Math.sign(z || 1) * sqrt(max(0, 1 - d[0] ** 2 - d[2] ** 2)); }
      const inner = k < speed * .75, c = ej.map((v, j) => v * (j < 2 ? (inner ? .55 : 1.4) : (inner ? 1.5 : .6)) + 1e-12);     // тяжёлые элементы летят из глубины, поэтому медленнее
      const e = this.addGas(s.x + d[0] * R0, s.y + d[1] * R0, s.z + d[2] * R0, s.vx + d[0] * k, s.vy + d[1] * k, s.vz + d[2] * k, m / n, c, T); if (e >= 0) this.age[e] = -1.2;
    }
    for (let i = 0; i < NC; i++) this.made[SP[i]] += i > 1 ? ej[i] / tot * m : 0;
  }
  rAcc(s) { return clamp(.42 * cbrt(s.m * max(.05, this.g)) + .5, .7, 3.2); }
  visR(s) { return visualRadius(s); }

  // ------------------------------------------------------------------ гравитация газа: дерево Барнса — Хата
  build() {
    const t = this.tree, X = this.x, n = this.n; let lo = 1e9, hi = -1e9; for (let i = 0; i < n * 3; i++) { if (X[i] < lo) lo = X[i]; if (X[i] > hi) hi = X[i]; } const S = max(1, hi - lo) * 1.001, mid = (lo + hi) / 2;
    t.n = 1; t.s[0] = S; t.leaf[0] = -1; t.m[0] = 0; t.kid.fill(-1, 0, 8); const ox = this.ox ||= new Float32Array(this.cap * 12), cap = this.cap * 4 - 2; ox[0] = ox[1] = ox[2] = mid;
    const node = (p, o) => { const k = t.n++, h = t.s[p] / 4; t.s[k] = t.s[p] / 2; ox[k * 3] = ox[p * 3] + (o & 1 ? h : -h); ox[k * 3 + 1] = ox[p * 3 + 1] + (o & 2 ? h : -h); ox[k * 3 + 2] = ox[p * 3 + 2] + (o & 4 ? h : -h); t.leaf[k] = -1; t.m[k] = 0; t.kid.fill(-1, k * 8, k * 8 + 8); t.kid[p * 8 + o] = k; return k; };
    const oct = (k, i) => (X[i * 3] > ox[k * 3] ? 1 : 0) | (X[i * 3 + 1] > ox[k * 3 + 1] ? 2 : 0) | (X[i * 3 + 2] > ox[k * 3 + 2] ? 4 : 0);
    this.next.fill(-1, 0, n);
    for (let i = 0; i < n; i++) {
      let k = 0, d = 0; for (;;) {
        const lf = t.leaf[k]; if (t.m[k] === 0 && lf < 0) { t.leaf[k] = i; t.m[k] = 1; break; }
        if (lf >= 0) { if (++d > 22 || t.n > cap) { this.next[i] = lf; t.leaf[k] = i; break; } t.leaf[k] = -2; let j = lf, o = oct(k, j), q = node(k, o); t.leaf[q] = j; t.m[q] = 1; }
        const o = oct(k, i); let q = t.kid[k * 8 + o]; if (q < 0) { if (t.n > cap) { break; } q = node(k, o); } k = q;
      }
    }
    for (let k = t.n - 1; k >= 0; k--) {      // центры масс снизу вверх
      let m = 0, x = 0, y = 0, z = 0; if (t.leaf[k] >= 0) for (let i = t.leaf[k]; i >= 0; i = this.next[i]) { const w = this.m[i]; m += w; x += w * X[i * 3]; y += w * X[i * 3 + 1]; z += w * X[i * 3 + 2]; } else for (let o = 0; o < 8; o++) { const q = t.kid[k * 8 + o]; if (q >= 0) { const w = t.m[q]; m += w; x += w * t.cx[q]; y += w * t.cy[q]; z += w * t.cz[q]; } }
      t.m[k] = m; if (m > 0) { t.cx[k] = x / m; t.cy[k] = y / m; t.cz[k] = z / m; }
    }
  }
  gravity(from, to) {                      // ускорение без множителя G
    const t = this.tree, X = this.x, A = this.ag, st = this.stack ||= new Int32Array(1024), e2 = 2.6, th = .85;
    for (let i = from; i < to; i++) {
      const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; let ax = 0, ay = 0, az = 0, p = 0; st[p++] = 0;
      while (p) { const k = st[--p], m = t.m[k]; if (m <= 0) continue; const dx = t.cx[k] - x, dy = t.cy[k] - y, dz = t.cz[k] - z, d2 = dx * dx + dy * dy + dz * dz, s = t.s[k]; if (t.leaf[k] >= 0 || s * s < th * th * d2) { const q = d2 + e2, f = m / (q * sqrt(q)); ax += f * dx; ay += f * dy; az += f * dz; } else for (let o = 0; o < 8; o++) { const c = t.kid[k * 8 + o]; if (c >= 0) st[p++] = c; } }
      A[i * 3] = ax; A[i * 3 + 1] = ay; A[i * 3 + 2] = az;
    }
  }
  // ------------------------------------------------------------------ давление и вязкость (SPH)
  press(T) { return T < 250 ? T : min(1000, 250 + (T - 250) * .02 + max(0, this.Tgas - 250)); }      // горячий газ быстро высвечивает энергию, поэтому давит слабее
  hydro() {
    const n = this.n, X = this.x, V = this.v, A = this.a, rho = this.rho, M = this.m, head = this.head; head.clear(); const nx = this.next, key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512), cell = this.cell ||= new Int32Array(this.cap * 3);
    for (let i = 0; i < n; i++) { const a = floor(X[i * 3] / H), b = floor(X[i * 3 + 1] / H), c = floor(X[i * 3 + 2] / H); cell[i * 3] = a; cell[i * 3 + 1] = b; cell[i * 3 + 2] = c; const k = key(a, b, c), h = head.get(k); nx[i] = h === undefined ? -1 : h; head.set(k, i); }
    const P = this.pairs ||= []; let np = 0; const cnt = this.cnt ||= new Uint8Array(this.cap); cnt.fill(0, 0, n); for (let i = 0; i < n; i++) rho[i] = M[i] * WK * H2 ** 3;
    for (let i = 0; i < n; i++) {
      const a = cell[i * 3], b = cell[i * 3 + 1], c = cell[i * 3 + 2]; let left = 40 - cnt[i]; if (left <= 0) continue;
      for (let q = 0; q < 27 && left > 0; q++) { let j = head.get(key(a + q % 3 - 1, b + floor(q / 3) % 3 - 1, c + floor(q / 9) - 1)); while (j !== undefined && j >= 0) { if (j > i) { const dx = X[i * 3] - X[j * 3], dy = X[i * 3 + 1] - X[j * 3 + 1], dz = X[i * 3 + 2] - X[j * 3 + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 < H2) { const w = WK * (H2 - d2) ** 3; rho[i] += M[j] * w; rho[j] += M[i] * w; P[np++] = i; P[np++] = j; cnt[j]++; if (--left <= 0) break; } } j = nx[j]; } }
    }
    A.fill(0, 0, n * 3); const dtv = 1;
    for (let k = 0; k < np; k += 2) {
      const i = P[k], j = P[k + 1], dx = X[i * 3] - X[j * 3], dy = X[i * 3 + 1] - X[j * 3 + 1], dz = X[i * 3 + 2] - X[j * 3 + 2], d = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4, ci = KS * this.press(this.T[i]), cj = KS * this.press(this.T[j]);
      let f = -(ci / rho[i] + cj / rho[j]) * GK * (H - d) ** 2 / d; const vr = ((V[i * 3] - V[j * 3]) * dx + (V[i * 3 + 1] - V[j * 3 + 1]) * dy + (V[i * 3 + 2] - V[j * 3 + 2]) * dz) / d;
      if (vr < 0) { const mu = H * vr * .5 / d, vis = (-.8 * sqrt((ci + cj) / 2) * mu * .5 + 1.2 * mu * mu) / ((rho[i] + rho[j]) / 2); f += min(vis, 60 / ((M[i] + M[j]) * 1)) * -GK * (H - d) ** 2 / d; const heat = min(400, vr * vr * .6) * .02; this.T[i] += heat; this.T[j] += heat; }
      f *= dtv; const fi = f * M[j], fj = f * M[i]; A[i * 3] += fi * dx; A[i * 3 + 1] += fi * dy; A[i * 3 + 2] += fi * dz; A[j * 3] -= fj * dx; A[j * 3 + 1] -= fj * dy; A[j * 3 + 2] -= fj * dz;
    }
  }

  // ------------------------------------------------------------------ шаг
  step(dt) {
    dt = min(dt, .05); this.dt = dt; this.t += dt; this.tick++; const G = G0 * this.g, n = this.n, X = this.x, V = this.v, A = this.a, Ag = this.ag, S = this.stars;
    if (n) { if (this.g > 0) { if (this.tick % 3 === 1 || !this.tree.n) this.build(); const q = Math.ceil(n / 3), f = (this.tick % 3) * q; this.gravity(min(f, n), min(n, f + q)); } this.hydro(); }
    const W = this.well, hot = S.filter(s => s.burning && s.L > 800 || s.compact && s.stage !== 'wd' && s.acc > .05).map(s => ({ x: s.x, y: s.y, z: s.z, L: s.burning ? s.L : 4e4 * s.m ** .5 * min(1, s.acc * 3) }));
    for (const s of S) { s.gx = s.gy = s.gz = 0; }
    for (let i = 0; i < n; i++) {
      const j = i * 3; let ax = A[j] + G * Ag[j], ay = A[j + 1] + G * Ag[j + 1], az = A[j + 2] + G * Ag[j + 2]; const x = X[j], y = X[j + 1], z = X[j + 2];
      for (const s of S) { const dx = s.x - x, dy = s.y - y, dz = s.z - z, q = dx * dx + dy * dy + dz * dz + .8, r = sqrt(q), f = G / (q * r); ax += f * s.m * dx; ay += f * s.m * dy; az += f * s.m * dz; const b = f * this.m[i]; s.gx -= b * dx; s.gy -= b * dy; s.gz -= b * dz; }
      for (const s of hot) {                 // свет и ветер массивных звёзд разгоняют и греют газ
        const dx = x - s.x, dy = y - s.y, dz = z - s.z, r2 = dx * dx + dy * dy + dz * dz + 4, Rs = clamp(3.2 * s.L ** .19, 5, 46); if (r2 < Rs * Rs) { this.T[i] += (9000 - this.T[i]) * min(1, dt * 2); const f = 3.4 * Rs / r2; ax += f * dx; ay += f * dy; az += f * dz; }
      }
      if (W) { const dx = W.x - x, dy = W.y - y, dz = W.z - z, q = dx * dx + dy * dy + dz * dz + 9, f = W.k * 900 / (q * sqrt(q)) * min(1, q / 60); ax += f * dx; ay += f * dy; az += f * dz; if (W.k > 0) { V[j] *= 1 - dt * .5; V[j + 1] *= 1 - dt * .5; V[j + 2] *= 1 - dt * .5; } }
      { // гало тёмной материи держит газ внутри галактики, а разреженная среда тормозит быстрые выбросы
        const r2 = x * x + y * y + z * z, f = -42 * this.halo * this.g * r2 / (r2 + 6400) ** 2; ax += f * x; ay += f * y; az += f * z; const v = sqrt(V[j] ** 2 + V[j + 1] ** 2 + V[j + 2] ** 2); if (v > 6) { const k = max(.5, 1 - .021 * v * dt); V[j] *= k; V[j + 1] *= k; V[j + 2] *= k; }
      }
      const a2 = ax * ax + ay * ay + az * az; if (a2 > 9e4) { const k = 300 / sqrt(a2); ax *= k; ay *= k; az *= k; } V[j] += ax * dt; V[j + 1] += ay * dt; V[j + 2] += az * dt; X[j] += V[j] * dt; X[j + 1] += V[j + 1] * dt; X[j + 2] += V[j + 2] * dt;
      this.T[i] += (this.Tgas - this.T[i]) * min(1, dt * (this.T[i] > 1000 ? .22 : .5)); this.age[i] += dt; if (!(X[j] === X[j])) { X[j] = X[j + 1] = X[j + 2] = 250; V[j] = V[j + 1] = V[j + 2] = 0; }
    }
    this.bodies(dt, G);
    for (let i = this.n - 1; i >= 0; i--) { const j = i * 3; if (X[j] ** 2 + X[j + 1] ** 2 + X[j + 2] ** 2 > BOUND * BOUND) this.kill(i); }
    if (this.accretion) this.accrete(); if (this.g > 0 && this.tick % 5 === 0) this.formStars();
    for (const s of [...this.stars]) for (const e of evolve(s, dt, this.g, this.nuc)) this.handle(e);
    this.years += dt * 1e6;
  }
  bodies(dt, G) {
    const S = this.stars, sub = clamp(Math.ceil(S.length > 1 ? 4 : 1), 1, 4), h = dt / sub, W = this.well;
    for (let q = 0; q < sub; q++) {
      for (const s of S) { s.ax = s.gx; s.ay = s.gy; s.az = s.gz; if (W && W.stars) { const dx = W.x - s.x, dy = W.y - s.y, dz = W.z - s.z, r2 = dx * dx + dy * dy + dz * dz + 25, f = W.k * 500 / (r2 * sqrt(r2)); s.ax += f * dx; s.ay += f * dy; s.az += f * dz; } }
      for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
        const a = S[i], b = S[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, r2 = dx * dx + dy * dy + dz * dz + (a.compact && b.compact ? .04 : a.m > .05 && b.m > .05 ? 2.2 : .3), r = sqrt(r2), f = G / (r2 * r); a.ax += f * b.m * dx; a.ay += f * b.m * dy; a.az += f * b.m * dz; b.ax -= f * a.m * dx; b.ay -= f * a.m * dy; b.az -= f * a.m * dz;
        if (a.compact && b.compact && r < 26) {  // гравитационные волны уносят энергию орбиты; формула Петерса, ускоренная для глаз
          const vx = b.vx - a.vx, vy = b.vy - a.vy, vz = b.vz - a.vz, v2 = vx * vx + vy * vy + vz * vz, E = v2 / 2 - G * (a.m + b.m) / r; if (E < 0) { const k = clamp(.035 + 1.1 / r2, 0, 1.2) * h, mu = 1 / (a.m + b.m); a.vx += vx * k * b.m * mu; a.vy += vy * k * b.m * mu; a.vz += vz * k * b.m * mu; b.vx -= vx * k * a.m * mu; b.vy -= vy * k * a.m * mu; b.vz -= vz * k * a.m * mu; a.gw = b.gw = 1; }
        }
      }
      for (const s of S) { if (s.held) { s.vx = s.vy = s.vz = 0; continue; } s.vx += s.ax * h; s.vy += s.ay * h; s.vz += s.az * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; }
    }
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const a = S[i], b = S[j], r = hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (r > (this.visR(a) + this.visR(b)) * (a.compact && b.compact ? .7 : a.m < .02 || b.m < .02 ? .8 : .3)) continue; const [p, q] = a.m >= b.m ? [a, b] : [b, a], M = p.m + q.m;
      for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) p[k] = (p[k] * p.m + q[k] * q.m) / M; p.spin += q.m / M * 1.5; this.removeStar(q); this.handle(merge(p, q, this.g, this.nuc)); return;
    }
    for (const s of [...S]) { const r = hypot(s.x, s.y, s.z); if (r > BOUND * 1.15) { this.removeStar(s); this.emit('left', { s }); } if (this.tick % 4 === 0) { s.trail.push(s.x, s.y, s.z); if (s.trail.length > 540) s.trail.splice(0, 3); } }
  }
  accrete() {
    const X = this.x, V = this.v, G = G0 * this.g; for (const s of this.stars) {
      if (s.stage === 'planet' && s.m < 1e-3) continue; const R = this.rAcc(s), R2 = R * R, lim = (s.quota = min(.9 + s.m * .1, (s.quota || 0) + (.35 + .05 * s.m) * this.dt)); let got = 0; for (let i = this.n - 1; i >= 0; i--) {
        const j = i * 3, dx = X[j] - s.x, dy = X[j + 1] - s.y, dz = X[j + 2] - s.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R2 || this.age[i] < 0) continue; const vx = V[j] - s.vx, vy = V[j + 1] - s.vy, vz = V[j + 2] - s.vz; if ((vx * vx + vy * vy + vz * vz) / 2 > G * s.m / sqrt(d2 + .1) * 1.6 + 2) continue;
        if (got >= lim) { this.T[i] = max(this.T[i], 5000); const k = 3 / sqrt(d2 + .5); V[j] -= dx * k; V[j + 1] -= dy * k; V[j + 2] -= dz * k; continue; }    // предел Эддингтона: лишнее отбрасывает излучение
        const m = this.m[i], M = s.m + m; s.vx = (s.vx * s.m + V[j] * m) / M; s.vy = (s.vy * s.m + V[j + 1] * m) / M; s.vz = (s.vz * s.m + V[j + 2] * m) / M; s.add(m, this.comp(i)); got += m; s.quota -= m; this.kill(i);
      }
      if (got) { s.acc = min(3, (s.acc || 0) + got / s.m * 14); s.spin = min(6, s.spin + got / s.m * .4); if (s.stage === 'ms' && s.x0 !== undefined) { s.x0 += got * .7; s.p *= 1 - got / s.m * .6; } if (s.stage === 'planet' || s.stage === 'bd') s.p = 0; } s.acc = (s.acc || 0) * .97;
    }
  }
  formStars() {                            // плотный сгусток тяжелее массы Джинса уже ничто не удержит
    if (this.stars.length > 60) return; const X = this.x, V = this.v, rho = this.rho, c2 = KS * min(900, this.Tgas), crit = max(PI * c2 / (G0 * this.g * 36), .004); let b = -1, best = crit;
    for (let i = 0; i < this.n; i++) if (rho[i] > best && this.T[i] < max(400, this.Tgas * 3) && this.age[i] > .5) { const j = i * 3; let ok = true; for (const s of this.stars) { const R = this.rAcc(s) * 2 + 1.5; if ((s.x - X[j]) ** 2 + (s.y - X[j + 1]) ** 2 + (s.z - X[j + 2]) ** 2 < R * R) { ok = false; break; } } if (ok) { best = rho[i]; b = i; } }
    if (b < 0) return; const x = X[b * 3], y = X[b * 3 + 1], z = X[b * 3 + 2], ids = []; let M = 0; for (let i = 0; i < this.n; i++) { const j = i * 3; if ((X[j] - x) ** 2 + (X[j + 1] - y) ** 2 + (X[j + 2] - z) ** 2 < 5.3) { ids.push(i); M += this.m[i]; } }
    if (M < .012 || ids.length < 2) return; const comp = new Array(NC).fill(0), p = [0, 0, 0], v = [0, 0, 0]; for (const i of ids) { const w = this.m[i] / M; for (let k = 0; k < 3; k++) { p[k] += X[i * 3 + k] * w; v[k] += V[i * 3 + k] * w; } for (let k = 0; k < NC; k++) comp[k] += this.c[i * NC + k] * w; }
    for (const i of ids.sort((a, q) => q - a)) this.kill(i); const s = this.addStar(M, comp, { x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2] }); this.log.stars++; this.emit('birth', { s });
  }
  handle(e) {
    const s = e.s, boost = clamp(this.g, .4, 3) ** .25;
    if (e.k === 'disperse') { this.removeStar(s); this.eject(s, s.comp, s.m, 9, 6000); this.emit('disperse', e); return; }
    if (e.k === 'wind') { if ((s.wind = (s.wind || 0) + e.m) > .02 * s.m && this.n < this.cap - 40) { const c = s.comp.map((v, i) => i === 2 || i === 10 ? v * 1.5 : v); this.eject(s, c, s.wind, 5, 2500); s.m -= s.wind; s.comp = s.comp.map(v => v * (1 - s.wind / (s.m + s.wind))); s.wind = 0; } return; }
    if (e.k === 'heflash') s.flash = 1.5;
    if (e.gone) this.removeStar(s); const sp = { sn2: 34, sn1a: 42, pisn: 48, kilonova: 60, pn: 7.5, failed: 5, dark: 16, aic: 22, tidal: 14 }[e.k]; if (sp && e.ej) this.eject(s, e.ej, e.m, sp * boost, { pn: 12000, failed: 4000, tidal: 12000 }[e.k] || 60000, e.k === 'kilonova' ? .75 : e.k === 'tidal' ? null : null);
    if (['sn2', 'sn1a', 'pisn', 'kilonova', 'dark', 'aic'].includes(e.k)) { this.log.sn++; if (e.k === 'sn2' && !e.bh) { const u = random() * 6.28; s.vx += cos(u) * 2.2; s.vz += sin(u) * 2.2; s.vy += (random() - .5) * 2; } this.shock(s, e.k === 'kilonova' ? 14 : 26); }
    this.emit(e.k, e);
  }
  shock(s, k) { for (let i = 0; i < this.n; i++) { if (this.age[i] < 0) continue; const j = i * 3, dx = this.x[j] - s.x, dy = this.x[j + 1] - s.y, dz = this.x[j + 2] - s.z, r = sqrt(dx * dx + dy * dy + dz * dz) + 1; if (r > 60) continue; const f = k / (1 + r * .25); this.v[j] += dx / r * f; this.v[j + 1] += dy / r * f; this.v[j + 2] += dz / r * f; this.T[i] += 5000 / (1 + r * .1); } }
  circular(m, x, y, z, vx = 0, vy = 0, vz = 0) {        // скорость круговой орбиты вокруг ближайшего притягивающего тела
    let b = null, f = 0; for (const s of this.stars) { const d2 = (s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2; if (s.m / d2 > f) { f = s.m / d2; b = s; } } if (!b || b.m < m * .5) return { v: [vx, vy, vz], b: null }; const d = [x - b.x, y - b.y, z - b.z], r = hypot(...d), v = sqrt(G0 * this.g * (b.m + m) / r), t = [-d[2], 0, d[0]], l = hypot(...t) || 1; return { v: [b.vx + t[0] / l * v, b.vy, b.vz + t[2] / l * v], b };
  }
  stats() { let gas = 0; const c = new Array(NC).fill(0); let hot = 0; for (let i = 0; i < this.n; i++) { gas += this.m[i]; if (this.T[i] > 4000) hot += this.m[i]; for (let k = 0; k < NC; k++) c[k] += this.c[i * NC + k] * this.m[i]; } let st = 0; for (const s of this.stars) { st += s.m; if (s.stage !== 'bh' && s.stage !== 'ns') s.comp.forEach((v, k) => { c[k] += v; }); } return { gas, stars: st, comp: c, Z: metallicity(c), hot }; }
  limits() { return limits(this.g, this.nuc); }
}
// Радиус на экране: степень 1/3 от настоящего, иначе рядом нельзя показать гиганта и пульсар.
export function visualRadius(s) {
  if (s.stage === 'bh') return clamp(.34 * cbrt(s.m), .45, 3.2); if (s.stage === 'ns') return .32; if (s.stage === 'wd') return .42; if (s.stage === 'planet') return clamp(.40 + 1.5 * cbrt(s.m), .42, .8); return clamp(.95 * s.R ** .36, .5, 8);
}
