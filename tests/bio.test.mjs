import test from 'node:test';
import assert from 'node:assert/strict';
import { Soup, fold, translate, MEDIA } from '../src/bio/soup.js';
import { Cells } from '../src/bio/cells.js';
import { Life, G, HOMO, FOUND, pheno, dist, legPairs } from '../src/bio/life.js';
import { Civ, GRID, TECH } from '../src/bio/civ.js';
import { body, trial, ENV, MODS, Trans } from '../src/bio/trans.js';
import { shape } from '../src/bio/beast.js';
import { sculpt } from '../src/bio/figure.js';
import { human } from '../src/bio/bodies.js';
import * as LOOK from '../src/camp/souls.js';
const run = (u, s) => { for (let i = 0; i < s * 30; i++) u.step(1 / 30); }, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a}, ожидалось ${b} ± ${d}`), env = id => ENV.find(e => e[0] === id)[2];

test('укладка РНК находит шпильку, генетический код стандартный', () => {
  const f = fold([2, 2, 2, 2, 0, 0, 0, 0, 3, 3, 3, 3]); assert.deepEqual([...f.pr], [11, 10, 9, 8, -1, -1, -1, -1, 3, 2, 1, 0]); assert.ok(f.e > 8);
  assert.equal(translate([0, 1, 2, 2, 2, 1, 1, 0, 0]), 'MG', 'AUG GGU UAA → Met-Gly-стоп');
});
test('бульон: сушка нужна, жара и чужая среда убивают', () => {
  const s = new Soup(); run(s, 60); assert.ok(s.st.length > 20 && s.copies > 5, 'цепи растут и копируются');
  const w = new Soup(); w.cycle = false; run(w, 60); assert.ok(w.st.length < 12 && !w.st.some(x => x.seq.length >= 10), 'в вечной воде длинных цепей нет');
  const long = u => u.st.filter(x => x.seq.length >= 8).length, a = new Soup(); a.set('si', 'water'); run(a, 60); const b = new Soup(); b.set('si', 'acid'); run(b, 60); assert.equal(long(a), 0, 'в воде длинных силановых цепей нет'); assert.ok(long(b) > 10, 'в серной кислоте кремний живёт');   // короткие обрывки на миг собираются и в воде
  assert.ok(new Soup().limit() > 40 && Object.keys(MEDIA).length === 4);
});
test('океан: железо кончается, и появляется кислород', () => { const s = new Cells(400); let rust = 0; s.emit = k => { if (k === 'rust') rust = s.t; }; for (let i = 0; i < 260 * 30 && !(rust && s.O2 > .005); i++) s.step(1 / 30); assert.ok(rust > 10, 'кислород сначала уходит в железо'); assert.ok(s.O2 > .005); assert.ok(s.c.length > 100); });
test('законы масштаба: Клайбер, скорость, мозг и кости', () => {
  const p = pheno(HOMO.sapiens, { g: 1 }); near(p.M, 68, 6, 'масса'); near(p.brain * 1000, 1350, 160, 'мозг, г'); near(p.bw, 20, 3, 'мощность мозга, Вт'); near(p.bmr, 80, 8, 'основной обмен, Вт'); near(pheno(HOMO.austr, { g: 1 }).brain * 1000, 400, 120, 'австралопитек');
  assert.ok(pheno(FOUND.giant, { g: 1 }).safe > .9 && pheno(FOUND.giant, { g: 2.5 }).safe < .6, 'великан стоит при 1 g и не выдерживает 2,5 g');
  assert.equal(legPairs(HOMO.sapiens), 1); assert.equal(dist(HOMO.sapiens, HOMO.sapiens), 0); assert.ok(dist(FOUND.grazer, FOUND.hunter) > .15);
});
test('остров живёт, а удар астероида бьёт по крупным', () => { const s = new Life(110); run(s, 90); assert.ok(s.a.length > 20, 'звери не вымерли'); assert.ok(s.births > 40); const big = s.release(FOUND.giant, 20), small = s.release(FOUND.grazer, 20); s.asteroid(500, 500); assert.ok(big.n < small.n, `великанов ${big.n}, мелких ${small.n}`); });
test('мозг предков растёт, культура копится', () => { let best = 0, tools = 0; for (let k = 0; k < 4 && !(best > 480 && tools); k++) { const s = new Life(120); s.reset(true); for (let i = 0; i < 500 * 30 && !(best > 480 && tools); i++) { s.step(1 / 30); if (s.homoN > 5) best = Math.max(best, s.brainAvg); tools ||= s.cul.tools; } } assert.ok(best > 480, 'мозг ' + best); assert.ok(tools, 'орудия открыты'); });
const whole = (q, n) => { const p = q.attributes.position.array; assert.ok(p.length > 900, n); for (const k of ['position', 'normal', 'skinWeight']) assert.ok(q.attributes[k].array.every(Number.isFinite), n + ': ' + k); assert.ok(q.index.array.reduce((a, b) => Math.max(a, b), 0) < p.length / 3, n); };
test('сетки зверей целы для случайных генов', () => { for (let k = 0; k < 12; k++) { const g = Array.from({ length: 28 }, Math.random); whole(shape(g, { q: 2.4, si: k % 4 === 0 }), g.map(v => v.toFixed(2)).join()); } });
test('люди всех эпох и все жители «Комедии» лепятся без дыр', () => { for (let k = 0; k < 6; k++) { const g = HOMO.austr.map((v, i) => v + (HOMO.sapiens[i] - v) * k / 5); whole(sculpt({ ...human(g, { wild: true, seed: k * 77 + 1, lv: 1 + k % 2 }), q: 2.6 }), 'человек ' + k); } for (const [n, s] of Object.entries(LOOK)) whole(sculpt({ ...(typeof s === 'function' ? s(3) : s), q: 2.6 }), n); });
test('цивилизация: шар замкнут, земледелие приходит после ледника', () => {
  assert.equal(GRID.v.length, 2562); assert.ok(GRID.nb.every(n => n.length === 5 || n.length === 6)); for (const t of TECH) for (const q of t[4]) assert.ok(TECH.some(x => x[0] === q), q);
  const s = new Civ(); for (let i = 0; i < 160 * 30 && !s.known.farm; i++) s.step(1 / 30); assert.ok(s.known.farm > -11500 && s.known.farm < -4000, 'земледелие ' + s.known.farm); assert.ok(s.pop > 2e5 && s.pop < 6e7, 'людей ' + s.pop);
});
test('сверхлюди: Гомпертц, вакуум и несовместимые изменения', () => {
  const b = body(new Set()); near(b.life, 81, 4, 'медиана жизни'); near(trial(b, env('vacuum'))[0], 15, 1, 'вакуум, с'); assert.ok(body(new Set(['seno', 'reprog', 'full'])).life > 500);
  const t = new Trans(); t.toggle('upload'); assert.ok(t.set.has('bci') && t.set.has('cortex'), 'нужные изменения добавились'); t.toggle('bci'); assert.ok(!t.set.has('upload'), 'зависимые убраны'); assert.ok(MODS.every(m => ['real', 'lab', 'theory'].includes(m.s)));
});
