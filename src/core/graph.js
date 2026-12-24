// Распознавание молекул: хеш скелета (Вейсфейлер — Леман) и точное сопоставление графов.
import { MOLECULES, MOL } from './data.js';

const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); };

export function skeletonHash(zs, adj) {
  let lab = zs.map(z => String(z));
  const rounds = Math.min(zs.length, 12);
  for (let r = 0; r < rounds; r++) lab = lab.map((l, i) => h(l + '|' + adj[i].map(j => lab[j]).sort().join(',')));
  return zs.length + ':' + h([...lab].sort().join(';'));
}

const INDEX = new Map();
for (const m of MOLECULES) {
  const zs = m.a.map(a => a[0]), adj = zs.map(() => []);
  for (const [i, j] of m.b) { adj[i].push(j); adj[j].push(i); }
  m._adj = adj; m._q = m.a.reduce((s, a) => s + a[1], 0);
  if (m.id === 'D2' || m.id === 'D2O') continue;             // изотопологи распознаются отдельно
  const k = skeletonHash(zs, adj);
  if (!INDEX.has(k)) INDEX.set(k, []);
  INDEX.get(k).push(m);
}
export const candidates = (zs, adj) => INDEX.get(skeletonHash(zs, adj)) || [];

// Поиск изоморфизма с возвратом: map[i шаблона] = i атома
export function isomorphism(m, zs, adj) {
  const n = zs.length;
  if (m.a.length !== n) return null;
  const order = [], seen = new Set(), queue = [0]; seen.add(0);
  while (queue.length) { const i = queue.shift(); order.push(i); for (const j of m._adj[i]) if (!seen.has(j)) { seen.add(j); queue.push(j); } }
  const map = new Array(n).fill(-1), used = new Array(n).fill(false);
  let budget = 200000;
  const go = k => {
    if (k === n) return true;
    if (--budget < 0) return false;
    const i = order[k], anchor = m._adj[i].find(j => map[j] >= 0);
    const pool = anchor === undefined ? zs.map((_, x) => x) : adj[map[anchor]];
    for (const c of pool) {
      if (used[c] || zs[c] !== m.a[i][0] || adj[c].length !== m._adj[i].length) continue;
      let ok = true;
      for (const j of m._adj[i]) if (map[j] >= 0 && !adj[c].includes(map[j])) { ok = false; break; }
      if (!ok) continue;
      map[i] = c; used[c] = true;
      if (go(k + 1)) return true;
      map[i] = -1; used[c] = false;
    }
    return false;
  };
  return go(0) ? map : null;
}
export const composition = id => { const c = {}; for (const [z] of MOL[id].a) c[z] = (c[z] || 0) + 1; return c; };
