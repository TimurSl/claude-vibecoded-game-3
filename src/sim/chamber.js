// Камера удержания: движение частиц, образование и разрыв связей, реакции, ядерные превращения.
// Единица длины — 1 Å. Скорости условны (сжаты), порядок «горячее — быстрее, тяжелее — медленнее» сохранён.
import { EL, MOL, Z_OF, MAIN_A, nuclide, isMetal, hill, formula, HC } from '../core/data.js';
import { valence, valences, freeValence, usedValence, lonePairs, valenceElectrons } from '../core/valence.js';
import { bondEnergy, bondLength } from '../core/bonds.js';
import { candidates, isomorphism } from '../core/graph.js';
import * as TH from '../core/thermo.js';
import * as NU from '../core/nuclear.js';
import { LATTICE } from './lattice.js';

export const MAX_ATOMS = 220;
const { min, max, sqrt, random, hypot, log10, PI, cos, sin } = Math;
const clamp = (x, a, b) => min(b, max(a, x));

// Углы между лигандами по модели отталкивания электронных пар (число лигандов, число пар).
const D2R = PI / 180, rt = 1 / sqrt(2), r3 = sqrt(3) / 2;
const TBP = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-.5, 0, r3], [-.5, 0, -r3]];
const OCT = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const VSEPR = {
  '2,0': 180, '2,1': 117, '2,2': 104.5, '2,3': 180, '3,0': 120, '3,1': 107, '4,0': 109.47,
  '3,2': [[0, 1, 0], [0, -1, 0], [1, 0, 0]], '4,1': [[0, 1, 0], [0, -1, 0], [-.5, 0, r3], [-.5, 0, -r3]], '4,2': [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]],
  '5,0': TBP, '5,1': [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]], '6,0': OCT, '6,1': OCT,
  '7,0': [[0, 1, 0], [0, -1, 0], ...[0, 1, 2, 3, 4].map(i => [cos(i * 72 * D2R), 0, sin(i * 72 * D2R)])],
};
const angleOf = (n, lp, i, j, heavy) => {
  const t = VSEPR[n + ',' + lp] ?? VSEPR[n + ',0'];
  if (t === undefined) return null;
  if (typeof t === 'number') return heavy && lp && lp < 3 && n + lp === 4 ? 94 * D2R : t * D2R;     // H₂S, PH₃: почти чистые p-орбитали
  const a = t[i], b = t[j]; if (!a || !b) return null;
  return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
};

let UID = 1;
export class Atom {
  constructor(z, a, x = 0, y = 0, w = 0) {
    this.id = UID++; this.z = z; this.a = a || MAIN_A[z] || 1; this.q = 0; this.vi = 0; this.strip = 0;
    this.x = x; this.y = y; this.w = w; this.vx = 0; this.vy = 0; this.vw = 0;
    this.fx = 0; this.fy = 0; this.fw = 0; this.bonds = []; this.mol = null; this.hold = 0; this.busy = 0; this.born = 0; this.flash = 0;
    this.m = sqrt(this.a) * 0.6 + 0.4; this.r = z ? 0.32 * EL[z].rv * (z === 1 ? 0.85 : 1) : 0.3;
  }
  get free() { return this.z ? freeValence(this) : 0; }
}
const other = (b, a) => b.a === a ? b.b : b.a;

// Форма вещества без рассчитанной геометрии: находим один раз релаксацией по модели отталкивания пар.
const SHAPES = new Map();
export function shape(id) {
  const m = MOL[id]; if (m.xyz) return m.xyz;
  if (SHAPES.has(id)) return SHAPES.get(id);
  SHAPES.set(id, m.a.flatMap((_, i) => { const y = 1 - 2 * (i + .5) / m.a.length, s = sqrt(1 - y * y); return [s * cos(i * 2.4) * 2, y * 2, s * sin(i * 2.4) * 2]; }));
  const c = new Chamber(); c.addMolecule(id, 0, 0, 0);
  for (let i = 0; i < 260; i++) c.step(1 / 40);
  const g = [0, 0, 0]; for (const t of c.atoms) { g[0] += t.x; g[1] += t.y; g[2] += t.w; }
  const n = c.atoms.length, out = c.atoms.flatMap(t => [t.x - g[0] / n, t.y - g[1] / n, t.w - g[2] / n]);
  SHAPES.set(id, out); return out;
}

// Успокаивает молекулу по модели отталкивания пар и возвращает её форму с центром в нуле
export function relax(d, xyz, steps = 220) {
  const c = new Chamber(), A = d.a.map(([z, q], i) => { const t = c.add(z, 0, xyz[i * 3] + (random() - .5) * .02, xyz[i * 3 + 1] + (random() - .5) * .02, xyz[i * 3 + 2] + (random() - .5) * .02); t.q = q; return t; }); for (const [i, j, o, ar] of d.b) c.link(A[i], A[j], o, ar); for (const t of A) c.fitValence(t); c.rebuild(true);
  for (let i = 0; i < steps; i++) c.step(1 / 40); const g = [0, 0, 0]; for (const t of A) { g[0] += t.x / A.length; g[1] += t.y / A.length; g[2] += t.w / A.length; } return A.flatMap(t => [t.x - g[0], t.y - g[1], t.w - g[2]]);
}

export class Chamber {
  constructor(emit = () => {}) {
    this.emit = emit; this.atoms = []; this.bonds = []; this.mols = []; this.queue = [];
    this.T = 300; this.P = 1; this.Tset = 300; this.Pset = 1;
    this.reactor = false;               // false — сборка (атомы удерживаются), true — реактор (свободное движение)
    this.timeScale = 1; this.R = 11; this.t = 0; this.tick = 0; this.sparkT = 0; this.active = null; this.dirty = true; this.crystals = new Map();
    this.heat = 0;
  }

  // ------------------------------------------------------------------ состав
  add(z, a, x, y, w) { const t = new Atom(z, a, x, y, w); this.atoms.push(t); this.dirty = true; return t; }
  addMolecule(id, x, y, w) {
    const m = MOL[id], heavy = id === 'D2' || id === 'D2O', S = shape(id), at = m.a.map(([z, q], i) => {
      const p = S.slice(i * 3, i * 3 + 3);
      const t = this.add(z, heavy && z === 1 ? 2 : 0, x + p[0], y + p[1], w + p[2]); t.q = q; return t;
    });
    for (const [i, j, o, ar] of m.b) this.link(at[i], at[j], o, ar);
    for (const t of at) this.fitValence(t);
    this.rebuild(true);
    return at[0].mol;
  }
  fitValence(t) { const u = usedValence(t), v = valences(t.z, t.q); if (isMetal(t.z) && v.includes(u)) t.vi = v.indexOf(u); else if (u > valence(t)) { const i = v.findIndex(x => x >= u); if (i >= 0) t.vi = i; } }
  link(a, b, order, ar = 0) { const k = { a, b, order, ar, id: UID++, age: 0 }; a.bonds.push(k); b.bonds.push(k); this.bonds.push(k); this.dirty = true; return k; }
  unlink(k) { for (const t of [k.a, k.b]) t.bonds.splice(t.bonds.indexOf(k), 1); this.bonds.splice(this.bonds.indexOf(k), 1); this.dirty = true; }
  removeAtoms(set) {
    for (const t of set) for (const k of [...t.bonds]) this.unlink(k);
    this.atoms = this.atoms.filter(t => !set.has(t)); this.dirty = true;
    if (this.active && this.active.atoms.some(t => set.has(t))) this.cancelActive();
  }
  clear() { this.atoms = []; this.bonds = []; this.mols = []; this.active = null; this.dirty = true; this.rebuild(); }

  // Компоненты связности → молекулы, с распознаванием по каталогу.
  rebuild(silent = false) {
    if (!this.dirty) return; this.dirty = false;
    const seen = new Set(), mols = [];
    for (const s of this.atoms) {
      if (seen.has(s)) continue;
      const at = [], st = [s]; seen.add(s);
      while (st.length) { const t = st.pop(); at.push(t); for (const k of t.bonds) { const o = other(k, t); if (!seen.has(o)) { seen.add(o); st.push(o); } } }
      const old = s.mol && s.mol.atoms.length === at.length && s.mol.atoms.every(t => at.includes(t)) ? s.mol : null;
      const sig = at.reduce((h, t) => h + t.q * 7 + t.vi * 31 + t.bonds.reduce((u, k) => u + k.order, 0) * 101 + t.a * 13 + t.strip * 57, 0) + at.length * 100003;
      if (old && old.sig === sig) { mols.push(old); continue; }
      const m = { id: null, atoms: at, sig, uid: UID++, born: this.t };
      for (const t of at) t.mol = m;
      this.identify(m, silent); mols.push(m);
    }
    this.mols = mols;
  }
  identify(m, silent) {
    const at = m.atoms, n = at.length;
    m.q = at.reduce((s, t) => s + t.q, 0);
    m.free = at.reduce((s, t) => s + t.free, 0);
    m.mass = at.reduce((s, t) => s + t.a, 0);
    const c = {}; for (const t of at) c[t.z] = (c[t.z] || 0) + 1; m.comp = c;
    m.pairs = null; m.id = null; m.t = null;
    if (n === 1) {
      const t = at[0]; m.id = t.z ? EL[t.z].s : 'n'; m.atom = true;
      m.pr = t.z ? { tm: EL[t.z].tm, tb: EL[t.z].tb } : { tb: 0 };
      if (t.z && (EL[t.z].tb === null)) m.pr = { tm: 1200, tb: 2500, est: 1 };
      if (!isMetal(t.z) && ![6, 5, 14, 32].includes(t.z) && t.free) m.pr = { tm: 8, tb: 20 };      // свободный атом-радикал не конденсируется, а реагирует
      if (t.q) m.pr = { tb: 0 };
      m.name = t.z ? EL[t.z].n : 'Нейтрон'; m.f = t.z ? EL[t.z].s + (t.q ? hill({}, t.q) : '') : 'n';
      return;
    }
    const idx = new Map(at.map((t, i) => [t, i])), zs = at.map(t => t.z), adj = at.map(t => t.bonds.map(k => idx.get(other(k, t))));
    for (const d of candidates(zs, adj)) {
      if (d._q !== m.q || d.id === 'C2' && at[0].bonds[0].order < 3) continue;
      const rad = d.a.reduce((s, [z, q], i) => { const u = d.b.reduce((x, b) => x + (b[0] === i || b[1] === i ? b[2] : 0), 0); const v = valences(z, q); return s + (v.includes(u) ? 0 : max(0, v[0] - u)); }, 0);
      // металл с переменной валентностью и пара C=O (которая сама достраивается до C≡O) считаются насыщенными
      const open = ['CO', 'SiO', 'C2'].includes(d.id) ? 0 : at.reduce((s, t) => s + (isMetal(t.z) && valences(t.z, t.q).includes(usedValence(t)) ? 0 : t.free), 0);
      if (open > rad) continue;
      const map = isomorphism(d, zs, adj); if (!map) continue;
      m.t = d; m.id = d.id;
      // приводим к структуре каталога: резонансные формы и заряды становятся стандартными
      d.a.forEach(([, q], i) => { at[map[i]].q = q; });
      for (const [i, j, o, ar] of d.b) { const A = at[map[i]], B = at[map[j]], k = A.bonds.find(b => other(b, A) === B); k.order = o; k.ar = ar; }
      for (const t of at) { t.vi = min(t.vi, valences(t.z, t.q).length - 1); this.fitValence(t); }
      if (d.xyz) {
        m.pairs = [];
        const p = i => [d.xyz[i * 3], d.xyz[i * 3 + 1], d.xyz[i * 3 + 2]];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = p(i), b = p(j); m.pairs.push([at[map[i]], at[map[j]], hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])]); }
      }
      m.free = at.reduce((s, t) => s + t.free, 0);
      break;
    }
    if (m.id === 'H2' && at.every(t => t.a === 2)) m.id = 'D2';
    if (m.id === 'H2O' && at.every(t => t.z !== 1 || t.a === 2)) m.id = 'D2O';
    if (m.id) { const d = MOL[m.id]; m.name = d.n; m.f = formula(m.id); m.pr = m.q ? { tb: 0 } : d; } else {
      const hb = at.filter(t => t.z === 1 && t.bonds.length && [7, 8, 9].includes(other(t.bonds[0], t).z)).length;
      m.name = m.free ? 'Радикал' : 'Новое вещество'; m.f = hill(c, m.q); m.pr = m.q ? { tb: 0 } : TH.estimateProps(m.mass, hb);
    }
    if (!silent && !m.free || m.id) this.emit('molecule', { mol: m, silent });
  }

  // ------------------------------------------------------------------ условия
  phaseOf(m) {
    if (this.T > 1.2e4 && m.atom && m.atoms[0].strip) return 'plasma';
    if (m.q || !m.pr.tb) return 'gas';
    return TH.phase(m.id, this.T, this.P, m.pr);
  }
  has(id) {                              // есть ли катализатор
    if (MOL[id]) return this.mols.some(m => m.id === id);
    const z = Z_OF[id]; return this.atoms.some(t => t.z === z && (t.mol?.atom || isMetal(z)));
  }
  counts() { const c = {}; for (const m of this.mols) if (m.id && !m.atoms[0].busy) c[m.id] = (c[m.id] || 0) + 1; return c; }

  // Реакции, для которых в камере есть все виды реагентов.
  possible(spark = false) {
    const c = this.counts(), out = [];
    for (const r of TH.ALL_RX) {
      const ids = Object.keys(r.l); if (!ids.every(i => c[i])) continue;
      const lack = ids.filter(i => c[i] < r.l[i]).map(i => [i, r.l[i] - c[i]]);
      const st = TH.reactionStatus(r, this.T, this.P, id => this.has(id) && !(id in r.l && c[id] <= r.l[id]), spark);
      if (r.back && (st.g > 0 || lack.length)) continue;
      out.push({ r, lack, ...st, ready: st.ok && !lack.length });
    }
    return out;
  }

  // ------------------------------------------------------------------ ручные операции
  // Можно ли связать a и b? { ok, order, E, why, kind }
  canBond(a, b) {
    if (a === b || !a.z || !b.z) return { ok: false, why: 'Нейтрон не образует химических связей.' };
    if (this.T > 25000) return { ok: false, why: 'Плазма: тепловое движение рвёт любую связь. Остудите камеру ниже 25 000 К.' };
    const ex = a.bonds.find(k => other(k, a) === b), up = t => !t.free && isMetal(t.z) && !t.q && t.bonds.length ? max(0, max(...valences(t.z, 0)) - usedValence(t)) : 0;
    const fa = a.free || up(a), fb = b.free || up(b);        // металл может окислиться дальше: Fe(II) → Fe(III)
    if (ex) return ex.order < 3 && fa && fb ? { ok: true, order: ex.order + 1, E: bondEnergy(a.z, b.z, ex.order + 1), kind: 'raise', bond: ex } : { ok: false, why: 'Атомы уже связаны, свободных валентностей для ещё одной связи нет.' };
    if (isMetal(a.z) && isMetal(b.z)) return { ok: false, why: 'Металлы не строят молекул: их связывает общее облако электронов. Охладите ниже точки плавления, и атомы сложатся в кристалл.' };
    if (fa && fb) { const o = min(fa, fb, 3, isMetal(a.z) || isMetal(b.z) ? 2 : 3); return { ok: true, order: o, E: bondEnergy(a.z, b.z, o), kind: 'pair' }; }
    if (a.q * b.q < 0 && !(a.bonds.length && b.bonds.length && !fa && !fb)) {
      const v = t => max(0, valences(t.z, 0)[0] - usedValence(t));
      if (v(a) && v(b)) { const o = min(v(a), v(b), 2); return { ok: true, order: o, E: bondEnergy(a.z, b.z, o), kind: 'ion' }; }
    }
    for (const [p, d] of [[a, b], [b, a]]) {
      if (p.z === 1 && p.q === 1 && !p.bonds.length && this.pairsOn(d) && d.q <= 0 + (d.z === 2 || d.z === 18 ? 0 : 0)) return { ok: true, order: 1, E: bondEnergy(1, d.z, 1), kind: 'proton', p, d };
      if (p.z === 8 && !p.q && !p.bonds.length && [7, 15, 16, 34].includes(d.z) && !d.free && this.pairsOn(d) && d.q === 0) return { ok: true, order: 1, E: 169, kind: 'dative', p, d };
      if (p.z === 5 && p.bonds.length === 3 && !p.q && [7, 8].includes(d.z) && !d.free && this.pairsOn(d) && !d.q) return { ok: true, order: 1, E: 130, kind: 'lewis', p, d };
    }
    for (const [x, y] of [[a, b], [b, a]]) if (x.free) {      // присоединение по кратной связи
      const k = this.piBond(y); if (k && !(this.dativeCO(k) && y.z === 8)) { const o = 1; return { ok: true, order: o, E: bondEnergy(x.z, y.z, 1), kind: 'add', x, y, pi: k, cost: this.piEnergy(k) }; }
    }
    const full = fa ? b : a, e = EL[full.z];
    if (e.g === 18 && !full.bonds.length) return { ok: false, why: `${e.n}: внешняя оболочка заполнена.${full.z >= 36 ? ' Возбудите атом до валентности II, тогда он свяжется со фтором.' : ' Попробуйте отнять электрон.'}` };
    if (full.q) return { ok: false, why: `Ион ${e.s} уже имеет заполненную оболочку. Верните ему электрон или отнимите лишний.` };
    const v = valences(full.z, full.q);
    return { ok: false, why: `${e.n}: все валентности заняты (${usedValence(full)}).${v.some(x => x > valence(full)) ? ' Поднимите валентность в карточке атома.' : ' Разорвите одну из связей или измените заряд.'}` };
  }
  pairsOn(t) { return lonePairs(t.z, t.q, usedValence(t), t.free); }
  dativeCO(k) { return k.a.q * k.b.q < 0 && k.a.bonds.length === 1 && k.b.bonds.length === 1; }
  piBond(t) { let r = null; for (const k of t.bonds) if (k.order > 1 && (!r || k.order > r.order)) r = k; return r; }
  piEnergy(k) { const { a, b, order } = k; if (order === 3 && [a.z, b.z].sort().join() === '6,8') return 1072 - 745; return bondEnergy(a.z, b.z, order) - bondEnergy(a.z, b.z, order - 1); }

  bond(a, b, info = this.canBond(a, b)) {
    if (!info.ok) return null;
    let k = null, E = info.E;
    if (info.kind === 'raise') { k = info.bond; E = bondEnergy(a.z, b.z, k.order + 1) - bondEnergy(a.z, b.z, k.order); k.order++; this.dirty = true; }
    else if (info.kind === 'pair') { k = this.link(a, b, info.order); this.fitValence(a); this.fitValence(b); }
    else if (info.kind === 'ion') { a.q = 0; b.q = 0; k = this.link(a, b, info.order); }
    else if (info.kind === 'proton') { info.p.q = 0; info.d.q += 1; k = this.link(a, b, 1); }
    else if (info.kind === 'dative') { info.p.q = -1; info.d.q += 1; k = this.link(a, b, 1); }
    else if (info.kind === 'lewis') { info.p.q = -1; info.d.q += 1; k = this.link(a, b, 1); }
    else if (info.kind === 'add') {
      const { pi, y, x } = info; this.weaken(pi); const o = min(x.free, y.free, info.max || 3); if (o < 1) return null;
      k = this.link(x, y, o); E = bondEnergy(x.z, y.z, o) - info.cost;
    }
    a.flash = b.flash = 1; a.hold = b.hold = this.t + 0.4;
    this.heatUp(E);
    this.emit('bond', { a, b, bond: k, E, kind: info.kind });
    this.rebuild();
    return k;
  }
  // Снижает порядок кратной связи; C≡O с разделёнными зарядами становится обычным C=O.
  weaken(k) {
    k.order--; k.ar = 0;
    if (k.a.q * k.b.q < 0 && k.a.bonds.length === 1 && k.b.bonds.length === 1) { k.a.q = 0; k.b.q = 0; }
    this.dirty = true;
  }
  cycleBond(k) {
    const { a, b } = k;
    if (k.order < 3 && a.free && b.free && !(isMetal(a.z) || isMetal(b.z)) || k.order === 1 && a.free && b.free) { k.order++; k.ar = 0; }
    else if (k.order > 1) { while (k.order > 1) this.weaken(k); }
    else return false;
    this.dirty = true; a.flash = b.flash = 1; this.rebuild(); this.emit('order', { bond: k }); return true;
  }
  breakBond(k, why = 'manual') {
    const { a, b } = k, D = bondEnergy(a.z, b.z, k.order);
    this.unlink(k);
    // разрыв донорно-акцепторной связи возвращает электрон владельцу
    if (a.q * b.q < 0) { if (a.q > 0 && b.q < 0) { a.q--; b.q++; } else { a.q++; b.q--; } }
    a.hold = b.hold = this.t + (why === 'heat' ? 1.6 : 0.8); a.flash = b.flash = 0.7;
    const d = hypot(a.x - b.x, a.y - b.y, a.w - b.w) || 1, s = why === 'manual' ? 2.5 : 4;
    const ux = (a.x - b.x) / d * s, uy = (a.y - b.y) / d * s, uw = (a.w - b.w) / d * s;
    a.vx += ux / a.m; a.vy += uy / a.m; a.vw += uw / a.m; b.vx -= ux / b.m; b.vy -= uy / b.m; b.vw -= uw / b.m;
    this.heatUp(-D); this.rebuild(); this.emit('break', { a, b, D, why });
  }
  setValence(a, vi) {
    const v = valences(a.z, a.q); if (!v[vi] && v[vi] !== 0) return false;
    if (v[vi] < usedValence(a)) return false;
    a.vi = vi; a.flash = 1; this.dirty = true; this.rebuild(); this.emit('valence', { a, v: v[vi] }); return true;
  }
  // Лазер: фотон либо выбивает электрон (hν ≥ I), либо нет.
  ionize(a, nm) {
    const I = EL[a.z].ie[a.q] ?? Infinity, hv = HC / nm;
    if (a.q < 0) { const ea = max(0.1, EL[a.z].ea); if (hv < ea) return { ok: false, I: ea, hv }; this.setCharge(a, a.q + 1); return { ok: true, I: ea, hv }; }
    if (a.q >= a.z) return { ok: false, why: 'Голое ядро: электронов больше нет.' };
    if (hv < I) return { ok: false, I, hv };
    this.setCharge(a, a.q + 1); return { ok: true, I, hv };
  }
  attach(a) {
    if (a.q > 0) { this.setCharge(a, a.q - 1); return { ok: true }; }
    if (a.q < 0) return { ok: false, why: 'Второй электрон отталкивается от аниона: свободных дважды заряженных анионов в вакууме нет.' };
    if (EL[a.z].ea <= 0) return { ok: false, why: `${EL[a.z].n} не удерживает лишний электрон: сродство к электрону отрицательно.` };
    this.setCharge(a, -1); return { ok: true, E: EL[a.z].ea };
  }
  setCharge(a, q) {
    const old = a.q; a.q = q; const v = valences(a.z, q); a.vi = min(a.vi, v.length - 1);
    let guard = 6;
    while (usedValence(a) > max(...v) && a.bonds.length && guard--) { const k = a.bonds.reduce((x, y) => bondEnergy(x.a.z, x.b.z, 1) < bondEnergy(y.a.z, y.b.z, 1) ? x : y); if (k.order > 1) this.weaken(k), a.q = q; else this.unlink(k); }
    this.fitValence(a); a.flash = 1; this.dirty = true; this.rebuild(); this.emit('charge', { a, from: old, to: q });
  }
  photolyse(k, nm) {
    const D = bondEnergy(k.a.z, k.b.z, k.order), E = HC / nm * 96.485;
    if (E < D) return { ok: false, D, E };
    this.breakBond(k, 'light'); return { ok: true, D, E };
  }
  spark() {
    this.sparkT = 1.2; this.emit('spark', {});
    let n = 0;
    for (const p of this.possible(true)) if (p.ready && p.r.spark) { n++; }
    if (!n) for (const k of [...this.bonds]) if (random() < 0.06 && !k.a.busy) this.breakBond(k, 'spark');
    return n;
  }
  heatUp(kJ) { this.heat += kJ; if (this.reactor && this.T < 2e4) this.T = clamp(this.T * (1 + clamp(kJ, -900, 3000) / 9000), TH.T_MIN, TH.T_MAX); }

  // ------------------------------------------------------------------ ядра
  transmute(atoms, out, info) {
    const c = atoms.reduce((s, t) => [s[0] + t.x / atoms.length, s[1] + t.y / atoms.length, s[2] + t.w / atoms.length], [0, 0, 0]);
    const keep = atoms[0], bonded = atoms.length === 1 ? [...keep.bonds] : [];
    const main = out.reduce((x, y) => y[1] > x[1] ? y : x, out[0]);
    let first = null;
    if (atoms.length === 1 && bonded.length) {           // ядро внутри молекулы: соседи остаются, пока хватает валентности
      const t = keep; t.z = main[0]; t.a = main[1]; t.q = 0; t.vi = 0; t.r = 0.32 * (EL[t.z]?.rv || 2); t.m = sqrt(t.a) * .6 + .4; t.flash = 2; first = t;
      if (!t.z) { this.removeAtoms(new Set([t])); first = null; }
      else { let g = 8; while (usedValence(t) > max(...valences(t.z, 0)) && g--) this.breakBond(t.bonds[0], 'nuclear'); this.fitValence(t); }
      out = out.filter(o => o !== main);
    } else this.removeAtoms(new Set(atoms));
    const made = first ? [first] : [];
    for (const [z, a] of out) {
      const th = random() * 2 * PI, u = random() * 2 - 1, s = sqrt(1 - u * u), light = a <= 4;
      const t = this.add(z, a, c[0] + s * cos(th) * 1.2, c[1] + u * 1.2, c[2] + s * sin(th) * 1.2), v = light ? 14 : 3;
      t.vx = s * cos(th) * v; t.vy = u * v; t.vw = s * sin(th) * v; t.flash = 2; t.hold = this.t + 0.5; if (this.reactor && this.T > 1e6) t.strip = z; made.push(t);
    }
    if (this.atoms.length > MAX_ATOMS) this.removeAtoms(new Set(this.atoms.filter(t => !t.z).slice(0, 20)));
    this.dirty = true; this.rebuild();
    this.emit('nuclear', { in: info.in, out: info.all || made.map(t => [t.z, t.a]), Q: info.Q, name: info.name, pos: c, kind: info.kind, lep: info.lep, atoms: made });
    return made;
  }
  neutronHit(t) {
    const r = NU.captureNeutron(t.z, t.a);
    if (r.kind === 'drip') return { ok: false, why: `${EL[t.z].n}-${t.a}: следующий нейтрон не удержится, энергия связи отрицательна. Это граница нейтронной стабильности.` };
    this.transmute([t], r.out, { in: [[t.z, t.a], [0, 1]], all: r.out, Q: r.Q, name: r.kind === 'fission' ? 'деление ядра' : 'захват нейтрона', kind: r.kind });
    return { ok: true, ...r };
  }
  bombard(t, z, a, E) {
    const r = NU.collide([z, a], [t.z, t.a], E);
    if (r.kind === 'scatter' || !r.out) { t.vx += (random() - .5) * 20; t.vy += (random() - .5) * 20; t.flash = 1; if (r.kind === 'fission') r.why = 'Составное ядро слишком горячее и разлетелось на осколки.'; return r; }
    const inn = [[z, a], [t.z, t.a]];
    this.transmute([t], r.out, { in: inn, all: r.out, Q: NU.qValue(inn, r.out), name: { fusion: 'слияние ядер', spall: 'скалывание', fission: 'деление' }[r.kind], kind: r.kind });
    return r;
  }

  // ------------------------------------------------------------------ шаг
  step(dt) {
    dt = min(dt, 1 / 20); this.t += dt; this.tick++;
    const L = Math.log10, go = (cur, set, rate) => { const c = L(cur), s = L(set), d = clamp(s - c, -rate * dt, rate * dt); return 10 ** (c + d); };
    this.T = go(this.T, this.Tset, this.T > 1e5 || this.Tset > 1e5 ? 3.2 : 0.9); this.P = go(this.P, this.Pset, 7);
    if (Math.abs(L(this.T / this.Tset)) < 1e-4) this.T = this.Tset;
    this.sparkT = max(0, this.sparkT - dt);
    const lp = L(this.P), want = 11.5 - 4.2 * clamp((lp + 6) / 26, 0, 1) + clamp(-lp - 6, 0, 12) * 0.12;
    const need = 1.7 * Math.cbrt(this.atoms.reduce((s, t) => s + (t.r + .35) ** 3, 0) * 3);
    this.R += (max(want, need) - this.R) * min(1, dt * 2.5);
    this.rebuild();
    this.strip();
    const sub = 3, h = dt / sub;
    for (let i = 0; i < sub; i++) this.integrate(h);
    if (this.tick % 3 === 0) this.contacts();
    if (this.tick % 8 === 0) this.slots();
    if (this.tick % 15 === 0) { if (this.reactor) this.thermalBreak(15 * dt); this.saturate(); }
    if (this.active) this.runActive(dt); else if ((this.reactor || this.sparkT > 0) && this.tick % 12 === 0) this.seekReaction();
    this.nuclearStep(dt);
    for (const t of this.atoms) if (t.flash > 0) t.flash = max(0, t.flash - dt * 1.8);
    for (const k of this.bonds) k.age += dt;
    this.rebuild();
  }

  // Лиганды могут застрять в «чужих» вершинах октаэдра: меняем их местами, если так углы ближе к идеальным.
  slots() {
    for (const t of this.atoms) {
      const B = t.bonds, n = B.length; if (n < 3) continue;
      const lp = lonePairs(t.z, t.q, usedValence(t), t.free), T = VSEPR[n + ',' + lp]; if (!Array.isArray(T)) continue;
      const u = B.map(k => { const o = other(k, t), d = [o.x - t.x, o.y - t.y, o.w - t.w], l = hypot(...d) || 1; return d.map(v => v / l); });
      const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], idx = B.map((_, i) => i);
      const cost = () => { let s = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s += (dot(u[idx[i]], u[idx[j]]) - dot(T[i], T[j])) ** 2; return s; };
      let best = cost(), moved = false;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { [idx[i], idx[j]] = [idx[j], idx[i]]; const c = cost(); if (c < best - 1e-3) { best = c; moved = true; } else [idx[i], idx[j]] = [idx[j], idx[i]]; }
      if (moved) { const old = [...B]; idx.forEach((k, i) => { B[i] = old[k]; }); }
    }
  }
  strip() {                              // тепловая ионизация по Саха: плавно к среднему заряду
    if (this.tick % 10) return;
    const cache = {}; let any = false;
    for (const t of this.atoms) {
      if (!t.z) continue;
      let c = 0;
      if (this.reactor && this.T > 3000 && !t.bonds.length) c = cache[t.z] ??= TH.meanCharge(t.z, this.T, this.P);
      const s = Math.floor(c + (t.id % 97) / 97);
      if (s !== t.strip) { if (!s !== !t.strip) any = true; t.strip = s; }
    }
    if (any) this.dirty = true;
  }

  // Условная тепловая энергия: монотонна по T, сжата, чтобы и 10 К, и 10 ГК были видны.
  static kT(T) { return T <= 0 ? 0 : T < 3000 ? 1.5 * (T / 300) ** 0.6 : 1.5 * 10 ** 0.6 * (1 + 0.28 * log10(T / 3000)); }

  integrate(h) {
    const A = this.atoms, n = A.length, kT = Chamber.kT(this.T), free = this.reactor;
    for (let i = 0; i < n; i++) { const t = A[i]; t.fx = t.fy = t.fw = 0; }
    // связи и форма молекул
    const spring = (a, b, L, k) => {
      const dx = b.x - a.x, dy = b.y - a.y, dw = b.w - a.w, d = sqrt(dx * dx + dy * dy + dw * dw) || 1e-3, f = clamp(k * (d - L) / d, -400, 400);
      a.fx += f * dx; a.fy += f * dy; a.fw += f * dw; b.fx -= f * dx; b.fy -= f * dy; b.fw -= f * dw;
    };
    for (const m of this.mols) {
      if (m.atom) continue;
      if (m.pairs) { const k = 260 / (1 + m.atoms.length * 0.12); for (const [a, b, L] of m.pairs) spring(a, b, L, k); continue; }
      for (const t of m.atoms) {
        const B = t.bonds, u = B.length; if (u < 2) continue;
        const lp = lonePairs(t.z, t.q, usedValence(t), t.free), heavy = EL[t.z].p > 2;
        for (let i = 0; i < u; i++) for (let j = i + 1; j < u; j++) {
          let th = angleOf(u, lp, i, j, heavy && other(B[i], t).z === 1); if (th === null) continue;
          const a = other(B[i], t), b = other(B[j], t);
          if (a.bonds.some(k => other(k, a) === b)) continue;                                      // трёхчленный цикл
          const la = bondLength(t.z, a.z, B[i].order), lb = bondLength(t.z, b.z, B[j].order);
          spring(a, b, sqrt(la * la + lb * lb - 2 * la * lb * cos(th)), 60);
        }
      }
    }
    for (const k of this.bonds) if (!k.a.mol?.pairs) spring(k.a, k.b, bondLength(k.a.z, k.b.z, k.order), 300);
    // отталкивание несвязанных атомов
    const chem = free && this.T < 2e4, tunnel = this.T < 60;
    if (chem) for (const t of A) { t.fv = t.strip ? 0 : t.free; t.mt = isMetal(t.z) || !t.bonds.length && (t.z === 6 || t.z === 14 || t.z === 5); t.pi = t.z !== 8 && !!this.piBond(t); }
    for (let i = 0; i < n; i++) {
      const a = A[i];
      for (let j = i + 1; j < n; j++) {
        const b = A[j]; if (a.mol === b.mol && (a.mol?.pairs || a.bonds.some(k => k.a === b || k.b === b))) continue;
        if (a.mol?.site && b.mol?.site && a.mol.id === b.mol.id) continue;      // в кристалле соседей держит решётка
        const dx = b.x - a.x, dy = b.y - a.y, dw = b.w - a.w, d2 = dx * dx + dy * dy + dw * dw;
        const R0 = this.contactR(a, b);
        if (d2 > R0 * R0) {                // два неспаренных электрона притягивают атомы друг к другу
          if (chem && d2 < (tunnel ? 64 : 30) && a.mol !== b.mol && !a.busy && !b.busy && (a.fv && b.fv && !(a.mt && b.mt) || tunnel && (a.fv && b.pi || b.fv && a.pi))) { const d = sqrt(d2), f = (tunnel && !(a.fv && b.fv) ? 11 : 5) / d; a.fx += f * dx; a.fy += f * dy; a.fw += f * dw; b.fx -= f * dx; b.fy -= f * dy; b.fw -= f * dw; }
          continue;
        }
        const d = sqrt(d2) || 1e-3, f = clamp((a.mol === b.mol ? 12 : 45) * (1 - d / R0), 0, 40) / d;
        a.fx -= f * dx; a.fy -= f * dy; a.fw -= f * dw; b.fx += f * dx; b.fy += f * dy; b.fw += f * dw;
      }
    }
    if (free) this.cohesion();
    // оболочка поля
    const R = this.R;
    for (const t of A) {
      const d = hypot(t.x, t.y, t.w), lim = R - t.r - .25;
      if (d > lim) { const f = -60 * (d - lim) / d; t.fx += f * t.x; t.fy += f * t.y; t.fw += f * t.w; }
      if (t.drag) { t.fx += (t.drag[0] - t.x) * 90 * t.m; t.fy += (t.drag[1] - t.y) * 90 * t.m; t.fw += (t.drag[2] - t.w) * 90 * t.m; }
    }
    // термостат Ланжевена; в режиме сборки — оптическая патока, движение гаснет
    const base = free ? 2.2 : 5, kTe = free ? kT : 0.015;
    for (const t of A) {
      const g = t.drag ? 14 : t.busy ? 6 : base, kt = t.busy ? 0.05 : kTe, e = Math.exp(-g * h), s = sqrt(max(0, 1 - e * e) * kt / t.m);
      t.vx = t.vx * e + t.fx / t.m * h + s * gauss(); t.vy = t.vy * e + t.fy / t.m * h + s * gauss(); t.vw = t.vw * e + t.fw / t.m * h + s * gauss();
      const v = hypot(t.vx, t.vy, t.vw), vm = 40; if (v > vm) { const q = vm / v; t.vx *= q; t.vy *= q; t.vw *= q; }
      t.x += t.vx * h; t.y += t.vy * h; t.w += t.vw * h;
      if (!(t.x === t.x)) { t.x = random(); t.y = random(); t.w = random(); t.vx = t.vy = t.vw = 0; }
    }
  }
  contactR(a, b) {
    if (this.T > 1e6 || !a.z || !b.z) return 0.9;
    if (a.mol?.atom && b.mol?.atom && isMetal(a.z) && isMetal(b.z)) return (EL[a.z].r[0] + EL[b.z].r[0]) * 0.98;
    return a.mol === b.mol ? 2.1 : (a.free && b.free ? bondLength(a.z, b.z, 1) * 0.8 : 0.72 * (EL[a.z].rv + EL[b.z].rv) * (a.z === 1 || b.z === 1 ? .92 : 1));
  }

  // Межмолекулярное притяжение: глубина ямы задаётся температурой кипения вещества при данном давлении.
  cohesion() {
    if (this.tick % 6 === 0 || !this.coh) {
      this.coh = [];
      for (const m of this.mols) {
        if (m.q || !m.pr.tb || m.atoms[0].busy) continue;
        const tb = TH.boilingT(m.pr, this.P); if (!tb || this.T > tb * 1.35 || this.T > 2e4) continue;
        m.ph = this.phaseOf(m); m.eps = tb; m.rad = m.atoms.length === 1 ? m.atoms[0].r : 0; this.coh.push(m);
      }
      this.crystalize();
    }
    const M = this.coh, kT = Chamber.kT(this.T);
    for (const m of M) {
      let x = 0, y = 0, w = 0; for (const t of m.atoms) { x += t.x; y += t.y; w += t.w; }
      const k = m.atoms.length; m.cx = x / k; m.cy = y / k; m.cw = w / k;
      if (k > 1) { let r = 0; for (const t of m.atoms) r = max(r, hypot(t.x - m.cx, t.y - m.cy, t.w - m.cw)); m.rad = r; }
    }
    const pull = (m, fx, fy, fw) => { const k = m.atoms.length; for (const t of m.atoms) { t.fx += fx / k; t.fy += fy / k; t.fw += fw / k; } };
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const a = M[i], b = M[j]; if (a.site && b.site && a.id === b.id) continue;
      const tb = sqrt(a.eps * b.eps) * (a.id === b.id ? 1 : 0.8), e = Chamber.kT(tb);
      if (kT > e * 1.05) continue;
      const dx = b.cx - a.cx, dy = b.cy - a.cy, dw = b.cw - a.cw, d = hypot(dx, dy, dw) || 1e-3, r0 = a.rad + b.rad + 1.2, cut = r0 + 6;
      if (d > cut || d < r0) continue;
      const f = 1.7 * e * (1 - (d - r0) / 6) / d; pull(a, f * dx, f * dy, f * dw); pull(b, -f * dx, -f * dy, -f * dw);
    }
    // рост кристалла: молекулы занимают узлы решётки
    for (const [, c] of this.crystals) {
      c.rot += 0.0004;
      const cs = cos(c.rot), sn = sin(c.rot); let x = 0, y = 0, w = 0;
      for (const m of c.mols) { x += m.cx; y += m.cy; w += m.cw; } const k = c.mols.length;
      c.x += (x / k - c.x) * 0.05; c.y += (y / k - c.y) * 0.05; c.w += (w / k - c.w) * 0.05; c.x *= .999; c.y *= .999; c.w *= .999;
      for (const m of c.mols) {
        const s = m.site; if (!s) continue;
        const px = c.x + s[0] * cs - s[2] * sn, py = c.y + s[1], pw = c.w + s[0] * sn + s[2] * cs;
        const n = m.atoms.length, K = 26 * n; pull(m, K * (px - m.cx), K * (py - m.cy), K * (pw - m.cw));
        if (s.length > 3 && n === 2) {     // ионная пара ориентируется вдоль ребра решётки
          const dir = [s[3] * cs - s[5] * sn, s[4], s[3] * sn + s[5] * cs], [p, q] = isMetal(m.atoms[0].z) ? m.atoms : [m.atoms[1], m.atoms[0]], L = s[6] / 2;
          for (const [t, g] of [[p, 1], [q, -1]]) { t.fx += 40 * (m.cx + g * L * dir[0] - t.x); t.fy += 40 * (m.cy + g * L * dir[1] - t.y); t.fw += 40 * (m.cw + g * L * dir[2] - t.w); }
        }
        for (const t of m.atoms) { t.vx *= .97; t.vy *= .97; t.vw *= .97; }
      }
    }
  }
  crystalize() {
    const g = new Map();
    for (const m of this.mols) if (m.site && (!this.coh.includes(m) || m.ph !== 'solid')) m.site = null;
    for (const m of this.coh) if (m.ph === 'solid' && m.id && m.id !== 'n') { if (!g.has(m.id)) g.set(m.id, []); g.get(m.id).push(m); }
    for (const k of [...this.crystals.keys()]) if (!(g.get(k)?.length >= 3)) { for (const m of this.crystals.get(k).mols) m.site = null; this.crystals.delete(k); }
    for (const [id, l] of g) {
      if (l.length < 3) continue;
      let c = this.crystals.get(id);
      const kind = LATTICE.kind(id, l[0], this.T, this.P);
      if (!c || c.kind !== kind) { c = { x: 0, y: 0, w: 0, rot: random() * 6, kind, id, born: this.t }; this.crystals.set(id, c); for (const m of l) m.site = null; this.emit('crystal', { id, kind, n: l.length }); }
      const n = l.length;
      if (c.n !== n || l.some(m => !m.site)) { const s = LATTICE.sites(kind, id, l[0], n); l.sort((a, b) => a.uid - b.uid); l.forEach((m, i) => { m.site = s[i]; }); c.n = n; }
      c.mols = l;
    }
  }

  // ------------------------------------------------------------------ столкновения
  contacts() {
    if (!this.reactor || this.T > 25000) return;
    const A = this.atoms, p3 = this.P < 1e-9 ? 0.25 : this.P < 1e-3 ? 0.45 : 0.9;     // третье тело уносит энергию: чем плотнее, тем легче связаться
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (!a.z || !b.z || a.busy || b.busy || a.hold > this.t || b.hold > this.t || a.strip || b.strip) continue;
      const fa = a.free, fb = b.free, ion = a.q * b.q < 0 || a.q === 1 && a.z === 1 || b.q === 1 && b.z === 1;
      if (!fa && !fb && !ion) continue;
      const same = a.mol === b.mol, dx = a.x - b.x, dy = a.y - b.y, dw = a.w - b.w, d = sqrt(dx * dx + dy * dy + dw * dw);
      if (same || d > bondLength(a.z, b.z, 1) * 1.25 + 0.35) continue;
      if (this.autoBond(a, b, fa, fb, p3)) return;
    }
  }
  autoBond(a, b, fa, fb, p3) {
    const T = this.T, P = this.P, stable = E => T < TH.dissociationT(E, P) * 0.93, wait = s => { a.hold = b.hold = this.t + s; };
    // двум одиночным атомам в разреженном газе некуда деть энергию связи, а многоатомная молекула прячет её в свои колебания
    if (random() > p3 * (P < 1e-3 && a.mol.atoms.length + b.mol.atoms.length === 2 ? 0.2 : 1)) { wait(.35); return false; }
    const net = z => z === 5 || z === 6 || z === 14 || z === 32;
    if (fa && fb) {
      if (isMetal(a.z) && isMetal(b.z)) return false;
      if (net(a.z) && net(b.z) && !a.bonds.length && !b.bonds.length) return false;      // углерод и кремний конденсируются в кристалл
      const c = this.canBond(a, b); if (!c.ok || !stable(c.E)) return false;
      if (this.wouldFail(a, b)) { wait(1); return false; }
      return !!this.bond(a, b, c);
    }
    // одиночный атом C, Si, B, Ge — это кусочек твёрдого вещества: с готовыми молекулами он реагирует по каталогу реакций
    if (net(a.z) && !a.bonds.length && !a.q || net(b.z) && !b.bonds.length && !b.q) return false;
    const c = this.canBond(a, b);
    if (c.ok && c.kind !== 'add' && c.kind !== 'dative') return stable(c.E) ? !!this.bond(a, b, c) : false;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!x.free || y.free || isMetal(x.z)) continue;
      const tunnel = x.z === 1 && T < 60;                  // атом водорода туннелирует сквозь барьер: химия холодных пылинок
      const pi = this.piBond(y);
      if (pi && !(this.dativeCO(pi) && y.z === 8)) {
        const dH = this.piEnergy(pi) - bondEnergy(x.z, y.z, 1), Ea = max(0, 28 + 0.3 * dH) * 1000 / (8.314 * 18);
        if (dH < 0 && (T > Ea || tunnel) && stable(-dH + 60)) return !!this.bond(a, b, { ok: true, kind: 'add', x, y, pi, E: 0, cost: this.piEnergy(pi) });
      }
      if (y.bonds.length === 1 && y.bonds[0].order === 1 && [1, 9, 17, 35, 53].includes(y.z) && x.z !== y.z) {   // отрыв атома радикалом: X• + H–Y → X–H + Y•
        const k = y.bonds[0], z = other(k, y), dH = bondEnergy(y.z, z.z, 1) - bondEnergy(x.z, y.z, 1), Ea = max(0, 30 + 0.5 * dH) * 1000 / (8.314 * 18);
        if (dH < 8 && T > Ea && stable(bondEnergy(x.z, y.z, 1))) { this.unlink(k); z.hold = this.t + .5; const o = this.link(x, y, 1); x.flash = y.flash = 1; this.heatUp(-dH); this.rebuild(); this.emit('bond', { a: x, b: y, bond: o, E: -dH, kind: 'abstract' }); return true; }
      }
    }
    wait(.5); return false;
  }
  // Не собираем то, что при этой температуре тут же распадётся.
  wouldFail(a, b) {
    if (a.mol.atoms.length + b.mol.atoms.length > 3) return false;
    const zs = [...a.mol.atoms, ...b.mol.atoms].map(t => t.z).sort().join();
    return zs === '8,8,8' && this.T > 400;
  }
  thermalBreak(dt) {
    for (const m of [...this.mols]) {
      if (m.atom || m.atoms[0].busy) continue;
      let k = null, kt = Infinity;
      for (const b of m.atoms.flatMap(t => t.bonds)) { const T = TH.bondT(b.a.z, b.b.z, b.order, this.P); if (T < kt) { kt = T; k = b; } }
      const d = m.t; let lim = kt;
      if (d?.td) lim = min(kt, d.td * (this.P > 1 ? 1 + 0.02 * log10(this.P) : 1));
      else if (d && d.st === 's' && d.tb) lim = max(kt, d.tb * 1.15);                    // ионные решётки прочнее одиночных молекул
      if (this.T > 25000) lim = min(lim, 20000);
      const x = this.T / lim; if (x <= 1) continue;
      if (random() < 1 - Math.exp(-dt * min(8, 0.6 + 6 * (x - 1)))) this.breakBond(k, 'heat');
    }
  }
  saturate() {                           // соседние радикалы внутри молекулы достраивают кратную связь
    for (const k of this.bonds) if (k.age > 2 && k.order < 3 && !(k.fix && !this.reactor) && !k.a.busy && k.a.free && k.b.free && !(isMetal(k.a.z) || isMetal(k.b.z)) && (this.reactor || k.age > 9)) { k.order++; k.age = 0; k.a.flash = k.b.flash = .6; this.dirty = true; return; }
  }

  // ------------------------------------------------------------------ реакции молекул
  seekReaction() {
    const spark = this.sparkT > 0;
    let l = this.possible(spark).filter(p => p.ready && (this.reactor || p.r.spark));
    if (spark) { const s = l.filter(p => p.r.spark); if (s.length) l = s; }
    if (!l.length) return;
    l = l.filter(p => p.r.id !== this.lastBack || this.t - this.lastT > 4); if (!l.length) return;
    const w = l.map(p => (p.r.w || 1) * (p.r.back ? .5 : 1) * (p.cat ? 6 : 1) * (1 + min(3, max(0, this.T / (p.Tk || 1) - 1))) * (spark && p.r.only ? 6 : 1)); let s = random() * w.reduce((x, y) => x + y, 0), i = 0;
    while (i < l.length - 1 && (s -= w[i]) > 0) i++;
    this.start(l[i].r, l[i].cat);
  }
  start(r, cat) {
    const pool = this.mols.filter(m => m.id && !m.atoms[0].busy), used = [];
    const seed = pool.filter(m => r.l[m.id]).sort(() => random() - .5)[0]; if (!seed) return false;
    const c = [seed.atoms[0].x, seed.atoms[0].y, seed.atoms[0].w].map(v => v * .5);
    for (const [id, n] of Object.entries(r.l)) {
      const a = pool.filter(m => m.id === id && !used.includes(m)).sort((x, y) => dist(x.atoms[0], c) - dist(y.atoms[0], c)).slice(0, n);
      if (a.length < n) return false; used.push(...a);
    }
    const atoms = used.flatMap(m => m.atoms); for (const t of atoms) { t.busy = 1; if (t.mol.site) t.mol.site = null; }
    this.active = { r, atoms, t: 0, c, cat, dur: r.l.C === 60 ? 2.2 : 0.75 };
    this.emit('reactStart', { r }); return true;
  }
  cancelActive() { for (const t of this.active.atoms) t.busy = 0; this.active = null; }
  runActive(dt) {
    const X = this.active; X.t += dt;
    const k = min(1, X.t / X.dur) * 14;
    for (const t of X.atoms) { const d = dist(t, X.c) || 1; if (d > 1.2) { t.vx += (X.c[0] - t.x) * k * dt * 3; t.vy += (X.c[1] - t.y) * k * dt * 3; t.vw += (X.c[2] - t.w) * k * dt * 3; } }
    if (X.t < X.dur) return;
    this.active = null; const { r, atoms, c } = X;
    for (const t of atoms) { for (const b of [...t.bonds]) this.unlink(b); t.busy = 0; t.q = 0; t.vi = 0; t.flash = 1.6; t.hold = this.t + .8; }
    // раздаём те же самые атомы продуктам: ни один не теряется
    const bag = {}; for (const t of atoms) (bag[t.z] ??= []).push(t);
    const big = r.r.C60 || atoms.length > 24;
    let n = 0; const tot = Object.values(r.r).reduce((s, x) => s + x, 0);
    for (const [id, cnt] of Object.entries(r.r)) for (let q = 0; q < cnt; q++, n++) {
      const y = tot > 1 ? 1 - 2 * (n + .5) / tot : 0, s = sqrt(1 - y * y), f = n * 2.39996, rad = tot > 1 ? 1.6 + .5 * Math.cbrt(atoms.length) : 0, o = [c[0] + rad * s * cos(f), c[1] + rad * y, c[2] + rad * s * sin(f)];
      if (!MOL[id]) { const t = bag[Z_OF[id]].pop(); this.kick(t, c, o, big); continue; }
      const m = MOL[id], S = shape(id), at = m.a.map(([z, ch], i) => { const t = bag[z].pop(); t.q = ch; this.kick(t, c, [o[0] + S[i * 3], o[1] + S[i * 3 + 1], o[2] + S[i * 3 + 2]], 1); return t; });
      for (const [i, j, ord, ar] of m.b) this.link(at[i], at[j], ord, ar);
      for (const t of at) this.fitValence(t);
    }
    this.lastBack = r.back ? r.id - 1000 : r.rev ? r.id + 1000 : -1; this.lastT = this.t;
    this.dirty = true; this.rebuild();
    if (this.reactor) this.heatUp(-r.dH * .6);
    this.emit('reaction', { r, pos: c, spark: this.sparkT > 0 });
    if (r.only === 'spark') this.sparkT = min(this.sparkT, .5);
  }
  kick(t, c, p, place) { if (place) { t.x = p[0]; t.y = p[1]; t.w = p[2]; } const d = dist(p, c) || 1; t.vx = (p[0] - c[0]) / d * 3; t.vy = (p[1] - c[1]) / d * 3; t.vw = (p[2] - c[2]) / d * 3; }

  // ------------------------------------------------------------------ термояд и распады
  nuclearStep(dt) {
    const T = this.T, P = this.P, A = this.atoms;
    if (this.reactor && T >= 4e5) {
      if (this.bonds.length) { for (const k of [...this.bonds]) this.breakBond(k, 'heat'); return; }
      if (this.tick % 4 === 0) {
        for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
          const a = A[i], b = A[j]; if (!a.z && !b.z || a.hold > this.t || b.hold > this.t) continue;
          if (hypot(a.x - b.x, a.y - b.y, a.w - b.w) > 2.3) continue;
          if (!a.z || !b.z) { const t = a.z ? a : b, n = a.z ? b : a; if (random() < .3) { const r = NU.captureNeutron(t.z, t.a); if (r.kind !== 'drip' && (r.kind === 'fission' || NU.holds(r.Q, T))) { this.transmute([n, t], r.out, { in: [[0, 1], [t.z, t.a]], Q: r.Q, name: r.kind === 'fission' ? 'деление ядра' : 'захват нейтрона', kind: r.kind }); return; } } continue; }
          const f = NU.fusion(a.z, a.a, b.z, b.a); if (!f || T < f.T || P < f.P) continue;
          const rate = (f.slow ? .3 : .75) * min(1, .3 + log10(T / f.T) * 2); if (random() > rate) { a.hold = this.t + .1; continue; }
          let w = f.c.reduce((s, c) => s + c.w, 0) * random(), c = f.c[0]; for (const x of f.c) { w -= x.w; if (w <= 0) { c = x; break; } }
          const Q = NU.qValue([[a.z, a.a], [b.z, b.a]], c.out);
          if (c.gamma && !NU.holds(Q, T)) continue;
          this.transmute([a, b], c.out, { in: [[a.z, a.a], [b.z, b.a]], all: c.out, Q, name: c.name, kind: 'fusion', lep: c.lep }); return;
        }
        if (T >= NU.TRIPLE_ALPHA.T && P >= NU.TRIPLE_ALPHA.P && random() < .13) {
          const he = A.filter(t => t.z === 2 && t.a === 4 && t.hold < this.t);
          if (he.length >= 3) {
            const s = he[Math.floor(random() * he.length)], q = he.sort((x, y) => dist(x, [s.x, s.y, s.w]) - dist(y, [s.x, s.y, s.w])).slice(0, 3);
            if (dist(q[2], [s.x, s.y, s.w]) < 5.5) { this.transmute(q, [[6, 12]], { in: [[2, 4], [2, 4], [2, 4]], all: [[6, 12]], Q: 7.275, name: NU.TRIPLE_ALPHA.name, kind: 'fusion' }); return; }
          }
        }
      }
      if (this.tick % 12 === 0 && T > 5e8) for (const t of A) {
        if (t.hold > this.t) continue; const p = NU.photodisintegration(t.z, t.a, T);
        if (p && random() < 1 - Math.exp(-p.rate * dt * 12)) { this.transmute([t], p.out, { in: [[t.z, t.a]], all: p.out, Q: -p.S, name: 'фотодиссоциация ядра', kind: 'photo' }); return; }
      }
    }
    if (this.tick % 6 === 0) for (const t of A) {           // распады идут в любом режиме, их не остановить ни холодом, ни химией
      const n = t.z ? nuclide(t.z, t.a) : null;
      if (!t.z) { t.life = (t.life || 0) + dt * 6; if (t.life > 5) { this.removeAtoms(new Set([t])); return; } continue; }
      if (!n || !n.t) continue;
      const hl = max(n.t / this.timeScale, .5); t.hl = hl;          // самое короткое время на экране — полсекунды
      if (this.t < (t.nd || 0) || random() > 1 - 2 ** (-dt * 6 / hl)) continue;
      const d = NU.decay(t.z, t.a); if (!d) { t.nd = this.t + 2; continue; }
      const from = [t.z, t.a], ratio = n.t;
      this.transmute([t], d.out, { in: [from], all: d.out, Q: d.Q, name: NU.MODE_RU[d.mode], kind: d.mode === 'f' ? 'fission' : 'decay', half: ratio }); return;
    }
  }
}
const dist = (t, c) => hypot((t.x ?? t[0]) - c[0], (t.y ?? t[1]) - c[1], (t.w ?? t[2]) - c[2]);
let spare = null;
function gauss() {
  if (spare !== null) { const s = spare; spare = null; return s; }
  let u, v, s; do { u = random() * 2 - 1; v = random() * 2 - 1; s = u * u + v * v; } while (s >= 1 || !s);
  const m = sqrt(-2 * Math.log(s) / s); spare = v * m; return u * m;
}
export { other, valenceElectrons };
