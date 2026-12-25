// Состояние игрока и сохранение.
import { MOL, MAIN_A, EL, nuclide } from '../core/data.js';
import { valences } from '../core/valence.js';

const KEY = n => 'nucleosynthesis-save-' + n;
export const SLOTS = [1, 2, 3];
export const fresh = (sandbox = false) => ({
  v: 4, sandbox, kv: 0, up: {}, own: {}, look: { eyes: 0, hats: 0, skin: '', cham: '', toys: [] }, ch: {}, ord: [], cnt: {}, pin: [], ducks: {}, finds: {}, ser: {}, poly: {}, shift: { best: 0, n: 0, win: 0 }, saved: 0, time: 0, region: 'orion', atoms: {}, mols: {}, seenEl: {}, seenMol: {}, seenRx: {}, seenNuc: {}, phases: {}, flags: {}, mission: 0,
  unlock: sandbox ? { lab: 1, cond: 3, spark: 1, laser: 1, neutron: 1, accel: 1, time: 1, regions: ['orion', 'cloud', 'disk', 'planetary', 'snr', 'kilonova'] } : { lab: 0, cond: 0, spark: 0, laser: 0, neutron: 0, accel: 0, time: 0, regions: ['orion'] },
  stats: { got: 0, bonds: 0, reactions: 0, fusions: 0, decays: 0, MeV: 0 },
});
export class Store {
  constructor(slot = 1) { this.s = fresh(); this.dirty = false; this.slot = slot; }
  load(slot = this.slot) { try { return this.parse(localStorage.getItem(KEY(slot))); } catch { return null; } }
  parse(t) {
    if (!t) return null; const s = JSON.parse(t), f = fresh(s.sandbox); if (!s.atoms || !s.stats || !s.unlock) return null;
    if (s.v === 1 && s.mission >= 15) s.mission++;           // во второй версии после железного предела появилось задание о кузнице
    if (s.v < 3 && s.mission >= 20) s.mission++;             // в третьей версии перед последним заданием появилось «Древо жизни»
    if (s.v < 4) {                                            // в четвёртой «Древо жизни» ушло в отдельную игру, а награда за него досталась соседнему заданию
      if (s.mission > 20) s.mission--; else if (s.mission === 20) for (const [k, n] of [['43-98', 2], ['61-145', 2], ['84-209', 2], ['85-210', 2], ['87-223', 2]]) s.atoms[k] = (s.atoms[k] || 0) + n;
      s.kv = 20 + s.mission * 15; s.look = f.look; s.cnt = { got: s.stats.got || 0, bond: s.stats.bonds || 0 };
    }
    return { ...f, ...s, v: 4, look: { ...f.look, ...s.look }, unlock: { ...f.unlock, ...s.unlock }, stats: { ...f.stats, ...s.stats } };
  }
  save() { if (this.ghost) return; this.s.saved = Date.now(); try { localStorage.setItem(KEY(this.slot), JSON.stringify(this.s)); } catch { /* хранилище недоступно: играем без сохранения */ } this.dirty = false; }
  erase(slot) { try { localStorage.removeItem(KEY(slot)); } catch { /* пусто */ } }
  reset(sandbox) { this.s = fresh(sandbox); this.save(); }
  addAtom(z, a = MAIN_A[z], n = 1) { this.net?.add(z, a, n); const k = z + '-' + a; this.s.atoms[k] = (this.s.atoms[k] || 0) + n; this.dirty = true; }
  addMol(id, n = 1) { this.net?.add(id, 0, n); this.s.mols[id] = (this.s.mols[id] || 0) + n; this.dirty = true; }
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
