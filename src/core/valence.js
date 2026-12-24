// Валентность, степени окисления, электронные оболочки.
import { EL, isMetal } from './data.js';

// Валентности нейтральных атомов: первая — основное состояние, остальные достигаются возбуждением.
const V = {
  1: [1], 2: [0], 3: [1], 4: [2], 5: [3], 6: [4, 2], 7: [3], 8: [2], 9: [1], 10: [0],
  11: [1], 12: [2], 13: [3], 14: [4, 2], 15: [3, 5], 16: [2, 4, 6], 17: [1, 3, 5, 7], 18: [0],
  19: [1], 20: [2], 21: [3], 22: [4, 3, 2], 23: [5, 4, 3, 2], 24: [3, 2, 6], 25: [2, 4, 7, 3, 6], 26: [3, 2, 6], 27: [2, 3], 28: [2, 3], 29: [2, 1], 30: [2],
  31: [3], 32: [4, 2], 33: [3, 5], 34: [2, 4, 6], 35: [1, 3, 5, 7], 36: [0, 2],
  37: [1], 38: [2], 39: [3], 40: [4], 41: [5, 3], 42: [6, 4], 43: [7, 4], 44: [4, 3, 8], 45: [3], 46: [2, 4], 47: [1], 48: [2],
  49: [3, 1], 50: [4, 2], 51: [3, 5], 52: [2, 4, 6], 53: [1, 3, 5, 7], 54: [0, 2, 4, 6, 8],
  55: [1], 56: [2], 72: [4], 73: [5], 74: [6, 4], 75: [7, 4], 76: [4, 8, 6], 77: [3, 4], 78: [2, 4], 79: [3, 1], 80: [2, 1],
  81: [1, 3], 82: [2, 4], 83: [3, 5], 84: [2, 4], 85: [1], 86: [0, 2], 87: [1], 88: [2],
  57: [3], 58: [3, 4], 63: [3, 2], 89: [3], 90: [4], 91: [5, 4], 92: [4, 6, 3], 93: [5, 4], 94: [4, 6, 3], 95: [3, 4],
  104: [4], 105: [5], 106: [6], 107: [7], 108: [8], 114: [2], 118: [0, 2],
};
const base = z => V[z] || (z >= 58 && z <= 71 || z >= 96 && z <= 103 ? [3] : [2]);
const sameRow = (a, b) => EL[a] && EL[b] && (EL[a].p === EL[b].p || EL[b].g === 18);

// Принцип изоэлектронности: N⁺ (6 электронов) связывается как C, O⁻ как F, C⁻ и O⁺ как N.
// Так один и тот же механизм описывает NH₄⁺, H₃O⁺, OH⁻, CO, HNO₃ и HeH⁺.
export function valences(z, q = 0) {
  if (!q) return base(z);
  const main = EL[z].b === 's' || EL[z].b === 'p';
  if (z === 1) return [0];                                   // H⁺ — пустая 1s, H⁻ — заполненная
  const iso = z - q;
  if (main && iso > 0 && iso <= 118 && sameRow(z, iso)) return z === 2 && q === 1 ? [1] : base(iso);
  if (main) return [0];                                      // снята вся внешняя оболочка: Na⁺, Mg²⁺
  return [Math.max(0, base(z)[0] - Math.abs(q))];
}
export const valence = a => { const v = valences(a.z, a.q); return v[Math.min(a.vi || 0, v.length - 1)]; };
export const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

// Число валентных электронов нейтрального атома.
export function valenceElectrons(z) {
  const e = EL[z];
  if (z === 2) return 2;
  if (e.b === 's') return e.g;
  if (e.b === 'p') return e.g - 10;
  return 0;                                                  // d/f: пары в геометрии не участвуют
}
// Неподелённые пары при данной сумме порядков связей.
export function lonePairs(z, q, used, free) {
  const n = valenceElectrons(z);
  return n ? Math.max(0, Math.floor((n - q - used - free) / 2)) : 0;
}

// ---------------------------------------------------------------- электронная конфигурация
const ORDER = ['1s','2s','2p','3s','3p','4s','3d','4p','5s','4d','5p','6s','4f','5d','6p','7s','5f','6d','7p'];
const CAP = { s: 2, p: 6, d: 10, f: 14 }, L = { s: 0, p: 1, d: 2, f: 3 };
const CORE = { He: 2, Ne: 10, Ar: 18, Kr: 36, Xe: 54, Rn: 86 };
function aufbau(n) { const o = {}; for (const s of ORDER) { if (n <= 0) break; const k = Math.min(n, CAP[s[1]]); o[s] = k; n -= k; } return o; }
export function config(z, q = 0) {
  const [, core, rest] = EL[z].ec.match(/^(?:\[(\w+)\])?\s*(.*)$/);
  const o = core ? aufbau(CORE[core]) : {};
  for (const t of rest.split(/\s+/)) { const m = t.match(/^(\d[spdf])(\d*)$/); if (m) o[m[1]] = +(m[2] || 1); }
  for (; q > 0; q--) {                                       // электроны уходят с самого внешнего n
    const k = Object.keys(o).filter(s => o[s]).sort((a, b) => b[0] - a[0] || L[b[1]] - L[a[1]])[0];
    if (!k) break;
    if (!--o[k]) delete o[k];
  }
  for (; q < 0; q++) { const k = ORDER.find(s => (o[s] || 0) < CAP[s[1]] && !(z > 20 && s === '4f' && z < 57)); o[k] = (o[k] || 0) + 1; }
  return o;
}
export const sortedShells = o => Object.keys(o).sort((a, b) => a[0] - b[0] || L[a[1]] - L[b[1]]);
export function configText(z, q = 0) {
  const o = config(z, q), n = Object.values(o).reduce((s, x) => s + x, 0);
  let core = '', skip = {};
  for (const [s, c] of Object.entries(CORE)) if (c < n) { core = s; skip = aufbau(c); }
  const SUPN = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return (core ? `[${core}] ` : '') + sortedShells(o).filter(s => !(skip[s] && skip[s] === o[s])).map(s => s + String(o[s]).replace(/\d/g, d => SUPN[d])).join(' ');
}
// Ячейки внешнего слоя для школьной схемы ↑↓, с распариванием при возбуждении.
export function boxes(z, q = 0, vi = 0) {
  const o = config(z, q), e = EL[z];
  const nMax = Math.max(1, ...Object.keys(o).map(s => +s[0]));
  const subs = e.b === 'd' ? [`${e.p}s`, `${e.p - 1}d`] : e.b === 'f' ? [`${e.p}s`, `${e.p - 2}f`, `${e.p - 1}d`] : nMax === 1 ? ['1s'] : [`${nMax}s`, `${nMax}p`, ...(nMax > 2 ? [`${nMax}d`] : [])];
  const size = { s: 1, p: 3, d: 5, f: 7 };
  const out = subs.map(s => { const n = o[s] || 0, k = size[s[1]]; return { s, c: Array.from({ length: k }, (_, i) => (i < n ? 1 : 0) + (i < n - k ? 1 : 0)) }; });
  if (e.b === 's' || e.b === 'p') {
    const target = valences(z, q)[vi] ?? 0;
    const cells = () => out.flatMap(x => x.c.map((v, i) => [x, i, v]));
    for (let g = 0; g < 8; g++) {
      if (cells().filter(c => c[2] === 1).length >= target) break;
      const from = cells().reverse().find(c => c[2] === 2), to = cells().find(c => c[2] === 0);
      if (!from || !to) break;
      from[0].c[from[1]] = 1; to[0].c[to[1]] = 1;
    }
  }
  return out;
}

// ---------------------------------------------------------------- степень окисления
// Все общие пары мысленно отдаются более электроотрицательному соседу.
export function oxidation(atom) {
  let s = atom.q;
  for (const b of atom.bonds) {
    const o = b.a === atom ? b.b : b.a, d = (EL[o.z].en || 1.8) - (EL[atom.z].en || 1.8);
    if (o.z !== atom.z && Math.abs(d) > 1e-6) s += (d > 0 ? 1 : -1) * b.order;
  }
  return s;
}
export const usedValence = a => { let s = 0; for (const b of a.bonds) s += b.order; return s; };
export const freeValence = a => a.strip ? 0 : Math.max(0, valence(a) - usedValence(a));
export { isMetal };
