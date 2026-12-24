// Эпоха 6. Сверхлюди. Каждое изменение меняет измеримые величины тела, а испытания считают, что откажет первым и когда.
// status: real — уже есть у людей или животных, lab — показано в лаборатории, theory — расчёт, ещё никто не сделал.
const { min, max, exp, log, log10, floor, random, sqrt, PI, LN2 } = Math, clamp = (x, a, b) => min(b, max(a, x));
export const CATS = { gene: 'Гены', organ: 'Клетки и органы', implant: 'Импланты', mind: 'Основа разума' };
export const MODS = [
  { id: 'epas1', c: 'gene', n: 'EPAS1 тибетцев', s: 'real', t: 'Вариант достался людям от денисовцев. Кровь не густеет на высоте.', f: b => { b.o2eff *= 1.35; } },
  { id: 'ccr5', c: 'gene', n: 'CCR5-Δ32', s: 'real', t: 'Нет рецептора, через который входит ВИЧ. Тяжелее переносится лихорадка Западного Нила.', f: b => { b.infect *= .93; } },
  { id: 'pcsk9', c: 'gene', n: 'Выключенный PCSK9', s: 'real', t: 'Холестерин ниже на треть, инфарктов меньше почти на 88 %. Вред не найден.', f: b => { b.A *= .82; } },
  { id: 'mstn', c: 'gene', n: 'Выключенный миостатин', s: 'real', t: 'Мышц больше в полтора раза и больше. Нужно больше еды, сухожилия рвутся чаще.', f: b => { b.muscle *= 1.6; b.bmr *= 1.18; b.A *= 1.03; } },
  { id: 'lrp5', c: 'gene', n: 'LRP5 G171V', s: 'real', t: 'Кости настолько плотные, что люди с этим вариантом не ломают их в авариях. Плавать трудно.', f: b => { b.bone *= 1.8; } },
  { id: 'dec2', c: 'gene', n: 'BHLHE41 короткого сна', s: 'real', t: 'Высыпаются за 6 часов без потерь.', f: b => { b.sleep = min(b.sleep, 6); b.iq *= 1.06; } },
  { id: 'p53', c: 'gene', n: '20 копий TP53, как у слона', s: 'real', t: 'Повреждённые клетки гибнут, не став опухолью. У слонов рак встречается в разы реже.', f: b => { b.cancer *= .3; b.A *= .86; b.rad *= 1.25; } },
  { id: 'dsup', c: 'gene', n: 'Dsup тихоходки', s: 'lab', t: 'Белок окутывает ДНК. В клетках человека повреждений от рентгена на 40 % меньше.', f: b => { b.rad *= 1.7; b.A *= .98; } },
  { id: 'trehal', c: 'gene', n: 'Трегалоза и антифризные белки', s: 'lab', t: 'Так переживают мороз древесные лягушки и тихоходки.', f: b => { b.coreMin = min(b.coreMin, 262); } },
  { id: 'repair', c: 'gene', n: 'Ремонт ДНК как у Deinococcus', s: 'theory', t: 'Бактерия собирает геном заново после 5 000 Гр.', need: ['dsup'], f: b => { b.rad *= 12; b.cancer *= .4; b.dbl *= 1.12; } },
  { id: 'seno', c: 'organ', n: 'Сенолитики', s: 'lab', t: 'Убирают состарившиеся клетки. Мыши живут дольше на четверть.', f: b => { b.dbl *= 1.1; b.A *= .9; } },
  { id: 'reprog', c: 'organ', n: 'Частичное перепрограммирование', s: 'lab', t: 'Факторы Яманаки ненадолго возвращают клеткам молодой эпигеном. Перебор даёт опухоли.', f: b => { b.dbl *= 1.75; b.cancer *= 1.25; } },
  { id: 'full', c: 'organ', n: 'Полный ремонт тела', s: 'theory', t: 'Старение остановлено: риск смерти больше не растёт с годами. Остаются случайности.', need: ['seno', 'reprog'], f: b => { b.dbl = Infinity; } },
  { id: 'resp', c: 'organ', n: 'Респироциты', s: 'theory', t: 'Алмазные шарики Фрейтаса несут в 236 раз больше кислорода, чем эритроциты. Одного вдоха хватит часа на четыре.', f: b => { b.o2store *= 55; b.o2eff *= 2.4; } },
  { id: 'chloro', c: 'organ', n: 'Хлоропласты в коже', s: 'theory', t: 'Честный расчёт: 1 м² кожи под прямым солнцем даёт около 1 % дневной энергии. Красиво и почти бесполезно.', f: b => { b.food *= .99; b.green = 1; } },
  { id: 'skin', c: 'organ', n: 'Герметичная кожа', s: 'theory', t: 'Держит давление тела и не пускает газ наружу. Кровь не закипает в пустоте.', f: b => { b.seal = 1; b.insul *= 1.6; } },
  { id: 'exo', c: 'implant', n: 'Титановый скелет и искусственные мышцы', s: 'lab', t: 'Полимерные волокна сильнее живых мышц в десятки раз.', f: b => { b.muscle *= 6; b.bone *= 5; b.mass += 45; b.crush *= 12; } },
  { id: 'heart', c: 'implant', n: 'Насос вместо сердца', s: 'real', t: 'Больные годами живут с таким без пульса.', f: b => { b.o2eff *= 1.25; b.A *= .93; } },
  { id: 'bci', c: 'implant', n: 'Нейроинтерфейс', s: 'lab', t: 'Речь несёт около 39 бит в секунду. Электроды в коре уже сейчас набирают текст быстрее пальцев.', f: b => { b.iq *= 1.4; b.bits = 1e5; } },
  { id: 'cortex', c: 'implant', n: 'Внешняя кора', s: 'theory', t: 'Кремниевые столбцы, соединённые с живыми. Память и внимание больше не ограничены черепом.', need: ['bci'], f: b => { b.iq *= 6; b.bmr *= 1.1; } },
  { id: 'heat', c: 'implant', n: 'Терморегуляция и радиатор', s: 'theory', t: 'Грелка на изотопах и тепловой насос под кожей.', f: b => { b.power += 900; b.cool += 3000; } },
  { id: 'upload', c: 'mind', n: 'Перенос сознания в кремний', s: 'theory', t: 'Скан всех синапсов: около 10¹⁵ связей. Никто не знает, будет ли копия вами. Тело становится машиной.', need: ['cortex'], f: b => { b.si = 1; b.iq *= 100; b.rad *= 60; b.o2need = 0; b.seal = 1; b.coreMin = 150; b.coreMax = 420; b.crush *= 30; b.dbl = Infinity; b.A *= .2; b.bmr *= 2.5; b.sleep = 0; b.infect = 0; b.cancer = 0; b.food = 0; b.bits = 1e12; } },
  { id: 'backup', c: 'mind', n: 'Копии в разных мирах', s: 'theory', t: 'Погибнуть можно, только если погибнут все копии сразу.', need: ['upload'], f: b => { b.copies = 5; } },
];
export const MI = Object.fromEntries(MODS.map(m => [m.id, m]));
export function body(set) {
  const b = { A: 1, dbl: 8, o2eff: 1, o2store: 1, muscle: 1, bone: 1, rad: 1, infect: 1, cancer: 1, iq: 1, sleep: 8, bmr: 80, mass: 70, insul: 1, coreMin: 305, coreMax: 315, crush: 1, power: 0, cool: 0, o2need: 1, food: 1, bits: 39, copies: 1 }; for (const m of MODS) if (set.has(m.id)) m.f(b); b.LD = 4.5 * b.rad; b.lift = 100 * b.muscle * min(b.bone * 1.6, 1e9) ** .3; b.life = median(b); return b;
}
// Закон Гомпертца: риск умереть удваивается каждые 8 лет. Базовый уровень 0,07 % в год в 30 лет, несчастные случаи 0,03 %.
export const hazard = (b, age) => { const a = .0007 * b.A * (.25 + .5 * b.cancer + .25 * b.infect) * (isFinite(b.dbl) ? 2 ** ((age - 30) / b.dbl) : 1) + .0003 / sqrt(b.bone * .5 + .5); return a ** b.copies * (b.copies > 1 ? 50 : 1); };
export function median(b) { let S = 1, t = 0, d = .25; while (S > .5 && t < 1e13) { const h = hazard(b, t < 30 ? 30 - (30 - t) * .2 : t); S *= exp(-h * d); t += d; if (!isFinite(b.dbl) && t > 200) return t + log(S / .5) / h; } return t; }
// Испытания: давление (Па), кислород (Па), температура (К), доза (Гр/ч), теплообмен среды (Вт/м²К), сила тяжести
export const ENV = [
  ['earth', 'Земля', { p: 101325, o2: 21200, T: 288, rad: 1e-7, h: 6, g: 1 }, 'Здесь мы и появились.', [.35, .55, .9]], ['everest', 'Вершина Эвереста', { p: 33700, o2: 7060, T: 247, rad: 1e-6, h: 18, g: 1 }, 'Кислорода втрое меньше. Без привыкания сознание теряют за пару минут.', [.7, .8, .95]], ['sahara', 'Долина Смерти, 56 °C', { p: 101325, o2: 21200, T: 329, rad: 1e-7, h: 8, g: 1, dry: 1 }, 'Спасает только пот, пока есть вода.', [.95, .7, .4]], ['deep', 'Дно океана, 11 км', { p: 1.1e8, o2: 0, T: 275, rad: 1e-8, h: 500, g: 1 }, 'Больше тысячи атмосфер.', [.05, .12, .25]],
  ['mars', 'Марс', { p: 610, o2: 1, T: 213, rad: 2.7e-5, h: 1, g: .38 }, 'Давление в 160 раз ниже земного: вода в тканях закипает.', [.85, .45, .25]], ['vacuum', 'Открытый космос', { p: 0, o2: 0, T: 200, rad: 2e-5, h: 0, g: 0 }, 'Сознание уходит за 15 секунд, как только в мозг попадёт кровь без кислорода.', [.05, .05, .1]], ['europa', 'Европа, спутник Юпитера', { p: 0, o2: 0, T: 102, rad: .225, h: 0, g: .13 }, 'Юпитер облучает поверхность: 5,4 Зв в сутки.', [.75, .8, .85]], ['titan', 'Титан', { p: 147000, o2: 0, T: 94, rad: 1e-8, h: 25, g: .14 }, 'Метановые реки и плотный азот. Скафандр от давления не нужен.', [.85, .6, .2]], ['venus', 'Венера', { p: 9.2e6, o2: 0, T: 737, rad: 1e-8, h: 120, g: .9 }, 'Свинец здесь жидкий.', [.95, .75, .35]], ['star', 'Орбита вокруг пульсара', { p: 0, o2: 0, T: 900, rad: 4000, h: 0, g: 0 }, 'Рентген стерилизует всё за секунды.', [.7, .8, 1]],
];
const SIG = 5.67e-8;
export function trial(b, e) {      // возвращает [секунды, причина]
  const r = [], S = 1.9; const A = b.mass * 3500;             // теплоёмкость тела, Дж/К
  if (b.o2need) { const pa = e.o2 * b.o2eff, need = 10500; if (pa < need) { const k = clamp(pa / need, 0, .98), store = 15 * b.o2store * (e.p < 6300 && !b.seal ? 1 : 2.6 + (b.o2store > 1 ? 1 : 3) * k); r.push([store / (1 - k) ** 1.4 * (pa > 5800 ? 6 : 1), 'не хватило кислорода']); } }
  if (e.p < 6300 && !b.seal) r.push([90, 'вода в тканях закипела']); if (e.p > 6e6 * b.crush) r.push([2, 'раздавило давлением']); else if (e.p > 1.5e6 * b.crush) r.push([1800, 'отравление азотом и давление']);
  const skin = b.si ? b.coreMin + 60 : 306, U = 1 / (1 / max(.02, e.h + 5.5 * .95) + .16 * b.insul), rad = e.h < .5 ? SIG * .9 * S * (skin ** 4 - e.T ** 4) / b.insul : 0, loss = e.h < .5 ? rad : U * S * (skin - e.T), heat = b.bmr * 1.6 + b.power;
  if (loss > heat) { const q = loss - heat, s = A * (b.si ? 120 : 310 - b.coreMin) / q; r.push([s, 'переохлаждение']); } const over = heat * .35 - loss - (e.p > 2000 && !b.si ? (e.dry ? 420 : 250) : 0) - b.cool; if (over > 0 && e.T > 300) r.push([A * (b.coreMax - 310 + (b.si ? 20 : 0)) / over, 'перегрев']); else if (e.dry && !b.si) r.push([14 * 3600 * (1 + b.cool / 900), 'обезвоживание']);
  r.push([b.LD / e.rad * 3600, 'лучевая болезнь']); if (!b.si || b.power < 1) r.push([(b.si ? 40 : 60) * 86400 * (b.bmr > 150 ? .8 : 1), b.si ? 'села батарея' : 'голод']); const safe = e === ENV[0][2]; if (safe) return [b.life * 3.156e7, 'случай или старость']; return r.sort((x, y) => x[0] - y[0])[0];
}
export const dur = s => s < 90 ? Math.round(s) + ' с' : s < 5400 ? Math.round(s / 60) + ' мин' : s < 172800 ? Math.round(s / 3600) + ' ч' : s < 6.3e7 ? Math.round(s / 86400) + ' сут' : years(s / 3.156e7);
export const years = y => y > 1e12 ? 'дольше, чем светит Солнце' : y > 1e9 ? (y / 1e9).toFixed(1).replace('.', ',') + ' млрд лет' : y > 1e6 ? (y / 1e6).toFixed(1).replace('.', ',') + ' млн лет' : y > 1e4 ? Math.round(y / 1e3) + ' тыс. лет' : Math.round(y).toLocaleString('ru-RU') + ' лет';

// Тысяча человек проживает жизнь по заданной кривой риска.
export class Trans {
  constructor(emit = () => {}) { this.emit = emit; this.set = new Set(); this.b = body(this.set); this.env = 'earth'; this.reset(); }
  reset() { this.age = 0; this.alive = 1000; this.curve = [[0, 1]]; this.t = 0; this.res = null; this.tt = 0; }
  toggle(id) { const m = MI[id]; if (this.set.has(id)) { this.set.delete(id); for (let k = 0; k < 3; k++) for (const q of MODS) if (q.need?.some(n => !this.set.has(n))) this.set.delete(q.id); } else { for (const n of m.need || []) if (!this.set.has(n)) this.toggle(n); this.set.add(id); } this.b = body(this.set); this.reset(); this.check(); }
  check() { const b = this.b; if (b.life > 150) this.emit('l150'); if (b.life > 900) this.emit('l1000'); if (b.iq > 5) this.emit('mind'); if (b.si) this.emit('upload'); for (const [id, , e] of ENV) { const [s] = trial(b, e); if (id === 'mars' && s > 86400) this.emit('mars'); if (id === 'vacuum' && s > 3600) this.emit('vacuum'); if (id === 'europa' && s > 86400 * 3) this.emit('europa'); } }
  try(id) { const e = ENV.find(q => q[0] === id); this.env = id; const [s, w] = trial(this.b, e[2]); this.res = { s, w }; this.tt = 0; return this.res; }
  get span() { return max(120, min(1e6, this.b.life * 2.2)); }
  step(dt) { this.t += dt; this.tt += dt; if (this.alive > 0 && this.age < this.span) { const d = this.span / 26 * dt, n = 8; for (let k = 0; k < n; k++) { this.age += d / n; const h = hazard(this.b, this.age < 30 ? 30 - (30 - this.age) * .2 : this.age); this.alive = max(0, this.alive * exp(-h * d / n)); } this.curve.push([this.age, this.alive / 1000]); } }
}
export const base = body(new Set());
