// Снимки для сети: что упаковали, то и распаковали, размер разумный, гость ведёт те же объекты.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Space } from '../src/sim/space.js';
import { Chamber } from '../src/sim/chamber.js';
import { Dict, packSpace, unpackSpace, applySpace, glideSpace, packChamber, unpackChamber, chamberStruct, chamberSig } from '../src/net/wire.js';

test('космос: клубы и глыбы доезжают до гостя', () => {
  const S = new Space(), D = new Dict(), G = new Dict(), g = new Space(), o = { x: 5000.5, y: -300, z: 12000 }; for (let i = 0; i < 300; i++) S.puff(o.x + Math.random() * 200 - 100, o.y + Math.random() * 60, o.z + Math.random() * 200 - 100, { H2: 4, O2: 2 }, 90); const w = S.chunk(o.x + 3, o.y, o.z - 9, {}, 150, { kind: 'wall', tag: 'junk', fix: 1 }); w.yaw = 1.2; S.chunk(o.x, o.y + 1, o.z, { Fe2O3: 3, Al: 6 }, 2400); S.chunk(o.x, o.y + 2, o.z, {}, 100, { kind: 'duck', tag: 'keep' });
  const u = packSpace(S, D, o); assert.ok(u.length < 9000, 'байт ' + u.length); G.take(D.fresh()); assert.equal(D.fresh(), null); const s = unpackSpace(u, G); assert.equal(s.P.length, 300); assert.ok(Math.hypot(s.P[7].x - S.puffs[7].x, s.P[7].z - S.puffs[7].z) < .06); assert.ok(Math.abs(s.P[7].c.H2 - 4) < .15); assert.equal(s.K[0].kind, 'wall'); assert.ok(Math.abs(s.K[0].yaw - 1.2) < .01); assert.equal(s.K[1].main, 'Al'); assert.ok(Math.abs(s.K[1].T - 2400) < 1); assert.equal(s.K[2].tag, 'keep');
  applySpace(g, s, .1); const first = g.puffs[3]; for (const p of S.puffs) p.x += 1; applySpace(g, unpackSpace(packSpace(S, D, o), G), .1); assert.equal(g.puffs[3], first); for (let i = 0; i < 12; i++) glideSpace(g, 1 / 60); assert.ok(first.x > s.P[3].tx - 1e9 && g.puffs.length === 300); assert.ok(g.grade(g.chunks[1]) === 0 && g.liquid(g.chunks[1]));
});
test('камера: атомы, связи и условия', () => {
  const c = new Chamber(); c.addMolecule('H2O', 1, 2, 3); c.addMolecule('CH4', -3, 0, 1); c.rebuild(true); c.Tset = 720; const s = JSON.parse(JSON.stringify(chamberStruct(c))), p = unpackChamber(packChamber(c)); assert.equal(s.a.length, 8); assert.equal(s.b.length, 6); const t = c.atoms[4], q = p.p.get(t.id); assert.ok(Math.abs(q[0] - t.x) < .002 && Math.abs(q[2] - t.w) < .002); assert.equal(p.Tset, 720); const h = chamberSig(c); c.atoms[0].x += 1; assert.equal(chamberSig(c), h); c.unlink(c.bonds[0]); assert.notEqual(chamberSig(c), h);
});
