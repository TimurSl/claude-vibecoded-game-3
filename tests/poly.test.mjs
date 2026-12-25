// Полигон проходит робот: у каждой задачи есть честное решение теми инструментами, что выданы.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Space } from '../src/sim/space.js';
import { LEVELS, Poly } from '../src/game/poly.js';

const O = { x: 0, y: 0, z: 0 }, dir = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; }, near = (S, f) => S.chunks.filter(f).sort((a, b) => Math.hypot(a.x, a.y, a.z) - Math.hypot(b.x, b.y, b.z))[0];
export const run = (i, bot, sec = 120) => {
  let J; const S = new Space((t, d) => J?.on(t, d)); J = new Poly(null, S); J.start(i); const o = { ...O }, H = { S, J, o, t: 0,
    spark(p) { if (J.allows('spark')) S.spark(o, dir(o, p), 62, 'me'); }, heat(p) { assert.ok(J.allows('heat')); S.heat(o, dir(o, p), 72, 1 / 30, 1.3, 'me'); }, cool(p) { assert.ok(J.allows('cool')); S.chill(o, dir(o, p), 60, 1 / 30, 1.3); },
    tow(k, p) { assert.ok(J.allows('grab')); const x = p.x - k.x, y = p.y - k.y, z = p.z - k.z, l = Math.hypot(x, y, z) || 1, v = Math.min(9, l * 2); k.vx += (x / l * v - k.vx) * .2; k.vy += (y / l * v - k.vy) * .2; k.vz += (z / l * v - k.vz) * .2; return l; },
    vent(id, p, solid) { if (!((J.ammo[id] || 0) > 0)) return false; const n = solid ? Math.min(3, J.ammo[id]) : 1; J.ammo[id] -= n; J.used += n; const d = dir(o, p), v = solid ? 16 : 13; if (solid) S.chunk(o.x + d.x * 5, o.y + d.y * 5, o.z + d.z * 5, { [id]: n * 1.7 }, 200, { vx: d.x * v, vy: d.y * v, vz: d.z * v, by: 'me' }); else S.puff(o.x + d.x * 4, o.y + d.y * 4, o.z + d.z * 4, { [id]: 1.6 }, Math.max(220, S.env), { vx: d.x * v, vy: d.y * v, vz: d.z * v, by: 'me' }); return true; } };
  for (let k = 0; k < sec * 30 && !J.over; k++) { H.t = k / 30; H.k = k; bot(H); S.step(1 / 30); J.step(1 / 30); } return J;
};
const BOT = [
  ({ k, spark }) => { if (k === 15) spark({ x: 0, y: 0, z: -40 }); },
  ({ k, spark, S }) => { if (k % 60 === 15) spark(S.puffs.slice().sort((a, b) => b.z - a.z)[0] || O); },
  ({ S, tow }) => { const a = near(S, k => k.c.Na), b = near(S, k => k.c.H2O); if (a && b) tow(a, b); },
  ({ k, vent, S }) => { const c = near(S, x => x.tag === 'junk'); if (k % 45 === 5 && c) { const p = S.puffs.filter(p => p.c.N2O4 > 1).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) - Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z))[0]; if (p) vent('N2H4', p, 1); } },
  ({ S, tow }) => { for (const k of S.chunks) tow(k, { x: k.x + 30, y: k.y, z: k.z + 12 }); },
  ({ S, tow, heat }) => { const a = near(S, k => k.c.Fe2O3 || k.c.Al2O3), w = near(S, k => k.kind === 'wall'); if (!a || !w) return; if (tow(a, { x: w.x, y: w.y, z: w.z + 1 }) < 4) heat(a); },
  ({ S, J, tow, cool }) => { const a = near(S, k => k.c.P4); if (!a) return; tow(a, { x: J.L.zone.x, y: J.L.zone.y, z: J.L.zone.z }); if (a.T > 200) cool(a); },
  ({ S, k, heat, vent }) => { const a = near(S, k => k.c.Mg); if (!a) return; if (a.T < 1300) heat(a); if (k % 20 === 0 && a.T > 900) vent('CO2', a); },
  ({ S, k, vent }) => { const a = near(S, k => k.c.H2O); if (a && k % 12 === 0) vent('F2', a); },
  ({ S, H = 0, tow, spark, J, t }) => { const A = [[-12, 0, -49], [-6, 1, -51], [0, 1, -51], [6, 0, -51], [12, 0, -49]], L = S.chunks.filter(k => k.c.H2O2).sort((a, b) => a.x - b.x); let far = 0; if (!J.sparks) L.forEach((k, i) => { far = Math.max(far, tow(k, { x: A[i][0], y: A[i][1], z: A[i][2] })); }); if (far < 1.2 && !J.sparks && t > 3) spark(L[0]); },
  ({ S, J, t, k, tow, vent, spark }) => { const L = S.chunks.filter(c => c.tag === 'junk'), P = { x: 0, y: 0, z: -12 }, d = S.chunks.find(c => c.kind === 'duck'); if (t < 14) { if (d) tow(d, { x: 0, y: 30, z: -58 }); L.forEach((c, i) => tow(c, { x: (i % 2 - .5) * 4, y: (i > 1 ? 1 : -1) * 2, z: -24 })); return; } const h = S.chunks.find(c => c.c.H2O2 && c.z < -20); if (h) spark(h); else if (k % 40 === 0 && L[0]) vent('H2O2', L[0], 1); void P; void J; },
  ({ k, t, vent, spark, S, o }) => { o.z = -20; if (k % 5 === 0) vent('C2H2', { x: rand(12), y: rand(10), z: -44 }); if (t > 12 && k % 90 === 0) spark(S.puffs.find(p => p.c.C2H2 > .3 && p.c.O2 > .6) || { x: 0, y: 0, z: -40 }); },
];
const rand = a => (Math.random() * 2 - 1) * a;
for (let i = 0; i < LEVELS.length; i++) test(`полигон ${i + 1}: ${LEVELS[i].n}`, () => { let r; for (let k = 0; k < 8; k++) { r = run(i, BOT[i]); if (r.fin) break; } assert.ok(r.fin, r.why || `не пройдено: ${JSON.stringify(r.L.goal(r))}, t ${r.t.toFixed(0)}`); });
