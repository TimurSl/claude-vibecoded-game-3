// Кампания «Древо жизни»: проверяем устройство квестов и правила, для которых не нужен браузер.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ||= () => ({ matches: false }); globalThis.document ||= { createElement: () => ({}), querySelector: () => null };
const { ACT_INFO, LEGACY } = await import('../src/camp/base.js'), { Act6 } = await import('../src/camp/act6.js'), { Act5 } = await import('../src/camp/act5.js'), { body } = await import('../src/bio/trans.js'), { Civ, GRID } = await import('../src/bio/civ.js'), { Life } = await import('../src/bio/life.js');
const ACTS = [(await import('../src/camp/act1.js')).Act1, (await import('../src/camp/act2.js')).Act2, (await import('../src/camp/act3.js')).Act3, (await import('../src/camp/act4.js')).Act4, Act5, Act6];
const camp = act => ({ s: { act, q: 0, n: {}, up: {}, flags: {}, side: {}, leg: [], ng: 0, dna: 0, ends: {} }, si: 0, L: () => 0, n: () => 0, d: () => 0, leg: () => false, flag() {}, cost: n => n, ui: {}, g: {}, b: {} });
const acts = ACTS.map((A, i) => new A(camp(i)));

test('шесть актов, больше шестидесяти заданий, у каждого шага есть текст и цель', () => {
  assert.equal(ACTS.length, ACT_INFO.length); let n = 0; for (const a of acts) { assert.ok(a.Q.length >= 7); for (const q of a.Q) { n++; assert.ok(q.n && q.say?.length && q.steps.length, q.n); for (const s of q.steps) { assert.ok(s.t.length > 3, q.n); assert.equal(typeof s.f, 'function', s.t); } } } assert.ok(n > 60, String(n));
});
test('каждое улучшение, которое просит задание, существует, а его условия выполнимы', () => {
  for (const a of acts) { const ids = new Set(a.T.map(u => u.id)); assert.equal(ids.size, a.T.length); for (const u of a.T) { for (const k of u.need || []) assert.ok(ids.has(k), `${u.id} → ${k}`); assert.ok(u.cost.every((c, i) => c > 0 && (!i || c >= u.cost[i - 1])), u.id); assert.ok(u.t(1).length > 3); } for (const q of a.Q) for (const s of q.steps) if (s.buy && s.buy !== '*') assert.ok(ids.has(s.buy), s.buy); }
});
test('побочные задания не повторяются, а наследства хватает на все акты', () => { for (const a of acts) { assert.equal(new Set(a.S.map(s => s.id)).size, a.S.length); for (const s of a.S) assert.ok(s.n && s.t && s.dna > 0); } assert.ok(Object.keys(LEGACY).length >= ACTS.length + 3); });
test('открытия державы можно изучить по порядку, без замкнутого круга', () => { const T = acts[4].T, got = new Set(); for (let k = 0; k < 30 && got.size < T.length; k++) for (const u of T) if (u.need.every(n => got.has(n))) got.add(u.id); assert.equal(got.size, T.length); });
test('материк державы большой, а земли за морем есть', () => { const U = new Civ(() => {}); U.reset(189); const seen = new Set([U.home]), st = [U.home]; while (st.length) for (const j of GRID.nb[st.pop()]) if (U.land[j] && !seen.has(j)) { seen.add(j); st.push(j); } assert.ok(seen.size > 150); assert.ok(U.nLand - seen.size > 150); });
test('остров существа: озеро в центре, суша вокруг', () => { const U = new Life(5, () => {}); U.reset(false, 143); assert.ok(U.h(0, 0) < -.5); let n = 0; for (let a = 0; a < 6.28; a += .3) if (U.h(Math.cos(a) * 30, Math.sin(a) * 30) > .5) n++; assert.ok(n > 14, String(n)); });
test('прогноз вылазки: без изменений на Марсе не выжить, с кожей и респироцитами можно', () => { const a = acts[5]; a.bd = body(new Set()); assert.equal(a.fc('mars')[0][1], 0); a.bd = body(new Set(['skin', 'resp'])); assert.ok(a.fc('mars').every(([, q]) => q >= 2)); a.bd = body(new Set(['skin', 'resp'])); assert.ok(a.fc('europa').some(([, q]) => q < 2)); a.bd = body(new Set(['skin', 'resp', 'trehal', 'dsup'])); assert.ok(a.fc('europa').every(([, q]) => q >= 2)); a.bd = body(new Set(['skin', 'resp'])); assert.ok(a.fc('glass').every(([, q]) => q >= 2)); });
test('цель первой правки достижима четырьмя местами', () => { assert.ok(body(new Set(['p53', 'dsup', 'repair'])).life >= 94); assert.ok(body(new Set()).life < 90); });
test('на телефоне в заданиях не остаётся названий клавиш', async () => { const { tx } = await import('../src/camp/campUI.js'); for (const a of acts) for (const q of a.Q) for (const s of [...q.say, ...q.steps.flatMap(s => [s.t, s.h || ''])]) assert.doesNotMatch(tx(s, true), /клавиш|Клавиш|\([UTE1-9]\)|Пробел|WASD|W A S D|Shift|: E\b|нажмите E/, s); });
