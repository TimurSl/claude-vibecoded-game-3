// Химия снаружи: что плавает в каждой области, чем на неё можно действовать из зонда и что бывает потом.
import * as THREE from 'three';
import { Space, TNT, isGas, boom, weight } from '../sim/space.js';
import { SpaceView } from '../render/spaceView.js';
import { MOL, EL, Z_OF, formula } from '../core/data.js';
import { props } from '../core/thermo.js';
import { num } from '../ui/dom.js';
import * as P from '../render/props.js';
import { Poly, LEVELS } from './poly.js';
import { Shift, SHIFTS, marksOf } from './shift.js';

const rnd = (a = 1) => (Math.random() * 2 - 1) * a, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), pick = l => l[Math.floor(Math.random() * l.length)];
export const KIT = [['grab', 'Захват', 'Тянет глыбы и облака. F убирает глыбу в трюм', 'f'], ['heat', 'Тепло', 'Тепловой луч: греет, плавит, поджигает', 's'], ['cool', 'Холод', 'Холодный луч: гасит пламя, замораживает', 'd'], ['spark', 'Искра', 'Разряд: поджигает смесь, подрывает заряды', 'p'], ['vent', 'Выпуск', 'Выпускает газ облаком, твёрдое глыбой', 'f']];
export const nameOf = id => (MOL[id] ? MOL[id].n : EL[Z_OF[id]].n), kg = E => { const m = E / TNT; return m >= 10 ? `${Math.round(m)} кг тротила` : m >= 1 ? `${num(m, 2)} кг тротила` : `${Math.round(m * 1000 / 10) * 10} г тротила`; };
// Очаги: [сколько весит при выборе, как построить]
const gas = (c, n = 11, R = 9) => (S, p) => { for (let i = 0; i < n; i++) { const d = [rnd(), rnd(.7), rnd()], k = R * Math.random() ** .5 / (Math.hypot(...d) || 1); S.puff(p.x + d[0] * k, p.y + d[1] * k, p.z + d[2] * k, c, S.env + 20, { nat: 1, vx: rnd(.4), vy: rnd(.3), vz: rnd(.4) }); } };
const ice = (L, n = 6, R = 11) => (S, p) => { for (let i = 0; i < n; i++) { const c = pick(L); S.chunk(p.x + rnd(R), p.y + rnd(R * .7), p.z + rnd(R), Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * (.5 + Math.random() * 1.6)])), Math.min(S.env, 90), { nat: 1, vx: rnd(.8), vy: rnd(.5), vz: rnd(.8) }); } };
const both = (...f) => (S, p) => f.forEach((x, i) => { const a = i * 2.4, r = i ? 17 : 0; x(S, { x: p.x + Math.cos(a) * r, y: p.y + rnd(3), z: p.z + Math.sin(a) * r }); });
const SPOTS = {
  orion: [60, [[3, gas({ H2: 4, O2: 2 }), 'облако гремучего газа'], [2, both(gas({ H2: 5 }), gas({ O2: 5 })), 'водород рядом с кислородом'], [2, ice([{ H2O: 6 }, { H2O: 9 }]), 'ледяная россыпь'], [2, both(gas({ CH4: 2, O2: 4 }), ice([{ C: 6 }], 4)), 'метан с кислородом'], [1, gas({ N2: 3, O2: 3 }), 'воздушный карман']]],
  cloud: [18, [[3, both(gas({ CH4: 3, O2: 3 }), ice([{ CH4: 6 }, { NH3: 5 }])), 'метановое облако'], [2, both(ice([{ O2: 8 }, { H2O: 7 }], 7), gas({ H2: 5 })), 'кислородный лёд в водороде'], [2, gas({ C2H2: 2, O2: 4 }), 'ацетилен с кислородом'], [2, ice([{ CH3OH: 6 }, { CO2: 7 }, { NH3: 6 }], 8), 'грязный снег'], [1, gas({ CO: 4, O2: 2 }), 'угарный газ с кислородом'], [1, gas({ CH4: 3, NH3: 2, H2O: 3 }), 'первичная атмосфера: дайте искру']]],
  disk: [210, [[3, both(ice([{ Na: 6 }, { K: 5 }], 5), ice([{ H2O: 9 }], 5)), 'натрий, калий и лёд'], [3, ice([{ Fe2O3: 3, Al: 6 }], 5), 'термит'], [2, both(ice([{ Mg: 7 }], 5), gas({ O2: 5 })), 'магний в кислороде'], [2, both(gas({ Cl2: 5 }), ice([{ Na: 7 }], 4)), 'хлор и натрий'], [2, both(ice([{ S8: 2 }, { Fe: 6 }], 7), gas({ O2: 4 })), 'сера с железом'], [1, both(gas({ H2S: 3, O2: 4 }), ice([{ CaCO3: 4 }], 4)), 'сероводород']]],
  planetary: [140, [[3, gas({ C2H2: 2, O2: 5 }), 'ацетилен с кислородом'], [2, both(gas({ F2: 5 }), ice([{ H2O: 8 }, { C: 7 }], 6)), 'фтор, лёд и уголь'], [2, both(gas({ N2O: 5 }), ice([{ C: 7 }], 5)), 'веселящий газ и уголь'], [2, both(gas({ O2: 6 }), ice([{ C: 9 }], 6)), 'уголь в кислороде'], [1, both(gas({ H2: 4 }), gas({ F2: 4 })), 'водород и фтор: лучше не сближать']]],
  snr: [190, [[3, both(gas({ O2: 6 }), ice([{ Mg: 7 }, { Si: 7 }, { Fe: 8 }], 7)), 'металлы в кислороде'], [3, both(ice([{ P4: 3 }], 5), gas({ O2: 5 })), 'белый фосфор: боится тепла'], [2, both(ice([{ S8: 2 }], 5), gas({ O2: 5 })), 'сера в кислороде'], [2, ice([{ Fe2O3: 3, Al: 6 }, { CuO: 4, Mg: 4 }], 6), 'термитные смеси'], [1, both(gas({ SiH4: 3 }), gas({ O2: 5 })), 'силан: вспыхивает сам']]],
  kilonova: [240, [[3, both(gas({ N2O4: 3 }), ice([{ N2H4: 6 }], 5)), 'ракетное топливо по частям'], [2, both(gas({ F2: 5 }), gas({ H2: 5 })), 'водород и фтор'], [2, both(ice([{ Cs: 4 }, { K: 6 }], 5), ice([{ H2O: 9 }], 5)), 'калий и лёд'], [2, both(ice([{ U: 4 }], 4), gas({ O2: 5 })), 'уран в кислороде'], [1, both(ice([{ H2O2: 7 }], 6), ice([{ Pt: 3 }], 2)), 'перекись и платина']]],
};
const RADIUS = 175;
export class Open {
  constructor(g) {
    this.g = g; this.S = new Space((t, d) => this.event(t, d)); this.V = new SpaceView(g.scene, g.R, g.low); if (g.low) this.S.cap = 200; this.tool = 'grab'; this.ammo = null; this.acc = 0; this.spots = []; this.combo = { n: 0, t: 0, E: 0 }; this.me = { id: 'me', me: 1, bag: {}, tool: 'grab', on: false, pos: g.pos, dir: new THREE.Vector3(0, 0, -1), vel: g.vel }; this.stun = 0; this.v = new THREE.Vector3(); this.host = true;
  }
  get store() { return this.g.store; }
  // Инструменты полёта открываются вместе с разрядом
  get on() { const s = this.store.s; return !!(s.sandbox || s.unlock.spark || this.g.reg?.temp || this.job || this.jv); }
  get players() { return [this.me, ...(this.g.net?.actors || [])]; }
  clear() { this.S.clear(); this.V.clear(); this.spots = []; for (const p of this.players) p.tow = null; this.combo.n = 0; }
  region(r) { this.clear(); if (this.job && this.job.rid !== r.id) this.leave(true); this.rid = r.id; this.S.env = SPOTS[r.id]?.[0] ?? r.env ?? 60; if (!this.host || r.temp || !this.on) return; for (let i = 0; i < 6; i++) this.spot(34 + i * 15); }
  spot(dist, from = this.g.pos, dir) { const l = SPOTS[this.rid]?.[1]; if (!l) return; let w = l.reduce((a, x) => a + x[0], 0) * Math.random(), s = l[0]; for (const x of l) if ((w -= x[0]) <= 0) { s = x; break; } for (let k = 0; k < 14; k++) { const d = this.v.set(rnd(), rnd(.45), rnd()).normalize(); if (dir && d.dot(dir) < .1) continue; const p = { x: from.x + d.x * dist, y: from.y + d.y * dist, z: from.z + d.z * dist, n: s[2] }; if (this.spots.some(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 42)) continue; s[1](this.S, p); this.spots.push(p); return p; } }
  // Далёкое убираем, впереди появляется новое
  roam() { const P = this.players.map(p => p.pos), far = o => P.every(p => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) > RADIUS); this.S.puffs = this.S.puffs.filter(p => !far(p)); this.S.chunks = this.S.chunks.filter(k => !far(k)); this.spots = this.spots.filter(p => !far(p)); const S = this.S; if (this.spots.length < 6 && S.puffs.length < S.cap * .72 && S.chunks.length < 75) { const p = pick(this.players), v = p.vel || this.g.vel, sp = v.length?.() || 0; this.spot(sp > 4 ? 105 : 80 + Math.random() * 40, p.pos, sp > 4 ? this.v.clone().copy(v).normalize() : null); } }

  // ------------------------------------------------------------------ управление
  use(t) { if (!this.on) return; if (typeof t === 'number') t = KIT[t]?.[0]; if (!t) return; this.tool = this.me.tool = t; if (t === 'vent' && !this.can(this.ammo)) this.ammo = this.stock()[0]?.[0] || null; if (t === 'vent' && !this.ammo) this.g.ui.toast('Выпускать пока нечего: заберите вещества из камеры или соберите облако захватом.'); this.g.sound.ui(); this.g.ui.kit(); }
  can(id) { const s = this.store.s, A = this.jv?.ammo; if (A?.[id] > 0) return true; if (this.jv?.k === 'poly') return false; return !!id && (s.sandbox || !!(MOL[id] ? s.mols[id] : this.store.count(Z_OF[id]))); }
  // Что лежит в трюме и годится для выпуска
  stock() { const s = this.store.s, A = this.jv?.ammo, F = A ? Object.entries(A).filter(x => x[1] > 0) : []; if (this.jv?.k === 'poly') return F; const L = s.sandbox ? ['H2', 'O2', 'CH4', 'H2O', 'Na', 'F2', 'N2H4', 'N2O4', 'CO2', 'P4', 'Mg', 'Fe2O3', 'Al', 'Cl2', 'C2H2', 'H2O2', 'C', 'S8', 'K', 'Pt', ...this.g.finds.on.map(m => m.id)].map(id => [id, '∞']) : [...Object.entries(s.mols).filter(([id]) => MOL[id] && !MOL[id].a.some((a, i, l) => l.reduce((x, y) => x + y[1], 0))), ...this.store.elements().filter(e => ![1, 7, 8, 9, 17].includes(e.z)).map(e => [EL[e.z].s, e.n])]; return [...F, ...L.sort((a, b) => (boom(b[0])?.g || 0) - (boom(a[0])?.g || 0) || (b[1] === '∞' ? 0 : b[1] - a[1])).filter(x => !(A?.[x[0]] > 0))]; }
  next(d) { const L = this.stock(); if (!L.length) return; const i = L.findIndex(x => x[0] === this.ammo); this.ammo = L[(i + d + L.length) % L.length][0]; if (this.tool !== 'vent') this.tool = this.me.tool = 'vent'; this.g.sound.ui(); this.g.ui.kit(); }
  take(id, n) { const st = this.store, J = this.job; if (J?.ammo?.[id] > 0) { const k = Math.min(n, J.ammo[id]); J.ammo[id] -= k; J.used = (J.used || 0) + k; return k; } if (J?.kind === 'poly') return 0; if (st.s.sandbox) return n; let k = 0; for (; k < n; k++) { if (MOL[id]) { if (!st.takeMol(id)) break; } else { const i = st.isotopes(Z_OF[id])[0]; if (!i || !st.takeAtom(Z_OF[id], i.a)) break; } } if (k) this.g.ui.dirty = true; return k; }
  give(id, n, p = this.me) { const g = this.g; if (n < 1) return; if (!p.me) { p.got?.(id, n); } if (this.job) { this.job.ammo[id] = (this.job.ammo[id] || 0) + n; if (p.me) { g.ui.pickup({ f: formula(id), name: nameOf(id), mol: !!MOL[id], z: Z_OF[id] }); if (!this.can(this.ammo)) this.ammo = id; g.ui.kit(); } return; } if (MOL[id]) { this.store.addMol(id, n); g.note('gm:' + id, n); if (!this.store.s.seenMol[id] && !MOL[id].own) { this.store.s.seenMol[id] = 1; if (p.me) g.ui.discover('mol', id); } } else { const z = Z_OF[id]; this.store.addAtom(z, undefined, n); g.note('got:' + z, n); g.seeElement(z); } if (p.me) for (let i = 0; i < Math.min(n, 3); i++) g.ui.pickup({ f: formula(id), name: nameOf(id), mol: !!MOL[id], z: Z_OF[id] }); g.ui.dirty = true; }
  // Убрать глыбу на буксире в трюм
  stow(p = this.me) { const k = p.tow; if (!k || k.kind || k.dead) return false; if (!this.host) { this.g.net.ask('stow'); return true; } for (const id in k.c) this.give(id, Math.max(1, Math.round(k.c[id])), p); k.dead = 1; p.tow = null; this.g.sound.bond(180); return true; }

  // ------------------------------------------------------------------ площадки: полигон и смена
  // Поставить зонд носом к площадке: всё построено вокруг нуля, вперёд — это −z
  park(z = 0, x = 0) { const g = this.g; g.pos.set(x, 0, z); g.vel.set(0, 0, 0); g.yaw = 0; g.pitch = 0; g.roll = 0; g.from = null; g.forward(g.dir); this.stun = 0; }
  enter(id) { const g = this.g; g.pos.set(0, 0, 0); if (g.reg?.id !== id || g.mode !== 'fly') g.travel(id); g.yaw = g.pitch = 0; }
  poly(i) {
    const g = this.g, J = this.job?.kind === 'poly' ? this.job : new Poly(g, this.S); J.rid = 'poly'; J.own = () => g.finds.on.filter(m => (boom(m.id)?.g || 0) > 1).map(m => m.id).slice(0, 6); J.done = () => this.polyDone(J); this.job = J; this.shown = 0; this.enter('poly'); this.S.clear(); this.V.clear(); this.combo.n = this.combo.t = 0; J.start(i); this.park(); this.tool = this.me.tool = J.kit[0]; this.ammo = Object.keys(J.ammo)[0] || null; this.jv = J.view(); g.ui.close(true); g.ui.refresh(true); g.ui.eChain.hidden = g.ui.eFound.hidden = true; g.net?.job?.('start'); if (!g.pf.p.play.polySeen) { g.pf.p.play.polySeen = 1; g.talk.line(matchMedia('(pointer: coarse)').matches ? 'Если всё взорвалось не так, как хотелось, нажмите «Заново» вверху.' : 'Если всё взорвалось не так, как хотелось, начните заново: клавиша Backspace.'); }
  }
  polyDone(J) { const g = this.g, S = this.store.s, i = J.i; if (!J.fin) { g.sound.deny(); return; } g.sound.win(); const was = S.poly[i] || 0; if (J.st > was) { S.poly[i] = J.st; g.pay((J.st - was) * (6 + i * 2)); this.store.dirty = true; } g.note('poly'); if (!was) g.note('polynew'); }
  shift() {
    const g = this.g, J = new Shift(g, this.S); J.rid = 'dock'; J.began = () => { this.V.clear(); this.combo.n = this.combo.t = 0; this.park(34, rnd(6)); this.shown = 0; g.ui.eChain.hidden = g.ui.eFound.hidden = true; g.sound.quest(); g.net?.job?.('start'); }; J.done = () => this.shiftDone(J); J.said = (t, at, big) => { this.say(t, at, big); g.net?.job?.('say', { t, big: +!!big }); }; J.news = (t, k) => { this.news(t, k); g.net?.job?.('news', { t, k }); }; this.job = J; this.enter('dock'); this.S.clear(); this.tool = this.me.tool = 'grab'; J.begin(this.crew); this.jv = J.view(); g.ui.close(true); g.ui.refresh(true); g.note('shift0');
  }
  get crew() { return 1 + (this.g.net?.actors?.length || 0); }
  shiftNext(up) { const J = this.job; if (J?.kind !== 'shift' || !J.over || J.res.last) return; J.next(up, this.crew); this.jv = J.view(); this.g.ui.close(true); this.g.ui.refresh(true); }
  shiftDone(J) { const g = this.g, S = this.store.s, R = J.res; g.sound[R.ok ? 'win' : 'deny'](); if (R.ok) { g.note('shift'); g.pay(Math.round(R.pay / 2)); } if (R.last) { S.shift ||= { best: 0, n: 0, win: 0 }; S.shift.n++; R.rec = R.total > S.shift.best; S.shift.best = Math.max(S.shift.best, R.total); if (R.win) { S.shift.win++; g.note('shiftwin'); g.pay(60); } this.store.dirty = true; } }
  say(t, at, big) { const g = this.g; g.ui.toast(t, big ? 'good' : ''); if (big) g.sound.quest(); else g.sound.tone(520, .12, .06, 'triangle', 700); }
  news(t, k) { const g = this.g; g.sound.call?.(); g.ui.bubble({ meteor: 'sem', flare: 'val', leak: 'isk', calm: 'isk', duck: 'utk' }[k] || 'sem', t, { ms: 6500 }); }
  retry() { if (this.job?.kind === 'poly') this.poly(this.job.i); }
  // Уйти с площадки. now — место уже сменилось, лететь никуда не надо
  leave(now) { const g = this.g, J = this.job; this.job = null; this.jv = null; this.S.clear(); this.V.clear(); this.stun = 0; g.net?.job?.('end'); if (J && !now) { g.travel(this.store.s.region); g.ui.refresh(true); } g.ui.jobKey = ''; }
  jobTick(dt) { const g = this.g, J = this.job; if (J) { if ((this.jt = (this.jt || 0) - dt) < 0) { this.jt = .15; this.jv = J.view(); g.ui.job(); } } const v = this.jv; if (!v) return; if (v.over) { this.shT = (this.shT || 0) + dt; if (!this.shown && this.shT > 1.5 && !g.ui.overlay) { this.shown = 1; g.ui.open('job'); } } else { this.shT = 0; if (v.hurt && Math.random() < .2) g.shake = Math.max(g.shake || 0, .25); } }
  rings(dt) {
    const Z = this.jv?.zones || [], L = this.rg ||= []; while (L.length < Z.length) { const o = P.gimbal(this.g.R, 1, 26, L.length ? '#5fe0a4' : '#ffc64b'); this.g.scene.add(o); L.push(o); } L.forEach((o, i) => { const z = Z[i]; o.visible = !!z && this.g.mode === 'fly' || !!z && this.g.mode === 'lab'; if (!z) return; o.position.set(z.x, z.y, z.z); o.scale.setScalar(z.r * 1.04); o.rotation.z += dt * .12; const R = this.g.R, t = this.g.time, h = this.jv.hurt; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832 + t * .25, q = .5 + .5 * Math.sin(k * 1.7 + t * 3), c = h ? [1.6, .3, .2] : z.c; R.point(z.x + Math.cos(a) * z.r * .93, z.y + Math.sin(a) * z.r * .93, z.z + Math.sin(k * 2.4 + t * 1.7) * .5, .16 + .1 * q, c[0] * (.6 + q), c[1] * (.6 + q), c[2] * (.6 + q)); } });
  }
  marks() { const v = this.jv, p = this.g.pos; if (!v || v.over) return []; if (v.k === 'poly') return (v.zones || []).map(z => ({ x: z.x, y: z.y, w: z.z, r: z.r * .7, d: Math.hypot(z.x - p.x, z.y - p.y, z.z - p.z), f: 'Кольцо', home: 1 })); return marksOf(v, this.S, p).map(m => ({ x: m.x, y: m.y, w: m.z, r: m.r, d: Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z), f: m.f, home: m.home })).filter(m => !m.home || m.d > 24); }

  // Один шаг инструмента. Работает и для своих рук, и для напарников
  act(p, dt) {
    const S = this.S, o = p.pos, d = p.dir, g = this.g, by = p.id, lv = (p.me ? g.shop.lv('beam') : p.lv || 1) + (this.job?.up?.tow || 0) * 1.5; p.cd = (p.cd || 0) - dt; p.hit = null; if (!p.on || p.ko > 0 || this.job && (this.job.over || !this.job.allows(p.tool))) { if (p.me && p.on && !p.was && this.job && !this.job.over && !(p.ko > 0)) { g.sound.deny(); g.ui.toast(p.tool === 'spark' && this.job.L?.sparks ? 'Искры кончились.' : 'Этот инструмент здесь не выдали.', 'bad'); p.was = true; } if (p.tow) { p.tow.tow = 0; p.tow = null; } p.was = p.on && p.was; return; } const from = { x: o.x, y: o.y - .7, z: o.z };
    if (p.tool === 'grab') {
      if (!p.tow || p.tow.dead) { const h = S.ray(o, d, 64, 1.1); p.tow = h.k && !h.k.fix ? h.k : null; } const k = p.tow; if (k) { k.tow = 1; k.by = by; const L = 8 + k.r * 1.6, tx = o.x + d.x * L, ty = o.y + d.y * L, tz = o.z + d.z * L, dx = tx - k.x, dy = ty - k.y, dz = tz - k.z, l = Math.hypot(dx, dy, dz), f = Math.min(1, 14 * (1 + lv * .5) / k.m) * dt, a = Math.min(l * 9, 90) / (l || 1), vx = p.vel?.x || 0, vy = p.vel?.y || 0, vz = p.vel?.z || 0; k.vx += (dx * a - (k.vx - vx) * 5) * f; k.vy += (dy * a - (k.vy - vy) * 5) * f; k.vz += (dz * a - (k.vz - vz) * 5) * f; p.hit = k; if (l > 80) p.tow = null; } else
        for (const q of S.puffs) { const x = q.x - o.x, y = q.y - o.y, z = q.z - o.z, l = Math.hypot(x, y, z) || 1; if (l > 46) continue; const c = (x * d.x + y * d.y + z * d.z) / l; if (l > q.r + 3 && c < .975) continue; q.nat = 0; q.by = by; const a = 52 * dt / l; q.vx -= x * a; q.vy -= y * a; q.vz -= z * a; if (l < q.r * .7 + 3.2 && q.T < 1300) { p.bag ||= {}; for (const id in q.c) { const u = Math.min(q.c[id], dt * 5); q.c[id] -= u; const b = p.bag[id] = (p.bag[id] || 0) + u, n = Math.floor(b); if (n) { p.bag[id] -= n; this.give(id, n, p); } } } if (l < 14) p.hit ||= q; }
    } else if (p.tool === 'heat') { const h = S.heat(from, d, 72, dt, 1 + lv * .3, by); p.hit = this.at(o, d, h.t); } else if (p.tool === 'cool') { const h = S.chill(from, d, 60, dt, 1 + lv * .3); p.hit = this.at(o, d, Math.min(h.t, 42)); } else if (p.tool === 'spark') { if (!p.was && p.cd <= 0) { p.cd = .32; S.spark(from, d, 62, by); } } else if (p.tool === 'vent') {
      const id = p.ammo; if (id && p.cd <= 0) { const G = isGas(id) || (props(id).tb || 0) < 330 && !boom(id)?.g, n = G ? 1 : 3, k = p.me || !p.take ? this.take(id, n) : p.take(id, n); if (!k) { p.cd = .5; if (p.me) { this.g.sound.deny(); this.g.ui.toast(`${nameOf(id)}: запас кончился.`, 'bad'); this.ammo = null; this.g.ui.kit(); } } else if (G) { p.cd = .15; const v = 13; S.puff(from.x + d.x * 4, from.y + d.y * 4, from.z + d.z * 4, { [id]: 1.6 }, Math.max(220, S.env), { vx: d.x * v + (p.vel?.x || 0) + rnd(1.5), vy: d.y * v + (p.vel?.y || 0) + rnd(1.5), vz: d.z * v + (p.vel?.z || 0) + rnd(1.5), by }); } else { p.cd = .55; const c = S.chunk(from.x + d.x * 5, from.y + d.y * 5, from.z + d.z * 5, { [id]: k * 1.7 }, Math.min(260, props(id).tm ? props(id).tm * .8 : 200), { vx: d.x * 16 + (p.vel?.x || 0), vy: d.y * 16 + (p.vel?.y || 0), vz: d.z * 16 + (p.vel?.z || 0), by }); c.born = S.t; } if (p.me) this.g.ui.kit(); }
    } p.was = true;
  }
  at(o, d, t) { return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }; }

  // ------------------------------------------------------------------ события
  event(t, d) {
    const g = this.g; if (g.mode === 'menu') return; this.g.net?.fx(t, d); this.show(t, d); const s = this.store.s;
    if (t === 'blast') { const C = this.combo; C.n = C.t > 0 ? C.n + 1 : 1; C.E = C.t > 0 ? C.E + d.E : d.E; C.t = 1.5; C.by = d.by; if (this.job) this.job.on('blast', d); else if (d.by) g.note('boom'); if (d.by && d.by !== 'isk') { if (this.job) g.note('boom'); s.flags.maxE = Math.max(s.flags.maxE || 0, Math.round(C.E)); s.flags.chain = Math.max(s.flags.chain || 0, C.n); } if (Math.random() < .12) g.talk.say('boom'); }
    if (t === 'rx') { const n = d.r.n, first = !s.seenRx[n]; if (d.by || first) { s.seenRx[n] = (s.seenRx[n] || 0) + 1; g.store.dirty = true; g.note('rx:' + n); g.note('rx'); g.note('ox'); if (!this.S.seen?.has(n)) { (this.S.seen ||= new Set()).add(n); g.note('oxnew'); } if (first) g.ui.reaction(d.r, true); } this.job?.on?.('rx', d); }
    if (t === 'wreck' || t === 'spark') this.job?.on?.(t, d);
  }
  // Зрелищная часть: у напарника по сети она повторяется один в один
  show(t, d) {
    const g = this.g, p = g.pos, l = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z), near = 1 / (1 + l / 34); if (t === 'blast') {
      this.V.boom(d); const I = d.s * Math.max(0, 1 - l / d.R) ** 1.3; g.sound.boom?.(d.s * near, l / 340); this.V.flash = Math.min(1.4, this.V.flash + d.s * near * .55); const calm = g.pf.p.gfx.calm; if (I > .03 && g.mode === 'fly') { const k = I * 44 / (l || 1); g.vel.x += (p.x - d.x) * k; g.vel.y += (p.y - d.y) * k; g.vel.z += (p.z - d.z) * k; if (!calm) g.shake = Math.max(g.shake || 0, Math.min(1.3, I * 1.3)); if (I > (this.jv?.up?.shield ? 1.15 : .72) && !(this.stun > 0)) this.knock(d); } else if (!calm) g.shake = Math.max(g.shake || 0, d.s * near * .35);
      for (const it of g.field.items) { const x = it.x - d.x, y = it.y - d.y, z = it.w - d.z, q = Math.hypot(x, y, z) || 1; if (q < d.R) { const k = 26 * d.s * (1 - q / d.R) / q; it.vx += x * k; it.vy += y * k; it.vw += z * k; } }
    } else if (t === 'spark') { this.V.zap(d); if (l < 80) g.sound.zap(); } else if (t === 'bump') { if (d.k > .5 && l < 60) g.sound.noise(.12, Math.min(.3, d.k * .2) * near, 300); } else if (t === 'wreck') { this.V.boom({ ...d, E: 40, s: .35, R: 6 }); g.sound.noise(.4, .3 * near, 500); if (d.kind === 'duck') g.sound.quack(.7); }
  }
  // Зонд отбросило: пару секунд крутит, потом БАК приводит всё в порядок
  knock(d) { const g = this.g; this.stun = this.jv?.up?.shield ? 1.2 : 2.3; g.spin = rnd() > 0 ? 1 : -1; g.auto = 0; g.note('ko'); this.job?.on?.('ko', { by: 'me' }); g.net?.say?.('ko', { by: d?.by }); g.talk.say('ko', true); if (this.me.tow) this.me.tow = null; }

  // ------------------------------------------------------------------ кадр
  tick(dt) {
    const g = this.g, S = this.S, M = this.me; M.ammo = this.ammo; M.dir.copy(g.mode === 'fly' ? g.aimDir || g.forward(this.v) : g.forward(this.v)); M.on = g.mode === 'fly' && !g.ui.overlay && g.ptr.down && this.on && !(this.stun > 0) && !g.photo && !g.guest; M.ko = this.stun; if (this.stun > 0) this.stun -= dt;
    if (this.combo.t > 0 && (this.combo.t -= dt) <= 0) { const C = this.combo; if (C.n > 2) { g.ui.chain(C.n, C.E); if (C.by) g.pay(Math.min(12, C.n)); } }
    this.jobTick(dt); if (!this.host) { g.net.mirror(dt); return; } if (!S.puffs.length && !S.chunks.length && !M.on && !S.waves.length && !this.spots.length) { this.acc = 0; if (!this.job) return; }
    this.acc = Math.min(this.acc + dt, .12); while (this.acc >= 1 / 30) { this.acc -= 1 / 30; for (const k of S.chunks) k.tow = 0; for (const p of this.players) this.act(p, 1 / 30); S.step(1 / 30); this.job?.step?.(1 / 30); this.bumpShips(); }
    if (SPOTS[this.rid] && !this.job && (this.rt = (this.rt || 0) - dt) < 0) { this.rt = 1.2; if (this.on) this.roam(); }
  }
  // Зонд не проходит сквозь глыбы
  bumpShips() { for (const p of this.players) for (const k of this.S.chunks) { if (k === p.tow || k.dead) continue; const dx = k.x - p.pos.x, dy = k.y - p.pos.y, dz = k.z - p.pos.z, l = Math.hypot(dx, dy, dz) || 1, R = k.r + 1.7; if (l > R) continue; const v = p.vel ? Math.max(0, (p.vel.x * dx + p.vel.y * dy + p.vel.z * dz) / l) : 0; if (!k.fix) { k.vx += dx / l * v * .8; k.vy += dy / l * v * .8; k.vz += dz / l * v * .8; } if (p.me) { const q = (R - l) / l; p.pos.x -= dx * q; p.pos.y -= dy * q; p.pos.z -= dz * q; if (v > 0) { p.vel.x -= dx / l * v * 1.3; p.vel.y -= dy / l * v * 1.3; p.vel.z -= dz / l * v * 1.3; } if (v > 12) { this.g.sound.noise(.16, .22, 260); if (!this.g.pf.p.gfx.calm) this.g.shake = Math.max(this.g.shake || 0, .2); } } } }
  // Что под прицелом: глыба или облако
  aim(o, d) {
    const S = this.S, h = S.ray(o, d, 90, .9); let b = null; if (h.k) { const k = h.k; const L = Object.entries(k.c).sort((a, q) => q[1] - a[1]).slice(0, 2).map(x => x[0]), lo = t => /[А-ЯЁA-Z(]/.test(t[1] || '') ? t : t.toLowerCase(); b = { k, d: h.t, r: k.r, f: k.kind ? '' : L.map(formula).join(' + '), name: k.kind ? { crate: k.tag === 'keep' ? 'Ящик, беречь' : 'Ящик под снос', duck: 'Уточка. Беречь', wall: 'Щит', beacon: 'Маяк' }[k.kind] || '' : `${L.map((x, i) => i ? lo(nameOf(x)) : nameOf(x)).join(' и ')}, ${S.liquid(k) ? 'жидкость, ' : ''}${Math.round(k.T)} К${S.grade(k) ? ', взрывчато' : ''}` }; }
    let bs = .75; for (const p of S.puffs) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > 90 || b && t > b.d + 2) continue; const e = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)) / p.r + t * .002; if (e < bs) { bs = e; const c = Object.entries(p.c).sort((a, q) => q[1] - a[1]).slice(0, 3); if (!b?.k) b = { p, d: t, r: p.r, f: c.map(([id]) => formula(id)).join(' + '), name: `${c.map(([id], i) => i ? nameOf(id).toLowerCase() : nameOf(id)).join(', ')}, ${Math.round(p.T)} К` }; } } return b;
  }
  draw(dt, cam, mask) {
    this.rings(dt);
    const f = mask ? (x, y, z, r) => { const a = x - cam.position.x, b = y - cam.position.y, c = z - cam.position.z, l = Math.hypot(a, b, c); return l < mask.d + r || (a * mask.x + b * mask.y + c * mask.z) / l > mask.cos; } : null; this.V.draw(dt, this.S, cam, f); const g = this.g, q = new THREE.Vector3();
    for (const p of this.players) { if (!p.on || !['grab', 'heat', 'cool'].includes(p.tool)) continue; const t = p.hit || (p.tool === 'grab' ? null : this.at(p.pos, p.dir, 40)); if (!t) continue; if (p.me) q.set(1.1, -1.05, -2.2).applyQuaternion(cam.quaternion).add(cam.position); else q.copy(p.pos); this.V.beam(q, t, p.tool); if (p.me && p.tool === 'heat' && Math.random() < .35) this.V.spray(t, { x: rnd(.4), y: rnd(.4), z: rnd(.4) }, [2, .9, .2], 1); if (p.me && (this.hum = (this.hum || 0) - dt) < 0) { this.hum = .22; g.sound.tone({ heat: 92, cool: 520, grab: 150 }[p.tool], .3, .035, p.tool === 'heat' ? 'sawtooth' : 'sine'); } }
  }
}
export { weight, clamp, SPOTS, LEVELS, SHIFTS };
