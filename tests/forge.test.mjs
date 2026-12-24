import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/forge/stellar.js';
import { Universe, jeansMass, G0 } from '../src/forge/universe.js';

const life = (m, g = 1, nuc = S.NUCLEAR, comp = S.SOLAR, max = 4000) => { const s = new S.Star(m, comp), seen = ['proto'], ev = []; for (let i = 0; i < max * 20; i++) { for (const e of S.evolve(s, .05, g, nuc)) { ev.push(e.k); if (e.gone) return { s, seen, ev }; } if (seen.at(-1) !== s.stage) seen.push(s.stage); if (s.compact || ['bd', 'planet'].includes(s.stage) && i > 600) break; } return { s, seen, ev }; };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} ≉ ${b}`);

test('Солнце: светимость, температура, срок жизни', () => { const M = S.mainSequence(1); near(M.L, 1, .01, 'L'); near(M.T, 5772, 5, 'T'); near(M.Tc, 1.57e7, 1e5, 'Tc'); near(M.life, 1e10, 1e8, 't'); assert.equal(S.spectral(5772)[0], 'G'); });
test('критические массы и их зависимость от гравитации', () => { const a = S.limits(1), b = S.limits(4); near(a.chandra, 1.44, .01, 'Чандрасекар'); near(b.chandra, 1.44 / 8, .001, 'G×4'); near(a.H, .075, .001, 'минимальная звезда'); assert.equal(S.limits(0).H, Infinity); });
test('судьба звёзд по массе', () => {
  assert.equal(life(.04).s.stage, 'bd'); assert.equal(life(.2).s.stage, 'wd');
  const sun = life(1); assert.deepEqual(sun.seen, ['proto', 'ms', 'rgb', 'hb', 'agb', 'wd']); near(sun.s.m, .5, .06, 'масса белого карлика'); assert.ok(sun.ev.includes('heflash'));
  const big = life(15); assert.deepEqual(big.seen, ['proto', 'ms', 'rgb', 'hb', 'c', 'ne', 'o', 'si', 'ns']); assert.ok(big.ev.includes('sn2')); near(big.s.m, 1.43, .1, 'нейтронная звезда');
  assert.equal(life(30).s.stage, 'bh'); assert.ok(life(180).ev.includes('pisn')); assert.equal(life(300).s.stage, 'bh');
});
test('гравитация меняет судьбу: Юпитер загорается, а сильная G превращает Солнце в сверхновую', () => {
  const J = new S.Star(.001, S.SOLAR); J.stage = 'planet'; const st = new Set(); for (let i = 0; i < 100; i++) S.evolve(J, .05, 1, S.NUCLEAR); assert.equal(J.stage, 'planet'); for (let i = 0; i < 400; i++) { S.evolve(J, .05, 20, S.NUCLEAR); st.add(J.stage); } assert.ok(st.has('ms'), [...st].join());
  assert.ok(life(1, 5).ev.includes('sn2')); assert.ok(S.mainSequence(1, 2).L > 100, 'L ∝ G⁷'); const s = new S.Star(1, S.SOLAR); assert.equal(S.evolve(s, .05, 0, S.NUCLEAR)[0].k, 'disperse');
});
test('ядерные настройки', () => {
  const off = { ...S.NUCLEAR, on: false }; assert.equal(life(1, 1, off).s.stage, 'wd'); assert.equal(life(20, 1, off).s.stage, 'bh');
  const noC = life(15, 1, { ...S.NUCLEAR, he: false }, S.PRIMORDIAL); assert.ok(!noC.ev.includes('sn2')); assert.ok(noC.s.comp[2] === 0);
  const cnoOnly = S.limits(1, { ...S.NUCLEAR, pp: false }); assert.ok(cnoOnly.H > .2 && cnoOnly.H < .25); assert.ok(S.limits(1, { ...S.NUCLEAR, rate: 100 }).H < .04);
  near(S.mainSequence(1, 1, 100).L, 1, .01, 'светимость не зависит от скорости реакций'); assert.ok(S.mainSequence(1, 1, 100).Tc < 1e7);
});
test('CNO обгоняет pp выше ~18 МК', () => { assert.ok(S.cnoShare(1.57e7, .35, .012) < .15); assert.ok(S.cnoShare(3e7, .7, .012) > .95); assert.equal(S.cnoShare(3e7, .7, 0), 0); });
test('выбросы: масса сохраняется, новые элементы рождаются', () => {
  const s = new S.Star(20, S.PRIMORDIAL); s.stage = 'si'; const [e] = S.collapse(s, 1, S.NUCLEAR, 'iron'); near(e.ej.reduce((a, b) => a + b, 0) + s.m, 20, 1e-6, 'масса'); assert.ok(e.ej[4] > 1 && e.ej[9] > .05);
  const a = new S.Star(.9, [0, 0, .5, 0, .5, 0, 0, 0, 0, 0, 0, 0]), b = new S.Star(.8, [0, 0, .5, 0, .5, 0, 0, 0, 0, 0, 0, 0]); a.stage = b.stage = 'wd'; const m = S.merge(a, b, 1); assert.equal(m.k, 'sn1a'); near(m.ej.reduce((x, y) => x + y, 0), 1.7, 1e-6, 'Ia');
  const n1 = new S.Star(1.4, S.SOLAR), n2 = new S.Star(1.4, S.SOLAR); n1.stage = n2.stage = 'ns'; const k = S.merge(n1, n2, 1); assert.equal(k.k, 'kilonova'); assert.equal(n1.stage, 'bh'); assert.ok(k.ej[11] > .05);
});
const run = (u, s, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) u.step(dt); };
const mass = u => { let m = 0; for (let i = 0; i < u.n; i++) m += u.m[i]; for (const s of u.stars) m += s.m; return m; };
test('облако тяжелее массы Джинса сжимается, горячее — разлетается', () => {
  assert.ok(jeansMass(10, 2.9e-4, 1) < 20); assert.ok(jeansMass(300, 2.9e-4, 1) > 500);
  const u = new Universe(1200); u.cloud({ M: 200, spin: .1 }); const m0 = mass(u); run(u, 26); assert.ok(u.stars.length > 0, 'звёзды родились'); near(mass(u), m0, m0 * .06, 'масса сохраняется');
  const h = new Universe(1200); h.Tgas = 600; h.cloud({ M: 200, spin: .1 }); run(h, 14); assert.equal(h.stars.length, 0);
  const z = new Universe(1200); z.g = 0; z.cloud({ M: 200 }); run(z, 14); assert.equal(z.stars.length, 0);
});
test('планета держится на круговой орбите', () => {
  const u = new Universe(100); const s = u.addStar(1, S.SOLAR), c = (u.stars.push, u.circular(1e-5, 12, 0, 0)), p = u.addStar(1e-5, S.SOLAR, { x: 12, vx: c.v[0], vy: c.v[1], vz: c.v[2] }); s.stage = 'ms'; let lo = 99, hi = 0; for (let i = 0; i < 900; i++) { u.step(1 / 30); const r = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z); lo = Math.min(lo, r); hi = Math.max(hi, r); } assert.ok(lo > 11 && hi < 13, `${lo} … ${hi}`);
});
test('две нейтронные звезды сближаются и дают килоновую', () => {
  const ev = [], u = new Universe(600, k => ev.push(k)); const v = Math.sqrt(G0 * 2.8 / 10) / 2; for (const q of [1, -1]) { const s = u.addStar(1.4, S.SOLAR, { x: 5 * q, vz: v * q }); s.stage = 'ns'; } for (let i = 0; i < 120 && !ev.includes('kilonova'); i++) run(u, 1); assert.ok(ev.includes('kilonova'), ev.join() + ' ' + u.t); assert.ok(u.stats().comp[11] > .05);
});
