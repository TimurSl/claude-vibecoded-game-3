// «Смена»: приёмное кольцо, очередь заказов и две с половиной минуты. Всё, что надо привезти, горит, тает или взрывается.
// Можно играть одному, но придумано это для компании: чем больше рук, тем больше заказов и тем громче спорят, кто поджёг водород.
import { MOL, EL, Z_OF, formula } from '../core/data.js';
import { boom, isGas, TNT } from '../sim/space.js';

const { min, max, hypot, random, round, floor } = Math, rnd = (a = 1) => (random() * 2 - 1) * a, pick = l => l[floor(random() * l.length)], f = id => MOL[id] ? formula(id) : EL[Z_OF[id]].s, name = id => MOL[id] ? MOL[id].n : EL[Z_OF[id]].n;
export const RING = 9, SHIFTS = 5;
const share = (k, id) => k.n ? (k.c[id] || 0) / k.n : 0;
// Виды заказов. lv — с какой смены, w — как часто, make — что появится в космосе. hot/cold — условие по температуре
const cl = (S, p, c, n = 7, R = 7) => { for (let i = 0; i < n; i++) S.puff(p.x + rnd(R), p.y + rnd(R * .7), p.z + rnd(R), c, S.env + 30, { nat: 1 }); }, lm = (S, p, c, n, T = 90, tag) => { for (let i = 0; i < n; i++) { const k = S.chunk(p.x + rnd(6), p.y + rnd(5), p.z + rnd(6), c, T, { nat: 1, vx: rnd(.6), vy: rnd(.4), vz: rnd(.6) }); if (tag) k.tag = tag; } };
export const TICKETS = [
  { id: 'H2O', n: 2, pay: 2, lv: 1, w: 3, t: 'Лёд', make: (S, p) => lm(S, p, { H2O: 7 }, 3) },
  { id: 'Fe', n: 2, pay: 2, lv: 1, w: 3, t: 'Железо', make: (S, p) => lm(S, p, { Fe: 7 }, 3) },
  { id: 'C', n: 2, pay: 2, lv: 1, w: 2, t: 'Уголь', make: (S, p) => { lm(S, p, { C: 8 }, 3); if (random() < .5) cl(S, p, { O2: 4 }, 5); } },
  { id: 'CO2', n: 2, pay: 2, lv: 1, w: 2, t: 'Сухой лёд', make: (S, p) => lm(S, p, { CO2: 7 }, 3) },
  { id: 'S8', n: 2, pay: 3, lv: 1, w: 2, t: 'Сера', make: (S, p) => { lm(S, p, { S8: 2 }, 3); cl(S, p, { O2: 4 }, 5); } },
  { id: 'H2', n: 6, gas: 1, pay: 3, lv: 1, w: 2, t: 'Водород', make: (S, p) => cl(S, p, { H2: 4 }, 6) },
  { id: 'Na', n: 2, pay: 4, lv: 2, w: 3, t: 'Натрий, не мочить', make: (S, p) => { lm(S, p, { Na: 7 }, 3, 285); lm(S, p, { H2O: 6 }, 2); } },
  { id: 'P4', n: 2, pay: 5, lv: 2, w: 2, t: 'Фосфор, не греть', make: (S, p) => { lm(S, p, { P4: 3 }, 3, 150); cl(S, p, { O2: 4 }, 5); } },
  { id: 'Fe', n: 1, hot: 1811, pay: 4, lv: 2, w: 2, t: 'Жидкое железо', make: (S, p) => lm(S, p, { Fe: 6 }, 2) },
  { id: 'H2O', n: 6, gas: 1, pay: 5, lv: 2, w: 3, t: 'Водяной пар', make: (S, p) => { cl(S, p, { H2: 4, O2: 2 }, 6); } },
  { id: 'N2H4', n: 2, pay: 6, lv: 3, w: 2, t: 'Гидразин, не ронять', make: (S, p) => { lm(S, p, { N2H4: 6 }, 3, 220); if (random() < .5) cl(S, p, { N2O4: 3 }, 4); } },
  { id: 'NaCl', n: 4, gas: 1, any: 1, pay: 6, lv: 3, w: 2, t: 'Поваренная соль', make: (S, p) => { lm(S, p, { Na: 7 }, 2, 285); cl(S, p, { Cl2: 4 }, 6, 8); } },
  { id: 'MgO', n: 4, gas: 1, any: 1, pay: 6, lv: 3, w: 2, t: 'Оксид магния', make: (S, p) => { lm(S, p, { Mg: 6 }, 2); cl(S, p, { O2: 5 }, 6); } },
  { id: 'Al2O3', n: 1, part: .2, pay: 6, lv: 3, w: 2, t: 'Корунд из термита', make: (S, p) => lm(S, p, { Fe2O3: 4, Al: 8 }, 2) },
  { id: 'Au', n: 1, hot: 1337, pay: 7, lv: 4, w: 2, t: 'Жидкое золото', make: (S, p) => lm(S, p, { Au: 5 }, 2) },
  { id: 'HF', n: 6, gas: 1, pay: 8, lv: 4, w: 2, t: 'Фтороводород', make: (S, p) => { cl(S, p, { F2: 4 }, 5); cl(S, { x: p.x + 24, y: p.y, z: p.z }, { H2: 4 }, 5); } },
  { id: 'O2', n: 2, cold: 54, pay: 7, lv: 4, w: 2, t: 'Твёрдый кислород', make: (S, p) => { lm(S, p, { O2: 7 }, 3, 40); } },
];
export const UPS = [
  ['tow', 'Тяжёлый захват', 'Буксир тянет в полтора раза сильнее.'], ['hull', 'Броня кольца', 'Плюс 60 к прочности и полный ремонт.'], ['time', 'Сверхурочные', 'Каждая смена длиннее на 25 секунд.'], ['pay', 'Премиальные', 'Заказы дороже на четверть.'], ['therm', 'Термос', 'Груз на буксире не греется и не остывает.'], ['shield', 'Подушка безопасности', 'Волна сбивает вас с курса вдвое реже.'], ['engine', 'Форсаж', 'Двигатели быстрее на треть.'], ['more', 'Диспетчер', 'На один заказ больше одновременно.'], ['ins', 'Страховка', 'Один раз простит проваленный план.'], ['ammo', 'Азот на складе', 'По 12 порций азота на каждую смену, гасить пожары.'],
];
const EVENTS = [['meteor', 'Метеорный поток! Прячьте груз и себя.'], ['flare', 'Звёздная вспышка: 12 секунд всё греется.'], ['leak', 'Утечка гремучего газа у кольца. Кто-нибудь, уберите, пока не нашлась искра.'], ['calm', 'Инспектор Искра на борту: 20 секунд без взрывов, и будет премия.'], ['duck', 'Замечена золотая уточка! Кольцо берёт её по особой цене.']];

export class Shift {
  constructor(g, S) { this.g = g; this.S = S; this.kind = 'shift'; this.kit = ['grab', 'heat', 'cool', 'spark', 'vent']; this.up = {}; this.no = 0; this.total = 0; this.st = {}; this.zones = [{ x: 0, y: 0, z: 0, r: RING, c: [1, .75, .25], ring: 1 }]; this.ammo = {}; this.crew = 1; this.uid = 1; }
  allows(t) { return this.kit.includes(t); }
  get quota() { return round((8 + 4 * this.no) * (1 + .55 * (this.crew - 1))); }
  get size() { return min(6, 3 + (this.crew > 2 ? 1 : 0) + (this.up.more || 0)); }
  // ------------------------------------------------------------------ начало и конец смены
  begin(crew = 1) {
    const S = this.S; this.crew = crew; S.clear(); S.env = 90; Object.assign(this, { t: 0, T: 150 + 25 * (this.up.time || 0), pay: 0, hp: 100 + 60 * (this.up.hull || 0), over: 0, res: null, tk: [], ev: null, evT: 28 + random() * 12, flare: 0, calm: 0, leak: 0, boomed: 0, ammo: {} }); this.hp0 = this.hp; if (this.up.ammo) this.ammo.N2 = 12 * this.up.ammo; for (let i = 0; i < this.size; i++) this.ticket(); for (let i = 0; i < 3; i++) this.clutter(); this.began?.();
  }
  place(d0 = 38, d1 = 72) { for (let k = 0; k < 20; k++) { const a = random() * 6.283, d = d0 + random() * (d1 - d0), p = { x: Math.sin(a) * d, y: rnd(16), z: Math.cos(a) * d }; if ((this.spots ||= []).every(q => hypot(q.x - p.x, q.y - p.y, q.z - p.z) > 22) || k > 16) { this.spots.push(p); if (this.spots.length > 9) this.spots.shift(); return p; } } }
  ticket() { const L = TICKETS.filter(q => q.lv <= this.no + 1 && !this.tk.some(k => k.q === q || k.q.id === q.id && !!k.q.gas === !!q.gas)); if (!L.length) return; let r = L.reduce((a, q) => a + q.w * (q.lv === this.no + 1 ? 1.6 : 1), 0) * random(), q = L[0]; for (const x of L) if ((r -= x.w * (x.lv === this.no + 1 ? 1.6 : 1)) <= 0) { q = x; break; } const at = this.place(); q.make(this.S, at); this.tk.push({ k: this.uid++, q, got: 0, pay: round(q.pay * (1 + .25 * (this.up.pay || 0))), at, age: 0 }); }
  clutter() { const p = this.place(30, 60); pick([(S, q) => lm(S, q, { SiO2: 9 }, 3), (S, q) => cl(S, q, { H2: 4, O2: 2 }, 5), (S, q) => cl(S, q, { CH4: 2, O2: 4 }, 5), (S, q) => lm(S, q, { H2O2: 7 }, 2, 200)])(this.S, p); }
  who(by) { return this.st[by] ||= { d: 0, b: 0, k: 0, s: 0, E: 0 }; }
  // ------------------------------------------------------------------ события
  on(t, d) {
    if (this.over) return; if (t === 'blast') { const R = hypot(d.x, d.y, d.z), e = max(0, R - RING), i = d.s * max(0, 1 - e / d.R) ** 1.3; if (i > .12) { this.hp -= i * 17; this.hurt = .5; } if (d.by && d.by !== 'isk') { const w = this.who(d.by); w.b++; w.E += d.E / TNT; this.boomed = 1; } if (this.hp <= 0) this.end('ring'); } if (t === 'spark' && d.by) this.who(d.by).s++; if (t === 'ko') this.who(d.by).k++;
  }
  fits(q, k) { return !q.gas && k.n > .8 && share(k, q.id) > (q.part || .55) && (!q.hot || k.T >= q.hot) && (!q.cold || k.T <= q.cold); }
  step(dt) {
    if (this.over) { this.over += dt; return; } const S = this.S; this.t += dt; if (this.hurt > 0) this.hurt -= dt; for (const k of this.tk) k.age += dt;
    // приём груза
    for (const k of S.chunks) { if (k.dead) continue; const d = hypot(k.x, k.y, k.z); if (this.up.therm && k.tow) { k.Th ??= k.T; k.T = k.Th; } else k.Th = undefined; if (d > RING * .82) continue; if (k.kind === 'duck') { k.dead = 1; this.pay += 8; this.who(k.by).d++; this.said?.('Уточка принята. Плюс 8.', k); continue; } if (k.kind) continue; const t = this.tk.find(t => this.fits(t.q, k)); if (t) { k.dead = 1; k.tow = 0; this.take(t, 1, k.by, k); } else if (k.main === 'Fe' && this.hp < this.hp0 && share(k, 'Fe') > .6) { k.dead = 1; this.hp = min(this.hp0, this.hp + 25); this.said?.('Железо пошло на ремонт кольца. Плюс 25 к прочности.', k); } }
    for (const p of S.puffs) { if (p.dead || hypot(p.x, p.y, p.z) > RING) continue; for (const t of this.tk) { const n = p.c[t.q.id]; if (!t.q.gas || !(n > .02)) continue; const u = min(n, dt * 6, t.q.n - t.got); p.c[t.q.id] -= u; if (u > 0) this.take(t, u, p.by, p, 1); } }
    // раз в полминуты что-нибудь случается
    if (this.no > 0 && !this.ev && (this.evT -= dt) < 0) this.event(); if (this.ev) this.eventStep(dt); this.S.env = this.flare > 0 ? 900 : 90; if (this.flare > 0) { this.flare -= dt; for (const k of S.chunks) if (k.n) k.T += dt * 34 * (1 - k.T / 1200) / Math.cbrt(max(1, k.n)) * 1.6; }
    if (this.tk.length < this.size && (this.nt = (this.nt ?? 2.5) - dt) < 0) { this.nt = 2.5 / this.crew; this.ticket(); } if ((this.gc = (this.gc || 0) - dt) < 0) { this.gc = 4; S.chunks = S.chunks.filter(k => hypot(k.x, k.y, k.z) < 170); S.puffs = S.puffs.filter(p => hypot(p.x, p.y, p.z) < 170); for (const t of this.tk) if (t.age > 25 && !this.possible(t)) { t.age = 0; t.at = this.place(); t.q.make(S, t.at); } }
    if (this.t >= this.T) this.end('time');
  }
  // Осталось ли в космосе то, из чего можно закрыть заказ
  possible(t) { const q = t.q, need = q.n - t.got, C = this.S.chunks.filter(k => !k.kind && share(k, q.id) > .5).length, G = this.S.puffs.reduce((a, p) => a + (p.c[q.id] || 0), 0); if (!q.gas) return q.id === 'Al2O3' ? C || this.S.chunks.some(k => (k.c.Fe2O3 || 0) > 1) : C >= need; if (G >= need) return true; const have = id => this.S.puffs.reduce((a, p) => a + (p.c[id] || 0), 0) + this.S.chunks.reduce((a, k) => a + (k.c[id] || 0), 0); return { H2O: min(have('H2'), have('O2') * 2), NaCl: min(have('Na'), have('Cl2') * 2), MgO: min(have('Mg'), have('O2') * 2), HF: min(have('H2'), have('F2')) * 2 }[q.id] > need + 2; }
  take(t, n, by, at, gas) { t.got += n; const w = this.who(by || 'me'); w.d += gas ? n / t.q.n : 1 / t.q.n; if (t.got < t.q.n - .05) { if (!gas) this.said?.(`${t.q.t}: ${round(t.got)} из ${t.q.n}`, at); return; } this.tk.splice(this.tk.indexOf(t), 1); this.pay += t.pay; this.nt = 2 / this.crew; this.said?.(`Заказ закрыт: ${t.q.t}. Плюс ${t.pay}.`, at, 1); }
  event() { const L = EVENTS.filter(e => e[0] !== this.last), [k, t] = pick(L); this.last = k; this.ev = { k, t: 0 }; this.news?.(t, k); if (k === 'calm') this.boomed = 0; if (k === 'leak') { const p = { x: pick([-1, 1]) * 17, y: rnd(6), z: rnd(8) }; this.ev.p = p; cl(this.S, p, { H2: 3, O2: 1.5 }, 8, 6); } if (k === 'duck') { const p = this.place(45, 75); const q = this.S.chunk(p.x, p.y, p.z, {}, 150, { kind: 'duck', tag: 'gold', hp: .8 }); q.vx = rnd(2); q.vz = rnd(2); } if (k === 'meteor') { const a = random() * 6.283; this.ev.d = { x: Math.sin(a), z: Math.cos(a) }; } }
  eventStep(dt) {
    const e = this.ev, a = e.t; e.t += dt; const at = x => a < x && e.t >= x, S = this.S; if (e.k === 'meteor') { for (let i = 0; i < 12; i++) if (at(4 + i * .55)) { const s = rnd(38), y = rnd(14), k = S.chunk(-e.d.x * 95 + e.d.z * s, y, -e.d.z * 95 - e.d.x * s, pick([{ SiO2: 9 }, { Fe: 8 }, { H2O: 9 }, { Fe2O3: 5 }]), 700, { vx: e.d.x * 34, vy: rnd(2), vz: e.d.z * 34 }); k.nat = 1; } if (e.t > 14) this.ev = null; }
    else if (e.k === 'flare') { if (at(3)) this.flare = 12; if (e.t > 16) this.ev = null; } else if (e.k === 'leak') { if (at(16)) S.spark({ x: e.p.x, y: 30, z: e.p.z }, { x: 0, y: -1, z: 0 }, 60, 'isk'); if (e.t > 18) this.ev = null; } else if (e.k === 'calm') { this.calm = max(0, 20 - e.t); if (this.boomed) { this.said?.('Взрыв при инспекторе! Штраф 3.', null); this.pay = max(0, this.pay - 3); this.calm = 0; this.ev = null; } else if (e.t > 20) { this.said?.('Инспектор довольна. Премия 5.', null, 1); this.pay += 5; this.ev = null; } } else if (e.t > 6) this.ev = null;
    if (!this.ev) this.evT = max(14, 34 - this.no * 4) + random() * 12;
  }
  end(why) {
    const ok = this.pay >= this.quota && why !== 'ring', saved = !ok && this.up.ins > 0; if (saved) this.up.ins--; this.over = .001; this.total += this.pay; const pass = ok || saved; this.res = { why, ok, saved, pay: this.pay, quota: this.quota, last: !pass || this.no + 1 >= SHIFTS && !this.endless, no: this.no + 1, win: pass && this.no + 1 >= SHIFTS, picks: pass ? [...UPS].sort(() => random() - .5).slice(0, 3).map(u => u[0]) : [], total: this.total }; this.done?.(this);
  }
  // Улучшение выбрано, следующая смена
  next(up, crew) { if (up) this.up[up] = (this.up[up] || 0) + 1; this.no++; this.begin(crew || this.crew); }
  titles() { const e = Object.entries(this.st), best = (k, min) => { const l = e.filter(x => x[1][k] >= min).sort((a, b) => b[1][k] - a[1][k])[0]; return l && l[0]; }; return { d: best('d', .5), E: best('E', .3), k: best('k', 1) }; }
  view() { return { k: 'shift', title: `Смена ${this.no + 1}`, left: max(0, Math.ceil(this.T - this.t)), pay: this.pay, quota: this.quota, hp: max(0, round(this.hp)), hp0: this.hp0, hurt: this.hurt > 0, tk: this.tk.map(t => ({ k: t.k, id: t.q.id, f: f(t.q.id), t: t.q.t, n: t.q.n, got: t.q.gas ? Math.round(t.got * 10) / 10 : t.got, gas: t.q.gas || 0, hot: t.q.hot || 0, cold: t.q.cold || 0, pay: t.pay, at: t.q.gas ? { x: Math.round(t.at.x), y: Math.round(t.at.y), z: Math.round(t.at.z) } : 0 })), ev: this.ev && { k: this.ev.k, t: round(this.ev.t) }, flare: this.flare > 0, calm: Math.ceil(this.calm), kit: this.kit, ammo: this.ammo, zones: this.zones, res: this.res, st: this.over ? this.st : null, titles: this.over ? this.titles() : null, up: this.up, over: this.over ? 1 : 0 }; }
}
// Куда ставить метки: ближайшая подходящая глыба для каждого заказа, место газа, золотая уточка и кольцо. Считает каждый у себя
export const marksOf = (v, S, pos) => { const L = [], d = k => hypot(k.x - pos.x, k.y - pos.y, k.z - pos.z); for (const t of v.tk) { const src = t.gas ? null : S.chunks.filter(k => !k.kind && (share(k, t.id) > .5 || t.id === 'Al2O3' && (k.c.Fe2O3 || 0) > 1)).sort((a, b) => d(a) - d(b))[0], o = src || t.at; if (o && hypot(o.x, o.y, o.z) > RING) L.push({ x: o.x, y: o.y, z: o.z, r: src ? src.r : 5, f: f(t.id) }); } for (const k of S.chunks) if (k.tag === 'gold') L.push({ x: k.x, y: k.y, z: k.z, r: k.r, f: 'Уточка' }); L.push({ x: 0, y: 0, z: 0, r: RING * .7, f: 'Кольцо', home: 1 }); return L; };
export { EVENTS, name, isGas, boom };
