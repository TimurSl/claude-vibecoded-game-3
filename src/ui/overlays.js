// Большие окна: меню, таблица Менделеева, атлас веществ, карта перелётов, справка.
import { h, fill, fmtT, fmtTC, fmtP, equation, spectrum, num, pow10 } from './dom.js';
import { EL, MOL, MOLECULES, RX, ISOTOPES, MAIN_A, formula, isoText, isMetal, nuclide } from '../core/data.js';
import { configText, valences, ROMAN } from '../core/valence.js';
import { reactionStatus } from '../core/thermo.js';
import { halfLifeText, binding } from '../core/nuclear.js';
import { REGIONS } from '../world/regions.js';
import { ORIGIN_RU, CAPTURE, BEAM, CHAIN } from '../game/recipes.js';
import { drawCloud, SHELL_COLOR } from '../render/orbitals.js';
import { cssColor } from '../render/batch.js';
import { SLOTS } from '../game/state.js';
import { ACTIONS, PRESETS, keyName, DESKTOP, defaults } from '../game/settings.js';
import { ACH } from '../game/achievements.js';
import { GOALS } from '../forge/forge.js';
import { GOALS as BIO } from '../bio/bio.js';
import { ACT_INFO } from '../camp/base.js';
import { MISSIONS } from '../game/missions.js';
import forgePic from '../assets/forge.webp';
import bioPic from '../assets/bio.webp';

import orion from '../assets/orion.webp'; import cloud from '../assets/cloud.webp'; import disk from '../assets/disk.webp';
import planetary from '../assets/planetary.webp'; import snr from '../assets/snr.webp'; import kilonova from '../assets/kilonova.webp';

const PIC = { orion, cloud, disk, planetary, snr, kilonova };
const head = (ui, t, ...x) => h('header.mh', h('h2', t), ...x, h('button.x', { onclick: () => ui.close(), 'aria-label': 'Закрыть' }, 'Закрыть'));
const SER = { 'Nonmetals': 'неметалл', 'Noble gases': 'благородный газ', 'Alkali metals': 'щелочной металл', 'Alkaline earth metals': 'щёлочноземельный металл', 'Metalloids': 'полуметалл', 'Halogens': 'галоген', 'Poor metals': 'постпереходный металл', 'Transition metals': 'переходный металл', 'Lanthanides': 'лантаноид', 'Actinides': 'актиноид' };
const cell = z => { const e = EL[z]; if (z >= 57 && z <= 70) return [z - 57 + 3, 9]; if (z >= 89 && z <= 102) return [z - 89 + 3, 10]; return [e.g || 3, e.p]; };

function whereElement(z) {
  const out = REGIONS.filter(r => r.mix[EL[z].s]).map(r => r.n), l = []; if (out.length) l.push('Встречается: ' + out.join('; '));
  if (CAPTURE[z]) { const [t, n, p] = CAPTURE[z]; l.push(`Захват нейтронов и β-распад: ${isoText(...t)}${n ? ' + n' : ''} → … → ${isoText(...p)}`); } if (CHAIN[z]) l.push('Распад: ' + CHAIN[z]);
  if (BEAM[z]) { const [t, p, E, w] = BEAM[z]; l.push(`Ускоритель: ${isoText(...t)} + ${isoText(...p)}, около ${E} МэВ. ${w}`); } if (z > 2 && z < 29 && !BEAM[z]) l.push('Рождается при слиянии ядер в звёздах'); else if (z > 28 && z < 84 && !CAPTURE[z]) l.push(`Рождается из элемента ${EL[z - 1].s} после захвата нейтронов и β-распада`); return l;
}
function table(ui) {
  const S = ui.g.store.s, side = h('aside.eside'), n = Object.keys(S.seenEl).length; let cv = null, z0 = null, raf = 0, t = 0;
  const show = z => {
    z0 = z; const e = EL[z], a = MAIN_A[z], nu = nuclide(z, a), sp = h('canvas.spec', { width: 560, height: 22 }); spectrum(sp, [z]); cv = h('canvas.cloud', { width: 300, height: 300 });
    const st = ISOTOPES[z].filter(i => !i.t).length;
    fill(side, cv, h('div.shells', [...new Set(configText(z).replace(/\[.*?\]/, '').match(/[spdf]/g) || ['s'])].map(s => h('span', h('i', { style: { background: SHELL_COLOR[s] } }), s + '-электроны'))), h('h3', `${e.n} `, h('small', `${e.s}, № ${z}`)), h('p.cfg', configText(z)), e.l ? [sp, h('p.dim', 'Линии испускания, 380–780 нм')] : null,
      h('dl', h('dt', 'Группа'), h('dd', SER[e.ser] || e.ser), h('dt', 'Атомная масса'), h('dd', num(e.w, 5)), h('dt', 'Валентности'), h('dd', valences(z).map(v => ROMAN[v]).join(', ')), h('dt', 'Степени окисления'), h('dd', e.ox.length ? e.ox.map(o => o > 0 ? '+' + o : String(o).replace('-', '−')).join(', ') : 'нет'), h('dt', 'Электроотрицательность'), h('dd', e.en ? num(e.en) : 'нет данных'), h('dt', 'Энергия ионизации'), h('dd', e.ie[0] ? num(e.ie[0]) + ' эВ' : 'нет данных'), h('dt', 'Плавление'), h('dd', e.tm ? fmtTC(e.tm) : z === 2 ? 'только под давлением' : 'не измерено'), h('dt', 'Кипение'), h('dd', e.tb ? fmtTC(e.tb) : 'не измерено'), h('dt', 'Изотопы'), h('dd', st ? `стабильных ${st}, известно ${ISOTOPES[z].length}` : `стабильных нет, дольше всех живёт ${isoText(z, a)}: ${halfLifeText(nu.t)}`), h('dt', 'Связь на нуклон'), h('dd', num(binding(z, a), 3) + ' МэВ'), h('dt', 'Откуда взялся'), h('dd', ORIGIN_RU[e.o][0])),
      h('h4', 'Где взять'), h('ul', whereElement(z).map(x => h('li', x))));
  };
  const grid = h('div.pt', EL.slice(1).map(e => { const [c, r] = cell(e.z), on = S.seenEl[e.z] || S.sandbox; return h('button' + (on ? '.on' : ''), { style: { 'grid-column': c, 'grid-row': r, '--o': ORIGIN_RU[e.o][1] }, title: e.n, onclick: ev => { grid.querySelector('.cur')?.classList.remove('cur'); ev.currentTarget.classList.add('cur'); show(e.z); } }, h('small', e.z), h('b', e.s), h('span', e.n)); }), h('p.fnote', { style: { 'grid-column': '4 / 12', 'grid-row': '1 / 4' } }, h('span', 'Цвет показывает, где родился элемент'), Object.values(ORIGIN_RU).map(([n, c]) => h('span', h('i', { style: { background: c } }), n))));
  show([...Object.keys(S.seenEl).map(Number)].pop() || 1); const loop = () => { if (!grid.isConnected && t > 0) return; t += .03; if (cv?.isConnected) drawCloud(cv, z0, 0, t); raf = setTimeout(loop, 50); }; setTimeout(loop, 60);
  return h('div.sheet.wide', head(ui, 'Таблица Менделеева', h('p', S.sandbox ? 'Песочница: открыты все элементы' : `Открыто ${n} из 118`)), h('div.split', h('div.ptw', grid), side));
}

const winCache = new Map();
function conditions(r) {                    // температурное окно реакции при самом удобном давлении
  if (winCache.has(r.id)) return winCache.get(r.id); let best = null;
  for (const P of [1, 5, 20, 50, 100, 200, 500, 1000]) { let lo = 0, hi = 0; for (let l = 1; l < 4.2; l += .01) { const T = 10 ** l; if (reactionStatus(r, T, P, () => !r.Tk, r.only === 'spark').ok) { if (!lo) lo = T; hi = T; } } if (lo && hi / lo > 1.08) { best = { P, lo, hi }; break; } }
  let s = ''; if (r.only === 'spark') s = 'разряд' + (r.Tmax ? `, холоднее ${fmtT(r.Tmax)}` : ''); else if (best) s = `${best.lo < 12 ? 'при любом холоде' : 'от ' + fmtT(Math.round(best.lo / 5) * 5)}${best.hi < 9000 ? ' до ' + fmtT(Math.round(best.hi / 10) * 10) : ''}${best.P > 1 ? ', давление от ' + fmtP(best.P) : ''}`;
  if (r.cat) { const c = r.cat.map(c => MOL[c] ? formula(c) : c).join(' или '); s += (s ? '; ' : '') + (r.Tk ? `с ${c} уже от ${fmtT(r.Tc)}` : 'катализатор ' + c); } if (r.spark && r.only !== 'spark') s += '; или разряд'; winCache.set(r.id, s); return s;
}
const TAGS = ['все', 'космос', 'жизнь', 'Земля', 'ион', 'ядерное', 'опасно'], TAGN = { все: 'Все', космос: 'Космос', жизнь: 'Жизнь', Земля: 'Земля', ион: 'Ионы', ядерное: 'Ядерное', опасно: 'Опасные' };
function atlas(ui) {
  const S = ui.g.store.s, body = h('div.abody'), side = h('aside.eside'); let tag = 'все', mode = 'mol'; const done = id => S.seenMol[id];
  const showMol = id => {
    const m = MOL[id], by = RX.filter(r => r.r[id]), use = RX.filter(r => r.l[id]), c = {}; for (const [z] of m.a) c[z] = (c[z] || 0) + 1;
    fill(side, h('h3', formula(id), ' ', h('small', m.n)), h('p', m.t), h('dl', h('dt', 'Состав'), h('dd', Object.entries(c).map(([z, n]) => `${EL[z].n.toLowerCase()} ${n}`).join(', ')), m.tm ? [h('dt', m.sub ? 'Возгонка' : 'Плавление'), h('dd', fmtTC(m.sub ? m.tb : m.tm))] : null, m.tb && !m.sub ? [h('dt', 'Кипение'), h('dd', fmtTC(m.tb))] : null, m.td ? [h('dt', 'Разлагается'), h('dd', 'около ' + fmtTC(m.td))] : null, m.hf != null ? [h('dt', 'Энтальпия образования'), h('dd', `${m.hf > 0 ? '+' : m.hf < 0 ? '−' : ''}${num(Math.abs(m.hf), 4)} кДж/моль`)] : null),
      h('h4', 'Как получить'), h('ul', h('li', 'Вручную: соединить атомы пинцетом'), by.map(r => h('li', h('b', equation(r)), h('span', `${r.n}. ${conditions(r)}`)))), use.length ? [h('h4', 'Во что превращается'), h('ul', use.map(r => h('li', h('b', equation(r)), h('span', r.n))))] : null);
  };
  const draw = () => {
    fill(bar, h('div.seg', [['mol', 'Вещества'], ['rx', 'Реакции']].map(([k, n]) => h('button' + (mode === k ? '.on' : ''), { onclick: () => { mode = k; draw(); } }, n))), mode === 'mol' && h('div.seg.small', TAGS.map(t => h('button' + (t === tag ? '.on' : ''), { onclick: () => { tag = t; draw(); } }, TAGN[t]))));
    side.hidden = mode !== 'mol';
    if (mode === 'mol') fill(body, h('div.mols', MOLECULES.filter(m => tag === 'все' || m.tag === tag).map(m => h('button' + (done(m.id) ? '.on' : ''), { onclick: () => showMol(m.id) }, h('b', formula(m.id)), h('span', m.n)))));
    else fill(body, h('div.rxs', RX.map(r => h('div' + (S.seenRx[r.n] ? '.on' : ''), h('b', equation(r)), h('span', r.n), h('em', `ΔH ${r.dH > 0 ? '+' : '−'}${Math.abs(Math.round(r.dH))} кДж`), h('small', conditions(r)), r.t && h('p', r.t)))));
  };
  const bar = h('div.abar'); draw(); showMol(Object.keys(S.seenMol).pop() || 'H2O');
  return h('div.sheet.wide', head(ui, 'Вещества и реакции', h('p', `Получено веществ ${Object.keys(S.seenMol).length} из ${MOLECULES.length}, проведено реакций ${Object.keys(S.seenRx).length} из ${RX.length}`)), bar, h('div.split', body, side));
}

function map(ui) {
  const g = ui.g, S = g.store.s;
  const fo = S.sandbox || S.mission >= 13 || g.mode === 'forge' || !!Object.keys(g.pf.p.forge).length, inF = g.mode === 'forge', inB = g.mode === 'bio', bo = S.sandbox || S.mission >= 10 || inB || !!Object.keys(g.pf.p.bio).length;
  return h('div.sheet', head(ui, 'Перелёт'), h('div.regs.scroll', h('article' + (inB ? '.cur' : '') + (bo ? '' : '.locked'), h('img.pic', { src: bioPic, alt: 'Древо жизни' }), h('div', h('h3', 'Древо жизни'), h('p.dim', `большой уровень, решено задач ${Object.keys(g.pf.p.bio).length} из ${BIO.length}`), h('p', bo ? 'Шесть эпох: первые молекулы, клетки, существа, люди, цивилизация и сверхлюди. Углеродная жизнь или кремниевая. Каждая эпоха сама собой развивается, а вы меняете условия.' : 'Откроется, когда в камере появится аммиак. Из главного меню туда можно войти сразу.'), bo && !inB && h('button.flyto', { onclick: () => ui.open('life') }, 'Выбрать режим'), inB && h('p.dim', 'Вы здесь'))), h('article' + (inF ? '.cur' : '') + (fo ? '' : '.locked'), h('img.pic', { src: forgePic, alt: 'Звёздная кузница' }), h('div', h('h3', 'Звёздная кузница'), h('p.dim', `большой уровень, решено задач ${Object.keys(g.pf.p.forge).length} из ${GOALS.length}`), h('p', fo ? 'Целая галактика под рукой. Меняйте гравитацию и термоядерные реакции, собирайте облака газа, растите звёзды до сверхновых и чёрных дыр. Собранные там атомы попадают в хранилище.' : 'Откроется после задания «Почему светит Солнце». Из главного меню туда можно войти сразу.'), fo && !inF && h('button.flyto', { onclick: () => { ui.close(true); g.travel('forge'); } }, 'Лететь сюда'), inF && h('p.dim', 'Вы здесь'))), REGIONS.map(r => {
    const open = S.unlock.regions.includes(r.id), cur = r.id === S.region && !inF && !inB, top = Object.entries(r.mix).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return h('article' + (cur ? '.cur' : '') + (open ? '' : '.locked'), h('img.pic', { src: PIC[r.id], alt: r.n }), h('div', h('h3', r.n), h('p.dim', `${r.kind}, ${r.dist}`), open ? h('p', r.t) : h('p', 'Координаты откроются по ходу заданий.'), open && h('p.mixl', 'Здесь есть: ', top.map(([k]) => MOL[k] ? formula(k) : k).join(', ')), open && !cur && h('button.flyto', { onclick: () => { ui.close(true); g.travel(r.id); } }, 'Лететь сюда'), cur && h('p.dim', 'Вы здесь')));
  })));
}

// Кнопка, которая переспрашивает: действие выполняется со второго нажатия
const sure = (f, t) => e => { const b = e.currentTarget; if (b.dataset.ok) return f(); b.dataset.ok = 1; const s = b.querySelector('span') || b, was = s.textContent; s.textContent = t; b.classList.add('warnb'); setTimeout(() => { if (!b.isConnected) return; delete b.dataset.ok; s.textContent = was; b.classList.remove('warnb'); }, 4000); };
// Вход в «Древо жизни»: кампания по актам или свободная лаборатория
function life(ui) {
  const g = ui.g, C = g.bio.camp, s = C.s, on = C.started, go = (...w) => { g.want = w; ui.stack = []; ui.close(true); if (g.mode === 'menu') g.start('bio'); else g.travel('bio'); };
  return h('div.sheet.narrow.lifes', head(ui, 'Древо жизни'), h('div.scroll', h('p', 'Проведите свою линию жизни от первого пузырька до сверхлюдей, а потом дальше: через девять кругов, бар «Пандемониум», гору и небо. Семь актов, больше семидесяти заданий, враги, прокачка, выборы и шесть концовок. Управлению научат по ходу.'),
    h('div.row', on ? h('button.pri', { onclick: () => go('camp', s.act) }, s.act >= 5 && s.q >= [7, 14][s.act - 5] ? 'К концовкам' : `Продолжить: акт ${s.act + 1}, задание ${s.q + 1}`) : h('button.pri', { onclick: () => go('camp', 0, true) }, 'Начать кампанию'), on && h('button', { onclick: sure(() => { C.reset(); go('camp', 0, true); }, 'Точно? Прогресс сбросится') }, 'Начать заново')),
    h('h3', 'Акты'), h('div.acts', ACT_INFO.map(([n, t], i) => h('button' + (i === s.act && on ? '.on' : ''), { class: i === 6 ? 'inf' : null, disabled: i > s.top && i !== 6, onclick: i === s.act && on ? () => go('camp', i) : sure(() => go('camp', i, i !== s.act), 'Начать этот акт сначала? Текущее задание потеряется, наследие останется. Нажмите ещё раз.') }, h('b', `${i + 1}. ${n}`), h('span', i === 6 && s.top < 6 ? t + ' Можно войти сразу: людей вам дадут новых.' : i > s.top ? 'Откроется после предыдущего акта' : t)))),
    h('h3', 'Лаборатория'), h('p.dim', 'Та же жизнь без сюжета и врагов: все законы природы на ползунках, можно просто наблюдать и ставить опыты.'), h('button', { onclick: () => go('lab') }, 'Открыть лабораторию')));
}

function help(ui) {
  const g = ui.g, K = a => keyName(g.pf.key(a)), k = (a, b) => [h('dt', (Array.isArray(a) ? a : [a]).map(x => h('kbd', x))), h('dd', b)];
  return h('div.sheet', head(ui, 'Справка'), h('div.help.scroll',
    h('section', h('h3', 'Полёт'), h('dl.keys', k([K('forward'), K('left'), K('back'), K('right')], 'движение'), k([K('up'), K('down')], 'вверх и вниз'), k(K('boost'), 'ускорение'), k('Мышь', 'обзор: щёлкните, чтобы захватить курсор'), k('ЛКМ', 'удерживать: притянуть атом'), k(K('lab'), 'открыть камеру'), k('Esc', 'пауза'))),
    h('section', h('h3', 'Камера удержания'), h('dl.keys', k('ЛКМ', 'тянуть атом к атому: связь. Щелчок: карточка'), k('ПКМ', 'вращать вид, колесо приближает'), k([K('forward'), K('back')], 'нагреть, остудить'), k([K('right'), K('left')], `сжать, разжать. С ${K('boost')} медленнее`), k(K('mode'), 'сборка или реактор'), k('1 … 6', 'инструменты'), k(K('collect'), 'забрать всё в хранилище'), k(K('cut'), 'разорвать связь или забрать молекулу'), k('Shift+щелчок', 'вынести из хранилища сразу пять'))),
    h('section', h('h3', 'Звёздная кузница'), h('dl.keys', k('ЛКМ', 'инструмент; в «Осмотре» выбирает звезду и вращает вид'), k('ПКМ', 'вращать вид, колесо приближает'), k([K('forward'), K('left'), K('back'), K('right')], 'перемещать взгляд'), k('1 … 7', 'инструменты'), k(K('follow'), 'следить за звездой'), k(K('cut'), 'показать разрез'), k(K('freeze'), 'остановить время'))),
    h('section', h('h3', 'Древо жизни: кампания'), h('dl.keys', k([K('forward'), K('left'), K('back'), K('right')], 'плыть, идти, вращать планету'), k(K('boost'), 'бежать'), k(['Пробел', '1–8'], 'способности и приказы внизу экрана'), k('E', 'действие, когда появилась подсказка'), k(['U', 'J'], 'улучшения и журнал заданий'), k('T', 'лагерь, совет, лаборатория тела или лифт'), k('Мышь', 'вращать вид, колесо приближает'))),
    h('section', h('h3', 'Древо жизни: лаборатория'), h('dl.keys', k('ЛКМ', 'инструмент; в «Осмотре» выбирает и вращает вид'), k('ПКМ', 'вращать вид, колесо приближает'), k([K('forward'), K('left'), K('back'), K('right')], 'перемещать взгляд или управлять существом'), k(K('lab'), 'вселиться в выбранное существо и вернуться'), k(K('boost'), 'бежать'), k(K('follow'), 'следить'), k(K('freeze'), 'остановить время'))),
    h('section', h('h3', 'Геймпад'), h('dl.keys', k('Стики', 'движение и обзор'), k('A', 'притянуть атом'), k('X', 'камера'), k('Y', 'таблица'), k('Start', 'пауза'))),
    h('section', h('h3', 'Что здесь по-настоящему'), h('ul',
      h('li', 'Направление каждой реакции считается по ΔG = ΔH − TΔS + ΔnRT·ln P с табличными энтальпиями и энтропиями. Поэтому аммиаку нужно давление, а известняку жар.'), h('li', 'Кипение следует уравнению Клапейрона — Клаузиуса, ионизация уравнению Саха, распад молекул энергии связи.'), h('li', 'Заряд меняет валентность по принципу изоэлектронности: N⁺ ведёт себя как C, O⁻ как F.'), h('li', 'Энергия ядерных реакций получена из измеренных масс 3 400 нуклидов, периоды полураспада из базы NUBASE.'),
      h('li', 'В кузнице газ движется под собственной тяжестью и давлением. Критические массы звёзд меняются как G в степени −3/2, светимость Солнца как G⁷ (Теллер, 1948).'), h('li', 'Свет у чёрной дыры идёт по геодезическим метрики Шварцшильда.'), h('li', 'В «Древе жизни» РНК копируется по буквам с ошибками, обмен веществ существ растёт как масса в степени ¾ (Клайбер), скорость считается по Хирту, смертность людей по Гомпертцу, энергия цивилизации по Кардашёву. Виды, хищники и кислородная катастрофа возникают отбором, их никто не задаёт заранее.'))),
    h('section', h('h3', 'Что упрощено'), h('ul',
      h('li', 'В камере десятки частиц, а не 10²³. Температура и давление заданы полем и управляют вероятностями. Скорости сжаты, медленные процессы ускорены.'), h('li', 'Редких элементов в туманностях в тысячи раз больше, чем в действительности. Катализатор представлен одним атомом. Сечения синтеза сверхтяжёлых ядер завышены.'), h('li', 'Валентность VI серы и V фосфора показана по школьной модели с d-орбиталями.'),
      h('li', 'Полностью просчитать живую клетку пока не может никто. В «Древе жизни» каждая эпоха — упрощённая, но работающая модель: сотни особей вместо миллиардов, сжатое время, условные единицы энергии в океане. Будущее цивилизации и часть улучшений человека — расчёты и гипотезы, это подписано.'), h('li', 'В кузнице каждая частица газа — это десятая доля массы Солнца. Размеры звёзд сжаты: иначе рядом нельзя показать гиганта и пульсар. Каждая стадия жизни звезды ускорена по-своему, в карточке указаны настоящие сроки.'), h('li', 'Массы выброшенных элементов — приближение к расчётным таблицам, а поведение звёзд при другой гравитации выведено из законов подобия, а не из полной модели.')))));
}

// ---------------------------------------------------------------- оболочка игры
const time = t => t < 60 ? 'меньше минуты' : t < 3600 ? Math.round(t / 60) + ' мин' : Math.floor(t / 3600) + ' ч ' + Math.round(t % 3600 / 60) + ' мин';
const about = s => `${s.sandbox ? 'Песочница' : s.mission >= MISSIONS.length ? 'Сюжет пройден' : `Задание ${s.mission + 1} из ${MISSIONS.length}`}, элементов ${Object.keys(s.seenEl).length}, веществ ${Object.keys(s.seenMol).length}`;
function menu(ui) {
  const g = ui.g, s = g.store.load(), strip = h('canvas.mstrip', { width: 1400, height: 40 }); spectrum(strip, [1, 2, 6, 7, 8, 11, 20, 26]);
  return h('div.menu', h('h1', 'Нуклеосинтез'), strip, h('p.lead', 'Соберите вещество из атомов, а атомы из звёзд.'), h('div.mb', s ? h('button.pri', { onclick: () => g.start('continue') }, 'Продолжить') : h('button.pri', { onclick: () => g.start('new') }, 'Новая игра'), h('button', { onclick: () => g.start('forge') }, 'Звёздная кузница'), h('button', { onclick: () => ui.open('life') }, 'Древо жизни')),
    h('div.mb2', h('button', { onclick: () => ui.open('saves') }, s ? 'Новая игра и сохранения' : 'Песочница и сохранения'), h('button', { onclick: () => ui.open('settings') }, 'Настройки'), h('button', { onclick: () => ui.open('ach') }, 'Достижения'), h('button', { onclick: () => ui.open('help') }, 'Справка'), DESKTOP && h('button', { onclick: () => g.quit() }, 'Выйти из игры')), h('p.mnote', s ? about(s) + '.' : 'Начните с водорода и доберитесь до оганесона.'));
}
function pause(ui) {
  const g = ui.g, S = g.store.s, forge = g.mode === 'forge', B = (t, f, c = '') => h('button' + c, { onclick: f }, t);
  return h('div.sheet.narrow', h('header.mh', h('h2', 'Пауза')), h('div.pz', B('Продолжить', () => ui.close(true), '.pri'), B('Настройки', () => ui.open('settings')), B('Сохранения', () => ui.open('saves')), B('Достижения', () => ui.open('ach')), B('Справка', () => ui.open('help')), B(document.fullscreenElement ? 'Выйти из полного экрана' : 'Полный экран', () => { g.fullscreen(); setTimeout(() => ui.redraw(), 250); }), B('В главное меню', () => g.toMenu()), DESKTOP && B('Выйти из игры', () => g.quit())),
    h('p.dim.pzn', `${about(S)}. ${forge ? 'Состояние галактики не сохраняется, решённые задачи и собранные атомы остаются.' : g.mode === 'bio' ? 'Живой мир существует, пока игра открыта. Открытые эпохи, задачи и награды сохраняются.' : ''} Время в игре: ${time(S.time || 0)}.`));
}
let stab = 'gfx';
function settings(ui) {
  const g = ui.g, p = g.pf.p, body = h('div.set.scroll'), tabs = h('div.seg'), apply = () => { g.applyGfx(); g.pf.save(); };
  const row = (n, c, t) => h('label.srow', h('span', n, t && h('small', t)), c), range = (o, k, a, b, st, fmt, f) => { const out = h('output', fmt(o[k])); return h('div.rg', h('input', { type: 'range', min: a, max: b, step: st, value: o[k], oninput: e => { o[k] = +e.target.value; out.textContent = fmt(o[k]); f?.(); }, onchange: () => g.pf.save() }), out); }, chk = (o, k, f) => h('input', { type: 'checkbox', checked: !!o[k], onchange: e => { o[k] = +e.target.checked; (f || (() => g.pf.save()))(); } }), pct = v => Math.round(v * 100) + ' %';
  const manual = () => { if (p.gfx.preset !== 'my') { p.gfx.preset = 'my'; pre?.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === 'my')); } apply(); }; let pre;
  const draw = () => {
    fill(tabs, [['gfx', 'Графика'], ['snd', 'Звук'], ['ctl', 'Управление'], ['play', 'Игра']].map(([k, n]) => h('button' + (stab === k ? '.on' : ''), { onclick: () => { stab = k; draw(); } }, n)));
    if (stab === 'gfx') fill(body, row('Качество', pre = h('div.seg.small', [['auto', 'Авто'], ['low', 'Низкое'], ['medium', 'Среднее'], ['high', 'Высокое'], ['ultra', 'Ультра'], ['my', 'Своё']].map(([k, n]) => h('button' + (p.gfx.preset === k ? '.on' : ''), { 'data-k': k, onclick: e => { e.preventDefault(); if (k !== 'my') { g.pf.preset(k); apply(); draw(); } } }, n))), 'На «Авто» разрешение само снижается, если кадров мало'), row('Чёткость изображения', range(p.gfx, 'scale', .4, 1.5, .05, pct, manual)), row('Свечение', range(p.gfx, 'bloom', 0, 1.6, .05, pct, manual)), row('Яркость', range(p.gfx, 'exposure', .6, 1.6, .05, pct, apply)), row('Угол обзора в полёте', range(p.gfx, 'fov', 45, 95, 1, v => v + '°')), row('Частиц газа в кузнице', range(p.gfx, 'gas', 800, 6000, 100, v => v, manual), 'Больше частиц — красивее облака, но выше нагрузка на процессор'), row('Размер интерфейса', range(p.gfx, 'ui', .8, 1.4, .05, pct, () => { document.documentElement.style.setProperty('--ui', p.gfx.ui); })), row('Подписи на атомах', chk(p.gfx, 'labels', apply)), row('Меньше вспышек и тряски', chk(p.gfx, 'calm')), row('Показывать частоту кадров', chk(p.gfx, 'fps')), row('Полный экран', h('button', { onclick: e => { e.preventDefault(); g.fullscreen(); } }, keyName(g.pf.key('full')))));
    if (stab === 'snd') { const f = () => g.sound.apply(p.snd); fill(body, row('Общая громкость', range(p.snd, 'master', 0, 1, .05, pct, f)), row('Музыка', range(p.snd, 'music', 0, 1, .05, pct, f), 'Сочиняется на ходу и меняется с областью космоса'), row('Эффекты', range(p.snd, 'sfx', 0, 1, .05, pct, () => { f(); g.sound.atom(1); }), 'Каждый атом звучит своими спектральными линиями, опущенными на 40 октав')); }
    if (stab === 'ctl') fill(body, row('Чувствительность мыши', range(p.ctl, 'sens', .2, 3, .05, pct)), row('Обратная вертикаль', chk(p.ctl, 'invert')), h('div.keysg', ACTIONS.map(([a, n]) => h('div.srow', h('span', n), h('button', { onclick: e => { const b = e.currentTarget; b.textContent = 'Нажмите клавишу'; b.classList.add('on'); b.blur(); g.rebind = c => { if (c !== 'Escape') g.pf.bind(a, c); draw(); ui.refresh(); }; } }, keyName(g.pf.key(a)))))), h('div.srow', h('span', 'Стрелки всегда дублируют движение'), h('button', { onclick: () => { p.ctl.keys = {}; g.pf.save(); draw(); ui.refresh(); } }, 'Вернуть обычные клавиши')));
    if (stab === 'play') fill(body, row('Пауза, когда окно неактивно', chk(p.play, 'blur')), row('Подсказки к заданиям', chk(p.play, 'hints', () => { g.pf.save(); if (g.mode !== 'menu') ui.mission(); })), h('div.srow', h('span', 'Все настройки', h('small', 'Достижения и сохранения останутся')), h('button', { onclick: () => { const d = defaults(); for (const k of ['gfx', 'snd', 'ctl', 'play']) p[k] = d[k]; g.pf.save(); g.sound.apply(p.snd); g.applyGfx(); draw(); } }, 'Сбросить')));
  };
  draw(); return h('div.sheet', head(ui, 'Настройки'), h('div.abar', tabs), body);
}
function saves(ui) {
  const g = ui.g, S = g.store, menu = g.mode === 'menu', sure = {}; if (!menu && !S.ghost) S.save();
  const ask = (k, b, t, f) => { if (sure[k]) return f(); sure[k] = 1; b.textContent = t; b.classList.add('warn'); }, dl = h('textarea', { rows: 4, 'aria-label': 'Код сохранения', placeholder: 'Вставьте сюда код сохранения, чтобы перенести игру с другого компьютера' });
  return h('div.sheet', head(ui, 'Сохранения'), h('div.sv.scroll', SLOTS.map(n => { const s = S.load(n), cur = !menu && n === S.slot && !S.ghost; return h('article' + (cur ? '.cur' : ''), h('div', h('h3', `Ячейка ${n}`, cur && h('small', ' сейчас играете')), h('p', s ? about(s) : 'Пусто'), s && h('p.dim', `Время в игре: ${time(s.time || 0)}${s.saved ? ', сохранено ' + new Date(s.saved).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''}`)),
    h('div.row', s && !cur && h('button.pri', { onclick: () => g.start('continue', n) }, 'Играть'), h('button', { onclick: e => s ? ask('n' + n, e.currentTarget, 'Стереть и начать?', () => g.start('new', n)) : g.start('new', n) }, 'Новая игра'), h('button', { onclick: e => s ? ask('s' + n, e.currentTarget, 'Стереть и начать?', () => g.start('sandbox', n)) : g.start('sandbox', n) }, 'Песочница'), s && !cur && h('button', { onclick: e => ask('d' + n, e.currentTarget, 'Точно удалить?', () => { S.erase(n); ui.redraw(); }) }, 'Удалить'), s && h('button', { onclick: () => { dl.value = btoa(unescape(encodeURIComponent(JSON.stringify(s)))); dl.select(); navigator.clipboard?.writeText(dl.value).then(() => ui.toast(`Код ячейки ${n} скопирован.`, 'good'), () => {}); } }, 'Код для переноса')));
  }), h('div.imp', dl, h('button', { onclick: () => { let s = null; try { s = S.parse(decodeURIComponent(escape(atob(dl.value.trim())))); } catch { /* не код */ } if (!s) { ui.toast('Это не похоже на код сохранения Нуклеосинтеза.', 'bad'); return; } const free = SLOTS.find(n => !S.load(n)); if (!free) { ui.toast('Свободных ячеек нет: сначала удалите одну.', 'bad'); return; } localStorage.setItem('nucleosynthesis-save-' + free, JSON.stringify(s)); ui.toast(`Загружено в ячейку ${free}.`, 'good'); ui.redraw(); } }, 'Загрузить из кода'))));
}
function ach(ui) { const A = ui.g.pf.p.ach, n = ACH.filter(a => A[a.id]).length; return h('div.sheet', head(ui, 'Достижения', h('p', `${n} из ${ACH.length}`)), h('div.achl.scroll', [...ACH].sort((a, b) => !!A[b.id] - !!A[a.id]).map(a => h('div' + (A[a.id] ? '.on' : ''), h('b', a.n), h('span', a.t), A[a.id] && h('small', new Date(A[a.id]).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })))))); }
export const OVERLAYS = { life, table, atlas, map, help, menu, pause, settings, saves, ach };
export { isMetal, pow10, PRESETS };
