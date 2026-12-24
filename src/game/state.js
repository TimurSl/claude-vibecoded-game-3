// Состояние игрока и сохранение.
import { MOL, MAIN_A, EL, nuclide } from '../core/data.js';
import { valences } from '../core/valence.js';

const KEY = 'nucleosynthesis-save-1';
export const fresh = (sandbox = false) => ({
  v: 1, sandbox, region: 'orion', atoms: {}, mols: {}, seenEl: {}, seenMol: {}, seenRx: {}, seenNuc: {}, phases: {}, flags: {}, mission: 0,
  unlock: sandbox ? { lab: 1, cond: 3, spark: 1, laser: 1, neutron: 1, accel: 1, time: 1, regions: ['orion', 'cloud', 'disk', 'planetary', 'snr', 'kilonova'] } : { lab: 0, cond: 0, spark: 0, laser: 0, neutron: 0, accel: 0, time: 0, regions: ['orion'] },
  stats: { got: 0, bonds: 0, reactions: 0, fusions: 0, decays: 0, MeV: 0 }, set: { sound: 1, quality: 'auto' },
});
export class Store {
  constructor() { this.s = fresh(); this.dirty = false; }
  load() { try { const t = localStorage.getItem(KEY); if (!t) return null; const s = JSON.parse(t); const f = fresh(s.sandbox); return { ...f, ...s, unlock: { ...f.unlock, ...s.unlock }, stats: { ...f.stats, ...s.stats }, set: { ...f.set, ...s.set } }; } catch { return null; } }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* хранилище недоступно: играем без сохранения */ } this.dirty = false; }
  reset(sandbox) { const set = this.s.set; this.s = fresh(sandbox); this.s.set = set; this.save(); }
  addAtom(z, a = MAIN_A[z], n = 1) { const k = z + '-' + a; this.s.atoms[k] = (this.s.atoms[k] || 0) + n; this.dirty = true; }
  addMol(id, n = 1) { this.s.mols[id] = (this.s.mols[id] || 0) + n; this.dirty = true; }
  takeAtom(z, a) {
    if (this.s.sandbox) return true;
    const k = z + '-' + a; if (!this.s.atoms[k]) return false; if (!--this.s.atoms[k]) delete this.s.atoms[k]; this.dirty = true; return true;
  }
  takeMol(id) { if (this.s.sandbox) return true; if (!this.s.mols[id]) return false; if (!--this.s.mols[id]) delete this.s.mols[id]; this.dirty = true; return true; }
  count(z) { let n = 0; for (const k in this.s.atoms) if (+k.split('-')[0] === z) n += this.s.atoms[k]; return n; }
  // Список изотопов элемента на складе, самый обычный первым.
  isotopes(z) { return Object.entries(this.s.atoms).filter(([k]) => +k.split('-')[0] === z).map(([k, n]) => ({ a: +k.split('-')[1], n })).sort((x, y) => (y.a === MAIN_A[z]) - (x.a === MAIN_A[z]) || x.a - y.a); }
  elements() { const o = {}; for (const [k, n] of Object.entries(this.s.atoms)) { const z = +k.split('-')[0]; o[z] = (o[z] || 0) + n; } return Object.entries(o).map(([z, n]) => ({ z: +z, n })).sort((a, b) => a.z - b.z); }
}
export { MOL, EL, nuclide, valences };
