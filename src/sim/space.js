// Химия в открытом космосе. Газ — клубы: у каждого свой состав, температура и радиус. Твёрдое и жидкое — глыбы.
// Соседние клубы перемешиваются и греют друг друга, реакции идут по тому же каталогу, что и в камере,
// а быстрый выброс тепла рождает ударную волну, которая толкает, греет и поджигает всё вокруг.
import { EL, MOL, Z_OF, RX, isMetal } from '../core/data.js';
import { props, boilingT, reactionStatus } from '../core/thermo.js';
import { blast, formationH } from '../core/estimate.js';

const { min, max, hypot, cbrt, exp, random, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), rnd = (a = 1) => (random() * 2 - 1) * a;
export const TNT = 4184;                   // кДж в килограмме тротила
const CP = .042, VAC = 1e-6;               // теплоёмкость моля газа, кДж/К; давление, при котором испаряется лёд в космосе, атм
const ON = RX.filter(r => !r.r.C60 && !r.P).map(r => ({ r, l: Object.entries(r.l), o: Object.entries(r.r), s: Object.values(r.l).reduce((a, b) => a + b, 0) }));
export const weight = id => MOL[id] ? MOL[id].a.reduce((s, [z]) => s + EL[z].w, 0) : EL[Z_OF[id]].w;
const BM = new Map();                      // взрывчатость вещества: { Q кДж/г, g 0–4, pr продукты }
export function boom(id) { const m = MOL[id]; if (!m) return null; if (BM.get(id)?.m === m) return BM.get(id); const b = m.a.reduce((s, a) => s + a[1], 0) || m.a.some(([z]) => isMetal(z)) && !m.own ? { g: 0, Q: 0, pr: {} } : blast(m, m.hf ?? formationH(m)); b.m = m; b.M = weight(id); BM.set(id, b); return b; }
const DET = [1e9, 760, 560, 430, 330], HIT = [9, .8, .5, .28, .12];      // при какой температуре и от какого удара срабатывает
const SUBL = new Map(), vapT = id => { const m = MOL[id]; if (SUBL.has(id) && !m?.own) return SUBL.get(id); const p = props(id), t = p.tb ? boilingT(p, VAC) : 20; SUBL.set(id, t); return t; };
export const heatV = id => { const p = props(id); return p.hv || (p.tb ? .088 * p.tb : 10); };
export const isGas = id => (props(id).tb || 0) < 300;
const sum = c => { let n = 0; for (const k in c) n += c[k]; return n; }, clean = c => { for (const k in c) if (c[k] < .004) delete c[k]; };

export class Space {
  constructor(emit = () => {}) { this.emit = emit; this.cap = 340; this.clear(); }
  clear() { this.puffs = []; this.chunks = []; this.waves = []; this.env = 60; this.t = 0; this.tick = 0; this.uid = 1; this.sig = new Map(); this.said = new Map(); }

  puff(x, y, z, c, T = 200, o = {}) { const p = { id: this.uid++, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, c: { ...c }, T, n: 0, r: 0, glow: 0, sp: 0, age: 0, by: o.by, nat: o.nat || 0, a: random() }; this.size(p); p.r = o.r || p.R * (o.nat ? .9 : .45); this.puffs.push(p); return p; }
  chunk(x, y, z, c, T = 80, o = {}) { const k = { id: this.uid++, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, c: { ...c }, T, n: 0, r: 0, ev: 0, glow: 0, kind: o.kind || '', hp: o.hp ?? 1, by: o.by, nat: o.nat || 0, a: random() * 6.28, w: rnd(.7), ax: [rnd(), rnd(), rnd()], fix: o.fix || 0, tag: o.tag || '', born: this.t }; this.bulk(k); if (o.r) k.r = o.r; this.chunks.push(k); return k; }
  size(p) { p.n = sum(p.c); p.R = min(8.5, (p.nat ? 2.45 : 2.2 + min(1.1, p.age * .09)) * cbrt(max(.05, p.n)) * (max(190, p.T) / 300) ** .24); p.key = Object.keys(p.c).sort().join(); }
  bulk(k) { k.n = sum(k.c); if (k.kind && !k.n) { k.r = { crate: 1.6, duck: 1.4, wall: 2.6, beacon: 1.4 }[k.kind] || 1.4; k.m = k.kind === 'wall' ? 60 : 8; return; } let m = 0, v = 0; for (const id in k.c) { const w = weight(id) * k.c[id]; m += w; v += k.c[id] * (.5 + weight(id) / 60); } k.m = max(2, m / 12); k.r = clamp(.62 * cbrt(max(.1, v)), .45, 4.2); k.main = Object.keys(k.c).sort((a, b) => k.c[b] - k.c[a])[0]; }
  liquid(k) { const p = k.main && props(k.main); return !!p && !!p.tm && k.T > p.tm && !p.sub; }

  // Реакции, для которых в смеси есть все виды реагентов
  list(key) { let l = this.sig.get(key); if (!l) { const s = new Set(key.split(',')); l = ON.filter(x => x.l.every(([k]) => s.has(k))); if (this.sig.size > 900) this.sig.clear(); this.sig.set(key, l); } return l; }
  pickRx(key, c, T, cats, spark) { let b = null, bw = 0; for (const x of this.list(key)) { const st = reactionStatus(x.r, T, 1, id => cats?.has(id) || !(id in x.r.l) && id in c, spark); if (!st.ok) continue; let q = Infinity; for (const [k, n] of x.l) q = min(q, c[k] / n); const w = q * (Math.abs(x.r.dH) + 40) * (x.r.only && spark ? 1.6 : 1) * (x.r.w || 1) * (x.r.dH > 0 ? .25 : 1); if (w > bw) { bw = w; b = x; b.q = q; } } return b; }
  apply(c, x, q) { for (const [k, n] of x.l) c[k] -= n * q; for (const [k, n] of x.o) c[k] = (c[k] || 0) + n * q; clean(c); }
  note(x, o) { const n = x.r.n, t = this.said.get(n) || -9; if (this.t - t > 1.2) { this.said.set(n, this.t); this.emit('rx', { r: x.r, x: o.x, y: o.y, z: o.z, by: o.by }); } }

  // Ударная волна. E в килоджоулях
  blast(x, y, z, E, o = {}) { const R = clamp(8 * cbrt(E / 250), 4, 42), s = min(2.6, .74 * cbrt(E / 250)); this.waves.push({ x, y, z, r: .5, R, s, E, by: o.by, hit: new Set(o.src ? [o.src.id] : []) }); this.emit('blast', { x, y, z, E, R, s, by: o.by, c: o.c }); }
  detonate(k, by) {
    if (k.dead) return; k.dead = 1; let E = 0; const c = {}; for (const id in k.c) { const b = boom(id); if (b?.g) { E += b.Q * b.M * k.c[id]; for (const p in b.pr) c[p] = (c[p] || 0) + b.pr[p] * k.c[id]; } else c[id] = (c[id] || 0) + k.c[id]; } const n = sum(c), parts = clamp(Math.round(n / 5), 1, 5); for (let i = 0; i < parts; i++) { const d = [rnd(), rnd(), rnd()], q = {}; for (const p in c) q[p] = c[p] / parts; this.puff(k.x + d[0], k.y + d[1], k.z + d[2], q, 2600, { vx: k.vx + d[0] * 9, vy: k.vy + d[1] * 9, vz: k.vz + d[2] * 9, by: by || k.by }).glow = 1; } this.blast(k.x, k.y, k.z, max(E, 60), { by: by || k.by, src: k, c: k.main });
  }
  grade(k) { let g = 0; for (const id in k.c) g = max(g, boom(id)?.g || 0); return g; }

  // ------------------------------------------------------------------ шаг
  step(dt) {
    this.t += dt; this.tick++; const P = this.puffs, K = this.chunks, slow = this.tick % 3 === 0, h = dt * 3;
    // соседи ищутся по кубикам пространства
    const G = this.grid = new Map(), C = 9, cell = (x, y, z) => ((Math.floor(x / C) * 73856093) ^ (Math.floor(y / C) * 19349663) ^ (Math.floor(z / C) * 83492791)); for (const p of P) { const k = cell(p.x, p.y, p.z); let l = G.get(k); if (!l) G.set(k, l = []); l.push(p); p.gc = k; }
    const near = (x, y, z, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const l = G.get(cell(x + i * C, y + j * C, z + k * C)); if (l) for (const p of l) f(p); } }; this.near = near;
    for (const p of P) near(p.x, p.y, p.z, q => {
      if (q.id <= p.id || q.dead || p.dead) return; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = hypot(dx, dy, dz) || .01, R = p.r + q.r; if (d > R * .95) return; const ov = 1 - d / (R * .95);
      const f = ov * dt * ((p.key === q.key ? 2.2 : 0) + 11 * min(3, max(0, p.T + q.T - 500) / 1600)) / d, a = f / (.4 + p.n * .2), b = f / (.4 + q.n * .2); p.vx -= dx * a; p.vy -= dy * a; p.vz -= dz * a; q.vx += dx * b; q.vy += dy * b; q.vz += dz * b;
      if (!slow) return; const m = min(.3, ov * h * (4.2 + min(3, (p.T + q.T) / 1200))); let df = p.key !== q.key; if (!df) for (const k in p.c) if (Math.abs(p.c[k] / p.n - (q.c[k] || 0) / q.n) > .05) { df = true; break; } if (df || Math.abs(p.T - q.T) > 8) { const tn = p.n + q.n || 1, E = (p.n * p.T + q.n * q.T); if (df) { const ks = new Set([...Object.keys(p.c), ...Object.keys(q.c)]); for (const k of ks) { const x = p.c[k] || 0, y = q.c[k] || 0, w = (x + y) * .5, u = (w - x) * m; p.c[k] = x + u; q.c[k] = y - u; } clean(p.c); clean(q.c); this.size(p); this.size(q); } if (!p.by !== !q.by) { if (q.by && q.T > p.T + 150) p.by = q.by; else if (p.by && p.T > q.T + 150) q.by = p.by; } const T = E / tn, g = min(.5, m * 2.1); p.T += (T - p.T) * g; q.T += (T - q.T) * g; const e2 = p.n * p.T + q.n * q.T; if (e2 > 0) { const s = E / e2; p.T *= s; q.T *= s; } }
    });
    if (slow) this.burn(h);
    for (const k of K) if (!k.dead) this.solid(k, dt, near);
    if (slow) this.touch(h);
    this.shock(dt);
    // движение и остывание
    const env = this.env; for (const p of P) { const e = exp(-dt * .55); p.vx *= e; p.vy *= e; p.vz *= e; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const x = p.T / 3000; p.T += (env - p.T) * min(1, dt * (.045 + .5 * x * x * x)); p.r += (p.R - p.r) * min(1, dt * 5); p.glow = max(0, p.glow - dt * 1.5); p.sp = max(0, p.sp - dt); p.age += dt; if (slow) { if (!p.nat && p.age > 25 || p.n < .3) { const q = exp(-h * (p.n < .3 ? .5 : .035)); for (const k in p.c) p.c[k] *= q; clean(p.c); } this.size(p); if (p.n < .06) p.dead = 1; } }
    for (const k of K) { if (!k.fix) { const e = exp(-dt * .18); k.vx *= e; k.vy *= e; k.vz *= e; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; } k.a += k.w * dt; k.glow = max(0, k.glow - dt * 1.4); const x = k.T / 2600; if (k.n) k.T += (env - k.T) * min(1, dt * (.006 + .10 * x * x * x) / cbrt(max(.5, k.n))); if (k.kind && k.T > 900) this.wreck(k, k.hot); }
    this.puffs = P.filter(p => !p.dead); this.chunks = K.filter(k => !k.dead); if (this.puffs.length > this.cap) this.merge();
  }
  // Горение внутри клубов. Готовая богатая смесь взрывается целиком, бедная или холодная тихо горит
  burn(h) {
    for (const p of this.puffs) {
      if (p.dead || !p.key.includes(',') && !this.list(p.key).length) continue; const spark = p.sp > 0, x = this.pickRx(p.key, p.c, p.T, p.cat, spark); p.cat = null; if (!x) continue; const dH = x.r.dH, dens = -dH * x.q / max(.1, p.n), E = -dH * x.q;
      if (dens > 85 && E > 240) { const q = x.q * .92; if (x.r.dH < 0) p.sp = 0; this.apply(p.c, x, q); p.T = min(4200, p.T + E * .92 / (CP * p.n)); p.glow = 1.6; this.size(p); p.r = max(p.r, p.R * .7); this.note(x, p); this.blast(p.x, p.y, p.z, E * .92, { by: p.by, c: x.l[0][0] }); p.fl = x.l; continue; }
      const q = x.q * (1 - exp(-h * (dH < 0 ? 4.5 : 1.6))); this.apply(p.c, x, q); const dT = clamp(-dH * q / (CP * max(.3, p.n)), -120, 1400); p.T = clamp(p.T + dT, 15, 3900); if (dH < 0 && q * -dH > 1.5) { p.glow = min(1.3, p.glow + .35 + dT / 900); p.fl = x.l; } this.size(p); this.note(x, p);
    }
  }
  // Глыба: греется от газа, испаряется, реагирует поверхностью
  solid(k, dt, near) {
    const g = k.n ? this.grade(k) : 0; if (g && (k.T > DET[g] || k.arm > 1)) { this.detonate(k); return; } let cat = null; for (const id in k.c) if (!MOL[id] || id === 'MnO2' || id === 'Al2O3' || id === 'ZnO') (cat ||= []).push(id);
    const area = k.r * k.r * .9, slow = this.tick % 3 === 0; if (slow) near(k.x, k.y, k.z, p => {
      if (p.dead) return; const d = hypot(p.x - k.x, p.y - k.y, p.z - k.z), R = p.r * .85 + k.r; if (d > R) return; const w = min(1, (R - d) / k.r) * area, h = dt * 3; if (cat) (p.cat ||= new Set()), cat.forEach(c => p.cat.add(c));
      const q = (p.T - k.T) * min(.4, w * h * .22 * min(1, p.n)); if (k.n) { k.T += q / (1 + k.n * 1.5); p.T -= q / (1 + p.n) * .8; } else if (k.kind) k.T += q * .16; if (p.glow > .5) k.hot = p.by; if (!k.n) return;
      // поверхностная реакция: реагенты делятся между глыбой и газом
      const keys = [...new Set([...Object.keys(k.c), ...Object.keys(p.c)])]; const l = this.list(keys.sort().join()); if (!l.length) return; const mix = {}; for (const id of keys) mix[id] = (k.c[id] || 0) + (p.c[id] || 0); const T = max(k.T, p.T * .92); let x = null, bw = 0; for (const y of l) { if (!y.l.some(([id]) => id in k.c) || y.l.every(([id]) => id in p.c) || y.l.every(([id]) => id in k.c)) continue; const st = reactionStatus(y.r, T, 1, id => cat?.includes(id), p.sp > 0); if (!st.ok) continue; let m = Infinity; for (const [id, n] of y.l) m = min(m, mix[id] / n); const s = m * (Math.abs(y.r.dH) + 40); if (s > bw) { bw = s; x = y; x.q = m; } } if (!x) return;
      const m = min(x.q, .5 * w * h, .5); for (const [id, n] of x.l) { let u = n * m; const a = min(k.c[id] || 0, u); if (a) k.c[id] -= a; u -= a; if (u > 0) p.c[id] = max(0, (p.c[id] || 0) - u); } for (const [id, n] of x.o) p.c[id] = (p.c[id] || 0) + n * m; clean(k.c); clean(p.c); const E = -x.r.dH * m; p.T = clamp(p.T + E * .6 / (CP * max(.6, p.n)), 15, 3900); k.T = clamp(k.T + E * .4 / (.06 * max(1, k.n)), 15, 3400); if (E > 1) { p.glow = min(1.4, p.glow + .5); p.fl = x.l; k.glow = 1; } this.size(p); this.bulk(k); this.note(x, p); if (sum(k.c) < .15) k.dead = 1;
    }); if (k.dead || !k.n) return;
    if (slow) { const h = dt * 3, key = Object.keys(k.c).sort().join(), x = this.pickRx(key, k.c, k.T, cat && new Set(cat), k.sp > 0); k.sp = max(0, (k.sp || 0) - h); if (x) { const q = min(x.q, .55 * h * k.n); this.apply(k.c, x, q); k.T = clamp(k.T - x.r.dH * q / (.075 * max(1, k.n)), 15, 3300); k.glow = x.r.dH < 0 ? 1.2 : k.glow; this.note(x, k); for (const id in k.c) if (isGas(id)) { this.puff(k.x + rnd(k.r), k.y + rnd(k.r), k.z + rnd(k.r), { [id]: k.c[id] }, k.T, { by: k.by }); delete k.c[id]; } this.bulk(k); if (k.n < .15) { k.dead = 1; return; } } }
    // испарение прямо в пустоту: уносит тепло, поэтому струя сама себя остужает
    for (const id in k.c) { const tv = vapT(id); if (k.T <= tv) continue; const u = min(k.c[id], dt * .16 * area * min(3.5, (k.T / tv - 1) * 4)); k.c[id] -= u; k.ev += u; k.T -= heatV(id) * u / (.06 * max(.6, k.n)); (k.vap ||= {})[id] = (k.vap[id] || 0) + u; }
    if (k.ev > .55) { const l = hypot(rnd(), rnd(), rnd()) || 1, d = [rnd() / l, rnd() / l, rnd() / l]; let t = null, bd = k.r + 4; near(k.x, k.y, k.z, p => { const q = hypot(p.x - k.x, p.y - k.y, p.z - k.z); if (q < bd && p.n < 5 && !p.dead && p.age < 12) { bd = q; t = p; } }); if (t) { const n = t.n; for (const id in k.vap) t.c[id] = (t.c[id] || 0) + k.vap[id]; t.T = (t.T * n + max(k.T, 40) * k.ev) / (n + k.ev); this.size(t); } else this.puff(k.x + d[0] * k.r, k.y + d[1] * k.r, k.z + d[2] * k.r, k.vap, max(40, k.T), { vx: k.vx + d[0] * 3, vy: k.vy + d[1] * 3, vz: k.vz + d[2] * 3, by: k.by }); k.vap = {}; k.ev = 0; clean(k.c); this.bulk(k); if (k.n < .12) k.dead = 1; }
  }
  // Глыбы касаются друг друга: удар, нагрев, реакция между ними
  touch(h) {
    const K = this.chunks; for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j]; if (a.dead || b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz, R = a.r + b.r; if (d2 > R * R) continue; const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, nz = dz / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz, wa = a.fix ? 0 : 1 / a.m, wb = b.fix ? 0 : 1 / b.m, w = wa + wb; if (!w) continue; const s = (R - d) / w; a.x -= nx * s * wa; a.y -= ny * s * wa; a.z -= nz * s * wa; b.x += nx * s * wb; b.y += ny * s * wb; b.z += nz * s * wb;
      if (v < 0) { const J = -1.25 * v / w; a.vx -= nx * J * wa; a.vy -= ny * J * wa; a.vz -= nz * J * wa; b.vx += nx * J * wb; b.vy += ny * J * wb; b.vz += nz * J * wb; const hit = -v / 34; if (hit > .2) this.emit('bump', { x: a.x + nx * a.r, y: a.y + ny * a.r, z: a.z + nz * a.r, k: hit }); for (const k of [a, b]) if (k.n && hit > HIT[this.grade(k)] * 1.2) k.arm = 2; }
      if (!a.n || !b.n) { const s = a.n ? a : b, t = a.n ? b : a; if (s.n && t.kind && s.T > t.T) { t.T += (s.T - t.T) * min(.5, h * .5); t.hot = s.by; } continue; } const q = (a.T - b.T) * min(.4, h * .5); a.T -= q / (1 + a.n * .4); b.T += q / (1 + b.n * .4); const key = [...new Set([...Object.keys(a.c), ...Object.keys(b.c)])].sort().join(), l = this.list(key), T = max(a.T, b.T); let x = null; for (const y of l) if (y.l.some(([id]) => id in a.c && !(id in b.c)) && y.l.some(([id]) => id in b.c && !(id in a.c)) && reactionStatus(y.r, T, 1, () => false, (a.sp || 0) > 0 || (b.sp || 0) > 0).ok) { x = y; break; } if (!x) continue;
      let m = min(.9 * h * min(a.r, b.r) * 2, 1.2); for (const [id, n] of x.l) m = min(m, ((a.c[id] || 0) + (b.c[id] || 0)) / n); for (const [id, n] of x.l) { let u = n * m; for (const k of [a, b]) { const t = min(k.c[id] || 0, u); if (t) k.c[id] -= t; u -= t; } } const E = -x.r.dH * m, G = {}; for (const [id, n] of x.o) if (isGas(id) || (props(id).tb || 0) < 700) G[id] = (G[id] || 0) + n * m; else { const k = a.n > b.n ? a : b; k.c[id] = (k.c[id] || 0) + n * m; } const px = a.x + nx * a.r, py = a.y + ny * a.r, pz = a.z + nz * a.r, gn = sum(G); if (gn > .02) { const p = this.puff(px + rnd(), py + rnd(), pz + rnd(), G, clamp(T + E * .55 / (CP * gn), 40, 3300), { vx: rnd(4), vy: rnd(4), vz: rnd(4), by: a.by || b.by }); p.glow = E > 5 ? 1 : 0; p.fl = x.l; } for (const k of [a, b]) { k.T = clamp(k.T + E * (gn > .02 ? .22 : .5) / (.07 * max(1, k.n)), 15, 3300); clean(k.c); if (E > 0) k.glow = 1; if (sum(k.c) < .12) k.dead = 1; else this.bulk(k); } this.note(x, { x: px, y: py, z: pz, by: a.by || b.by }); if (x.r.n === 'Натрий в воде' || x.r.n === 'Калий в воде') { const q = a.n > b.n ? a : b; q.cx = (q.cx || 0) + E; if (q.cx > 110) { q.cx = 0; this.blast(px, py, pz, x.r.n[0] === 'К' ? 420 : 300, { by: a.by || b.by, src: q, c: 'Na' }); } } const J = min(9, E * .04); a.vx -= nx * J * (a.fix ? 0 : 1); a.vy -= ny * J * (a.fix ? 0 : 1); b.vx += nx * J * (b.fix ? 0 : 1); b.vy += ny * J * (b.fix ? 0 : 1);
    }
  }
  shock(dt) {
    for (const w of this.waves) { const r0 = w.r; w.r += dt * 62; const I = d => w.s * max(0, 1 - d / w.R) ** 1.3; for (const o of this.puffs) this.push(w, o, r0, I, 0); for (const o of this.chunks) this.push(w, o, r0, I, 1); } this.waves = this.waves.filter(w => w.r < w.R);
  }
  push(w, o, r0, I, solid) {
    if (o.dead || w.hit.has(o.id)) return; const dx = o.x - w.x, dy = o.y - w.y, dz = o.z - w.z, d = max(.3, hypot(dx, dy, dz)), e = max(0, d - o.r); if (e > w.r || e > w.R) return; w.hit.add(o.id); const i = I(e), v = i * (solid ? 46 / (1 + o.m * .09) : 24); if (!o.fix) { o.vx += dx / d * v; o.vy += dy / d * v; o.vz += dz / d * v; } if (w.by && !o.by) o.by = w.by;
    if (!solid) { o.T = min(3600, o.T + 1750 * i ** 1.6); return; } if (o.kind && !o.n) { if ((o.hp -= i * 1.25) <= 0) this.wreck(o, w.by); return; } const g = this.grade(o); if (i > HIT[g]) { o.arm = 2; o.by = w.by || o.by; } else o.T += 130 * i;
  }
  wreck(k, by) { if (k.dead) return; k.dead = 1; this.emit('wreck', { x: k.x, y: k.y, z: k.z, kind: k.kind, tag: k.tag, by }); }
  merge() {                                // клубов слишком много: слабые соседи сливаются
    const P = this.puffs.sort((a, b) => a.n - b.n); let need = P.length - this.cap; for (let i = 0; i < P.length && need > 0; i++) { const p = P[i]; if (p.dead) continue; let b = null, bd = 1e9; for (let j = i + 1; j < min(P.length, i + 90); j++) { const q = P[j]; if (q.dead) continue; const d = hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < bd) { bd = d; b = q; } } if (!b || bd > 26) { p.dead = 1; need--; continue; } const n = p.n + b.n; for (const k in p.c) b.c[k] = (b.c[k] || 0) + p.c[k]; b.x = (b.x * b.n + p.x * p.n) / n; b.y = (b.y * b.n + p.y * p.n) / n; b.z = (b.z * b.n + p.z * p.n) / n; b.T = (b.T * b.n + p.T * p.n) / n; b.glow = max(b.glow, p.glow); this.size(b); p.dead = 1; need--; } this.puffs = P.filter(p => !p.dead);
  }

  // ------------------------------------------------------------------ инструменты: луч из точки o по направлению d
  ray(o, d, len, slack = .6) { let b = null, bt = len; for (const k of this.chunks) { const x = k.x - o.x, y = k.y - o.y, z = k.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t - k.r > bt) continue; const e = Math.sqrt(max(0, x * x + y * y + z * z - t * t)); if (e < k.r + slack && t - k.r < bt) { bt = t - k.r; b = k; } } return { k: b, t: bt }; }
  heat(o, d, len, dt, pw = 1, by) { const h = this.ray(o, d, len); if (h.k) { const k = h.k; if (k.n) { k.T += dt * pw * 520 / cbrt(max(.6, k.n)) * max(.12, 1 - k.T / 3000); k.by = by || k.by; } else if (k.kind !== 'wall') { k.T += dt * pw * 260; k.hot = by; } } for (const p of this.puffs) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > h.t + 1) continue; const e = Math.sqrt(max(0, x * x + y * y + z * z - t * t)); if (e < p.r * .8) { p.T += dt * pw * 950 / Math.sqrt(max(.7, p.n)) * max(.05, 1 - p.T / 3200); p.by = by || p.by; } } return h; }
  chill(o, d, len, dt, pw = 1) { const h = this.ray(o, d, len, 1.4), q = 1 - exp(-dt * 1.7 * pw); if (h.k && h.k.n) h.k.T += (12 - h.k.T) * q; else if (h.k) h.k.T += (60 - h.k.T) * q; for (const p of this.puffs) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > h.t + 4) continue; const e = Math.sqrt(max(0, x * x + y * y + z * z - t * t)); if (e < p.r * .8 + 1.2 + t * .05) { p.T += (30 - p.T) * q; p.glow *= 1 - q; } } return h; }
  spark(o, d, len, by) {                   // разряд бьёт в первую глыбу или в первый клуб на пути
    const h = this.ray(o, d, len); let t = h.t, hit = !!h.k; for (const p of this.puffs) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, q = x * d.x + y * d.y + z * d.z; if (q < 0) continue; const e = Math.sqrt(max(0, x * x + y * y + z * z - q * q)); if (e < p.r * .75 && q < t) { t = max(1, q); hit = true; } } const X = o.x + d.x * t, Y = o.y + d.y * t, Z = o.z + d.z * t; this.emit('spark', { x0: o.x, y0: o.y, z0: o.z, x: X, y: Y, z: Z, hit, by });
    for (const p of this.puffs) if (hypot(p.x - X, p.y - Y, p.z - Z) < p.r + 1.2) { p.sp = .5; p.T += 160; p.by = by || p.by; } for (const k of this.chunks) if (hypot(k.x - X, k.y - Y, k.z - Z) < k.r + 1.4) { k.T += 90; k.sp = .5; if (by) k.by = by; if (k.n && this.grade(k) > 1) k.arm = 2; } return { x: X, y: Y, z: Z, hit };
  }
  // Сколько тротила даст всё, что сейчас может рвануть
  stats() { let g = 0, k = 0; for (const p of this.puffs) g += p.n; for (const c of this.chunks) k += c.n; return { gas: g, solid: k }; }
}
export { PI, isMetal };
