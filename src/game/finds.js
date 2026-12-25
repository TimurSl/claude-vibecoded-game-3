// Каталог открытий: любая молекула, у которой сошлись валентности, получает название, оценку свойств и место в каталоге игрока.
import { MOL, MOLECULES, EL, MAIN_A, hill, isMetal, formula } from '../core/data.js';
import { learn, forget, molKey, keyOf } from '../core/graph.js';
import { nameOf } from '../core/naming.js';
import { lookup } from '../core/known.js';
import { estimate, BOOM } from '../core/estimate.js';
import { write, parse, smilesKey } from '../core/smiles.js';
import { relax, shape, other } from '../sim/chamber.js';
import { bondLength } from '../core/bonds.js';

const CAT = new Map(); for (const m of MOLECULES) if (m.id !== 'D2' && m.id !== 'D2O') CAT.set(keyOf(m), m.id);
// Серии: ряды родственных веществ. Состав задан строками SMILES, засчитывается и каталог, и свои открытия
export const SERIES = [
  { id: 'alk', c: 'p', n: 'Лестница алканов', t: 'Прямые цепи углерода: от газа в баллоне до бензина.', L: ['C', 'CC', 'CCC', 'CCCC', 'CCCCC', 'CCCCCC', 'CCCCCCC', 'CCCCCCCC'] },
  { id: 'iso', c: 'f', n: 'Пятеро из C₆H₁₄', t: 'Формула одна, вещества разные. Бутлеров был бы доволен.', L: ['CCCCCC', 'CC(C)CCC', 'CCC(C)CC', 'CC(C)(C)CC', 'CC(C)C(C)C'] },
  { id: 'cyc', c: 'd', n: 'Кольца', t: 'Чем меньше кольцо, тем сильнее согнуты связи и тем охотнее оно лопнет.', L: ['C1CC1', 'C1CCC1', 'C1CCCC1', 'C1CCCCC1', 'C1CCCCCC1', 'C1CCCCCCC1'] },
  { id: 'cage', c: 's', n: 'Невозможные фигуры', t: 'Тетраэдр, призма и куб из углерода. Углы в них такие, что химики не верили до последнего.', L: ['C12C3C1C23', 'C12C3C1C1C2C31', 'C12C3C4C1C1C2C3C41'], kv: 60 },
  { id: 'alc', c: 'p', n: 'Спирты', t: 'Одна группа OH, цепь всё длиннее.', L: ['CO', 'CCO', 'CCCO', 'CCCCO', 'CCCCCO'] },
  { id: 'aci', c: 's', n: 'Кислоты', t: 'Муравей, уксус, прогорклое масло и козёл. Запахи по порядку.', L: ['OC=O', 'CC(=O)O', 'CCC(=O)O', 'CCCC(=O)O', 'CCCCC(=O)O'] },
  { id: 'ami', c: 'f', n: 'Азбука жизни', t: 'Аминокислоты: глицин, аланин, серин, цистеин, валин, треонин.', L: ['NCC(=O)O', 'CC(N)C(=O)O', 'NC(CO)C(=O)O', 'NC(CS)C(=O)O', 'CC(C)C(N)C(=O)O', 'CC(O)C(N)C(=O)O'], kv: 50 },
  { id: 'fre', c: 'd', n: 'Фреоны', t: 'Когда-то они работали в каждом холодильнике и ели озоновый слой.', L: ['FC(Cl)(Cl)Cl', 'FC(F)(Cl)Cl', 'FC(F)(F)Cl', 'FC(F)Cl', 'FC(F)(F)C(F)(F)F'] },
  { id: 'sil', c: 'p', n: 'Кремниевая родня', t: 'Те же алканы, только из кремния. На воздухе вспыхивают сами.', L: ['[SiH4]', '[SiH3][SiH3]', '[SiH3][SiH2][SiH3]', '[SiH3][SiH2][SiH2][SiH3]'] },
  { id: 'sul', c: 'p', n: 'Серные цепочки', t: 'Сера любит держаться за себя. Каждое следующее звено желтее.', L: ['S', 'SS', 'SSS', 'SSSS', 'SSSSS'] },
  { id: 'oxy', c: 's', n: 'На честном слове', t: 'Кислород и азот цепочками. Держится, пока на неё не посмотрят.', L: ['OO', 'OOO', 'OOOO', 'NN', 'NNN', 'NNNN'] },
];
SERIES.forEach(s => { s.K = s.L.map(smilesKey); s.kv ||= 20 + s.L.length * 4; });
const OWN = new Map(['Тетраэдран', 'Призман', 'Кубан'].map((n, i) => [SERIES.find(s => s.id === 'cage').K[i], n]));       // у каркасов свои имена

export class Finds {
  constructor(g) { this.g = g; this.on = []; this.wait = []; this.busy = 0; }
  get S() { return this.g.store.s; }
  get list() { return Object.values(this.S.finds || {}).sort((a, b) => b.t - a.t); }
  // Открытия принадлежат сохранению: при смене ячейки распознаётся только своё
  load() { for (const m of this.on) if (MOL[m.id] === m) forget(m); this.on = []; this.wait = []; this.S.finds ||= {}; for (const r of Object.values(this.S.finds)) this.wire(r); }
  wire(r) { if (MOL[r.id]) return MOL[r.id]; const m = { id: r.id, own: 1, n: r.my || r.n, f: r.f, a: r.a, b: r.b, xyz: r.xyz, tm: r.tm, tb: r.tb, tag: 'своё', t: 'Ваше открытие.' }; learn(m); this.on.push(m); return m; }
  has(key) { const c = CAT.get(key); return c ? !!this.S.seenMol[c] || !!this.S.flags['made_' + c] : !!this.S.finds?.['~' + key]; }
  // Молекула собралась. Ждём секунду: вдруг это промежуточный шаг
  see(m) { if (m.id || m.atom || m.free || m.q || m.atoms.length < 2 || this.g.mode === 'menu') return; this.wait.push({ m, t: .9, by: this.g.actor?.name }); }
  tick(dt) { if (!this.wait.length) return; const c = this.g.chamber; this.wait = this.wait.filter(w => { if (!c.mols.includes(w.m) || w.m.id) return false; if ((w.t -= dt) > 0) return true; this.add(this.graph(w.m), w.by); w.m.sig = -1; c.dirty = true; c.rebuild(true); return false; }); }
  graph(m) { const ix = new Map(m.atoms.map((t, i) => [t, i])), b = []; for (const t of m.atoms) for (const k of t.bonds) { const o = other(k, t); if (ix.get(t) < ix.get(o)) b.push([ix.get(t), ix.get(o), k.order, k.ar || 0]); } return { a: m.atoms.map(t => [t.z, t.q]), b, xyz: m.atoms.flatMap(t => [t.x, t.y, t.w]) }; }
  describe(d) {
    const adj = d.a.map(() => []); for (const [i, j] of d.b) { adj[i].push(j); adj[j].push(i); } const key = molKey(d.a.map(x => x[0]), adj), comp = {}; for (const [z] of d.a) comp[z] = (comp[z] || 0) + 1; const f = hill(comp), nm = nameOf(d), k = lookup(key), e = estimate(d), metal = d.a.some(([z]) => isMetal(z));
    return { id: '~' + key, n: OWN.get(key) || nm.n || (k ? k.en[0].toUpperCase() + k.en.slice(1) : 'Вещество ' + f), sys: +nm.sys, f, en: k?.en || '', cas: k?.cas || '', st: k ? 'known' : metal ? 'metal' : 'new', a: d.a, b: d.b, tb: e.tb, tm: e.tm, hf: e.hf, M: +e.M.toFixed(3), q: +e.boom.Q.toFixed(2), gas: Math.round(e.boom.gas), g: e.boom.g, burn: +e.boom.burn, sm: write(d) };
  }
  add(d, by) {
    const g = this.g, S = this.S, r = this.describe(d); if (S.finds[r.id] || MOL[r.id]) return null; r.xyz = this.form(d, d.xyz).map(v => +v.toFixed(3)); r.t = Date.now(); r.no = Object.keys(S.finds).length + 1; if (by) r.by = by; S.finds[r.id] = r; this.wire(r); g.store.dirty = true;
    g.note('find1'); if (r.st === 'new') g.note('findnew'); if (r.g > 1) g.note('findboom'); S.flags.findBig = Math.max(S.flags.findBig || 0, r.a.length); g.pay(4 + Math.round(r.a.length * .5) + (r.st === 'new' ? 12 : 0)); g.sound.win(); g.ui.found(r); g.ui.dirty = true; this.check(); return r;
  }
  check() { const S = this.S; S.ser ||= {}; for (const s of SERIES) if (!S.ser[s.id] && s.K.every(k => this.has(k))) { S.ser[s.id] = 1; this.g.note('series'); this.g.pay(s.kv); this.g.ui.series(s); } }
  rename(id, t) { const r = this.S.finds[id]; if (!r) return; t = t.trim().slice(0, 48); r.my = t || undefined; MOL[id].n = r.my || r.n; this.g.store.dirty = true; if (t) this.g.note('named'); this.g.ui.dirty = true; }
  // Чертёж по строке SMILES: показать можно всё, а собрать предстоит самому
  plan(t) { const d = parse(t.trim()); if (!d || d.a.length < 2 || d.a.length > 90) return null; const adj = d.a.map(() => []); for (const [i, j] of d.b) { adj[i].push(j); adj[j].push(i); } const seen = new Set([0]), q = [0]; for (const i of q) for (const j of adj[i]) if (!seen.has(j)) { seen.add(j); q.push(j); } if (q.length < d.a.length) return null; const r = this.describe(d), c = CAT.get(r.id.slice(1)); if (c) return { id: c, cat: 1 }; if (this.S.finds[r.id]) return this.S.finds[r.id]; r.xyz = this.form(d); r.plan = 1; return r; }
  // Форма: сначала атомы расталкиваются, как заряды на пружинках, чтобы цепь распрямилась, потом доводка по отталкиванию пар
  form(d, X) {
    const n = d.a.length; X = X ? [...X] : d.a.flatMap((_, i) => { const y = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - y * y), k = 1.2 * Math.cbrt(n); return [s * Math.cos(i * 2.4) * k, y * k, s * Math.sin(i * 2.4) * k]; }); const L = d.b.map(([i, j, o]) => bondLength(d.a[i][0], d.a[j][0], o)), F = new Float64Array(n * 3), N = n < 40 ? 420 : 220;
    for (let t = 0; t < N; t++) { F.fill(0); const c = 5 * (1 - t / N) + .4; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const x = X[i * 3] - X[j * 3] + 1e-4, y = X[i * 3 + 1] - X[j * 3 + 1], z = X[i * 3 + 2] - X[j * 3 + 2], q = c / Math.max(.35, x * x + y * y + z * z) ** 1.5; F[i * 3] += x * q; F[i * 3 + 1] += y * q; F[i * 3 + 2] += z * q; F[j * 3] -= x * q; F[j * 3 + 1] -= y * q; F[j * 3 + 2] -= z * q; }
      d.b.forEach(([i, j], b) => { const x = X[j * 3] - X[i * 3], y = X[j * 3 + 1] - X[i * 3 + 1], z = X[j * 3 + 2] - X[i * 3 + 2], l = Math.hypot(x, y, z) || 1, q = 14 * (l - L[b]) / l; F[i * 3] += x * q; F[i * 3 + 1] += y * q; F[i * 3 + 2] += z * q; F[j * 3] -= x * q; F[j * 3 + 1] -= y * q; F[j * 3 + 2] -= z * q; }); for (let i = 0; i < n * 3; i++) X[i] += Math.max(-.25, Math.min(.25, F[i] * .025)); }
    return relax(d, X, 200);
  }
  target(sm) { return (this.tg ||= new Map()).get(sm) || (this.tg.set(sm, (() => { const d = parse(sm), k = keyOf(d), c = CAT.get(k); if (c) { const m = MOL[c]; return { id: c, cat: 1, n: m.n, f: formula(c), a: m.a, b: m.b, xyz: shape(c), k }; } return { ...this.describe(d), xyz: this.form(d), k }; })()), this.tg.get(sm)); }
  // Что ещё не открыто поблизости: подсказка для тех, кто не знает, что собрать
  hint() { const L = SERIES.filter(s => !this.S.ser?.[s.id]).map(s => ({ s, i: s.K.findIndex(k => !this.has(k)) })).filter(x => x.i >= 0); return L[Math.floor(Math.random() * L.length)] || null; }
  dead() { this.wait = []; }
}
export { BOOM, CAT, EL, MAIN_A };
