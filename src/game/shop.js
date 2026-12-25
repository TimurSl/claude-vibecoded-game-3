// Мастерская: улучшения зонда и вещи, которые просто радуют. Платят квантами (кв) за задания, заказы и открытия.
export const UP = [
  { id: 'engine', n: 'Двигатель', s: 'Дв', c: 's', t: ['Скорость +35 %', 'Скорость +75 %', 'Скорость +130 %, соседи жалуются'], p: [40, 90, 180] },
  { id: 'beam', n: 'Магнитный луч', s: 'Лч', c: 'd', t: ['Тянет в полтора раза сильнее', 'Шире и сильнее вдвое', 'Захватывает всё, на что вы косо посмотрели'], p: [40, 90, 180] },
  { id: 'magnet', n: 'Магнит', s: 'Мг', c: 'd', t: ['Сам собирает за 11 м', 'Сам собирает за 15 м', 'Сам собирает за 20 м', 'Сам собирает за 27 м, пылесос обзавидовался'], p: [30, 70, 130, 220] },
  { id: 'scan', n: 'Сканер', s: 'Ск', c: 'f', t: ['До 8 меток сразу', 'До 14 меток и расстояние до каждой'], p: [50, 110] },
  { id: 'heat', n: 'Нагреватель и насос', s: 'Нг', c: 's', t: ['Условия меняются вдвое быстрее', 'Вчетверо быстрее'], p: [60, 140] },
  { id: 'luck', n: 'Изотопный фильтр', s: 'Из', c: 'f', t: ['Редкие изотопы попадаются втрое чаще'], p: [90] },
  { id: 'dispatch', n: 'Диспетчерская', s: 'Дс', c: 'p', t: ['Четвёртый заказ на доске'], p: [100] },
  { id: 'horn', n: 'Гудок', s: 'Гу', c: 'p', t: ['Клавиша N. Пользы никакой. Берите'], p: [15] },
];
// Вещи: раздел, что включает и где взять бесплатно
export const OWN = [
  { id: 'eyes', g: 'atoms', n: 'Глазки', t: 'У каждого атома глаза и характер. Благородные газы смотрят свысока.', p: 60 }, { id: 'hats', g: 'atoms', n: 'Шапочки', t: 'Красные, с помпоном. С 20 декабря по 14 января выдаются всем бесплатно.', p: 40 },
  { id: 'clay', g: 'skin', n: 'Пластилин', t: 'Атомы из кабинета труда.', p: 90 }, { id: 'chrome', g: 'skin', n: 'Хром', t: 'Все атомы полированные.', p: 140 }, { id: 'crystal', g: 'skin', n: 'Фамильное стекло', t: 'Прозрачное, с радужной плёнкой.', p: 140 },
  { id: 'bubble', g: 'cham', n: 'Мыльный пузырь', t: 'Камера переливается и делает вид, что вот-вот лопнет.', p: 80 }, { id: 'snow', g: 'cham', n: 'Снежный шар', t: 'Внутри камеры идёт снег. Химии не мешает.', p: 70 }, { id: 'gold', g: 'cham', n: 'Позолота', t: 'Скромно и со вкусом.', p: 160 }, { id: 'disco', g: 'cham', n: 'Диско', t: 'Мигалка, четыре на четыре, ничего лишнего.', p: 110 },
  { id: 'toy_tree', g: 'toy', n: 'Ёлка', t: 'На пульт. Горит круглый год.', p: 35 }, { id: 'toy_lamp', g: 'toy', n: 'Лавовая лампа', t: 'Греет душу, немного обшивку.', p: 60 }, { id: 'toy_duck', g: 'toy', n: 'Резиновая уточка', t: 'Найдите одну в космосе, и она поедет с вами.', q: 'в космосе' }, { id: 'toy_teapot', g: 'toy', n: 'Фарфоровый чайник', t: 'Говорят, летает где-то у HL Тельца. Доказать обратное пока не удалось.', q: 'в космосе' }, { id: 'toy_cat', g: 'toy', n: 'Кот в коробке', t: 'Поедет с вами, когда сам решит.', q: 'у Кота' }, { id: 'toy_whale', g: 'toy', n: 'Фигурка кита', t: 'Для тех, кто видел настоящего.', q: 'за встречу с китом' },
];
export const GROUPS = { atoms: 'Атомы', skin: 'Шкурки атомов', cham: 'Камера', toy: 'Пульт' };
export const festive = (d = new Date()) => d.getMonth() === 11 && d.getDate() >= 20 || d.getMonth() === 0 && d.getDate() <= 14;
export class Shop {
  constructor(g) { this.g = g; }
  get S() { return this.g.store.s; }
  lv(id) { return this.S?.sandbox ? UP.find(u => u.id === id).p.length : this.S?.up[id] || 0; }
  has(id) { return !!this.S.sandbox || !!this.S.own[id] || id === 'hats' && festive(); }
  buy(id) { const u = UP.find(x => x.id === id), l = this.lv(id), p = u.p[l]; if (p == null) return false; if (this.S.kv < p) { this.g.ui.toast(`Не хватает: нужно ${p} кв, есть ${this.S.kv}. Загляните на доску заказов.`, 'bad'); this.g.sound.deny(); return false; } this.S.kv -= p; this.S.up[id] = l + 1; this.done(); if (id === 'horn') this.g.gags.horn(); return true; }
  buyOwn(id) { const o = OWN.find(x => x.id === id); if (this.has(id) || !o.p) return false; if (this.S.kv < o.p) { this.g.ui.toast(`Не хватает: нужно ${o.p} кв, есть ${this.S.kv}.`, 'bad'); this.g.sound.deny(); return false; } this.S.kv -= o.p; this.S.own[id] = 1; this.wear(id, true); this.done(); return true; }
  done() { this.g.note('buy'); this.g.sound.coin(); this.g.store.dirty = true; this.g.ui.dirty = true; this.g.ui.hud(); }
  grant(id) { if (this.S.own[id]) return; this.S.own[id] = 1; const o = OWN.find(x => x.id === id); this.wear(id, true); this.g.ui.toast([strong(`Новая вещь: ${o.n}`), o.t], 'win', 6000); this.g.store.dirty = true; }
  on(id) { const L = this.S.look, o = OWN.find(x => x.id === id); return o.g === 'atoms' ? !!L[id] : o.g === 'toy' ? L.toys.includes(id.slice(4)) : L[o.g] === id; }
  wear(id, on = !this.on(id)) { const L = this.S.look, o = OWN.find(x => x.id === id); if (o.g === 'atoms') L[id] = +on; else if (o.g === 'toy') { const k = id.slice(4); L.toys = L.toys.filter(t => t !== k); if (on) L.toys.push(k); if (L.toys.length > 4) L.toys.shift(); } else L[o.g] = on ? id : ''; this.g.store.dirty = true; this.apply(); }
  apply() { const g = this.g, L = this.S.look; g.R.eyesOn = !!L.eyes; g.hats = !!L.hats; g.R.uni.uSkin.value = { clay: 1, chrome: 2, crystal: 3 }[L.skin] || 0; g.view.skin = L.cham || 'glass'; g.decor.xmas = festive(); g.decor.setToys(L.toys); }
}
const strong = t => { const e = document.createElement('strong'); e.textContent = t; return e; };
