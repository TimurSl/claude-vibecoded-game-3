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
  return h('div.sheet', head(ui, 'Перелёт'), h('div.regs', REGIONS.map(r => {
    const open = S.unlock.regions.includes(r.id), cur = r.id === S.region, top = Object.entries(r.mix).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return h('article' + (cur ? '.cur' : '') + (open ? '' : '.locked'), h('img.pic', { src: PIC[r.id], alt: r.n }), h('div', h('h3', r.n), h('p.dim', `${r.kind}, ${r.dist}`), open ? h('p', r.t) : h('p', 'Координаты откроются по ходу заданий.'), open && h('p.mixl', 'Здесь есть: ', top.map(([k]) => MOL[k] ? formula(k) : k).join(', ')), open && !cur && h('button.flyto', { onclick: () => { ui.close(); if (g.mode === 'lab') g.toggleLab(); g.region(r.id); ui.dirty = true; } }, 'Лететь сюда'), cur && h('p.dim', 'Вы здесь')));
  })));
}

function help(ui) {
  const g = ui.g, S = g.store.s, k = (a, b) => [h('dt', a.split(' ').map(x => h('kbd', x))), h('dd', b)];
  return h('div.sheet', head(ui, 'Справка'), h('div.help',
    h('section', h('h3', 'Полёт'), h('dl.keys', k('W A S D', 'движение'), k('Пробел C', 'вверх и вниз'), k('Shift', 'ускорение'), k('Мышь', 'обзор: щёлкните, чтобы захватить курсор, Esc отпускает'), k('ЛКМ', 'удерживать: притянуть атом'), k('E', 'открыть камеру'))),
    h('section', h('h3', 'Камера удержания'), h('dl.keys', k('ЛКМ', 'тянуть атом к атому: связь. Щелчок по атому или связи: карточка'), k('ПКМ', 'вращать вид, колесо приближает'), k('W S', 'нагреть, остудить'), k('D A', 'сжать, разжать. С Shift медленнее'), k('B', 'сборка или реактор'), k('1 … 6', 'инструменты'), k('G', 'забрать всё в хранилище'), k('X', 'разорвать связь или забрать молекулу'), k('Shift+щелчок', 'вынести из хранилища сразу пять'))),
    h('section', h('h3', 'Что здесь по-настоящему'), h('ul',
      h('li', 'Направление каждой реакции считается по ΔG = ΔH − TΔS + ΔnRT·ln P с табличными энтальпиями и энтропиями. Поэтому аммиаку нужно давление, а известняку жар.'),
      h('li', 'Кипение следует уравнению Клапейрона — Клаузиуса, ионизация уравнению Саха, распад молекул энергии связи.'),
      h('li', 'Заряд меняет валентность по принципу изоэлектронности: N⁺ ведёт себя как C, O⁻ как F.'),
      h('li', 'Энергия ядерных реакций получена из измеренных масс 3 400 нуклидов, периоды полураспада из базы NUBASE.'),
      h('li', 'Температуры зажигания выведены из кулоновского барьера по Гамову.'))),
    h('section', h('h3', 'Что упрощено'), h('ul',
      h('li', 'В камере десятки частиц, а не 10²³. Температура и давление заданы полем и управляют вероятностями.'),
      h('li', 'Скорости атомов на экране сжаты, иначе при миллионе градусов ничего не было бы видно. Медленные реакции ускорены.'),
      h('li', 'Редких элементов в туманностях в тысячи раз больше, чем в действительности, а расстояния между частицами в миллиарды раз меньше.'),
      h('li', 'Катализатор представлен одним атомом металла. Настоящему нужна поверхность кристалла.'),
      h('li', 'Валентность VI серы и V фосфора показана по школьной модели с d-орбиталями. Современная квантовая химия описывает её иначе.'),
      h('li', 'Сечения синтеза сверхтяжёлых ядер завышены: в Дубне одно ядро ждали неделями.'))),
    h('section', h('h3', 'Настройки'), h('label.chk', h('input', { type: 'checkbox', checked: !!S.set.sound, onchange: e => { S.set.sound = +e.target.checked; g.sound.set(e.target.checked); g.store.save(); } }), 'Звук: каждый атом звучит своими спектральными линиями, опущенными на 40 октав'), h('button', { onclick: () => { g.store.save(); location.reload(); } }, 'Сохранить и выйти в меню'))));
}

function menu(ui) {
  const g = ui.g, s = g.store.load(), seen = s ? Object.keys(s.seenEl).length : 0, strip = h('canvas.mstrip', { width: 1400, height: 40 }); spectrum(strip, [1, 2, 6, 7, 8, 11, 20, 26]);
  const fresh = k => () => { if (s && k !== 'continue' && !(fresh.sure === k)) { fresh.sure = k; note.textContent = 'Прежнее сохранение будет стёрто. Нажмите ещё раз, чтобы начать заново.'; return; } g.start(k); };
  const note = h('p.mnote', s ? `Сохранение: ${s.sandbox ? 'песочница' : `задание ${Math.min(s.mission + 1, 20)}`}, открыто элементов ${seen} из 118.` : 'Начните с водорода и доберитесь до оганесона.');
  return h('div.menu', h('h1', 'Нуклеосинтез'), strip, h('p.lead', 'Соберите вещество из атомов, а атомы из звёзд.'), h('div.mb', s && h('button.pri', { onclick: () => g.start('continue') }, 'Продолжить'), h('button' + (s ? '' : '.pri'), { onclick: fresh('new') }, 'Новая игра'), h('button', { onclick: fresh('sandbox') }, 'Песочница')), note);
}
export const OVERLAYS = { table, atlas, map, help, menu };
export { isMetal, pow10 };
