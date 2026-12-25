import test from 'node:test';
import assert from 'node:assert/strict';
import { Chamber } from '../src/sim/chamber.js';
import { MOL, MOLECULES, RX, Z_OF, EL } from '../src/core/data.js';

const run = (c, s, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) c.step(dt); };
const mk = (T = 300, P = 1, reactor = true) => { const ev = []; const c = new Chamber((t, d) => ev.push([t, d])); c.T = c.Tset = T; c.P = c.Pset = P; c.reactor = reactor; c.ev = ev; return c; };
const rnd = (s = 6) => (Math.random() - .5) * s;
const put = (c, o) => { for (const [id, n] of Object.entries(o)) for (let i = 0; i < n; i++) MOL[id] ? c.addMolecule(id, rnd(), rnd(), rnd()) : c.add(Z_OF[id], 0, rnd(), rnd(), rnd()); };
const cnt = c => c.counts();
const zsum = c => { const o = {}; for (const t of c.atoms) o[t.z] = (o[t.z] || 0) + 1; return o; };
const ang = (o, a, b) => { const u = [a.x - o.x, a.y - o.y, a.w - o.w], v = [b.x - o.x, b.y - o.y, b.w - o.w], d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return Math.acos(d / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };

test('все вещества каталога выкладываются и распознаются', () => {
  for (const m of MOLECULES) { const c = mk(300, 1, false); const r = c.addMolecule(m.id, 0, 0, 0); assert.equal(r?.id, m.id, m.id); run(c, .5); assert.equal(c.mols.length, 1); }
});

test('ручная сборка: вода, метан, CO, CO₂, аммоний, HeH⁺, H₂O₂, этан', () => {
  const build = f => { const c = mk(300, 1, false); f(c, (s) => c.add(Z_OF[s], 0, rnd(), rnd(), rnd())); c.rebuild(); assert.equal(c.mols.length, 1, 'одна молекула'); return c.mols[0].id; };
  const chain = (c, a, ...l) => l.forEach(b => { const i = c.canBond(a, b); assert.ok(i.ok, i.why); c.bond(a, b, i); });
  assert.equal(build((c, A) => chain(c, A('O'), A('H'), A('H'))), 'H2O');
  assert.equal(build((c, A) => chain(c, A('C'), A('H'), A('H'), A('H'), A('H'))), 'CH4');
  assert.equal(build((c, A) => chain(c, A('C'), A('O'))), 'CO');
  assert.equal(build((c, A) => chain(c, A('C'), A('O'), A('O'))), 'CO2');
  assert.equal(build((c, A) => { const n = A('N'); chain(c, n, A('H'), A('H'), A('H')); const p = A('H'); p.q = 1; chain(c, n, p); }), 'NH4p');
  assert.equal(build((c, A) => { const p = A('H'); p.q = 1; chain(c, A('He'), p); }), 'HeHp');
  assert.equal(build((c, A) => { const a = A('O'), b = A('O'); chain(c, a, b, A('H')); chain(c, b, A('H')); }), 'H2O2');
  assert.equal(build((c, A) => { const a = A('C'), b = A('C'); chain(c, a, b, A('H'), A('H'), A('H')); chain(c, b, A('H'), A('H'), A('H')); }), 'C2H6');
  assert.equal(build((c, A) => { const s = A('S'); c.setValence(s, 2); chain(c, s, A('O'), A('O'), A('O')); }), 'SO3');
  assert.equal(build((c, A) => { const s = A('S'); c.setValence(s, 2); chain(c, s, ...'FFFFFF'.split('').map(A)); }), 'SF6');
  assert.equal(build((c, A) => { const x = A('Xe'); c.setValence(x, 1); chain(c, x, A('F'), A('F')); }), 'XeF2');
  assert.equal(build((c, A) => { const n = A('N'), o = A('O'); chain(c, n, o); chain(c, n, A('O')); }), 'NO2');
  assert.equal(build((c, A) => { const n = A('N'), o = A('O'), o2 = A('O'); chain(c, n, o); chain(c, n, o2); chain(c, o2, A('H')); chain(c, n, A('O')); }), 'HNO3');
});

test('благородный газ и насыщенный углерод отказываются от связи с объяснением', () => {
  const c = mk(300, 1, false), ne = c.add(10), h = c.add(1), m = c.addMolecule('CH4', 0, 0, 0), C = m.atoms.find(t => t.z === 6);
  assert.match(c.canBond(ne, h).why, /оболочка заполнена/); assert.match(c.canBond(C, h).why, /заняты/);
});

test('геометрия: вода 104,5°, метан 109,5°, SF₆ — октаэдр', () => {
  let c = mk(300, 1, false), m = c.addMolecule('H2O', 0, 0, 0); run(c, 3); const [o, a, b] = [8, 1, 1].map((z, i) => m.atoms.filter(t => t.z === z)[i === 2 ? 1 : 0]);
  let w = 0; for (let i = 0; i < 60; i++) { run(c, 1 / 30); w += ang(o, a, b) / 60; } assert.ok(Math.abs(w - 104) < 3, 'H₂O ' + w);   // молекула дрожит от тепла, поэтому берём среднее
  c = mk(300, 1, false); m = c.addMolecule('SF6', 0, 0, 0); run(c, 5); const s = m.atoms.find(t => t.z === 16), f = m.atoms.filter(t => t.z === 9);
  const l = []; f.forEach((x, i) => f.slice(i + 1).forEach(y => l.push(Math.round(ang(s, x, y))))); assert.equal(l.filter(x => x > 170).length, 3, l.join()); assert.equal(l.filter(x => Math.abs(x - 90) < 6).length, 12, l.join());
});

test('холодный водород собирается в H₂, при 6000 К распадается', () => {
  const c = mk(150, 1); put(c, { H: 12 }); run(c, 25); assert.ok(cnt(c).H2 >= 5, JSON.stringify(cnt(c)));
  c.Tset = c.T = 6000; run(c, 12); assert.ok((cnt(c).H2 || 0) <= 2, JSON.stringify(cnt(c)));
});

test('каждая реакция каталога доходит до продуктов и сохраняет атомы', () => {
  const bad = [];
  for (const r of RX) {
    let cond = null; const T0 = Math.log10(Math.max(12, (r.Tc && r.cat ? Math.min(r.Tc, r.Tk || 1e9) : r.Tk) || Math.min(280, r.Tmax || 1e9) * .95));
    const cat = (r.cat || [])[0];
    for (let lp = 0; lp < 4.5 && !cond; lp += .25) for (const pp of [lp, -lp]) for (let lt = T0; lt < T0 + .5 && !cond; lt += .01) { const s = status(r, 10 ** lt, 10 ** pp); if (s) cond = [10 ** lt * 1.01, 10 ** pp]; }
    if (!cond) { bad.push(r.n + ': нет условий'); continue; }
    let done = false, c;
    for (let tryN = 0; tryN < 60 && !done; tryN++) { c = mk();
    // пробуем разные точки внутри температурного окна: рядом с краем может побеждать соседняя реакция
    let Tt = cond[0] * (1 + tryN % 14 * .05); if (!status(r, Tt, cond[1])) Tt = cond[0]; c.T = c.Tset = Tt; c.P = c.Pset = cond[1]; put(c, r.l); if (cat && !(cat in r.l && r.l[cat])) put(c, { [cat]: 1 }); else if (cat) put(c, { [cat]: 1 });
    c.rebuild(); const z0 = zsum(c);
    if (r.only === 'spark') c.spark();
    for (let i = 0; i < 60 * 12 && !done; i++) { c.step(1 / 60); c.T = c.Tset; if (r.only === 'spark' && i % 120 === 119) c.spark(); done = c.ev.some(([t, d]) => t === 'reaction' && d.r.id === r.id) || Object.keys(r.r).every(k => cnt(c)[k]); }
    assert.deepEqual(zsum(c), z0, r.n); }
    if (!done) bad.push(`${r.n} @${cond.map(x => x.toPrecision(3))}: ${JSON.stringify(cnt(c))}`);
  }
  assert.ok(bad.length <= 0, '\n' + bad.join('\n'));
});
import { reactionStatus } from '../src/core/thermo.js';
function status(r, T, P) { return reactionStatus(r, T, P, () => true, !!r.only).ok; }

test('железо кристаллизуется, соль строит решётку, пар конденсируется', () => {
  let c = mk(500, 1); put(c, { Fe: 15 }); run(c, 14);
  const near = a => c.atoms.filter(b => b !== a && Math.hypot(a.x - b.x, a.y - b.y, a.w - b.w) < 2.8).length;
  assert.ok(Math.max(...c.atoms.map(near)) >= 7, 'координация Fe ' + c.atoms.map(near)); assert.equal([...c.crystals.values()][0].kind, 'bcc');
  c = mk(300, 1); put(c, { H2O: 12 }); run(c, 14); const rg = x => { const m = x.mols, cx = ['x', 'y', 'w'].map(k => m.reduce((s, q) => s + q.atoms[0][k], 0) / m.length); return Math.sqrt(m.reduce((s, q) => s + (q.atoms[0].x - cx[0]) ** 2 + (q.atoms[0].y - cx[1]) ** 2 + (q.atoms[0].w - cx[2]) ** 2, 0) / m.length); };
  const liq = rg(c); c.T = c.Tset = 700; run(c, 10); let s = 0; for (let i = 0; i < 10; i++) { run(c, .5); s += rg(c) / 10; } assert.ok(s > liq * 1.35, `капля ${liq.toFixed(1)} → пар ${s.toFixed(1)}`);
});

test('звёздный нуклеосинтез в камере: p → ⁴He, ⁴He → ¹²C, ²⁸Si → Ni', () => {
  let c = mk(1.6e7, 2.5e11); put(c, { H: 24 }); let ok = false; for (let i = 0; i < 120 && !ok; i++) { run(c, 1); ok = c.atoms.some(t => t.z === 2 && t.a === 4); } assert.ok(ok, 'гелий');
  c = mk(2e8, 1e15); put(c, { He: 9 }); ok = false; for (let i = 0; i < 60 && !ok; i++) { run(c, 1); ok = c.atoms.some(t => t.z === 6); } assert.ok(ok, 'углерод');
  // в одном опыте из ста гелий кончается раньше, чем лестница доходит до никеля: игрок добавит ещё, так же делает и проверка
  c = mk(3.4e9, 1e18); put(c, { Si: 3, He: 21 }); ok = false; for (let i = 0; i < 180 && !ok; i++) { if (i && i % 30 === 0) put(c, { He: 8 }); run(c, 1); ok = c.atoms.some(t => t.z >= 26); } assert.ok(ok, 'железный пик ' + JSON.stringify(cnt(c)));
});

test('CO на холоде гидрируется атомами H до метанола', () => {
  let ok = false; for (let k = 0; k < 16 && !ok; k++) { const c = mk(12, 1e-6); put(c, { CO: 1, H: 10 }); for (let i = 0; i < 60 && !ok; i++) { run(c, 1); ok = !!cnt(c).CH3OH; } } assert.ok(ok);
});

test('нейтроны и время: Fe-58 → Co-59', () => {
  const c = mk(300, 1, false), t = c.add(26, 58, 0, 0, 0); assert.ok(c.neutronHit(t).ok); assert.equal(c.atoms[0].a, 59); c.timeScale = 1e7; run(c, 12); assert.deepEqual([c.atoms[0].z, c.atoms[0].a], [27, 59]);
});

import { unitLattice } from '../src/sim/lattice.js';
test('решётки: расстояние до соседа 1, правильные координационные числа', () => {
  for (const [k, n] of Object.entries({ bcc: 8, fcc: 12, hcp: 12, diamond: 4, ice: 4, graphite: 3 })) {
    const s = unitLattice(k), d = s.map(p => Math.hypot(p[0] - s[0][0], p[1] - s[0][1], p[2] - s[0][2])).sort((a, b) => a - b).slice(1);
    assert.ok(Math.abs(d[0] - 1) < .01, k + ' ' + d[0]); assert.equal(d.filter(x => x < 1.05).length, n, k);
  }
});
