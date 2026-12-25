// Общее для всех актов: названия, наследие, помощники и основа акта.
export const ACT_INFO = [
  ['Бульон', 'Вы пузырёк в горячей луже. Соберите РНК, переживите сушку и станьте предком всего живого.'], ['Клетка', 'Океан полон еды и тех, кто считает едой вас. Найдите союзника, который останется внутри навсегда.'], ['Существо', 'Выйдите на сушу, выберите, кем стать, соберите стаю и переживите падение неба.'],
  ['Племя', 'Шесть голодных людей, один костёр и длинная ночь. Дойдите до слова, копья и края материка.'], ['Держава', 'От первой пашни до роя Дайсона. Каждое решение кто-то вспомнит.'], ['Сверхлюди', 'Измените тело ради чужих миров, найдите кремниевую жизнь и выберите, кем вы станете.'], ['Комедия', 'Даже очень долгая жизнь кончается. Девять кругов вниз, бар посередине, гора и небо. Все, кого вы помните, уже там.'],
];
// Наследие: после каждого акта вид уносит с собой одно свойство до конца кампании.
export const LEGACY = {
  tough: ['Прочная мембрана', 'здоровье больше на четверть'], greedy: ['Жадный обмен', 'ДНК больше на четверть'], quick: ['Быстрые реакции', 'скорость выше на 12 %'], repair: ['Точный ремонт', 'здоровье восстанавливается само'], fierce: ['Острый край', 'урон больше на треть'], calm: ['Спокойный нрав', 'дружить и договариваться проще'],
  memory: ['Долгая память', 'первая ошибка в мини-игре прощается'], social: ['Чувство стаи', 'в группе на два места больше'], thrifty: ['Бережливость', 'улучшения дешевле на 15 %'], lucky: ['Счастливый случай', 'иногда награда удваивается'],
};
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), hyp = Math.hypot, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
// Основа акта
export class Act {
  constructor(c) { this.c = c; this.t = 0; this.hp = 100; this.en = 100; this.cd = {}; this.Q = []; this.S = []; this.T = []; this.marks = []; }
  get maxHp() { return 100; } get g() { return this.c.g; } get b() { return this.c.b; } get spd() { return this.c.leg('quick') ? 1.12 : 1; } get dmg() { return this.c.leg('fierce') ? 1.33 : 1; }
  abil() { return []; } bars() { return [['hp', 'Здоровье', this.hp / this.maxHp], ['en', 'Энергия', this.en / 100]]; } facts() { return []; } begin() {} step() {} act() {}
  // направление с клавиатуры или джойстика: [x вправо, y вверх]
  // Крупный план говорящего: body(it) отдаёт {x,y,z,a,h} тела, камера встаёт перед лицом, после разговора возвращается
  speak(it) { const o = this.body?.(it), P = this.p0; if (P) P.hid = 0; if (!o) { if (this.shot) this.shot.off = 1; return; } const f = this.b.focus; const S = this.shot && !this.shot.off ? this.shot : (this.shot = { k: 0, f0: this.shot?.f0 || f.clone() }), H = o.h, s = o.side || (this.sd = -(this.sd || 1)), a = o.a + .52 * s, d = o.d || Math.max(1.15, H * 1.02), W = innerWidth < 700 ? 1.25 : 1; S.off = 0; S.look = f.clone().set(o.x, o.y + H * (o.up ?? .69), o.z); S.pos = f.clone().set(o.x + Math.sin(a) * d * W, o.y + H * .93, o.z + Math.cos(a) * d * W); if (P && !o.me && hyp(P.x - S.pos.x, P.z - S.pos.z) < 1.1) P.hid = 1; this.gaze(o.n, S.pos); }
  // Собеседник смотрит в кадр
  gaze(n, p) { const g = this.gz; if (g && g !== n) g.look = g.lookAt = null; this.gz = n || null; if (n) n.look = n.lookAt = [p.x, p.y, p.z]; }
  unspeak() { this.gaze(null); if (this.p0) this.p0.hid = 0; if (this.shot) this.shot.off = 1; }
  shotStep(dt) { const S = this.shot; if (!S) return; S.k = clamp(S.k + (S.off ? -dt : dt) * 2.2, 0, 1); const f = this.b.focus; if (S.off) { if (S.k <= 0) { this.shot = null; f.copy(S.f0); this.snap = 1; } return; } }
  eyeShot(o) { const S = this.shot; if (!S || !S.pos) return; const k = S.k * S.k * (3 - 2 * S.k); o.lerp(S.pos, k); this.b.focus.copy(S.f0).lerp(S.look, k); }
  dir() { const g = this.g, J = g.joy || [0, 0], K = a => g.on(a) ? 1 : 0; let x = K('right') - K('left') + J[0], y = K('forward') - K('back') - J[1]; const l = Math.max(1, Math.hypot(x, y)); return [x / l, y / l]; }
}
