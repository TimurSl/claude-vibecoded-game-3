import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/core/data.js';
import * as V from '../src/core/valence.js';
import * as B from '../src/core/bonds.js';
import * as G from '../src/core/graph.js';
import * as T from '../src/core/thermo.js';
import * as N from '../src/core/nuclear.js';

const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} ≉ ${b}`);

test('элементы: 118 штук, все с именами и изотопами', () => {
  assert.equal(D.EL.length, 119);
  for (let z = 1; z <= 118; z++) assert.ok(D.ISOTOPES[z].length && D.nuclide(z, D.MAIN_A[z]), 'Z=' + z);
  assert.deepEqual([1, 6, 8, 26, 82].map(z => D.MAIN_A[z]), [1, 12, 16, 56, 208]);
});

test('валентность каждого атома каталога совпадает с моделью', () => {
  for (const m of D.MOLECULES) {
    const used = m.a.map(() => 0);
    for (const [i, j, o] of m.b) { used[i] += o; used[j] += o; }
    m.a.forEach(([z, q], i) => {
      const v = V.valences(z, q);
      const radical = ['OH', 'HO2', 'NO', 'NO2', 'CH3', 'C2'].includes(m.id);
      assert.ok(v.includes(used[i]) || radical && v.some(x => x >= used[i]), `${m.id}: ${D.EL[z].s}${q} использует ${used[i]}, допустимо ${v}`);
    });
  }
});

test('скелет каждой молекулы уникален и распознаётся сам собой', () => {
  const seen = new Map();
  for (const m of D.MOLECULES) {
    if (m.id === 'D2' || m.id === 'D2O') continue;
    const zs = m.a.map(a => a[0]);
    const k = G.skeletonHash(zs, m._adj) + '/' + m._q;
    assert.ok(!seen.has(k), `${m.id} совпадает с ${seen.get(k)}`);
    seen.set(k, m.id);
    const p = zs.map((_, i) => i).reverse(), inv = []; p.forEach((x, i) => { inv[x] = i; });
    const zs2 = p.map(i => zs[i]), adj2 = p.map(i => m._adj[i].map(j => inv[j]));
    assert.ok(G.candidates(zs2, adj2).includes(m), m.id);
    assert.ok(G.isomorphism(m, zs2, adj2), 'изоморфизм ' + m.id);
  }
});

test('реакции уравнены по атомам', () => {
  for (const r of D.RX) {
    const c = [{}, {}];
    [r.l, r.r].forEach((s, k) => { for (const [id, n] of Object.entries(s)) { const comp = D.MOL[id] ? G.composition(id) : { [D.Z_OF[id]]: 1 }; for (const z in comp) c[k][z] = (c[k][z] || 0) + comp[z] * n; } });
    assert.deepEqual(c[0], c[1], r.n);
  }
});

test('термодинамика воспроизводит справочные температуры', () => {
  const eq = n => T.equilibriumT(D.RX.find(r => r.n === n), 1);
  near(eq('Обжиг известняка'), 1110, 40, 'CaCO₃');
  near(eq('Реакция Будуара'), 975, 20, 'Будуар');
  near(eq('Контактный способ'), 1050, 30, 'SO₃');
  near(eq('Процесс Габера — Боша'), 460, 15, 'NH₃');
  near(eq('Димеризация бурого газа'), 325, 10, 'N₂O₄');
  near(T.boilingT(T.props('H2O'), 1), 373.1, 0.2, 'кипение воды');
  near(T.boilingT(T.props('H2O'), 0.33), 344, 3, 'кипение на Эвересте');
  assert.equal(T.phase('H2O', 260, 1), 'solid'); assert.equal(T.phase('H2O', 300, 1), 'liquid'); assert.equal(T.phase('H2O', 400, 1), 'gas');
  assert.equal(T.phase('H2O', 300, 3e4), 'solid', 'лёд VII при комнатной температуре');
  assert.equal(T.phase('H2O', 200, 1e-12), 'gas', 'в вакууме лёд испаряется');
  assert.equal(T.phase('CO2', 210, 1), 'gas'); assert.equal(T.phase('CO2', 180, 1), 'solid'); assert.equal(T.phase('He', 2, 1), 'liquid');
  assert.equal(T.phase('Fe', 300, 1), 'solid'); assert.equal(T.phase('Fe', 2000, 1), 'liquid');
});

test('принцип Ле Шателье: аммиаку нужны давление и катализатор', () => {
  const h = D.RX.find(r => r.n === 'Процесс Габера — Боша');
  const fe = id => id === 'Fe', no = () => false;
  assert.equal(T.reactionStatus(h, 700, 1, fe).ok, false);
  assert.equal(T.reactionStatus(h, 700, 200, fe).ok, true);
  assert.equal(T.reactionStatus(h, 700, 200, no).need[0].k, 'cat');
  assert.equal(T.reactionStatus(h, 700, 1, fe).need.at(-1).k, 'press');
});

test('у каждой прямой реакции есть достижимые условия', () => {
  for (const r of D.RX) {
    let ok = false;
    for (let lt = 0.5; lt < 4.5 && !ok; lt += 0.02) for (let lp = -10; lp < 5 && !ok; lp += 0.5) ok = T.reactionStatus(r, 10 ** lt, 10 ** lp, () => true, !!r.spark).ok;
    assert.ok(ok, r.n);
  }
});

test('диссоциация и ионизация', () => {
  near(T.bondT(1, 1, 1, 1), 3630, 50, 'H₂');
  near(T.bondT(7, 7, 3, 1), 7875, 50, 'N₂');
  assert.ok(T.meanCharge(1, 6000, 1) < 0.01); assert.ok(T.meanCharge(1, 25000, 1) > 0.9);
  assert.ok(T.meanCharge(26, 1.5e7, 2.5e11) > 20);
});

test('ядерные Q-значения', () => {
  near(N.qValue([[1, 2], [1, 3]], [[2, 4], [0, 1]]), 17.59, 0.02, 'D–T');
  near(N.qValue([[2, 4], [2, 4], [2, 4]], [[6, 12]]), 7.275, 0.01, '3α');
  near(N.binding(26, 56), 8.79, 0.01, 'Fe-56'); near(N.binding(28, 62), 8.795, 0.01, 'Ni-62');
  near(N.ignitionT(1, 1, 6, 12) / 1e6, 13.7, 0.5, 'CNO');
  near(N.ignitionT(2, 4, 6, 12) / 1e6, 178, 5, '¹²C(α,γ)');
});

test('альфа-лестница останавливается на никеле-56', () => {
  let [z, a] = [14, 28]; const T9 = 3.3e9;
  for (;;) { const f = N.fusion(2, 4, z, a); if (!f || f.T > T9 || !N.holds(f.Q, T9)) break; z += 2; a += 4; }
  assert.deepEqual([z, a], [28, 56]);
  assert.ok(N.photodisintegration(14, 28, 3e9)); assert.equal(N.photodisintegration(26, 56, 3e9), null); assert.ok(N.photodisintegration(26, 56, 1e10));
});

test('s-процесс: платина превращается в золото', () => {
  assert.deepEqual(N.captureNeutron(78, 196).out, [[78, 197]]);
  assert.deepEqual(N.decay(78, 197).out, [[79, 197]]);
  assert.equal(D.nuclide(79, 197).t, 0);
});

test('синтез сверхтяжёлых: исторические реакции дают нужный элемент', () => {
  const list = [ // мишень, снаряд, E_lab, Z, A
    [[98, 249], [20, 48], 245, 118], [[97, 249], [20, 48], 247, 117], [[96, 248], [20, 48], 240, 116], [[95, 243], [20, 48], 248, 115], [[94, 244], [20, 48], 244, 114],
    [[83, 209], [30, 70], 353, 113], [[82, 208], [30, 70], 344, 112], [[83, 209], [28, 64], 320, 111], [[82, 208], [28, 62], 311, 110], [[83, 209], [26, 58], 299, 109],
    [[82, 208], [26, 58], 292, 108], [[83, 209], [24, 54], 262, 107], [[98, 249], [8, 18], 95, 106], [[98, 249], [7, 15], 85, 105], [[98, 249], [6, 12], 71, 104]];
  for (const [t, p, E, Z] of list) { const r = N.collide(p, t, E); assert.equal(r.kind, 'fusion', `Z=${Z}: ${JSON.stringify(r)}`); assert.equal(r.out[0][0], Z); assert.ok(D.nuclide(...r.out[0])); }
});

test('ядерные реакции сохраняют заряд и число нуклонов', () => {
  const sum = l => l.reduce((s, [z, a]) => [s[0] + z, s[1] + a], [0, 0]);
  for (let i = 0; i < 200; i++) {
    assert.deepEqual(sum(N.fission(92, 236).out), [92, 236]); assert.deepEqual(sum(N.fission(98, 252).out), [98, 252]);
    assert.deepEqual(sum(N.collide([1, 1], [6, 12], 60).out), [7, 13]); assert.deepEqual(sum(N.collide([1, 1], [8, 16], 60).out), [9, 17]);
  }
});

test('конфигурации и валентные состояния', () => {
  assert.equal(V.configText(26, 0), '[Ar] 3d⁶ 4s²'); assert.equal(V.configText(26, 2), '[Ar] 3d⁶'); assert.equal(V.configText(17, -1), '[Ne] 3s² 3p⁶');
  const unp = (z, vi) => V.boxes(z, 0, vi).flatMap(x => x.c).filter(x => x === 1).length;
  assert.deepEqual([unp(16, 0), unp(16, 1), unp(16, 2)], [2, 4, 6]); assert.deepEqual([unp(17, 0), unp(17, 3)], [1, 7]); assert.equal(unp(6, 0), 4);
});

import { BEAM, CAPTURE } from '../src/game/recipes.js';
test('рецепты из таблицы элементов работают в самой игре', () => {
  for (const [Z, [t, p, E]] of Object.entries(BEAM)) { const r = N.collide(p, t, E); assert.equal(r.kind, 'fusion', Z + ' ' + JSON.stringify(r)); assert.equal(r.out[0][0], +Z); }
  for (const [Z, [t, n, out]] of Object.entries(CAPTURE)) {          // захват и цепочка распадов приводят к нужному элементу
    let [z, a] = t; if (n) a += 1; let ok = false;
    for (let k = 0; k < 400 && !ok; k++) { let c = [z, a]; for (let s = 0; s < 6 && !ok; s++) { if (c[0] === +Z) ok = true; const d = N.decay(...c); if (!d || d.mode === 'f') break; c = d.out[0]; } }
    assert.ok(ok, 'Z=' + Z); assert.ok(D.nuclide(...out), 'нуклид ' + out);
  }
});
test('каждый элемент либо встречается в космосе, либо получается ядерной реакцией', async () => {
  const { REGIONS } = await import('../src/world/regions.js'); const { CHAIN } = await import('../src/game/recipes.js');
  const nat = new Set(REGIONS.flatMap(r => Object.keys(r.mix)).map(s => D.Z_OF[s]).filter(Boolean));
  const miss = []; for (let z = 1; z <= 118; z++) if (!nat.has(z) && !BEAM[z] && !CAPTURE[z] && !CHAIN[z]) miss.push(D.EL[z].s);
  assert.deepEqual(miss, []);
});
