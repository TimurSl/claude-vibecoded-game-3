// Вещество, парящее вокруг зонда. Частицы, ушедшие за горизонт, возвращаются с другой стороны.
import { MOL, Z_OF, EL, ISOTOPES, MAIN_A, formula, isoText } from '../core/data.js';
import { shape } from '../sim/chamber.js';
import { ionicity } from '../core/bonds.js';
import { CELL } from '../render/batch.js';

export const RANGE = 54;
const SC = 1.9;                            // в полёте частицы крупнее, чтобы их было видно издалека
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

// Редкие изотопы встречаются по природной распространённости (с небольшой поправкой, чтобы их можно было найти).
function pickIsotope(z) {
  const l = ISOTOPES[z].filter(n => n.ab); if (l.length < 2) return MAIN_A[z];
  const w = l.map(n => (n.ab / 100) ** .6), s = w.reduce((a, b) => a + b, 0); let r = Math.random() * s;
  for (let i = 0; i < l.length; i++) if ((r -= w[i]) <= 0) return l[i].a;
  return MAIN_A[z];
}
export class Field {
  constructor() { this.items = []; }
  load(region, center) {
    this.region = region; this.items = [];
    const e = Object.entries(region.mix), tot = e.reduce((s, x) => s + x[1], 0); this.pick = () => { let r = Math.random() * tot; for (const [k, w] of e) if ((r -= w) <= 0) return k; return e[0][0]; };
    for (let i = 0; i < region.count * 1.25; i++) this.items.push(this.make(center, true));
  }
  make(c, anywhere, force) {
    const id = force || this.pick(), it = { id, mol: !!MOL[id] };
    if (it.mol) { it.s = shape(id); it.name = MOL[id].n; it.f = formula(id); it.r = Math.max(1.4, ...MOL[id].a.map((_, i) => Math.hypot(it.s[i * 3], it.s[i * 3 + 1], it.s[i * 3 + 2]) + .6)); it.m = MOL[id].a.reduce((s, a) => s + MAIN_A[a[0]], 0); }
    else if (id === 'n') { it.z = 0; it.a = 1; it.name = 'Нейтрон'; it.f = 'n'; it.r = .7; it.m = 1; }
    else { it.z = Z_OF[id]; it.a = pickIsotope(it.z); it.name = EL[it.z].n + (it.a !== MAIN_A[it.z] ? '-' + it.a : ''); it.f = isoText(it.z, it.a); it.r = .42 * EL[it.z].rv; it.m = it.a; }
    const d = anywhere ? RANGE * (.12 + .88 * Math.cbrt(Math.random())) : RANGE * .97, u = rnd(), t = Math.random() * 6.2832, s = Math.sqrt(1 - u * u);
    it.x = c.x + d * s * Math.cos(t); it.y = c.y + d * u; it.w = c.z + d * s * Math.sin(t);
    const v = 1.6 / Math.sqrt(it.m) * (.5 + Math.random()) * Math.min(3, .5 + Math.log10(this.region.T) * .5);
    it.vx = rnd(v); it.vy = rnd(v); it.vw = rnd(v); it.ax = rnd(); it.ay = rnd(); it.az = rnd(); it.sp = rnd(.7); it.ph = Math.random() * 6; it.born = 0;
    return it;
  }
  step(dt, c, avoid) {
    for (const it of this.items) {
      it.born = Math.min(1, it.born + dt * 1.4); it.ph += it.sp * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.w += it.vw * dt;
      if (it.pull) { it.vx *= 1 - dt * 2.5; it.vy *= 1 - dt * 2.5; it.vw *= 1 - dt * 2.5; }
      const dx = it.x - c.x, dy = it.y - c.y, dz = it.w - c.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > RANGE * RANGE) { const k = 1.96 * RANGE / Math.sqrt(d2) * .99; it.x -= dx * k; it.y -= dy * k; it.w -= dz * k; it.born = 0; it.vx *= .5; it.vy *= .5; it.vw *= .5; }
      if (avoid) { const ax = it.x - avoid.x, ay = it.y - avoid.y, az = it.w - avoid.z, l = Math.hypot(ax, ay, az) || 1, R = avoid.r + 4 + it.r; if (l < R) { it.x += ax / l * (R - l); it.y += ay / l * (R - l); it.w += az / l * (R - l); } }
      it.d = Math.sqrt(d2);
    }
  }
  replace(it, c) { const i = this.items.indexOf(it); if (i >= 0) this.items[i] = this.make(c, false); }
  // Ближайшая к лучу частица в узком конусе.
  aim(o, d, maxAng = .05, maxD = 55) {
    let best = null, bs = 1e9;
    for (const it of this.items) {
      const x = it.x - o.x, y = it.y - o.y, z = it.w - o.z, l = Math.hypot(x, y, z); if (l > maxD) continue;
      const ang = Math.acos(Math.min(1, (x * d.x + y * d.y + z * d.z) / l)) - Math.atan(it.r * 1.4 / l); if (ang < maxAng && ang * 60 + l * .05 < bs) { bs = ang * 60 + l * .05; best = it; }
    }
    return best;
  }
  draw(R, cam, sel, mask = null) {          // mask: в режиме камеры не рисуем то, что перед ней и позади неё
    for (const it of this.hero ? [this.hero, ...this.items] : this.items) {
      if (mask) { const x = it.x - cam.x, y = it.y - cam.y, z = it.w - cam.z, l = Math.hypot(x, y, z); if (l < mask.d || (x * mask.x + y * mask.y + z * mask.z) / l > mask.cos) continue; }
      const fade = Math.min(1, Math.max(0, (RANGE - it.d) / 9)) * it.born; if (fade <= .02) continue;
      const S = it === sel ? 1 : 0;
      if (!it.mol) {
        const r = it.r * SC * fade; R.atom(it.x, it.y, it.w, r, it.z, 0, 0, S);
        if (it.d < 46) R.label(it.x, it.y, it.w, r, it.z ? (it.z === 1 && it.a === 2 ? CELL.D : it.z - 1) : CELL.n, .72);
        continue;
      }
      const m = MOL[it.id], n = m.a.length, L = Math.hypot(it.ax, it.ay, it.az) || 1, kx = it.ax / L, ky = it.ay / L, kz = it.az / L, c = Math.cos(it.ph), s = Math.sin(it.ph), sc = SC * fade, P = [];
      for (let i = 0; i < n; i++) { const x = it.s[i * 3], y = it.s[i * 3 + 1], z = it.s[i * 3 + 2], dt = (kx * x + ky * y + kz * z) * (1 - c); P.push([it.x + sc * (x * c + (ky * z - kz * y) * s + kx * dt), it.y + sc * (y * c + (kz * x - kx * z) * s + ky * dt), it.w + sc * (z * c + (kx * y - ky * x) * s + kz * dt)]); }
      for (let i = 0; i < n; i++) { const z = m.a[i][0], r = .3 * EL[z].rv * (z === 1 ? .85 : 1) * sc; R.atom(...P[i], r, z, 0, 0, S); if (it.d < 34 && (n < 14 || it === this.hero)) R.label(...P[i], r, z - 1, .72); }
      for (const [a, b, o, ar] of m.b) R.bond(P[a], P[b], m.a[a][0], m.a[b][0], o, ar, ionicity(m.a[a][0], m.a[b][0]) > .5, cam, sc);
    }
  }
}
