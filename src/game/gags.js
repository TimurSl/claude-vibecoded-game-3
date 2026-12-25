// Приколы: гости в космосе, красная кнопка, гудок, секретные коды и температуры со смыслом.
import * as THREE from 'three';
import { MOL, EL, Z_OF } from '../core/data.js';

const BTN = ['Написано же: не нажимать.', 'Вы нажали. Я всё видел.', 'Это не та кнопка. Та тоже не та.', 'Каждое нажатие расстраивает одного котёнка. Он уже строгий.', 'Кря.', 'Кнопка подключена к лампочке. Лампочка подключена к моим нервам.', 'Ещё одно нажатие, и я позову Семёныча.', 'Семёныч не пришёл. Сказал, пусть нажимает.', 'Хорошо. Хорошо! Вот вам гравитация.', 'Знаете, что под кнопкой? Ещё одна кнопка.', 'Мы с кнопкой посоветовались. Она вас простила.', 'Осадки: местами утки.'];
const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
export class Gags {
  constructor(g) { this.g = g; this.t = 40; this.k = 0; this.rain = []; this.flip = 0; this.hold = {}; }
  get S() { return this.g.store.s; }
  // ------------------------------------------------------------------ гости
  region(id) { const g = this.g, D = g.decor, c = g.pos, f = g.dir.clone(); if (!this.S || g.mode === 'menu') return; if (g.reg.job) { D.spawn('ad', c, f, { d: 62, ahead: -.6 }); return; } this.S.ducks ||= {}; if (!this.S.ducks[id] && this.S.mission > 1) D.spawn('duck', c, f, { d: 58, ahead: -.2 }); if (id === 'disk' && !this.S.cnt.teapot) D.spawn('teapot', c, f, { d: 52, ahead: .1 }); for (let i = 0; i < 2; i++) D.spawn('ad', c, f, { d: 44 + i * 16, ahead: i ? -.2 : .9 }); }
  fly(dt) {                                // кто-нибудь заглядывает раз в пару минут
    if (this.g.reg.job || (this.t -= dt) > 0) return; const g = this.g, D = g.decor, S = this.S; this.t = 70 + Math.random() * 70; if (S.mission < 2) return; const r = Math.random();
    if (!D.has('cat') && (r < .45 || !S.cnt.cat)) { D.spawn('cat', g.pos, g.dir, { d: 38, ahead: .9, life: 150 }); g.ui.toast('Мимо проплывает картонная коробка. Кажется, она мурчит.'); } else if (!D.has('whale') && r < .75) this.whale(); else if (!D.has('ad')) D.spawn('ad', g.pos, g.dir, { d: 46, ahead: .8 });
  }
  whale() { const g = this.g; if (g.decor.has('whale')) return; g.decor.spawn('whale', g.pos, g.dir); g.sound.whale(); setTimeout(() => g.mode === 'fly' && g.sound.whale(), 9000); g.talk.say('whale', true); }
  // Игрок навёлся и нажал: зовём предмет к себе, а вблизи знакомимся
  meet(it) {
    const g = this.g, S = this.S, D = g.decor, p = it.g.position; if (it.done && it.kind !== 'cat') return;
    if (it.kind === 'duck') { it.done = 1; it.bye = 1; S.ducks[D.where] = 1; g.note('duck'); g.sound.quack(); g.shop.grant('toy_duck'); g.pay(10, 'за уточку'); g.ui.toast('Кря! Уточка найдена.', 'good'); }
    if (it.kind === 'teapot') { it.done = 1; it.bye = 1; g.note('teapot'); g.sound.tone(1200, .8, .08, 'sine', 1650); g.shop.grant('toy_teapot'); g.pay(25, 'за чайник'); g.talk.line('Чайник Рассела! Философы всего мира просят вернуть, где взяли.', { force: 1, mood: 'wow' }); }
    if (it.kind === 'cat') { if (it.done) { g.sound.meow(); g.note('pet'); if (!(this.S.cnt.pet % 5)) g.talk.line('Он мурчит на частоте 26 герц. Я тоже попробую.', { mood: 'joy' }); return; } it.done = 1; it.life = it.t + 40; const alive = S.cnt.cat ? Math.random() < .7 : true; g.note('cat'); it.g.want = 1; if (alive) { g.sound.meow(); it.name = 'Кот. Гладить можно'; g.pay(12, 'коту понравилось'); } else { it.name = 'Кот не в духе'; g.sound.meow(.7); g.talk.line('Волновая функция схлопнулась в плохое настроение. Приходите через час.', { mood: 'sad' }); } }
    if (it.kind === 'ad') { it.done = 1; g.note('ad'); g.sound.ui(); g.pay(3, 'за просмотр рекламы'); if (this.S.cnt.ad === 1) g.talk.line('Вы досмотрели рекламу до конца. Вам начислено три кванта и моё сочувствие.', { force: 1 }); }
    if (it.kind === 'whale') { it.done = 1; g.note('whale'); g.sound.whale(); g.shop.grant('toy_whale'); g.pay(40, 'кит помахал хвостом'); }
    g.store.dirty = true; void p;
  }
  // ------------------------------------------------------------------ красная кнопка
  press() {
    const g = this.g, S = this.S, n = g.note('btn'), i = n - 1; g.sound.tone(180, .16, .14, 'square', 120); g.talk.line(BTN[i % BTN.length], { force: 1, mood: i % 3 ? 'ok' : 'sad' });
    if (n % 12 === 5) g.sound.quack(); if (n % 12 === 3) g.view.zap(); if (n % 12 === 7 && !g.pf.p.gfx.calm) g.shake = .6; if (n % 12 === 9) this.flip = 6; if (n % 12 === 0) this.ducks(); S.flags.btn = Math.max(S.flags.btn || 0, n);
  }
  ducks() { const g = this.g, D = g.decor; this.S.flags.rain = 1; for (let i = 0; i < 16; i++) { const d = D.make.duck(); d.position.set((Math.random() - .5) * 20, 14 + Math.random() * 16, (Math.random() - .5) * 20).add(g.view.o); d.scale.setScalar(1.1 + Math.random()); d.rotation.set(Math.random() * 6, Math.random() * 6, 0); g.scene.add(d); this.rain.push({ d, v: 0, w: (Math.random() - .5) * 4 }); } for (let i = 0; i < 6; i++) setTimeout(() => g.sound.quack(.8 + Math.random() * .6), i * 330); }
  // ------------------------------------------------------------------ гудок и коды
  horn() { const g = this.g; if (!g.shop.lv('horn')) { g.ui.toast('Гудка пока нет. Он продаётся в мастерской за 15 квантов и ни на что не влияет.'); g.sound.deny(); return; } if (this.hc > performance.now()) return; this.hc = performance.now() + 900; g.sound.horn(); g.note('horn'); for (const it of g.field.items) { const dx = it.x - g.pos.x, dy = it.y - g.pos.y, dz = it.w - g.pos.z, l = Math.hypot(dx, dy, dz) || 1; if (l < 30) { const k = 9 / l; it.vx += dx * k * .4; it.vy += dy * k * .4; it.vw += dz * k * .4; } } g.decor.bot.mood = 'wow'; setTimeout(() => { g.decor.bot.mood = 'ok'; }, 1200); if (g.decor.has('whale') || g.mode === 'fly' && Math.random() < .12) setTimeout(() => { this.S.flags.duet = 1; g.sound.whale(); if (!g.decor.has('whale')) this.whale(); }, 1500); }
  code(c) { this.k = c === KON[this.k] ? this.k + 1 : c === KON[0] ? 1 : 0; if (this.k < KON.length) return; this.k = 0; const g = this.g; this.S.flags.konami = 1; g.shop.grant('disco'); this.S.look.cham = 'disco'; g.shop.apply(); g.sound.win(); g.talk.line('Тридцать жизней! А, нет, это другая игра. Держите диско.', { force: 1, mood: 'joy' }); }
  // Слова, которые складываются из символов элементов
  static spell(w) { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (w.length < 2 || w.length > 14) return null; const memo = new Map(), f = i => { if (i === w.length) return []; if (memo.has(i)) return memo.get(i); let r = null; for (const l of [2, 1]) { const s = w[i].toUpperCase() + w.slice(i + 1, i + l); if (s.length === l && Z_OF[s]) { const q = f(i + l); if (q) { r = [s, ...q]; break; } } } memo.set(i, r); return r; }; return f(0); }
  static word(t) { const q = t.trim().toLowerCase(); return { 'утка': ['Кря', 'duck'], 'кря': ['Кря-кря', 'duck'], 'кот': ['Кот занят. Или не занят', 'cat'], 'мяу': ['Мяу принято', 'cat'], '42': ['Ответ верный. Вопрос уточняется', ''], 'чай': ['Чай, эрл грей, горячий. Не завезли, есть вода', ''], 'бар': ['Нейтрону у нас бесплатно', ''], 'кофе': ['Ищите кофеин, это то же самое, только без чашки', ''], 'смысл': ['Поиск ничего не нашёл. Мы тоже', ''], 'помощь': ['Справка на клавише H. Моральная поддержка бесплатно', ''], 'кит': ['Кит услышал', 'whale'], 'деньги': ['Доска заказов, клавиша J. Легальных способов быстрее нет', ''], 'бака': ['Сам такой', ''], 'снег': ['Организуем', 'snow'], 'диско': ['Диско!', 'disco'] }[q] || null; }

  tick(dt) {
    const g = this.g, c = g.chamber, S = this.S; if (this.flip > 0) { this.flip -= dt; for (const t of c.atoms) t.vy += dt * 26; }
    for (const r of this.rain) { r.v -= dt * 9; r.d.position.y += r.v * dt; r.d.rotation.x += r.w * dt; r.d.rotation.z += r.w * dt * .6; } this.rain = this.rain.filter(r => { if (r.d.position.y > g.view.o.y - 34) return true; g.scene.remove(r.d); return false; });
    if (g.mode === 'lab') { const T = Math.round(c.T), keep = (k, on, sec, f) => { this.hold[k] = on ? (this.hold[k] || 0) + dt : 0; if (this.hold[k] > sec && !S.flags[k]) { S.flags[k] = 1; g.store.dirty = true; f(); } }; keep('t42', T === 42, 1.5, () => g.talk.line('Сорок два кельвина. Ответ получен, осталось вспомнить вопрос.', { force: 1, mood: 'wow' })); keep('t451', T >= 504 && T <= 508 && c.atoms.length > 0, 3, () => g.talk.line('451 градус по Фаренгейту. Книги просьба убрать.', { force: 1 })); keep('t0', c.T < 2.75 && c.atoms.length > 0, 4, () => g.talk.line('2,7 кельвина: ровно столько осталось от Большого взрыва. Экономные мы.', { force: 1 })); }
    if (S.time % 1800 < dt) { /* каждые полчаса тихо тикают часы */ }
  }
}
export { THREE, MOL, EL };
