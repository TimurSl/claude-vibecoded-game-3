// «Смена»: робот возит заказанные глыбы в кольцо. Проверяем приём груза, план, урон кольцу и переход к следующей смене.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Space } from '../src/sim/space.js';
import { Shift, TICKETS, RING } from '../src/game/shift.js';

const make = () => { let J; const S = new Space((t, d) => J?.on(t, d)); J = new Shift(null, S); return { S, J }; };
const fly = (S, J, n, sec = 400) => {     // n роботов: летят к глыбе 26 м/с, буксируют 11 м/с
  const B = Array.from({ length: n }, (_, i) => ({ x: i * 4, y: 0, z: 18, id: 'r' + i, k: null })); for (let q = 0; q < sec * 30 && !J.over; q++) {
    for (const b of B) { if (b.k?.dead) b.k = null; if (!b.k) { const L = S.chunks.filter(k => !k.kind && !k.dead && !B.some(o => o.k === k) && J.tk.some(t => !t.q.gas && !t.q.hot && !t.q.cold && !t.q.part && (k.c[t.q.id] || 0) / k.n > .55)); b.k = L.sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z))[0]; b.at = 0; } const k = b.k; if (!k) continue; const go = (p, v) => { const x = p.x - b.x, y = p.y - b.y, z = p.z - b.z, l = Math.hypot(x, y, z) || 1, s = Math.min(l, v / 30); b.x += x / l * s; b.y += y / l * s; b.z += z / l * s; return l; }; if (!b.at) { if (go(k, 26) < 7) b.at = 1; } else { go({ x: 0, y: 0, z: 0 }, 11); k.by = b.id; k.tow = 1; k.vx = (b.x - k.x) * 3; k.vy = (b.y - k.y) * 3; k.vz = (b.z - k.z) * 3; } }
    S.step(1 / 30); J.step(1 / 30); } return J;
};
test('одинокий робот без химии выполняет план первой смены', () => { let ok = 0, sum = 0; for (let i = 0; i < 6; i++) { const { S, J } = make(); J.begin(1); fly(S, J, 1); sum += J.pay; ok += J.res.ok; } console.log('# смена 1, один:', (sum / 6).toFixed(1)); assert.ok(ok >= 3, `план выполнен ${ok} из 6, средний сбор ${sum / 6}`); });
test('трое собирают больше одного, план растёт с командой', () => { const go = n => { let s = 0; for (let i = 0; i < 4; i++) { const { S, J } = make(); J.no = 1; J.begin(n); fly(S, J, n); s += J.pay; } return s / 4; }; const a = go(1), b = go(3); console.log('# смена 2:', a, 'против', b); assert.ok(b > a); const { J } = make(); J.begin(3); assert.ok(J.quota > 9); });
test('каждый заказ можно закрыть тем, что появилось', () => { for (const q of TICKETS) { const { S, J } = make(); J.begin(1); S.clear(); J.tk = [{ k: 1, q, got: 0, pay: q.pay, at: { x: 40, y: 0, z: 0 }, age: 0 }]; q.make(S, J.tk[0].at); assert.ok(J.possible(J.tk[0]), q.t); } });
test('газ, температура и ремонт кольца', () => {
  const { S, J } = make(); J.begin(1); S.clear(); J.nt = 1e9; const t = (id, x) => TICKETS.find(q => q.id === id && x(q)); J.tk = [{ k: 1, q: t('Fe', q => q.hot), got: 0, pay: 4, at: {}, age: 0 }, { k: 2, q: t('H2', q => q.gas), got: 0, pay: 3, at: {}, age: 0 }]; const c = S.chunk(0, 0, 0, { Fe: 6 }, 300); J.step(1 / 30); assert.ok(!c.dead); J.hp = 40; c.T = 1900; J.step(1 / 30); assert.ok(c.dead); assert.equal(J.pay, 4);
  for (let i = 0; i < 4; i++) S.puff(0, 0, 0, { H2: 3 }, 100); for (let i = 0; i < 50; i++) J.step(1 / 30); assert.equal(J.pay, 7); J.hp = 40; S.chunk(0, 0, 0, { Fe: 6 }, 100); J.tk = []; J.step(1 / 30); assert.equal(J.hp, 65); S.blast(RING, 0, 0, 900, { by: 'x' }); assert.ok(J.hp < 65); assert.equal(J.st.x.b, 1);
});
test('страховка, улучшения и пять смен', () => { const { J } = make(); J.up.ins = 1; J.begin(1); J.end('time'); assert.ok(J.res.saved && J.res.picks.length === 3); J.next('time'); assert.equal(J.T, 175); J.pay = 99; J.end('time'); assert.ok(J.res.ok); J.next('hull'); assert.equal(J.hp, 160); J.end('ring'); assert.ok(!J.res.ok && J.res.last); });
