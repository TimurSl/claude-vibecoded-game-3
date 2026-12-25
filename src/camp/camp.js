// Кампания «Древо жизни»: акты, квесты, прокачка, наследие, сохранение. Сами эпохи лежат в act1.js … act6.js.
import { CampUI } from './campUI.js';
import { Act1 } from './act1.js';
import { Act2 } from './act2.js';
import { Act3 } from './act3.js';
import { Act4 } from './act4.js';
import { Act5 } from './act5.js';
import { Act6 } from './act6.js';
import { Act7 } from './act7.js';
import { Z_OF } from '../core/data.js';
import { ACT_INFO, LEGACY } from './base.js';
export const ACTS = [Act1, Act2, Act3, Act4, Act5, Act6, Act7];
const fresh = () => ({ act: 0, q: 0, dna: 0, up: {}, leg: [], side: {}, n: {}, flags: {}, data: null, top: 0, deaths: 0, time: 0, ng: 0, ends: {}, seen: {} });

export class Camp {
  constructor(bio) { this.b = bio; this.on = false; this.ui = new CampUI(this); this.base = {}; this.si = 0; this.hold = 0; this.timer = null; this.boss = null; }
  get g() { return this.b.g; }
  get s() { const p = this.g.pf.p; if (!p.camp || p.camp.act == null) p.camp = fresh(); return p.camp; }
  get coin() { return this.act?.coin || 'ДНК'; }
  get started() { const c = this.g.pf.p.camp; return !!c && (c.act > 0 || c.q > 0 || c.top > 0); }
  save() { this.s.data = this.act?.save?.() || null; this.g.pf.save(); }
  reset(ng) { const o = this.s, f = fresh(); f.top = o.top; f.ends = o.ends || {}; if (ng) { f.ng = (o.ng || 0) + 1; f.leg = o.leg.slice(0, 6); } this.g.pf.p.camp = f; this.g.pf.save(); }
  // Начать акт заново или продолжить с последнего квеста
  start(i = this.s.act, clean) {
    const s = this.s; if (i !== s.act || clean) { s.act = i; s.dq = 0; s.q = 0; s.n = {}; s.up[i] = {}; s.data = null; s.dna = i === 0 ? 0 : Math.min(60, Math.max(s.dna, 20)); } s.top = Math.max(s.top, i); this.on = true; this.timer = null; this.boss = null; this.ui.show(true); this.act?.end?.(); this.act = new ACTS[i](this); this.act.begin(s.data); this.b.sel = null; this.ui.build(); this.base = { ...s.n }; this.si = -1; this.hold = .6; this.quit = false;
    if (s.q === 0) this.ui.title(`Акт ${i + 1}. ${ACT_INFO[i][0]}`, ACT_INFO[i][1]);
  }
  stop() { this.act?.end?.(); this.act = null; this.on = false; this.ui.show(false); }

  // ---- счётчики и помощники для актов
  ev(k, n = 1) { const o = this.s.n; o[k] = (o[k] || 0) + n; }
  n(k) { return this.s.n[k] || 0; }
  d(k) { return this.n(k) - (this.base[k] || 0); }
  L(id) { return this.s.up[this.s.act]?.[id] || 0; }
  leg(id) { return this.s.leg.includes(id); }
  flag(k, v) { if (v !== undefined) this.s.flags[k] = v; return this.s.flags[k]; }
  dna(n, at) { if (this.leg('greedy')) n *= 1.25; if (this.leg('lucky') && Math.random() < .12) n *= 2; n = Math.round(n); this.s.dna += n; this.ev('dna', n); if (at) this.float(`+${n} ${this.coin}`, at, 'dna'); this.ui.dirty = true; }
  cost(n) { return Math.round(n * (this.leg('thrifty') ? .85 : 1)); }
  float(t, at, k = '') { this.ui.float(t, at, k); }
  hurt(n, why) { const a = this.act; if (!a || a.dead || this.ui.modal) return; if (a.shield > 0) return; a.hp -= n / (this.leg('tough') ? 1.25 : 1) * (1 - .13 * Math.min(4, this.s.dq || 0)); /* после гибели на том же задании чуть легче */ a.hit = .4; if (n > 2) { this.g.shake = Math.min(.5, n * .02); } if (a.hp <= 0) this.fail(why); }
  heal(n) { const a = this.act; a.hp = Math.min(a.maxHp, a.hp + n); }
  fail(why) { const a = this.act; if (a.dead) return; a.dead = true; this.s.deaths++; this.s.dq = (this.s.dq || 0) + 1; const lost = Math.round(this.s.dna * .1); this.s.dna -= lost; this.g.sound.nova(.35); this.boss = null; this.timer = null; this.ui.dialog([`${why}`, a.failNote || 'Эволюция не жалеет никого, но у вашей линии есть родственники. Продолжим с начала этого задания.'], [{ t: lost ? `Продолжить (потеряно ${lost} ${this.coin})` : 'Продолжить', f: () => { a.dead = false; a.hp = a.maxHp; a.en = 100; a.respawn?.(); this.quest(this.s.q, true); } }], 'fail'); }
  say(l, f) { this.ui.dialog(Array.isArray(l) ? l : [l], null, '', f); }
  ask(l, ch) { this.ui.dialog(Array.isArray(l) ? l : [l], ch); }
  banner(t, s, d = 4) { this.ui.banner(t, s, d); }
  sfx(k) { const s = this.g.sound; ({ get: () => s.tone(620 + Math.random() * 120, .09, .05, 'triangle'), good: () => { s.tone(520, .18, .1, 'triangle'); setTimeout(() => s.tone(780, .25, .1, 'triangle'), 90); }, bad: () => s.tone(170, .3, .13, 'sawtooth', 90), hit: () => { s.noise(.12, .2, 700); s.tone(140, .15, .12, 'triangle', 70); }, bite: () => s.noise(.09, .22, 1500), dash: () => s.noise(.25, .12, 2400), step: () => { s.tone(660, .12, .08, 'triangle'); setTimeout(() => s.tone(880, .2, .08, 'triangle'), 80); }, up: () => [440, 554, 660, 880].forEach((f, i) => setTimeout(() => s.tone(f, .35, .09, 'triangle'), i * 70)), warn: () => { s.tone(330, .25, .12, 'square'); setTimeout(() => s.tone(330, .25, .12, 'square'), 300); } })[k]?.(); }

  // ---- квесты
  get q() { return this.act?.Q[this.s.q]; }
  quest(i, again) {
    const s = this.s, a = this.act; s.q = i; this.base = { ...s.n }; this.si = -1; this.timer = null; const q = a.Q[i]; if (!q) { this.finale(); return; } q.on?.(again); const go = () => { this.si = 0; this.base = { ...s.n }; q.steps[0]?.on?.(); this.ui.dirty = true; this.sfx('step'); }; if (q.say && !again) this.say(q.say, go); else go();
  }
  next() { const q = this.q; q.steps[this.si]?.end?.(); this.si++; this.base = { ...this.s.n }; if (this.si >= q.steps.length) this.complete(q); else { q.steps[this.si].on?.(); this.sfx('step'); this.ui.dirty = true; } }
  complete(q) {
    const s = this.s; this.si = -1; s.dq = 0; q.end?.(); const w = q.dna ?? 20; this.dna(w); const at = Object.entries(q.atoms || {}); for (const [e, n] of at) { this.g.store.addAtom(Z_OF[e], undefined, n); this.g.seeElement(Z_OF[e], true); } s.q++; this.timer = null; this.heal(30); this.g.sound.win(); this.ui.done(q, w, at); this.save(); this.hold = 1.6;
  }
  finale() { const s = this.s, a = this.act; if (this.quit) return; this.quit = true; for (const g of a.goals || []) this.b.goal(g); this.b.unlock(Math.min(5, s.act + 1)); s.top = Math.max(s.top, Math.min(ACTS.length - 1, s.act + 1)); this.g.pf.save(); if (a.outro) a.outro(() => this.heir()); else this.heir(); }
  // Конец акта: выбор наследия и переход
  heir() {
    const s = this.s, pool = Object.keys(LEGACY).filter(k => !s.leg.includes(k)).sort(() => Math.random() - .5).slice(0, 3); this.ui.summary(pool, k => { if (k) s.leg.push(k); const n = s.act + 1; if (n < ACTS.length && !this.act.ENDS) this.start(n, true); else this.ui.ending(); });
  }
  sideCheck() { const s = this.s, a = this.act; for (const q of a.S || []) { const k = s.act + q.id; if (s.side[k]) continue; const [x, y] = q.f(); if (x >= y) { s.side[k] = 1; this.dna(q.dna || 25); this.ui.side(q); this.sfx('up'); this.g.pf.save(); } } }

  // ---- кадр
  frame(dt) {
    const a = this.act; if (!a) return; this.ui.frame(dt); a.shotStep?.(dt); if (this.ui.modal || a.dead) { a.idle?.(dt); return; } const s = this.s; s.time += dt; if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) this.quest(s.q); }
    a.t += dt; a.hit = Math.max(0, (a.hit || 0) - dt); a.shield = Math.max(0, (a.shield || 0) - dt); for (const k in a.cd) a.cd[k] = Math.max(0, a.cd[k] - dt); if (this.leg('repair')) a.hp = Math.min(a.maxHp, a.hp + dt * .8); a.step(dt);
    const q = this.q, st = q?.steps[this.si]; if (st) { st.run?.(dt); if (this.act !== a || a.dead) return; const [x, y] = st.f(); if (x >= y) this.next(); }
    if (this.timer) { this.timer.t -= dt; if (this.timer.t <= 0) { const t = this.timer; this.timer = null; t.f(); } } if ((this.st = (this.st || 0) - dt) < 0) { this.st = .8; this.sideCheck(); }
  }
  // Способности: клавиши 1–5, пробел — первая
  use(i) { const a = this.act, b = a?.abil()[i]; if (!b || this.ui.modal || a.dead) return; if (b.lock) { this.banner(b.lock, '', 2); this.sfx('bad'); return; } if ((a.cd[b.k] || 0) > 0) return; if (b.en && a.en < b.en) { this.banner('Не хватает энергии', '', 1.5); this.sfx('bad'); return; } if (b.f() === false) return; a.en -= b.en || 0; a.cd[b.k] = b.cd || 0; this.ev('use_' + b.k); }
  hot(c) {
    const u = this.ui; if (!this.on) return false; if (u.modal) return u.key(c); if (c === 'KeyU' || c === 'Tab') { u.tree(); return true; } if (c === 'KeyJ') { u.journal(); return true; } if (c === 'Space') { this.use(0); return true; } if (/^Digit[1-9]$/.test(c)) { this.use(+c[5] - 1); return true; } if (c === 'KeyE') { this.act.act?.(); return true; } if (this.act.hot?.(c)) return true; if (c === 'KeyF' || c === 'KeyP' || c === 'Delete') return true; return false;
  }
  buy(id) { const a = this.act, s = this.s, u = a.T.find(x => x.id === id), l = this.L(id); if (!u || l >= u.cost.length) return false; if (u.need?.some(n => !this.L(n))) return false; const c = this.cost(u.cost[l]), go = () => { s.dna -= c; (s.up[s.act] ||= {})[id] = l + 1; this.ev('buy'); this.ev('buy_' + id); this.sfx('up'); u.f?.(l + 1); this.ui.tree(true); this.g.pf.save(); }; if (s.dna < c) { this.sfx('bad'); return false; } if (u.gate) { u.gate(l + 1, go); return true; } go(); return true; }
}
