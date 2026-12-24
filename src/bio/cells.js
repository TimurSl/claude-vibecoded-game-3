// Эпоха 2. Океан клеток. У каждой клетки свой геном: сколько белка она вкладывает в каждый способ жизни.
// Кислород, хищники, симбиоз и колонии здесь не сценарий, а следствие баланса энергии.
const { min, max, exp, log, floor, random, hypot, PI, cos, sin, sqrt } = Math, clamp = (x, a, b) => min(b, max(a, x)), gauss = () => sqrt(-2 * log(random() + 1e-9)) * cos(6.283 * random());
export const GEN = [['chemo', 'Хемосинтез'], ['photo', 'Фотосинтез'], ['ferm', 'Брожение'], ['resp', 'Дыхание'], ['pred', 'Хищность'], ['flag', 'Жгутики'], ['wall', 'Клеточная стенка'], ['adh', 'Сцепление клеток'], ['tol', 'Защита от кислорода'], ['size', 'Размер'], ['topt', 'Тепловой оптимум']];
export const I = Object.fromEntries(GEN.map(([k], i) => [k, i]));
export const W = { x: 76, y: 62, z: 20 }, NX = 19, NY = 16;                 // половины по x и z, глубина по y
const COST = [.05, .055, .02, .04, .07, .07, .035, .02, .03, 0, 0];
let ID = 1;
export const kind = c => c.chl || c.g[1] > max(c.g[0], c.g[4], .22) ? 'photo' : c.g[4] > .34 && c.r > .9 ? 'pred' : c.g[0] > .25 ? 'chemo' : c.g[3] > .3 ? 'resp' : 'ferm';
export const KINDS = { chemo: ['Хемосинтетики', '#ffb14a'], photo: ['Фотосинтетики', '#4fd27a'], ferm: ['Бродильщики', '#b08cff'], resp: ['Дышащие', '#ff6d7a'], pred: ['Хищники', '#ffe27a'] };

export class Cells {
  constructor(cap = 520, emit = () => {}) { this.cap = cap; this.emit = emit; this.basis = 'c'; this.set('c'); }
  set(basis) { this.basis = basis; this.reset(); }
  reset() {
    this.t = 0; this.c = []; this.n = NX * NY; this.org = new Float32Array(this.n).fill(.55); this.h2s = new Float32Array(this.n); this.O2 = 0; this.fe = 1; this.CO2 = 1; this.light = 1; this.vent = 1; this.T = this.basis === 'c' ? 25 : 60; this.mut = .06; this.hist = []; this.ctl = null; this.dead = 0; this.births = 0; this.maxCol = 1; this.shade = new Float32Array(this.n); this.food = [];
    for (let i = 0; i < 46; i++) { const g = [.6, 0, .3, 0, 0, .1, .2, .05, .05, .18, .6].map(v => clamp(v + gauss() * .06, 0, 1)); this.add(g, (random() - .5) * 60, -W.y + 4 + random() * 14, (random() - .5) * W.z * 2, .8); }
    for (let i = 0; i < 40; i++) { const g = [.05, .0, .6, 0, 0, .2, .15, .05, .05, .16, .5].map(v => clamp(v + gauss() * .06, 0, 1)); this.add(g, (random() - .5) * 2 * W.x, -random() * W.y, (random() - .5) * W.z * 2, .8); }
  }
  add(g, x, y, z, e = .6, o = {}) { const c = { id: ID++, g, x, y, z, vx: 0, vy: 0, vz: 0, r: this.rad(g, o.mito), e: 0, age: 0, a: random() * 6.28, ph: random() * 6.28, gen: 0, mito: 0, chl: 0, col: null, eaten: 0, ...o }; c.e = e * c.r ** 3; this.c.push(c); return c; }
  rad(g, mito) { return .55 + g[9] * (mito ? 2.6 : 1.7); }
  cell(x, y) { return clamp(floor((x + W.x) / (2 * W.x) * NX), 0, NX - 1) + NX * clamp(floor(-y / W.y * NY), 0, NY - 1); }
  // Энергетика: 2 АТФ на глюкозу при брожении против 30 при дыхании. Затраты растут как масса в степени 3/4.
  power(c, i) {
    const g = c.g, s2 = c.r * c.r, th = exp(-(((this.T / 60) - g[10]) ** 2) * 9), o = this.O2 / (this.O2 + .02), r = { ch: 0, ph: 0, het: 0, up: 0 };
    r.ch = .8 * g[0] * s2 * this.h2s[i] / (this.h2s[i] + .25) * th; const L = this.light * exp(this.depth(i) * -.095) * exp(-this.shade[i] * .05); r.ph = 1.15 * (g[1] + (c.chl ? .75 : 0)) * s2 * L / (L + .22) * this.CO2 / (this.CO2 + .15) * th;
    const u = s2 * this.org[i] / (this.org[i] + .35) * (1 - .55 * max(g[0], g[1])) * (1 + .35 * g[5]) * th; r.up = .62 * u * max(g[2], g[3] * o, .1); r.het = r.up * (g[2] * 1.9 + (g[3] + (c.mito ? .7 : 0)) * o * 9); return r;
  }
  depth(i) { return (floor(i / NX) + .5) / NY * W.y; }
  upkeep(c) { let q = .085; for (let k = 0; k < 9; k++) q += COST[k] * c.g[k]; const m = c.r ** 3; return q * m ** .75 * (1.6 + (!c.mito && c.r > 1.35 ? (c.r - 1.35) * 2.4 : 0)) * (c.mito ? .93 : 1) * (c.cn > 3 ? .86 : 1); }   // без митохондрий большая клетка голодает: объём растёт быстрее мембраны

  step(dt) {
    this.t += dt; this.tick = (this.tick || 0) + 1; const C = this.c, org = this.org, h = this.h2s; this.shade.fill(0);
    for (const c of C) for (let k = this.cell(c.x, c.y) + NX; k < this.n; k += NX) this.shade[k] += c.r * c.r * .25 * (c.g[1] + .1);
    // Вода перемешивается, на дне бьют источники, органику немного синтезируют молнии и вулканы.
    if ((this.ft = (this.ft || 0) + dt) > .1) { const d = this.ft; this.ft = 0; for (const f of [org, h]) { const q = f.slice(); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = x + y * NX, a = q[i]; let s = 0; if (x) s += q[i - 1] - a; if (x < NX - 1) s += q[i + 1] - a; if (y) s += q[i - NX] - a; if (y < NY - 1) s += q[i + NX] - a; f[i] = a + s * min(.24, d * 1.1); } }
      for (let x = 0; x < NX; x++) { const v = [4, 9, 15].some(k => Math.abs(k - x) < 1) ? .5 : .02; h[x + (NY - 1) * NX] += d * v * this.vent; h[x + (NY - 2) * NX] += d * v * .4 * this.vent; } for (let i = 0; i < this.n; i++) { org[i] = min(3, org[i] + d * .006); h[i] *= 1 - d * (.03 + this.O2 * .9); } for (let i = this.n - 3 * NX; i < this.n; i++) org[i] *= 1 - d * .05;   // органика тонет в иле: сколько захоронено, столько кислорода и останется в воздухе
      this.fe = min(1, this.fe + d * .0004 * this.vent); this.O2 = max(0, this.O2 - d * .006 * this.O2); }
    // Сетка для поиска соседей.
    const S = 7, H = new Map(), key = (x, y, z) => (x + 64) + (y + 64) * 128 + (z + 64) * 16384; for (const c of C) { c.k = [floor(c.x / S), floor(c.y / S), floor(c.z / S)]; const k = key(...c.k); let l = H.get(k); if (!l) H.set(k, l = []); l.push(c); }
    const cn = max(1, C.length), born = [], tox = this.O2 / (this.O2 + .05); let ox = 0;
    for (const c of C) {
      if (c.dead) continue; const g = c.g, i = this.cell(c.x, c.y), p = this.power(c, i), P = c === this.ctl; c.age += dt; c.kindT = (c.kindT || 0) - dt;
      c.e += (p.ch + p.ph + p.het - this.upkeep(c) - tox * .32 * c.r * c.r * max(0, .8 - g[8] - g[3] * .3 - (c.mito ? .5 : 0))) * dt; org[i] = max(0, org[i] - p.up * dt * .11); h[i] = max(0, h[i] - p.ch * dt * .09); ox += p.ph * dt - p.het * dt * min(1, g[3] + (c.mito ? .7 : 0)) * .062;
      // Поиск добычи, угрозы и столкновения
      let px = c.px || 0, py = c.py || 0, pz = c.pz || 0, bd = c.bd ?? 99; const see = 5 + 5 * g[5] + c.r, turn = (c.id + this.tick & 1) === 0 || P, dt2 = P ? dt : dt * 2; if (turn) { px = py = pz = 0; bd = 99; }
      if (turn) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const l = H.get(key(c.k[0] + a, c.k[1] + b, c.k[2] + e)); if (l) for (const q of l) { if (q === c || q.dead) continue; const dx = q.x - c.x, dy = q.y - c.y, dz = q.z - c.z, d = hypot(dx, dy, dz) + .001, tie = c.col && c.col === q.col, big = c.r * (1 + .5 * (c.cn > 3 ? log(c.cn) : 0)), qb = q.r * (1 + .5 * (q.cn > 3 ? log(q.cn) : 0)); const o = c.r + q.r - d;
        if (tie) { if (o < -.1 && d < 7) { const f = -o * dt2 * 5 / d; c.vx += dx * f; c.vy += dy * f; c.vz += dz * f; } } if (o > 0 && !(P && big > qb * 1.2)) { const f = o * dt2 * 9 / d; c.vx -= dx * f; c.vy -= dy * f; c.vz -= dz * f; }
        const can = !tie && !c.ally && (P && this.mouth ? !q.ally && !q.npc && c.r > q.r * this.mouth : g[4] > .05 && !(c.npc && q.npc) && big > qb * 1.22 * (1 + q.g[6] * .45)); if (can && d < see && d < bd) { bd = d; px = dx / d; py = dy / d; pz = dz / d; } else if (!tie && q.g[4] > .2 && qb > big * 1.22 && d < see * .8 && d < bd) { bd = d; px = -dx / d; py = -dy / d; pz = -dz / d; }
        if (can && o > -.15 && random() < dt2 * (P && this.mouth ? 9 : 1 + 7 * g[4])) {
          if (this.mouth && (q === this.ctl || q.ally)) { this.onHit?.(c, q); continue; } if (P && this.onEat) { this.onEat(q); this.kill(q, 0); continue; }
          if (c.r > 1.2 && !c.mito && q.g[3] > .42 && this.O2 > .012 && random() < .12) { c.mito = 1; c.col = null; this.emit('mito', c); } else if (c.mito && !c.chl && q.g[1] > .45 && random() < .05) { c.chl = 1; this.emit('chloro', c); }
          c.e += (q.r ** 3 * .8 + max(0, q.e)) * .75; c.eaten++; this.kill(q, .25); this.emit('eat', c); } } }
      if (turn) { c.px = px; c.py = py; c.pz = pz; c.bd = bd; }
      // Движение: броуновское, хемотаксис и удержание у своей пищи
      const v = (1.2 + 7 * g[5]) / sqrt(c.r), up = g[1] > .3 || c.chl ? 1 : g[0] > .3 ? -1 : 0; if (P && this.steer) { px = this.steer[0]; py = this.steer[1]; pz = this.steer[2]; bd = 0; }
      if (c.drive) { px = c.drive[0]; py = c.drive[1]; pz = 0; bd = 0; }
      if (bd > 90) { if ((c.dt = (c.dt || 0) - dt) < 0) { c.dt = .6 + random(); let b = -1; for (const [a, e] of [[0, 0], [8, 0], [-8, 0], [0, 4], [0, -4]]) { const j = this.cell(c.x + a, clamp(c.y + e, -W.y, -.1)), f = this.power(c, j), q = f.ch + f.ph + f.het + random() * .02; if (q > b) { b = q; c.hx = a / 8; c.hy = e / 4; } } } px = (c.hx || 0) * .6; py = (c.hy || 0) * .6 + up * .05; pz = sin(c.ph + this.t * .3) * .2; }
      const f = v * (P ? 2.1 : c.drive ? c.dv || 2 : .9) * dt * 1.6; c.vx += px * f + gauss() * .35 * sqrt(dt); c.vy += py * f + gauss() * .3 * sqrt(dt); c.vz += pz * f + gauss() * .3 * sqrt(dt); const dr = exp(-dt * 1.5); c.vx *= dr; c.vy *= dr; c.vz *= dr; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.x = clamp(c.x, -W.x, W.x); c.z = this.flat ? c.z * (1 - dt * .8) : clamp(c.z, -W.z, W.z); c.y = clamp(c.y, -W.y + c.r, -c.r); if (px * px + py * py > .01) { const t = Math.atan2(py, px); c.a += Math.atan2(sin(t - c.a), cos(t - c.a)) * min(1, dt * 3); }
      if (c.e < 0 || random() < dt * .0016 * (1 + C.length / this.cap * 3)) { if (c.npc || c.ally || P && this.mouth) c.e = .5 * c.r ** 3; else { if (!P || c.e < 0) this.kill(c, 1); continue; } }
      const need = 1.15 * c.r ** 3 * (1 + (C.length / this.cap) ** 4 * 2); if (c.e > need && c.age > 1.2 && !c.npc && !c.ally && !(P && this.mouth)) { if (C.length + born.length >= this.cap) { let w = null; for (let k = 0; k < 4; k++) { const q = C[floor(random() * C.length)]; if (q !== c && q !== this.ctl && !q.npc && !q.ally && !q.dead && (!w || q.e / q.r ** 3 < w.e / w.r ** 3)) w = q; } if (!w) continue; this.kill(w, 1); }  c.e *= .46; const d = this.child(c); born.push(d); this.births++; }
    }
    // Кислород сначала уходит на окисление железа (полосчатые руды), и лишь потом копится в воздухе.
    ox *= .00052 * (520 / this.cap); if (ox > 0 && this.fe > 0) { this.fe -= ox * 2.2; if (this.fe <= 0) { this.fe = 0; this.emit('rust'); } } else this.O2 = clamp(this.O2 + ox * .3, 0, .38); this.CO2 = clamp(this.CO2 + dt * .004 * this.vent - max(0, ox) * .8, .12, 1.5);
    C.push(...born); if (this.anyDead) { this.anyDead = 0; let j = 0; for (const c of C) if (!c.dead) C[j++] = c; C.length = j; if (this.ctl?.dead) { this.ctl = null; this.emit('ctldead'); } }
    if ((this.ht = (this.ht || 0) + dt) > 1) { this.ht = 0; this.census(); if (C.length < 6 && !this.over) for (let i = 0; i < 6; i++) this.add([.6, 0, .4, 0, 0, .1, .2, .05, .3, .18, this.T / 60], (random() - .5) * 60, -W.y + 5, 0, .8); }
  }
  child(c) {
    const g = c.g.map((v, k) => clamp(v + (random() < .55 ? gauss() * this.mut * (random() < .04 ? 4 : 1) : 0), 0, 1)); let s = 0; for (let k = 0; k < 9; k++) s += g[k]; const lim = c.mito ? 3.1 : 2.15; if (s > lim) for (let k = 0; k < 9; k++) g[k] *= lim / s;   // белков на всё не хватает
    const a = random() * 6.28, b = random() * 2 - 1, q = c.r * 1.7, d = { id: ID++, g, x: c.x + cos(a) * q, y: clamp(c.y + sin(a) * q, -W.y + 1, -1), z: clamp(c.z + b * q * .6, -W.z, W.z), vx: 0, vy: 0, vz: 0, r: 0, e: c.e, age: 0, a: random() * 6.28, ph: random() * 6.28, gen: c.gen + 1, mito: c.mito, chl: c.chl, col: null, eaten: 0 }; d.r = this.rad(g, d.mito);
    if (g[7] > .42 && c.g[7] > .42 && (c.cn || 1) < 40) { c.col ||= { id: ID++ }; d.col = c.col; } return d;
  }
  kill(c, back) { c.dead = 1; this.anyDead = 1; this.dead++; const i = this.cell(c.x, c.y); this.org[i] = min(4, this.org[i] + c.r ** 3 * .10 * back); }
  census() {
    const n = { chemo: 0, photo: 0, ferm: 0, resp: 0, pred: 0 }, col = new Map(); let mito = 0; for (const c of this.c) { n[kind(c)]++; mito += c.mito; if (c.col) col.set(c.col, (col.get(c.col) || 0) + 1); } let mc = 1; for (const c of this.c) { c.cn = c.col ? col.get(c.col) : 1; mc = max(mc, c.cn); } this.maxCol = mc; this.count = n; this.mitoN = mito;
    if (n.photo > 25) this.emit('photo'); if (this.O2 > .02) this.emit('goe'); if (n.pred > 8) this.emit('pred'); if (mc >= 12) this.emit('multi'); if (n.resp > 20) this.emit('resp'); if (mc >= 12 && mito > 10) this.emit('animal'); this.hist.push([this.t, n.chemo, n.photo, n.ferm, n.resp, n.pred, this.O2, this.CO2]); if (this.hist.length > 300) this.hist.shift();
  }
}
