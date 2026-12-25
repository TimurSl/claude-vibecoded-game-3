// SMILES: запись молекулы строкой, которую понимают PubChem и любая химическая программа.
import { EL, Z_OF } from './data.js';
import { molKey } from './graph.js';

const VAL = { 5: [3], 6: [4], 7: [3, 5], 8: [2], 15: [3, 5], 16: [2, 4, 6], 9: [1], 17: [1], 35: [1], 53: [1] };
export function parse(t) {                 // подмножество без ароматики и стереохимии: хватает для серий и для вставки из PubChem
  const a = [], b = [], st = [], rg = {}, br = []; let p = -1, o = 0, i = 0; const add = (z, q, h) => { a.push([z, q]); br.push(h); if (p >= 0) b.push([p, a.length - 1, o || 1, 0]); p = a.length - 1; o = 0; };
  while (i < t.length) {
    const c = t[i]; if (c === '(') { st.push(p); i++; } else if (c === ')') { p = st.pop(); i++; } else if ('-=#'.includes(c)) { o = '-=#'.indexOf(c) + 1; i++; } else if (/[\d%]/.test(c)) { const c0 = c, w0 = c0 === '%' ? t.slice(i + 1, i + 3) : c0; i += c0 === '%' ? 2 : 0; if (rg[w0]) { const [k, w] = rg[w0]; b.push([k, p, o || w || 1, 0]); delete rg[w0]; } else rg[w0] = [p, o]; o = 0; i++; } else if (c === '[') { const m = t.slice(i).match(/^\[([A-Z][a-z]?)(H\d?)?([+-]\d?)?\]/); if (!m || !Z_OF[m[1]]) return null; add(Z_OF[m[1]], m[3] ? +(m[3].length > 1 ? m[3] : m[3] + 1) : 0, m[2] ? +(m[2].slice(1) || 1) : 0); i += m[0].length; } else { const m = t.slice(i).match(/^(Cl|Br|[BCNOPSFI])/); if (!m) return null; add(Z_OF[m[1]], 0, -1); i += m[1].length; }
  }
  const n = a.length; for (let k = 0; k < n; k++) { const u = b.reduce((s, x) => s + (x[0] === k || x[1] === k ? x[2] : 0), 0); let h = br[k]; if (h < 0) { const v = (VAL[a[k][0]] || []).find(x => x >= u); h = v === undefined ? 0 : v - u; } for (; h > 0; h--) { a.push([1, 0]); b.push([k, a.length - 1, 1, 0]); } }
  return { a, b };
}
export function write(m) {
  const hv = m.a.map((x, i) => i).filter(i => m.a[i][0] !== 1), nb = m.a.map(() => []), H = m.a.map(() => 0); for (const [i, j, o] of m.b) { if (m.a[i][0] === 1 && m.a[j][0] !== 1) H[j]++; else if (m.a[j][0] === 1 && m.a[i][0] !== 1) H[i]++; else { nb[i].push([j, o]); nb[j].push([i, o]); } } if (!hv.length) return m.a.map(() => '[H]').join('');
  const seen = new Set(), num = new Map(); let k = 0; const back = new Map(), walk = (i, p) => { seen.add(i); for (const [j, o] of nb[i]) if (j !== p) { if (seen.has(j)) { const e = Math.min(i, j) + '-' + Math.max(i, j); if (!num.has(e)) { num.set(e, ++k); for (const x of [i, j]) { if (!back.has(x)) back.set(x, []); back.get(x).push([k, o]); } } } else walk(j, i); } };
  const st = hv.reduce((x, y) => nb[y].length < nb[x].length ? y : x); walk(st, -1); const B = ['', '', '=', '#'], done = new Set(), sym = i => { const [z, q] = m.a[i], u = nb[i].reduce((s, x) => s + x[1], 0) + H[i], v = VAL[z]; return !q && v?.find(x => x >= nb[i].reduce((s, x) => s + x[1], 0)) === u ? EL[z].s : `[${EL[z].s}${H[i] ? 'H' + (H[i] > 1 ? H[i] : '') : ''}${q ? (q > 0 ? '+' : '-') + (Math.abs(q) > 1 ? Math.abs(q) : '') : ''}]`; };
  const out = (i, p) => { done.add(i); let s = sym(i); for (const [n, o] of back.get(i) || []) s += B[o] + (n > 9 ? '%' + n : n); const ch = nb[i].filter(([j]) => j !== p && !num.has(Math.min(i, j) + '-' + Math.max(i, j))); ch.forEach(([j, o], x) => { if (done.has(j)) return; const t = B[o] + out(j, i); s += x < ch.length - 1 ? '(' + t + ')' : t; }); return s; }; return out(st, -1);
}
export const smilesKey = t => { const m = parse(t); if (!m) return null; const adj = m.a.map(() => []); for (const [i, j] of m.b) { adj[i].push(j); adj[j].push(i); } return molKey(m.a.map(x => x[0]), adj); };
