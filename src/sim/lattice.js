// Узлы кристаллических решёток, отсортированные от центра наружу.
import { EL, Z_OF } from '../core/data.js';
import { diamondP } from '../core/thermo.js';
import { bondLength } from '../core/bonds.js';

const cache = new Map(), N = 5;
const grid = (cell, basis) => {
  const out = [];
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) for (let k = -N; k <= N; k++) for (const b of basis) {
    const u = [i + b[0], j + b[1], k + b[2]];
    out.push([0, 1, 2].map(c => u[0] * cell[0][c] + u[1] * cell[1][c] + u[2] * cell[2][c]));
  }
  return out;
};
const CUBE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h = Math.sqrt(3) / 2, c = Math.sqrt(8 / 3);
const HEX = [[1, 0, 0], [-.5, 0, h], [0, c, 0]];
// Решётки нормированы так, что расстояние между соседями равно 1.
const make = {
  bcc: () => grid(CUBE.map(v => v.map(x => x * 2 / Math.sqrt(3))), [[0, 0, 0], [.5, .5, .5]]),
  fcc: () => grid(CUBE.map(v => v.map(x => x * Math.SQRT2)), [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]]),
  hcp: () => grid(HEX, [[0, 0, 0], [1 / 3, 2 / 3, .5]]),
  diamond: () => grid(CUBE.map(v => v.map(x => x * 4 / Math.sqrt(3))), [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5], [.25, .25, .25], [.75, .75, .25], [.75, .25, .75], [.25, .75, .75]]),
  graphite: () => { const g = [], a = Math.sqrt(3); for (let l = -1; l <= 1; l++) for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) for (const b of [[0, 0], [1 / 3, 2 / 3]]) { const u = i + b[0] + (l & 1) / 3, v = j + b[1] + (l & 1) * 2 / 3; g.push([a * (u - v / 2), l * 2.36, a * h * v]); } return g; },
  ice: () => grid(HEX.map(v => v.map(x => x * 1.633)), [[1 / 3, 2 / 3, 1 / 16], [2 / 3, 1 / 3, 9 / 16], [1 / 3, 2 / 3, 7 / 16], [2 / 3, 1 / 3, 15 / 16]]),   // лёд Ih: каркас лонсдейлита
};
const LAT = { BCC: 'bcc', FCC: 'fcc', HEX: 'hcp', DIA: 'diamond' };
const SALTS = new Set(['NaCl', 'KCl', 'LiF', 'LiH', 'NaH', 'MgO', 'CaO', 'FeO', 'PbS', 'AgCl']);

function sorted(kind) {
  if (!cache.has(kind)) { const w = kind === 'graphite' ? 3 : 1, s = make[kind](); s.sort((p, q) => Math.hypot(p[0], p[1] * w, p[2]) - Math.hypot(q[0], q[1] * w, q[2]) || p[1] - q[1] || p[0] - q[0]); cache.set(kind, s); }
  return cache.get(kind);
}
export const LATTICE = {
  kind(id, m, T, P) {
    if (SALTS.has(id)) return 'rocksalt';
    if (id === 'H2O' || id === 'D2O') return P > 2.1e4 ? 'bcc' : 'ice';                       // лёд VII построен на объёмно-центрированном кубе
    if (id === 'C') return P > diamondP(T) ? 'diamond' : 'graphite';
    if (id === 'Fe') return T > 1185 && T < 1667 ? 'fcc' : 'bcc';
    const e = EL[Z_OF[id]]; return e && m.atom ? LAT[e.lat] || 'fcc' : 'fcc';
  },
  spacing(kind, id, m) {
    if (id === 'H2O' || id === 'D2O') return kind === 'ice' ? 2.76 : 2.9;
    if (id === 'C') return kind === 'diamond' ? 1.54 : 1.42;
    if (m.atom) { const e = EL[m.atoms[0].z]; return e.g === 18 ? e.rv * 1.75 : e.r[0] * 2.05; }
    return (m.rad || 1.5) * 1.5 + 2.4;
  },
  sites(kind, id, m, n) {
    if (kind === 'rocksalt') {             // пара ионов занимает два соседних узла простой кубической решётки
      const d = bondLength(m.atoms[0].z, m.atoms[1].z, 1) * 1.08, s = [];
      for (let x = -4; x < 4; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const g = (x + y + z) & 1 ? -1 : 1; if (x & 1) continue; s.push([(x + .5) * d, y * d, z * d, -g, 0, 0, d]); }
      return s.sort((p, q) => Math.hypot(p[0], p[1], p[2]) - Math.hypot(q[0], q[1], q[2])).slice(0, n);
    }
    const a = this.spacing(kind, id, m), l = sorted(kind).slice(0, n), c = l.reduce((s, p) => s.map((v, i) => v + p[i] / n), [0, 0, 0]);
    return l.map(p => p.map((v, i) => (v - c[i]) * a));
  },
};
export const unitLattice = sorted;
export const LATTICE_RU = { bcc: 'объёмно-центрированная кубическая', fcc: 'гранецентрированная кубическая', hcp: 'гексагональная плотнейшая', diamond: 'решётка алмаза', graphite: 'слои графита', ice: 'лёд Ih', rocksalt: 'решётка каменной соли' };
