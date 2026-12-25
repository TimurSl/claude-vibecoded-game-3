// Экран игры. Всё собрано из клеток таблицы Менделеева: в углу клавиша вместо номера, крупно символ, внизу имя.
// Цвета школьной таблицы: s розовый, p жёлтый, d синий, f зелёный.
import { h, fill, $, fmtT, fmtTC, fmtP, equation, nucEq, spectrum, num, spName } from './dom.js';
import { TPMap, LIMITS } from './tpmap.js';
import { OVERLAYS } from './overlays.js';
import { keyName } from '../game/settings.js';
import { EL, MOL, MOLECULES, MAIN_A, Z_OF, formula, isoText, nuclide, isMetal, chargeText, HC } from '../core/data.js';
import { valences, ROMAN, boxes, oxidation, configText, usedValence, freeValence } from '../core/valence.js';
import { bondEnergy, bondLength, ionicity, bondKind } from '../core/bonds.js';
import { PHASE_RU, allotrope, dissociationT } from '../core/thermo.js';
import { coulombBarrier, excess, halfLifeText, binding } from '../core/nuclear.js';
import { cssColor } from '../render/batch.js';
import { wavelengthRGB } from '../render/chamberView.js';
import { drawCloud, SHELL_COLOR } from '../render/orbitals.js';
import { MISSIONS } from '../game/missions.js';
import { ORIGIN_RU } from '../game/recipes.js';
import { WHO, face } from '../game/people.js';
import { spin } from '../render/molcard.js';
import { BOOM } from '../core/estimate.js';
import { knownSize } from '../core/known.js';
import { KIT, kg } from '../game/open.js';
import { boom } from '../sim/space.js';
import { PHRASES, showCode } from '../net/net.js';

const IC = {
  k_grab: '<path d="M12 3v5M12 21v-4M5 8l3 3M19 8l-3 3"/><circle cx="12" cy="13" r="4"/>', k_heat: '<path d="M12 3c4 4 6 7 6 11a6 6 0 0 1-12 0c0-2 1-4 2.500-5 .3 2 1.200 3 2.200 3.200C10 9 10.500 6 12 3z"/>', k_cool: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M12 6l-2.500-2M12 6l2.500-2M12 18l-2.500 2M12 18l2.500 2"/>', k_spark: '<path d="M13 2 5 13h6l-2 9 9-12h-6z"/>', k_vent: '<path d="M3 9h6v6H3zM9 12h3"/><path d="M14 12c1-3 3-4 5-3 2-1 3 1 2 3 1 2-1 4-3 3-2 1-4 0-4-3z"/>',
  look: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6"/>',
  hand: '<path d="M4 20c5-1 7-4 9-8M20 4l-5 5M9 15l-2-2 7-8 5 5-8 7z"/>', laser: '<path d="M3 21 14 10M14 10l3-7 1 5 4 2-8 0zM17 14l1 3M20 13l2 1"/>', gun: '<circle cx="15" cy="9" r="5.5"/><path d="M12.5 9h5M3 21l7-7M3 16v5h5"/>',
  spark: '<path d="M13 2 5 13h6l-2 9 9-12h-6z"/>', neutron: '<circle cx="16" cy="8" r="3"/><path d="M3 21l8.5-8.5M6 13l2-2M11 18l2-2"/>', accel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M21 12h-5M12 3v5"/>',
};
const icon = k => h('span.ic', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${IC[k]}</svg>` });
const TOOLS = [['hand', 'Пинцет', 'Тяните атом к атому, чтобы связать. Щелчок выделяет, двойной забирает.', 'p'], ['laser', 'Лазер', 'Фотон ионизует атом или рвёт связь.', 's'], ['gun', 'Электроны', 'Добавляет атому электрон.', 'd'], ['spark', 'Разряд', 'Искра через всю камеру.', 'p'], ['neutron', 'Нейтроны', 'Удерживайте на ядре: каждый нейтрон добавляет единицу массы.', 'f'], ['accel', 'Ускоритель', 'Разгоняет ион и сталкивает его с ядром.', 's']];
const TIMES = [[1, '1 с'], [3600, '1 час'], [86400, '1 сутки'], [31556926, '1 год'], [3.1556926e10, '1 000 лет'], [3.1556926e13, '1 млн лет'], [3.1556926e16, '1 млрд лет']];
// Готовые условия: название, К, атм, с какого уровня открыты
const SETS = [['Комната', 295, 1, 1], ['Лёд', 200, 1, 1], ['Кипяток', 380, 1, 1], ['Печь', 1200, 1, 1], ['Автоклав', 720, 300, 1], ['Туманность', 10, 1e-12, 1], ['Плазма', 2.5e4, 1, 2], ['Ядро Солнца', 1.57e7, 2.5e11, 2], ['Красный гигант', 1.6e8, 1e15, 2], ['Предсверхновая', 3.2e9, 1e18, 3]];
const low = t => /[А-ЯЁA-Z(]/.test(t[1] || '') ? t : t[0].toLowerCase() + t.slice(1);
export const cell = (sym, name, key, c, f, o = {}) => h('button.cell' + (o.cls ? '.' + o.cls : ''), { style: { '--c': `var(--${c})` }, title: o.t || name, onclick: f, 'aria-label': name }, key != null && h('kbd', key), h('b', sym), h('span', name));

export class UI {
  constructor(g) {
    this.g = g; this.dirty = false; this.t = 0; this.overlay = null; this.stack = []; this.tab = 'atoms'; this.rtab = 'in'; this.map = new TPMap(g); this.hoverRx = null; this.cloudT = 0; this.calls = []; this.feed = []; this.n = 1; this.sort = 'z'; this.q = ''; this.mk = []; this.root = $('#ui'); this.build();
  }
  build() {
    const g = this.g; this.kb = []; const nav = (s, n, a, c, f) => { const e = cell(s, n, '', c, f); if (a) this.kb.push([e.querySelector('kbd'), a]); else e.querySelector('kbd').textContent = 'Esc'; return e; };
    this.root.append(
      this.eMk = h('div.marks'), this.eTL = h('div.tl', this.eNet = h('div.mates', { hidden: true }), this.eMis = h('div.mis'), this.eQs = h('div.qs'), this.eChat = h('div.chat', { hidden: true })),
      this.eTop = h('nav.topbar', nav('Пл', 'Перелёт', 'map', 'd', () => this.open('map')), nav('Тб', 'Таблица', 'table', 'p', () => this.open('table')), nav('Вщ', 'Вещества', 'atlas', 'f', () => this.open('atlas')), nav('От', 'Открытия', 'finds', 'f', () => this.open('finds')), this.eJr = nav('Жр', 'Журнал', 'journal', 's', () => this.open('journal')), nav('Мс', 'Мастерская', 'shop', 'p', () => this.open('shop')), nav('Пс', 'Поиск', 'find', 'd', () => this.open('find')), nav('Пз', 'Пауза', '', 's', () => this.open('pause')), this.eKv = h('button.kv', { title: 'Кванты: ими платят в мастерской', onclick: () => this.open('shop') })),
      this.eCross = h('div.cross', h('i')), this.eTgt = h('div.tgt'), this.ePick = h('div.picks'), this.eReg = h('div.reg'),
      this.eBar = h('div.fbar', this.eScan = nav('Ск', 'Сканер', 'scan', 'f', () => g.toggleScan()), this.eOpen = nav('Км', 'Камера', 'lab', 'p', () => g.toggleLab()), this.eAuto = nav('Ав', 'Автопилот', 'auto', 'd', () => g.toggleAuto())),
      this.eSay = h('div.sayb', { hidden: true }), this.eKit = h('div.kit'), this.eFire = h('button.fire', { 'aria-label': 'Применить инструмент' }, 'Огонь'), this.eChain = h('div.chain', { hidden: true }), this.eFps = h('div.fps', { hidden: true }), this.eSave = h('div.saved', 'Сохранено'), this.eAch = h('div.achs'),
      this.eLeft = h('section.panel.left', { 'aria-label': 'Хранилище' }, this.eStoreTabs = h('div.tabs'), this.eStoreBar = h('div.sbar'), this.eStore = h('div.store'), this.eIns = h('div.ins')),
      this.eRight = h('section.panel.right', { 'aria-label': 'Условия' }, this.eCond = h('div.cond'), this.eRtabs = h('div.tabs'), this.eList = h('div.list')),
      this.eLab = h('div.labbar'), this.eDock = h('div.dock', this.eOpt = h('div.opt'), this.eTools = h('div.tools')), this.eToast = h('div.toasts', { 'aria-live': 'polite' }), this.eLog = h('div.nlog'), this.eTip = h('div.ctip2', { hidden: true }),
      this.eFound = h('div.found', { hidden: true }), this.eBub = h('div.bub', { hidden: true }), this.eCall = h('div.call', { hidden: true }), this.eJoy = h('div.joy', h('b')), this.ePhoto = h('div.photo', { hidden: true }), this.eModal = h('div.modal', { hidden: true }));
    { const on = e => { e.preventDefault(); Object.assign(g.ptr, { down: true, type: 'fire', x: innerWidth / 2, y: innerHeight / 2 }); }, off = () => { if (g.ptr.type === 'fire') g.ptr.down = false; }; this.eFire.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) this.eFire.addEventListener(n, off); } this.eOpen.classList.add('big'); this.buildCond(); this.buildJoy(); this.buildStoreBar(); this.eBub.addEventListener('click', () => { this.eBub.hidden = true; });
    this.eModal.addEventListener('pointerdown', e => { if (e.target === this.eModal && this.overlay !== 'menu') this.close(); });
  }
  buildCond() {
    const c = this.g.chamber, m = this.map, field = k => { const i = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': k === 'T' ? 'Температура, К' : 'Давление, атм' }); i.addEventListener('change', () => { let v = parseFloat(i.value.replace(',', '.').replace(/\s/g, '')); if (k === 'T' && /[cс]/i.test(i.value)) v += 273.15; if (v > 0) c[k + 'set'] = v; i.blur(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); e.stopPropagation(); }); return i; };
    this.iT = field('T'); this.iP = field('P'); this.iT.title = 'Можно написать и в градусах: 100 C'; this.oT = h('b'); this.oP = h('b');
    const hold = (label, k) => { const b = h('button', label), on = () => this.g.hold.add(k), off = () => this.g.hold.delete(k); b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, off); return b; };
    this.eMode = h('div.seg'); this.eView = h('div.seg.small'); this.eTime = h('label.time'); this.eSets = h('select.sets', { 'aria-label': 'Готовые условия', onchange: e => { const v = e.target.value; e.target.value = ''; e.target.blur(); if (v === 'save') { this.g.pf.p.sets = [[+c.Tset.toPrecision(4), +c.Pset.toPrecision(4)], ...(this.g.pf.p.sets || [])].slice(0, 4); this.g.pf.save(); this.toast('Условия запомнены. Они теперь в этом же списке.', 'good'); this.cond(); return; } if (!v) return; const [T, P] = v.split(';').map(Number); c.Tset = T; c.Pset = P; this.g.sound.ui(); } });
    this.eCond.append(this.eMode, this.condBody = h('div.cbody', this.eView, m.cv, h('div.ro', h('div', h('span', 'Температура, К'), this.iT, this.oT), h('div', h('span', 'Давление, атм'), this.iP, this.oP)), h('div.four', hold('Нагреть', 'forward'), hold('Остудить', 'back'), hold('Сжать', 'right'), hold('Разжать', 'left')), this.eSets), this.eTime);
  }
  buildStoreBar() { const f = h('input', { type: 'text', placeholder: 'Найти в хранилище', 'aria-label': 'Найти в хранилище', oninput: () => { this.q = f.value.trim().toLowerCase(); this.store(); } }); f.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { f.value = this.q = ''; f.blur(); this.store(); } }); this.eN = h('div.seg.small'); this.eStoreBar.append(f, this.eN); this.many(); }
  many() { fill(this.eN, [1, 5, 10].map(k => h('button' + (this.n === k ? '.on' : ''), { title: `Выносить по ${k}`, onclick: () => { this.n = k; this.many(); } }, '×' + k))); }
  buildJoy() { const j = this.eJoy, k = j.firstChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.g.joy = [x / l, y / l]; k.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; }; j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) j.addEventListener(n, () => { id = null; this.g.joy = null; k.style.transform = ''; }); }

  // ------------------------------------------------------------------ обновление
  enter() { this.close(true); this.root.hidden = false; document.body.classList.add('playing'); }
  refresh(full) { const S = this.g.store.s, m = this.g.mode; for (const [k, v] of [['jobs', !!this.g.open?.jv], ['lab', m === 'lab'], ['fly', m === 'fly'], ['forge', !!this.g.big], ['sandbox', S.sandbox]]) this.root.classList.toggle(k, v); for (const [k, a] of this.kb) k.textContent = keyName(this.g.pf.key(a)); if (full) { this.mission(); this.region(); this.cond(); this.quests(); } this.tools(); this.store(); this.inspect(); this.list(); this.modes(); this.hud(); this.labbar(); this.kit(); }
  hud() { const g = this.g, S = g.store.s; fill(this.eKv, h('b', S.sandbox ? '∞' : S.kv), h('span', 'кв')); this.eScan.classList.toggle('on', !!g.scan); this.eAuto.classList.toggle('on', !!g.auto); this.eJr.classList.toggle('new', !!g.readyCount?.()); }
  // Кооператив: кто рядом, реплики и строка ввода
  mates() { const N = this.g.net; this.eNet.hidden = !N.on; if (!N.on) { fill(this.eChat); this.chatEnd(); return; } const L = [[N.color, N.me.name + ' (вы)'], ...N.actors.map(m => [m.color, m.name, m.ping])]; fill(this.eNet, h('button', { title: 'Комната', onclick: () => this.open('net') }, L.map(([c, n]) => h('span', h('i', { style: { background: c } }), n)), L.length < 2 && N.code && h('em', `код ${showCode(N.code)}`)), L.length > 1 && h('button', { title: `Сказать напарникам. Клавиша ${keyName(this.g.pf.key('say'))}`, onclick: () => this.chatOpen() }, 'Сказать')); }
  chatLog() { const N = this.g.net, L = N.chat.slice(-5); fill(this.eChat, L.map(m => { const e = h('p', h('b', { style: { color: m.color } }, m.name), ' ', m.t); return e; })); this.eChat.hidden = false; clearTimeout(this.chl); this.chl = setTimeout(() => { if (!this.saying) this.eChat.hidden = true; }, 9000); }
  chatOpen() {
    const g = this.g, N = g.net; if (!N.on) return; if (this.saying) { this.chatEnd(); return; } this.saying = 1; if (g.locked) { g.expectUnlock = true; document.exitPointerLock(); } g.keys.clear(); if (N.chat.length) this.chatLog(); const send = t => { if (t.trim()) N.say(t); this.chatEnd(); }, i = h('input', { type: 'text', maxlength: 90, placeholder: 'Сказать напарникам', 'aria-label': 'Сказать напарникам', onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') send(i.value); if (e.key === 'Escape') this.chatEnd(); if (!i.value && /^[1-8]$/.test(e.key)) { e.preventDefault(); send(PHRASES[+e.key - 1]); } } });
    fill(this.eSay, i, h('div.phr', PHRASES.map((p, k) => h('button', { onclick: () => send(p) }, h('kbd', k + 1), p))), h('button', { onclick: () => { N.mark(); this.chatEnd(); } }, 'Поставить метку')); this.eSay.hidden = false; i.focus();
  }
  chatEnd() { this.saying = 0; this.eSay.hidden = true; fill(this.eSay); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
  netRedraw() { if (this.overlay === 'net') this.redraw(); if (this.g.net?.on) this.mates(); }
  // Инструменты полёта и то, чем заряжен выпуск
  kit() {
    const g = this.g, O = g.open; if (!O) return; this.eKit.hidden = this.eFire.hidden = !O.on || g.mode !== 'fly'; if (this.eKit.hidden) return; const id = O.ammo, m = id && MOL[id], b = id && boom(id), n = id && (O.jv?.ammo?.[id] > 0 ? O.jv.ammo[id] : g.store.s.sandbox ? '∞' : m ? g.store.s.mols[id] || 0 : g.store.count(Z_OF[id]));
    fill(this.eKit, O.tool === 'vent' && h('div.ammo', h('button', { title: 'Предыдущее вещество. Клавиша [', onclick: () => O.next(-1) }, '‹'), id ? h('button.cur', { title: 'Выбрать вещество из трюма', onclick: () => this.open('hold') }, h('b', formula(id)), h('span', m ? m.n : EL[Z_OF[id]].n), h('em', n), b?.g > 1 && h('small', 'взрывчато')) : h('button.cur', { onclick: () => this.open('hold') }, h('span', 'Трюм пуст')), h('button', { title: 'Следующее вещество. Клавиша ]', onclick: () => O.next(1) }, '›')), h('div.krow', KIT.map(([k, nm, t, c], i) => h('button.cell' + (O.tool === k ? '.on' : '') + (O.jv && !O.jv.kit.includes(k) ? '.off' : ''), { style: { '--c': `var(--${c})` }, title: t, onclick: () => O.use(k) }, h('kbd', i + 1), icon('k_' + k), h('span', nm)))));
  }
  chain(n, E) { fill(this.eChain, h('b', `×${n}`), h('span', h('strong', n > 14 ? 'Семёныч слышал' : n > 7 ? 'Вот это цепочка' : 'Цепочка взрывов'), kg(E))); this.eChain.hidden = false; this.eChain.classList.remove('in'); void this.eChain.offsetWidth; this.eChain.classList.add('in'); clearTimeout(this.chT); this.chT = setTimeout(() => { this.eChain.hidden = true; }, 2600); }
  earn(n) { this.eKv.classList.remove('up'); void this.eKv.offsetWidth; this.eKv.classList.add('up'); this.hud(); const e = h('div.kvf', '+' + n); this.eKv.append(e); setTimeout(() => e.remove(), 1400); }
  labbar() { const g = this.g, b = (t, ti, f, on, dis) => h('button' + (on ? '.on' : ''), { title: ti, disabled: dis, onclick: f }, t); if (g.mode !== 'lab') { fill(this.eLab); return; } fill(this.eLab, b('Отменить', 'Вернуть как было. Ctrl+Z', () => g.undo(), 0, !g.past.length), h('div.seg.small', [[0, '❚❚', 'Остановить время. Клавиша ' + keyName(g.pf.key('freeze'))], [.25, '¼×', 'Замедлить'], [1, '1×', 'Обычная скорость'], [4, '4×', 'Ускорить']].map(([v, t, ti]) => b(t, ti, () => g.setSpeed(v), g.labSpeed === v))), b('Центр', 'Вернуть вид. Клавиша ' + keyName(g.pf.key('follow')), () => g.center()), b('Забрать всё', 'Вернуть всё в хранилище. Клавиша ' + keyName(g.pf.key('collect')), () => g.collectAll()), h('button.redbtn', { title: 'Не нажимать', 'aria-label': 'Красная кнопка. Не нажимать', onclick: e => { e.currentTarget.blur(); g.gags.press(); } })); }
  tick(dt) {
    this.t += dt; const g = this.g; this.eFps.hidden = !g.pf.p.gfx.fps; if (g.pf.p.gfx.fps && (this.ft = (this.ft || 0) - dt) < 0) { this.ft = .5; this.eFps.textContent = Math.round(g.fps || 60) + ' к/с'; } if (this.bubT > 0 && (this.bubT -= dt) <= 0) this.eBub.hidden = true; if (this.callT > 0 && !this.overlay && (this.callT -= dt) <= 0) this.hang();
    if (g.mode === 'menu') return; if ((this.qt = (this.qt || 0) - dt) < 0) { this.qt = .5; this.quests(); } if (g.big) { if (!this.overlay) g.big.ui.tick(dt); this.dirty = false; return; }
    if (g.mode === 'lab' && !this.overlay) {
      this.dt = (this.dt || 0) - dt; if (this.dt < 0) { this.dt = .1; this.readouts(); this.map.draw(null, this.hoverRx); } this.lt = (this.lt || 0) - dt; if (this.lt < 0) { this.lt = .45; this.list(); }
      if (g.sel && this.cloudCv?.isConnected) { this.cloudT += dt; if ((this.ct = (this.ct || 0) - dt) < 0) { this.ct = .05; drawCloud(this.cloudCv, g.sel.z, g.sel.q + g.sel.strip, this.cloudT); } } this.previewTip(); this.hoverTip();
    } else if (!this.eTip.hidden) this.eTip.hidden = true;
    if (this.fdT > 0 && !this.eFound.contains(document.activeElement) && (this.fdT -= dt) <= 0) this.eFound.hidden = true; this.marks(); if (this.dirty) { this.dirty = false; this.store(); this.labbar(); if (g.mode === 'lab') { this.list(); this.inspect(); } }
  }
  region() { const r = this.g.reg; if (!r) return; fill(this.eReg, h('strong', r.n), h('span', r.kind), h('span.cnd', r.dens && `${fmtT(r.T)}, ${r.dens}`)); }

  // ------------------------------------------------------------------ задания
  // Площадка: полигон или смена. Показывается на месте задания
  job() {
    const v = this.g.open?.jv; if (!v) return; const key = JSON.stringify([v.title, v.goals, v.time, v.left, v.pay, v.hp, v.tk, v.ev, v.flare, v.calm, v.over, v.ammo, v.sp]); if (key === this.jobKey) return; this.jobKey = key; if (this.kitKey !== JSON.stringify([v.ammo, v.kit])) { this.kitKey = JSON.stringify([v.ammo, v.kit]); this.kit(); } this.eMis.className = 'mis job ' + v.k;
    const mm = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    if (v.k === 'poly') { fill(this.eMis, h('header', h('h3', v.title), h('b.clk', mm(v.time))), h('p', v.text), h('ul', v.goals.map(([t, a, n]) => h('li' + (a >= n ? '.ok' : ''), h('i'), h('span', t), n > 1 && h('b', `${num(a, 3)}/${n}`)))), h('p.dim', v.stars.map((s, i) => [i ? ', ' : 'Ещё две звезды: ', low(s)])), h('div.row', h('button', { onclick: () => this.g.open.retry() }, h('kbd', 'Backspace'), 'Заново'), h('button', { onclick: () => this.open('poly') }, 'Задачи'))); return; }
    fill(this.eMis, h('header', h('h3', v.title), h('b.clk' + (v.left < 20 ? '.hot' : ''), mm(v.left))), h('div.quo', { style: { '--k': Math.min(1, v.pay / v.quota) } }, h('b', v.pay), h('span', `из ${v.quota} по плану`)), h('div.quo.hp' + (v.hurt ? '.hurt' : ''), { style: { '--k': v.hp / v.hp0 } }, h('b', v.hp), h('span', 'прочность кольца')), h('ul.tks', v.tk.map(t => h('li', h('b', formula(t.id)), h('span', t.t, h('small', t.gas ? 'газ, принести облаком или выпустить из трюма' : t.hot ? `жидким, горячее ${t.hot} К` : t.cold ? `твёрдым, холоднее ${t.cold} К` : 'глыбы')), h('em', `${num(t.got, 2)}/${t.n}`), h('strong', '+' + t.pay)))), v.ev && h('p.evt', { meteor: 'Метеорный поток', flare: v.flare ? 'Вспышка: всё греется' : 'Сейчас будет вспышка', leak: 'Утечка гремучего газа у кольца', calm: `Инспектор на борту: ${v.calm} с без взрывов`, duck: 'Ищите золотую уточку' }[v.ev.k]));
  }
  mission() {
    if (this.g.open?.jv) { this.jobKey = ''; this.job(); return; } this.eMis.className = 'mis'; const S = this.g.store.s; if (S.sandbox) { fill(this.eMis); return; } const m = MISSIONS[S.mission]; if (!m) { fill(this.eMis, h('h3', 'Сюжет пройден'), h('p', 'Поручения и заказы ждут в журнале.')); return; }
    const hint = this.hintFor === S.mission, hints = this.g.pf.p.play.hints, small = !!this.g.pf.p.play.mini;
    fill(this.eMis, h('header', h('i.ix', S.mission + 1), h('h3', m.n), h('button.fold', { title: small ? 'Развернуть' : 'Свернуть', 'aria-label': small ? 'Развернуть задание' : 'Свернуть задание', onclick: () => { this.g.pf.p.play.mini = small ? 0 : 1; this.g.pf.save(); this.mission(); } }, small ? '+' : '−')), !small && h('p', m.t), h('ul', m.goals.map(q => { const [a, n] = q.f(S, this.g.pf.p); return h('li' + (a >= n ? '.ok' : ''), h('i'), h('span', q.n), n > 1 && h('b', `${a}/${n}`)); })), !small && h('div.row', !!hints && h('button.link', { onclick: () => { this.hintFor = hint ? null : S.mission; this.mission(); } }, hint ? 'Скрыть подсказку' : 'Подсказка'), h('span.rew', 'Откроет: ' + m.reward)), !small && hint && h('p.hint', m.hint));
  }
  missionDone(m) { this.toast([h('strong', `Задание выполнено: ${m.n}`), h('span', 'Открыто: ' + m.reward)], 'win', 6500); }
  goalText(q) { return q.id ? [MOL[q.id] ? formula(q.id) : q.id] : [q.n]; }
  quests() {
    const g = this.g, S = g.store.s; if (g.mode === 'menu' || !g.quests) return; if (g.open?.jv) { if (this.qkey !== 'job') { this.qkey = 'job'; fill(this.eQs); } return; } const rows = [], add = (who, t, L, ready, f, k) => rows.push({ key: k + t + L.map(q => q.v[0]).join() + ready, el: () => h('div.qrow' + (ready ? '.rdy' : ''), h('span.face', { html: face(who) }), h('div', h('b', t), h('small', L.map((q, i) => [i ? ', ' : '', h('span' + (q.v[0] >= q.v[1] ? '.ok' : ''), this.goalText(q), q.v[1] > 1 && ` ${q.v[0]}/${q.v[1]}`)]))), ready && f && h('button', { onclick: f }, 'Отдать')) });
    for (const { c, q, s } of g.quests.active) if (!s.off) add(c.who, q.n, g.quests.goals(q, s), g.quests.ready(q, s), q.want && (() => g.quests.turn(c.id)), c.id); for (const o of [S.day && !S.day.end ? S.day.o : null, ...S.ord]) if (o?.pin) add('met', o.f, g.orders.goal(o), g.orders.ready(o), () => g.orders.turn(o), 'o' + o.id); for (const id of S.pin || []) { const n = g.recipe(id); rows.push({ key: 'p' + id + n.map(x => x.have).join(), el: () => h('div.qrow.pin', h('span.face.f2', formula(id)), h('div', h('b', MOL[id].n), h('small', n.map((x, i) => [i ? ', ' : '', h('span' + (x.have >= x.need ? '.ok' : ''), `${EL[x.z].s} ${Math.min(x.have, x.need)}/${x.need}`)]))), h('button', { title: 'Больше не показывать', onclick: () => g.pin(id) }, '×')) }); }
    const key = rows.map(r => r.key).join('|') + g.mode; if (key === this.qkey) return; this.qkey = key; const lim = g.mode === 'lab' ? 2 : innerWidth < 821 ? 1 : 5; fill(this.eQs, rows.slice(0, lim).map(r => r.el()), rows.length > lim && h('button.link', { onclick: () => this.open('journal') }, `Ещё ${rows.length - lim} в журнале`)); this.hud();
  }
  cond() {
    const g = this.g, u = g.store.s.unlock; this.condBody.hidden = !u.cond; if (!u.cond) fill(this.eMode, h('p.lock', 'Нагрев и давление откроются после сборки воды.')); if (u.cond < 2) this.map.view = 'chem'; this.eView.hidden = u.cond < 2; fill(this.eView, ...[['chem', 'Химия'], ['star', 'Звёзды']].map(([k, n]) => h('button' + (this.map.view === k ? '.on' : ''), { onclick: () => { this.map.view = k; this.map.key = ''; this.cond(); this.list(); } }, n)));
    fill(this.eSets, h('option', { value: '' }, 'Готовые условия'), SETS.filter(x => u.cond >= x[3] && x[1] <= LIMITS[u.cond][1] && x[2] <= LIMITS[u.cond][3]).map(([n, T, P]) => h('option', { value: T + ';' + P }, `${n}: ${fmtT(T)}, ${fmtP(P)}`)), (g.pf.p.sets || []).filter(([T, P]) => u.cond && T <= LIMITS[u.cond][1] && P <= LIMITS[u.cond][3]).map(([T, P]) => h('option', { value: T + ';' + P }, `Моё: ${fmtT(T)}, ${fmtP(P)}`)), h('option', { value: 'save' }, 'Запомнить нынешние')); this.eSets.value = '';
    this.eTime.hidden = !u.time; if (u.time) { const s = h('select', { onchange: e => { this.g.setTime(+e.target.value); e.target.blur(); } }, TIMES.map(([v, n]) => h('option', { value: v, selected: this.g.chamber.timeScale === v }, n))); fill(this.eTime, 'За секунду проходит', s); } this.modes();
  }
  modes() { const g = this.g, u = g.store.s.unlock; if (!u.cond) return; fill(this.eMode, ...[[false, 'Сборка', 'Атомы удерживает оптическая патока. Связи появляются только вручную.'], [true, 'Реактор', 'Атомы движутся свободно. Работают нагрев, давление и реакции.']].map(([v, n, t]) => h('button' + (g.chamber.reactor === v ? '.on' : ''), { title: t + ' Клавиша ' + keyName(g.pf.key('mode')), onclick: () => g.setReactor(v) }, n))); this.condBody.classList.toggle('dim', !g.chamber.reactor); }
  readouts() { const c = this.g.chamber; const set = (i, v) => { if (document.activeElement !== i) i.value = v; }; const f = v => v >= 1e5 || v < .01 ? v.toExponential(1).replace('e+', 'e').replace('.', ',') : num(v, 4); set(this.iT, f(c.Tset)); set(this.iP, f(c.Pset)); fill(this.oT, 'сейчас ' + (c.T < 6000 ? fmtTC(c.T) : fmtT(c.T))); fill(this.oP, 'сейчас ' + fmtP(c.P)); }

  // ------------------------------------------------------------------ хранилище
  store() {
    const g = this.g, S = g.store.s, box = S.sandbox, q = this.q, tabs = [['atoms', 'Атомы'], ['mols', 'Вещества'], ['print', 'Сборщик']]; this.eStoreBar.hidden = false;
    fill(this.eStoreTabs, ...tabs.map(([k, n]) => h('button' + (this.tab === k ? '.on' : ''), { onclick: () => { this.tab = k; this.store(); } }, n)), this.tab !== 'print' && h('button.all', { title: 'Порядок', onclick: () => { this.sort = { z: 'n', n: 'new', new: 'z' }[this.sort]; this.store(); } }, { z: '№', n: 'шт.', new: 'А–Я' }[this.sort]));
    const top = this.eStore.scrollTop; let kids; const by = this.sort;
    if (this.tab === 'atoms') {
      let l = box ? EL.slice(1).map(e => [e.z, MAIN_A[e.z], '']) : Object.entries(S.atoms).map(([k, n]) => [...k.split('-').map(Number), n]); l = l.filter(([z]) => !q || EL[z].n.toLowerCase().includes(q) || EL[z].s.toLowerCase().startsWith(q)).sort((a, b) => by === 'n' ? b[2] - a[2] : by === 'new' ? EL[a[0]].n.localeCompare(EL[b[0]].n) : a[0] - b[0] || (b[1] === MAIN_A[b[0]]) - (a[1] === MAIN_A[a[0]]) || a[1] - b[1]);
      kids = l.map(([z, a, n]) => this.chip(cssColor(z), a === MAIN_A[z] ? EL[z].s : z === 1 && a < 4 ? 'DT'[a - 2] : isoText(z, a), n, `${EL[z].n}-${a}${nuclide(z, a)?.t ? ', период полураспада ' + halfLifeText(nuclide(z, a).t) : ''}`, at => g.putAtom(z, a, at), 'el', () => { g.proj = [z, a]; this.tools(); }, z));
      if (box) kids.push(h('form.iso', { onsubmit: e => { e.preventDefault(); const i = e.target.firstChild, m = i.value.trim().match(/^([A-Za-z]{1,2})\s*-?\s*(\d+)$/), z = m && Z_OF[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()]; if (z && nuclide(z, +m[2])) { g.putAtom(z, +m[2]); i.value = ''; } else this.toast('Такого нуклида нет в базе NUBASE. Формат: Ca-48.', 'bad'); } }, h('input', { type: 'text', placeholder: 'Любой изотоп: Ca-48', 'aria-label': 'Добавить изотоп' }), h('button', 'Добавить')));
      if (!l.length) kids = [h('p.empty', q ? 'Такого в хранилище нет.' : `Пусто. Закройте камеру (${keyName(g.pf.key('lab'))}) и поймайте несколько атомов.`)];
    } else if (this.tab === 'mols') {
      const l = (box ? [...g.finds.on, ...MOLECULES.filter(m => m.tag !== 'ион')].map(m => [m.id, '']) : Object.entries(S.mols).filter(([id]) => MOL[id])).filter(([id]) => !q || MOL[id].n.toLowerCase().includes(q) || id.toLowerCase().includes(q)).sort((a, b) => by === 'n' ? b[1] - a[1] : by === 'new' ? MOL[a[0]].n.localeCompare(MOL[b[0]].n) : 0);
      kids = l.map(([id, n]) => this.chip(null, formula(id), n, MOL[id].n, at => g.putMol(id, at), 'mol')); if (!l.length) kids = [h('p.empty', q ? 'Такого в хранилище нет.' : 'Здесь появятся молекулы, которые вы поймаете или соберёте и заберёте из камеры.')];
    } else {
      const l = [...g.finds.on, ...MOLECULES].filter(m => (box || m.own || S.seenMol[m.id]) && (!q || m.n.toLowerCase().includes(q) || m.id.toLowerCase().includes(q))).map(m => ({ m, can: g.canPrint(m.id) })).sort((a, b) => b.can - a.can || a.m.a.length - b.m.a.length);
      kids = [h('p.empty', 'Сборщик складывает из ваших атомов то, что вы уже получали.'), ...l.map(({ m, can }) => this.chip(null, formula(m.id), can > 99 ? '' : can || 'нет атомов', m.n, at => g.assemble(m.id, at), 'mol' + (can ? '' : '.no')))];
    }
    fill(this.eStore, ...kids); this.eStore.scrollTop = top;
  }
  chip(color, text, n, title, put, cls = '', alt, Z) {
    const e = h('button.chip' + (cls ? '.' + cls : ''), { title, style: Z ? { '--b': `var(--${EL[Z].b})` } : {} }, Z && h('small', Z), color && h('i', { style: { '--c': color } }), h('b', text), n !== '' && h('span', n)); let g0 = null;
    e.addEventListener('pointerdown', ev => { if (ev.button) return; g0 = { x: ev.clientX, y: ev.clientY }; e.setPointerCapture(ev.pointerId); });
    e.addEventListener('pointermove', ev => { if (!g0) return; if (!g0.g && Math.hypot(ev.clientX - g0.x, ev.clientY - g0.y) > 7) { g0.g = h('div.ghost', color && h('i', { style: { '--c': color } }), text); document.body.append(g0.g); } if (g0.g) { g0.g.style.left = ev.clientX + 'px'; g0.g.style.top = ev.clientY + 'px'; } });
    const end = ev => { if (!g0) return; const d = g0; g0 = null; if (d.g) { d.g.remove(); if (ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY) === this.g.cv) { this.g.ptr.x = ev.clientX; this.g.ptr.y = ev.clientY; const p = this.g.under(this.g.orbit.dist); put([p.x, p.y, p.z]); } } else if (ev.type === 'pointerup') { if (ev.altKey && alt) return alt(); for (let i = ev.shiftKey ? 5 : this.n; i > 0; i--) if (!put()) break; } };
    e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); e.addEventListener('keydown', ev => { if (ev.key === 'Enter') put(); }); return e;
  }

  // ------------------------------------------------------------------ содержимое и прогноз реакций
  kindKey(m) { return (m.id && !m.atom ? m.id : m.f) + (m.atom ? '-' + m.atoms[0].a + '-' + m.q : ''); }
  list() {
    const g = this.g, c = g.chamber; if (g.mode !== 'lab') return; const poss = c.atoms.length ? c.possible(false).filter(p => this.useful(p)).sort((a, b) => b.ready - a.ready || a.lack.length - b.lack.length || a.need.length - b.need.length) : [];
    if (g.store.s.unlock.cond) this.map.windows(this.map.view === 'chem' ? poss : []);
    fill(this.eRtabs, ...[['in', `В камере${c.mols.length ? ': ' + c.mols.length : ''}`], ['rx', `Что может произойти${poss.length ? ': ' + poss.length : ''}`]].map(([k, n]) => h('button' + (this.rtab === k ? '.on' : ''), { onclick: () => { this.rtab = k; this.lkey = ''; this.list(); } }, n)));
    if (this.rtab === 'in') {
      const by = new Map(); for (const m of c.mols) { if (m.id === 'n') continue; const k = this.kindKey(m); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
      const rows = [...by].sort((a, b) => b[1].length - a[1].length).slice(0, 40).map(([k, l]) => { const m = l[0], t = m.atoms[0]; const ph = c.reactor ? c.phaseOf(m) : null; let st = ph ? PHASE_RU[ph] : ''; if (ph === 'solid' && m.atom) st = allotrope(t.z, c.T, c.P) || st; else if (m.atom && t.strip) st = 'ион ' + chargeText(Math.round(l.reduce((s, x) => s + x.atoms[0].strip, 0) / l.length)); else if (m.free && !(m.atom && isMetal(t.z))) st = (m.id ? 'радикал' : 'не достроена') + ', свободных связей ' + m.free;
        return [k + l.length + st, () => h('div.sp', m.atom && h('i', { style: { '--c': cssColor(t.z) } }), h('b', m.atom ? (t.a === MAIN_A[t.z] ? m.f : isoText(t.z, t.a) + chargeText(m.q)) : m.f), l.length > 1 && h('em', '×' + l.length), h('span', m.name, st && h('small', st)), m.free > 0 && !m.q && (!m.atom || [5, 6, 7, 8, 14, 15, 16].includes(t.z)) && !isMetal(t.z) && h('button', { title: 'Закрыть свободные связи водородом из хранилища', onclick: () => g.hydrate(m) }, '+H'), m.id && !m.q && h('button', { title: 'Вынести ещё одну такую', onclick: () => m.atom ? g.putAtom(t.z, t.a) : g.assemble(m.id) }, 'Ещё'), h('button', { title: 'Забрать в хранилище', onclick: () => g.collectKind(k) }, 'Забрать'))]; });
      const key = 'in' + rows.map(r => r[0]).join('|'); if (key === this.lkey) return; this.lkey = key; fill(this.eList, ...(rows.length ? rows.map(r => r[1]()) : [h('p.empty', 'Камера пуста. Щёлкните по атому в хранилище или перетащите его в пространство.')]));
    } else {
      const key = 'rx' + poss.map(p => p.r.id + JSON.stringify(p.need.map(n => [n.k, n.v?.toPrecision?.(2)])) + p.lack).join('|') + c.reactor; if (key === this.lkey) return; this.lkey = key;
      fill(this.eList, ...(poss.length ? poss.slice(0, 14).map((p, i) => this.rxRow(p, i)) : [h('p.empty', 'Для этих веществ каталог реакций молчит. Добавьте другие: например, H₂ и O₂.')]));
    }
  }
  useful(p) { return !(p.r.C60 || p.r.l.C === 60 && this.g.chamber.counts().C < 20); }
  rxRow(p) {
    const g = this.g, k = g.known(p.r), tips = []; for (const [id, n] of p.lack) tips.push(h('li', `не хватает: ${n > 1 ? n + ' ' : ''}${spName(id)}`));
    for (const n of p.need) tips.push(h('li', { heat: () => `нагрейте выше ${fmtTC(n.v)}`, cool: () => `остудите ниже ${fmtTC(n.v)}`, press: () => `сожмите выше ${fmtP(n.v)}`, expand: () => `разредите ниже ${fmtP(n.v)}`, cat: () => 'добавьте катализатор: ' + n.v.map(spName).join(', '), spark: () => 'дайте разряд' }[n.k]()));
    if (p.r.spark && p.r.only !== 'spark' && p.need.length) tips.push(h('li.or', 'или дайте разряд')); if (p.ready && !g.chamber.reactor) tips.push(h('li', 'включите режим «Реактор»')); const run = p.ready && g.chamber.reactor;
    return h('div.rx' + (p.ready ? '.go' : ''), { onpointerenter: () => { this.hoverRx = p.r.id; }, onpointerleave: () => { this.hoverRx = null; } }, h('div', equation(p.r, !k)), h('small', k ? p.r.n : 'Ещё не проводилась', p.r.dH ? h('span', `ΔH ${p.r.dH > 0 ? '+' : '−'}${Math.abs(Math.round(p.r.dH))} кДж`) : null), h('ul', run ? h('li.yes', 'идёт') : tips), !run && h('button.prep', { title: 'Добавить недостающее из хранилища, выставить температуру и давление', onclick: () => g.prepare(p.r) }, 'Подготовить'));
  }

  // ------------------------------------------------------------------ карточка атома и связи
  inspect() {
    const g = this.g, a = g.sel, k = g.selBond, E = this.eIns; if (g.mode !== 'lab' || !a && !k) { fill(E); E.hidden = true; return; } E.hidden = false;
    if (k) {
      const D = bondEnergy(k.a.z, k.b.z, k.order), i = ionicity(k.a.z, k.b.z), s = [EL[k.a.z].s, EL[k.b.z].s], sg = ['', '−', '=', '≡'][k.order];
      const can = k.order < 3 && freeValence(k.a) && freeValence(k.b);
      fill(E, h('header', h('b.big', s.join(sg)), h('span', `связь ${bondKind(k.a.z, k.b.z, k.a.q, k.b.q)}`)), h('dl', h('dt', 'Энергия'), h('dd', `${D} кДж/моль`), h('dt', 'Длина'), h('dd', `${num(bondLength(k.a.z, k.b.z, k.order), 3)} Å`), h('dt', 'Ионность'), h('dd', `${Math.round(i * 100)} %`), h('dt', 'Рвётся светом'), h('dd', `короче ${Math.floor(119627 / D)} нм`), h('dt', 'Рвётся теплом'), h('dd', `около ${fmtT(dissociationT(D, g.chamber.P))}`)),
        h('div.row', h('button', { disabled: !can && k.order === 1, onclick: () => { g.cycle(k); this.inspect(); } }, can ? 'Поднять порядок' : 'Сделать одинарной'), h('button.warn', { onclick: () => g.cut(k) }, 'Разорвать'))); return;
    }
    const e = EL[a.z], n = nuclide(a.z, a.a), v = valences(a.z, a.q), used = usedValence(a), ox = oxidation(a), m = a.mol, metal = isMetal(a.z); this.cloudCv = h('canvas.cloud', { width: 220, height: 220 }); const sp = h('canvas.spec', { width: 440, height: 14 }); spectrum(sp, [a.z]);
    const u = g.store.s.unlock;
    fill(E, h('header', this.cloudCv, h('div', h('b.big', isoText(a.z, a.a) + chargeText(a.q)), h('span', e.n), h('small', configText(a.z, a.q)))), e.l && sp,
      h('div.boxes', boxes(a.z, a.q, a.vi).map(x => h('div', h('span', x.s), x.c.map(c => h('i' + (c === 1 ? '.one' : ''), { style: { '--k': SHELL_COLOR[x.s[1]] } }, ['', '↑', '↑↓'][c]))))),
      h('div.val', h('span', 'Валентность'), v.map((x, i) => h('button' + (Math.min(a.vi, v.length - 1) === i ? '.on' : ''), { disabled: x < used && i !== a.vi, title: x < used ? 'Меньше, чем уже занято связями' : i ? 'Возбуждённое состояние' : 'Основное состояние', onclick: () => { g.valence(a, i); this.inspect(); } }, ROMAN[x] || x))),
      h('dl', h('dt', 'Степень окисления'), h('dd', ox > 0 ? '+' + ox : ox < 0 ? '−' + -ox : '0'), h('dt', 'Свободных связей'), h('dd', a.strip ? 'плазма' : a.free), h('dt', 'Ионизация'), h('dd', e.ie[a.q + a.strip] ? num(e.ie[a.q + a.strip]) + ' эВ' : 'нет данных'), h('dt', 'Ядро'), h('dd', `${a.z} p, ${a.a - a.z} n, ${n?.t ? 'T½ ' + halfLifeText(n.t) : 'стабильно'}`), u.neutron ? [h('dt', 'Связь нуклона'), h('dd', num(binding(a.z, a.a), 3) + ' МэВ')] : null, h('dt', 'Происхождение'), h('dd', ORIGIN_RU[e.o][0])),
      !m.atom && h('p.mol', h('b', m.f), ' ', m.name + (m.t ? '. ' + m.t.t : m.free ? `: свободных связей ${m.free}` : '')),
      h('div.row', !!u.laser && h('button', { title: 'Отдать электрон лазеру: выставляет подходящую длину волны', onclick: () => { const I = a.q < 0 ? Math.max(.1, e.ea) : e.ie[a.q]; if (!I) return; g.nm = Math.max(1, Math.floor(HC / I)); g.laserAtom(a); this.tools(); } }, 'Отнять e⁻'), !!u.laser && h('button', { onclick: () => g.electron(a) }, 'Добавить e⁻'), h('button', { onclick: () => g.collectMol(m) }, metal || m.atom ? 'Забрать' : 'Забрать молекулу')));
  }
  previewTip() {
    const p = this.g.preview; if (!p) { this.eTgt.classList.remove('lab'); if (this.g.mode === 'lab') fill(this.eTgt); return; } const i = p.info, s = [EL[p.a.z].s, EL[p.b.z].s];
    const t = i.ok ? { pair: () => `${s.join(['', '−', '=', '≡'][i.order])}, ${i.E} кДж/моль, ${bondKind(p.a.z, p.b.z)}`, raise: () => `кратность связи станет ${i.order}`, ion: () => 'ионы обменяются электроном', proton: () => 'протон сядет на неподелённую пару', dative: () => 'донорно-акцепторная связь', lewis: () => 'пара электронов займёт пустую орбиталь', add: () => `присоединение: π-связь раскроется${i.E < i.cost ? `, пинцет затратит ${Math.round(i.cost - i.E)} кДж/моль` : ''}` }[i.kind]() : i.why;
    this.eTgt.className = 'tgt lab' + (i.ok ? ' ok' : ' no'); fill(this.eTgt, t); const z = this.g.pf.p.gfx.ui; this.eTgt.style.left = this.g.ptr.x / z + 'px'; this.eTgt.style.top = this.g.ptr.y / z + 'px';
  }
  hoverTip() {
    const g = this.g, a = g.hover, k = g.hoverB, e = this.eTip; if (g.held || g.orb || g.ptr.type === 'touch' || !a && !k || g.preview) { e.hidden = true; this.tk = ''; return; } const z = g.pf.p.gfx.ui; e.hidden = false; e.style.transform = `translate(${g.ptr.x / z + 16}px,${g.ptr.y / z + 16}px)`; const key = a ? 'a' + a.id + a.q + a.free + a.mol.id : 'b' + k.id + k.order; if (key === this.tk) return; this.tk = key;
    if (a) fill(e, h('b', isoText(a.z, a.a) + chargeText(a.q)), h('span', EL[a.z]?.n || 'Нейтрон'), h('small', a.mol.atom ? a.free ? `свободных связей ${a.free}` : '' : `в составе: ${low(a.mol.name)}`)); else fill(e, h('b', [EL[k.a.z].s, EL[k.b.z].s].join(['', '−', '=', '≡'][k.order])), h('span', `${bondEnergy(k.a.z, k.b.z, k.order)} кДж/моль`), h('small', 'правая кнопка разорвёт'));
  }

  // ------------------------------------------------------------------ инструменты
  tools() {
    const g = this.g, u = g.store.s.unlock, open = { hand: 1, laser: u.laser, gun: u.laser, spark: u.spark, neutron: u.neutron, accel: u.accel };
    fill(this.eTools, ...TOOLS.map(([k, n, t, c], i) => { const e = h('button.cell' + (g.tool === k ? '.on' : '') + (open[k] ? '' : '.locked'), { style: { '--c': `var(--${c})` }, title: open[k] ? t : 'Откроется по ходу заданий', onclick: () => g.useTool(k) }, h('kbd', i + 1), icon(k), h('span', open[k] ? n : 'Закрыто')); return e; }));
    const o = this.eOpt; fill(o); if (g.mode !== 'lab') return;
    if (g.tool === 'laser') { const val = h('output'), dot = h('i.dot'), up = () => { const E = HC / g.nm; val.textContent = `${g.nm < 10 ? num(g.nm, 2) : Math.round(g.nm)} нм, ${num(E)} эВ, ${Math.round(E * 96.485)} кДж/моль`; dot.style.background = `rgb(${wavelengthRGB(g.nm).map(v => Math.round(v * 255))})`; }, r = h('input', { type: 'range', min: 0, max: 1000, value: Math.round(1000 * Math.log(g.nm) / Math.log(1100)), 'aria-label': 'Длина волны лазера', oninput: e => { g.nm = Math.max(1, 1100 ** (e.target.value / 1000)); up(); } }); up(); fill(o, dot, 'Длина волны', r, val); } else if (g.tool === 'accel') {
      const l = g.store.s.sandbox ? [[1, 1], [2, 4], [5, 11], [6, 12], [7, 15], [8, 18], [10, 22], [20, 48], [24, 54], [26, 58], [28, 62], [28, 64], [30, 70]] : Object.keys(g.store.s.atoms).map(k => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (g.proj && !l.some(p => p[0] === g.proj[0] && p[1] === g.proj[1])) (g.store.s.sandbox ? l.push(g.proj) : g.proj = null); g.proj ||= l.find(p => p[0] === 20 && p[1] === 48) || l[0] || null;
      const val = h('output'), up = () => { const t = g.sel, p = g.proj; let s = `${Math.round(g.beamE)} МэВ`; if (t && p) { const V = coulombBarrier(p[0], p[1], t.z, t.a), Ec = g.beamE * t.a / (t.a + p[1]), Ex = t.z + p[0] <= 118 ? Ec + excess(p[0], p[1]) + excess(t.z, t.a) - excess(t.z + p[0], t.a + p[1]) : null; s += `; барьер ${isoText(t.z, t.a)}: ${Math.round(V * (t.a + p[1]) / t.a)} МэВ${Ec > V * .94 && Ex != null ? `, возбуждение ${Math.round(Ex)} МэВ` : ', не хватает'}`; } else s += '; щёлкните по мишени'; val.textContent = s; };
      const r = h('input', { type: 'range', min: 0, max: 1000, value: Math.round(1000 * Math.log(g.beamE) / Math.log(450)), 'aria-label': 'Энергия пучка', oninput: e => { g.beamE = Math.max(1, 450 ** (e.target.value / 1000)); up(); } }); this.accUp = up; up();
      fill(o, 'Снаряд', h('select', { onchange: e => { g.proj = e.target.value.split('-').map(Number); e.target.blur(); up(); } }, l.map(p => h('option', { value: p.join('-'), selected: g.proj && p[0] === g.proj[0] && p[1] === g.proj[1] }, isoText(p[0], p[1])))), r, val);
    } else if (g.tool === 'hand') fill(o, 'Новая связь', h('div.seg.small', [[0, 'какая получится', 'Наибольшая, на которую хватит свободных валентностей'], [1, '−', 'Всегда одинарная: удобно для цепей и колец'], [2, '=', 'Двойная, если хватает валентностей'], [3, '≡', 'Тройная, если хватает валентностей']].map(([k, n, t]) => h('button' + (g.order === k ? '.on' : ''), { title: t, onclick: () => { g.order = k; g.sound.ui(); this.tools(); } }, n))), h('span.dim', 'щелчок выделяет, двойной забирает')); else fill(o, TOOLS.find(t => t[0] === g.tool)[2]);
  }

  // ------------------------------------------------------------------ полёт
  target(it) { if (this.g.mode !== 'fly') return; if (it === this.lastT && it?.name === this.lastN) return; this.lastT = it; this.lastN = it?.name; this.eTgt.className = 'tgt'; this.eTgt.style.left = this.eTgt.style.top = ''; this.root.classList.toggle('aimed', !!it); fill(this.eTgt, ...(it ? [it.f && h('b', it.f), h('span', it.name)] : [])); }
  pickup(p) { const id = p.f, o = this.ePick.firstChild; if (o && o.dataset.id === id && !o.classList.contains('out')) { o.dataset.n = +o.dataset.n + 1; o.querySelector('em').textContent = '×' + o.dataset.n; clearTimeout(o.t1); clearTimeout(o.t2); this.fade(o); return; } const e = h('div', { 'data-id': id, 'data-n': 1 }, !p.mol && h('i', { style: { '--c': cssColor(p.z) } }), h('b', p.f), h('span', p.name), h('em')); this.ePick.prepend(e); while (this.ePick.children.length > 6) this.ePick.lastChild.remove(); this.fade(e); }
  fade(e) { e.t1 = setTimeout(() => e.classList.add('out'), 3800); e.t2 = setTimeout(() => e.remove(), 4400); }
  // Метки сканера: рамка на экране или стрелка у края
  marks() {
    const g = this.g, L = this.overlay || g.photo || g.mode === 'menu' ? [] : g.mode === 'fly' ? [...g.net.marks(), ...g.open.marks(), ...(g.scanned || [])] : g.mode === 'lab' ? g.net.marks() : []; while (this.mk.length < L.length) { const e = h('div.mark', h('i'), h('b'), h('span')); this.eMk.append(e); this.mk.push(e); } const k = g.pf.p.gfx.ui, W = innerWidth / k, H = innerHeight / k, v = g.tmp2, far = g.shop.lv('scan') > 1;
    this.mk.forEach((e, i) => { const o = L[i]; if (!o) { if (!e.hidden) e.hidden = true; return; } if (e.hidden) e.hidden = false; e.classList.toggle('home', !!o.home); e.classList.toggle('mate', !!o.mate); e.classList.toggle('say', !!o.say); if (e.c0 !== o.c) { e.c0 = o.c; if (o.c) e.style.setProperty('--f', o.c); else e.style.removeProperty('--f'); } v.set(o.x, o.y, o.w).project(g.cam); let x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; const back = v.z > 1, pad = 74; if (back) { x = W - x; y = H - y; } const out = back || x < pad || x > W - pad || y < pad || y > H - pad; let a = 0; if (out) { const cx = W / 2, cy = H / 2; a = Math.atan2(y - cy, x - cx); const t = Math.min((cx - pad) / Math.abs(Math.cos(a) || 1e-6), (cy - pad) / Math.abs(Math.sin(a) || 1e-6)); x = cx + Math.cos(a) * t; y = cy + Math.sin(a) * t; } e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.classList.toggle('out', out); const s = out ? 22 : Math.max(26, Math.min(300, 3.5 * o.r * H / Math.max(4, o.d) / Math.tan(g.cam.fov / 114.6) * .62)); e.style.setProperty('--s', s / 2 + 'px'); e.firstChild.style.cssText = out ? `transform:translate(-50%,-50%) rotate(${a}rad)` : `width:${s}px;height:${s}px`; const t = o.f + (far || o.mate ? '|' + Math.round(o.d) : ''); if (e.dataset.t !== t) { e.dataset.t = t; fill(e.children[1], o.f); e.children[2].textContent = (far || o.mate) && !o.say ? Math.round(o.d) + ' м' : ''; } });
  }

  // ------------------------------------------------------------------ связь и уведомления
  // Реплика спутника: облачко над пультом
  bubble(who, text, o = {}) { fill(this.eBub, h('span.face', { html: face(who) }), h('p', text)); this.eBub.hidden = false; this.eBub.classList.remove('in'); void this.eBub.offsetWidth; this.eBub.classList.add('in'); this.bubT = o.ms ? o.ms / 1000 : 4 + text.length * .055; this.note(WHO[who][0], text); }
  // Звонок с поручением: ждёт, пока его прочтут
  call(who, text, o = {}) { this.calls.push({ who, text, o }); this.note(WHO[who][0], text); if (this.calls.length === 1) this.ring(); }
  ring() { const c = this.calls[0]; if (!c) { this.eCall.hidden = true; return; } const w = WHO[c.who]; this.g.sound.call(); this.eCall.hidden = false; this.callT = 8 + c.text.length * .075; fill(this.eCall, h('span.face', { html: w[2] }), h('div', h('small', `${w[0]}, ${w[1]}`), c.o.title && h('h3', c.o.title), h('p', c.text), h('div.row', h('button.pri', { onclick: () => this.hang() }, 'Понятно', h('kbd', 'Enter')), c.o.quest && h('button.link', { onclick: () => { this.hang(); this.open('journal'); } }, 'В журнал')))); this.eCall.classList.remove('in'); void this.eCall.offsetWidth; this.eCall.classList.add('in'); }
  hang() { this.calls.shift(); this.callT = 0; this.ring(); }
  note(who, text) { this.feed.unshift({ t: Date.now(), who, text }); if (this.feed.length > 80) this.feed.pop(); }
  toast(msg, kind = '', ms = 4600) { const key = typeof msg === 'string' ? msg : null; if (key && key === this.lastMsg && this.t - this.lastAt < 2.5) return; this.lastMsg = key; this.lastAt = this.t; const e = h('div.toast' + (kind ? '.' + kind : ''), { onclick: () => e.remove() }, ...(Array.isArray(msg) ? msg : [h('span', msg)])); this.eToast.append(e); this.note('', e.textContent); while (this.eToast.children.length > (innerWidth < 821 ? 1 : this.g.mode === 'lab' ? 3 : 4)) this.eToast.firstChild.remove(); setTimeout(() => e.classList.add('out'), ms); setTimeout(() => e.remove(), ms + 400); }
  discover(kind, id) {
    const g = this.g; if (g.mode === 'menu') return; if (kind === 'el') { const n = Object.keys(g.store.s.seenEl).length, sp = h('canvas.spec', { width: 440, height: 10 }); spectrum(sp, [id]); g.pay(3); g.talk.el(id); this.toast([h('strong', h('i', { style: { '--c': cssColor(id) } }), `${EL[id].n}, ${EL[id].s}`), h('span', `Элемент ${n} из 118. ${ORIGIN_RU[EL[id].o][0]}.`), EL[id].l && sp], 'el', 3800); if (id >= 93) g.sound.win(); } else { const m = MOL[id]; g.pay(5); g.talk.mol(id); this.toast([h('strong', `${formula(id)}, ${low(m.n)}`), h('span', m.t)], 'mol', 7000); }
  }
  // Карточка открытия: портрет, название и поле для собственного имени
  found(r) {
    const g = this.g, st = r.st === 'new' ? h('span.novel', `Такого нет в справочнике на ${num(Math.floor(knownSize() / 1000))} тысяч веществ`) : r.st === 'known' ? h('span', `Науке известно: ${r.en}`) : h('span', 'Неорганика с металлом: справочник таких не описывает'), cv = h('canvas', { width: 220, height: 220 }), inp = h('input', { type: 'text', maxlength: 48, placeholder: 'Назвать по-своему', 'aria-label': 'Своё название' }); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { g.finds.rename(r.id, inp.value); inp.blur(); this.eFound.hidden = true; this.toast(`Записано: ${MOL[r.id].n}.`, 'good'); } if (e.key === 'Escape') inp.blur(); });
    fill(this.eFound, cv, h('div', h('small', r.by ? `Открытие №${r.no}, ${r.by}` : `Открытие №${r.no}`), h('strong', r.n), h('b', r.f), st, r.g > 0 && h('span.boom', `${BOOM[r.g]}: ${num(r.q)} кДж/г`), h('div.row', inp, h('button', { onclick: () => { this.eFound.hidden = true; this.open('finds', r.id); } }, 'В каталог')))); this.eFound.hidden = false; this.eFound.classList.remove('in'); void this.eFound.offsetWidth; this.eFound.classList.add('in'); spin(cv, r, { labels: 1 }); this.fdT = 11; this.note('Открытие', `${r.n}, ${r.f}`);
  }
  series(s) { this.toast([h('strong', `Серия собрана: ${s.n}`), h('span', `${s.t} Награда ${s.kv} кв.`)], 'win', 7000); }
  reaction(r, first) { if (first) { this.g.pay(8); this.toast([h('strong', r.n), h('span', equation(r)), r.t && h('span', r.t)], 'win', 7500); } else this.log(equation(r)); }
  nuclear(d) { const s = nucEq(d.in, d.out, d.lep); this.log(`${s}${d.Q ? `  ${d.Q > 0 ? '+' : '−'}${num(Math.abs(d.Q))} МэВ` : ''}`, d.name + (d.half ? `, T½ ${halfLifeText(d.half)}` : '')); }
  log(t, sub) { const e = h('div', h('b', t), sub && h('span', sub)); this.eLog.append(e); while (this.eLog.children.length > 5) this.eLog.firstChild.remove(); setTimeout(() => e.remove(), 9000); }
  saved() { this.eSave.classList.remove('in'); void this.eSave.offsetWidth; this.eSave.classList.add('in'); }

  // ------------------------------------------------------------------ окна
  // Окна складываются стопкой: из настроек возвращаемся в паузу, из паузы — в игру.
  open(name, arg) {
    const g = this.g; this.root.hidden = false; if (g.locked) { g.expectUnlock = true; document.exitPointerLock(); } g.release(false); g.keys.clear(); g.hold.clear(); if (this.overlay && this.overlay !== name) this.stack.push(this.overlay); this.arg = arg; this.show(name); if (name !== 'menu') g.sound.ui();
  }
  show(name) { this.overlay = name; this.overlayKey = ['table', 'map', 'atlas', 'help', 'journal', 'shop', 'finds'].includes(name) ? name : null; this.eModal.className = 'modal m-' + name; fill(this.eModal, OVERLAYS[name](this, this.arg)); this.eModal.hidden = false; (this.eModal.querySelector('[data-focus]') || this.eModal.querySelector('.pri') || this.eModal.querySelector('button,input'))?.focus({ preventScroll: true }); }
  redraw() { if (this.overlay) { const y = this.eModal.querySelector('.scroll')?.scrollTop; this.show(this.overlay); const e = this.eModal.querySelector('.scroll'); if (e && y) e.scrollTop = y; } }
  close(all) { const p = all ? null : this.stack.pop(); if (all) this.stack = []; this.arg = null; if (p) { this.show(p); return; } if (this.g.mode === 'menu' && !all) { this.show('menu'); return; } this.overlay = null; this.eModal.hidden = true; fill(this.eModal); this.lkey = this.qkey = ''; this.g.pf.save(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
  // Достижения показываются по одному, остальные ждут очереди
  achieved(a) { (this.aq ||= []).push(a); if (this.aq.length === 1) this.nextAch(); }
  nextAch() { const a = this.aq[0]; if (!a) return; const e = h('div', h('small', a.secret ? 'Секретное достижение' : 'Достижение'), h('strong', a.n), h('span', a.t)), many = this.aq.length > 2; this.eAch.append(e); this.note('Достижение', `${a.n}. ${a.t}`); this.g.sound.win(); setTimeout(() => e.classList.add('out'), many ? 1500 : 3400); setTimeout(() => { e.remove(); this.aq.shift(); this.nextAch(); }, many ? 1800 : 3900); }
}
