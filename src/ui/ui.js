// Панели, подсказки и уведомления.
import { h, fill, $, fmtT, fmtTC, fmtP, equation, nucEq, spectrum, num, spName } from './dom.js';
import { TPMap } from './tpmap.js';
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

const IC = {
  hand: '<path d="M4 20c5-1 7-4 9-8M20 4l-5 5M9 15l-2-2 7-8 5 5-8 7z"/>', laser: '<path d="M3 21 14 10M14 10l3-7 1 5 4 2-8 0zM17 14l1 3M20 13l2 1"/>', gun: '<circle cx="15" cy="9" r="5.5"/><path d="M12.5 9h5M3 21l7-7M3 16v5h5"/>',
  spark: '<path d="M13 2 5 13h6l-2 9 9-12h-6z"/>', neutron: '<circle cx="16" cy="8" r="3"/><path d="M3 21l8.5-8.5M6 13l2-2M11 18l2-2"/>', accel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M21 12h-5M12 3v5"/>',
};
const icon = k => h('span.ic', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${IC[k]}</svg>` });
const TOOLS = [['hand', 'Пинцет', 'Тяните атом к атому, чтобы связать. Щелчок выделяет.'], ['laser', 'Лазер', 'Фотон ионизует атом или рвёт связь.'], ['gun', 'Электроны', 'Добавляет атому электрон.'], ['spark', 'Разряд', 'Искра через всю камеру.'], ['neutron', 'Нейтроны', 'Удерживайте на ядре: каждый нейтрон добавляет единицу массы.'], ['accel', 'Ускоритель', 'Разгоняет ион и сталкивает его с ядром.']];
const TIMES = [[1, '1 с'], [3600, '1 час'], [86400, '1 сутки'], [31556926, '1 год'], [3.1556926e10, '1 000 лет'], [3.1556926e13, '1 млн лет'], [3.1556926e16, '1 млрд лет']];

export class UI {
  constructor(g) {
    this.g = g; this.dirty = false; this.t = 0; this.overlay = null; this.stack = []; this.tab = 'atoms'; this.rtab = 'in'; this.map = new TPMap(g); this.queue = []; this.hoverRx = null; this.cloudT = 0;
    this.root = $('#ui'); this.build();
  }
  build() {
    const g = this.g, b = (t, a, f) => { const k = h('kbd'); this.kb.push([k, a]); return h('button.top', { onclick: f }, t, k); }; this.kb = [];
    this.root.append(
      this.eReg = h('div.reg'), this.eMis = h('div.mis'),
      this.eTop = h('nav.topbar', b('Перелёт', 'map', () => this.open('map')), b('Элементы', 'table', () => this.open('table')), b('Вещества и реакции', 'atlas', () => this.open('atlas')), b('Справка', 'help', () => this.open('help')), h('button.top', { onclick: () => this.open('pause') }, 'Пауза', h('kbd', 'Esc'))),
      this.eCross = h('div.cross', h('i')), this.eTgt = h('div.tgt'), this.ePick = h('div.picks'),
      this.eOpen = h('button.openlab', { onclick: () => g.toggleLab() }, 'Открыть камеру', this.eOpenK = h('kbd')), this.eFps = h('div.fps', { hidden: true }), this.eAch = h('div.achs'),
      this.eLeft = h('section.panel.left', { 'aria-label': 'Хранилище' }, this.cSpec = h('canvas.strip', { width: 500, height: 6 }), this.eStoreTabs = h('div.tabs'), this.eStore = h('div.store'), this.eIns = h('div.ins')),
      this.eRight = h('section.panel.right', { 'aria-label': 'Условия' }, this.eCond = h('div.cond'), this.eRtabs = h('div.tabs'), this.eList = h('div.list')),
      this.eDock = h('div.dock', this.eOpt = h('div.opt'), this.eTools = h('div.tools')), this.eToast = h('div.toasts', { 'aria-live': 'polite' }), this.eLog = h('div.nlog'),
      this.eJoy = h('div.joy', h('b')), this.eModal = h('div.modal', { hidden: true }));
    this.buildCond(); this.buildJoy();
    this.eModal.addEventListener('pointerdown', e => { if (e.target === this.eModal && this.overlay !== 'menu') this.close(); });
  }
  buildCond() {
    const c = this.g.chamber, m = this.map, field = (k, f) => { const i = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': k === 'T' ? 'Температура, К' : 'Давление, атм' }); i.addEventListener('change', () => { const v = parseFloat(i.value.replace(',', '.').replace(/\s/g, '')); if (v > 0) c[k + 'set'] = v; i.blur(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); e.stopPropagation(); }); return i; };
    this.iT = field('T'); this.iP = field('P'); this.oT = h('b'); this.oP = h('b');
    const hold = (label, k) => { const b = h('button', label); const on = () => this.g.hold.add(k), off = () => this.g.hold.delete(k); b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, off); return b; };
    this.eMode = h('div.seg'); this.eView = h('div.seg.small'); this.eTime = h('label.time');
    this.eCond.append(this.eMode, this.condBody = h('div.cbody', this.eView, m.cv, h('div.ro', h('div', h('span', 'Температура, К'), this.iT, this.oT), h('div', h('span', 'Давление, атм'), this.iP, this.oP)), h('div.four', hold('Нагреть', 'forward'), hold('Остудить', 'back'), hold('Сжать', 'right'), hold('Разжать', 'left'))), this.eTime);
  }
  buildJoy() { const j = this.eJoy, k = j.firstChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.g.joy = [x / l, y / l]; k.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; }; j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) j.addEventListener(n, () => { id = null; this.g.joy = null; k.style.transform = ''; }); }

  // ------------------------------------------------------------------ обновление
  enter() { this.close(true); this.root.hidden = false; document.body.classList.add('playing'); }
  refresh(full) { const S = this.g.store.s; this.root.classList.toggle('lab', this.g.mode === 'lab'); this.root.classList.toggle('forge', !!this.g.big); this.root.classList.toggle('bio', this.g.mode === 'bio'); for (const [k, a] of [...this.kb, [this.eOpenK, 'lab']]) k.textContent = keyName(this.g.pf.key(a)); this.root.classList.toggle('sandbox', S.sandbox); if (full) { this.mission(); this.region(); this.cond(); } this.tools(); this.store(); this.inspect(); this.list(); this.modes(); }
  tick(dt) {
    this.t += dt; const g = this.g; this.eFps.hidden = !g.pf.p.gfx.fps; if (g.pf.p.gfx.fps && (this.ft = (this.ft || 0) - dt) < 0) { this.ft = .5; this.eFps.textContent = Math.round(g.fps || 60) + ' к/с'; } if (g.mode === 'menu') return; if (g.big) { if (!this.overlay) g.big.ui.tick(dt); this.dirty = false; return; }
    if (g.mode === 'lab' && !this.overlay) {
      this.dt = (this.dt || 0) - dt; if (this.dt < 0) { this.dt = .1; this.readouts(); this.map.draw(null, this.hoverRx); }
      this.lt = (this.lt || 0) - dt; if (this.lt < 0) { this.lt = .45; this.list(); }
      if (g.sel && this.cloudCv?.isConnected) { this.cloudT += dt; if ((this.ct = (this.ct || 0) - dt) < 0) { this.ct = .05; drawCloud(this.cloudCv, g.sel.z, g.sel.q + g.sel.strip, this.cloudT); } }
      this.previewTip();
    }
    if (this.dirty) { this.dirty = false; this.store(); if (g.mode === 'lab') { this.list(); this.inspect(); } }
  }
  region() { const r = this.g.reg; if (!r) return; fill(this.eReg, h('strong', r.n), h('span', r.kind), h('span.cnd', r.dens && `${fmtT(r.T)}, ${r.dens}`)); }
  mission() {
    const S = this.g.store.s; if (S.sandbox) { fill(this.eMis); return; } const m = MISSIONS[S.mission]; if (!m) { fill(this.eMis, h('h3', 'Все задания пройдены')); return; }
    const hint = this.hintFor === S.mission, hints = this.g.pf.p.play.hints;
    fill(this.eMis, h('small', `${m.ch}, задание ${S.mission + 1} из ${MISSIONS.length}`), h('h3', m.n), h('p', m.t), h('ul', m.goals.map(q => { const [a, n] = q.f(S, this.g.pf.p); return h('li' + (a >= n ? '.ok' : ''), h('i'), q.n, n > 1 && h('b', ` ${a}/${n}`)); })), h('div.row', !!hints && h('button.link', { onclick: () => { this.hintFor = hint ? null : S.mission; this.mission(); } }, hint ? 'Скрыть подсказку' : 'Подсказка'), h('span.rew', 'Откроет: ' + m.reward)), hint && h('p.hint', m.hint));
  }
  missionDone(m) { this.toast([h('strong', `Задание выполнено: ${m.n}`), h('span', 'Открыто: ' + m.reward)], 'win', 6500); }
  cond() { const u = this.g.store.s.unlock; this.condBody.hidden = !u.cond; if (!u.cond) fill(this.eMode, h('p.lock', 'Нагрев и давление откроются после сборки воды.')); if (u.cond < 2) this.map.view = 'chem'; this.eView.hidden = u.cond < 2; fill(this.eView, ...[['chem', 'Химия'], ['star', 'Звёзды']].map(([k, n]) => h('button' + (this.map.view === k ? '.on' : ''), { onclick: () => { this.map.view = k; this.map.key = ''; this.cond(); this.list(); } }, n)));
    this.eTime.hidden = !u.time; if (u.time) { const s = h('select', { onchange: e => { this.g.setTime(+e.target.value); e.target.blur(); } }, TIMES.map(([v, n]) => h('option', { value: v, selected: this.g.chamber.timeScale === v }, n))); fill(this.eTime, 'За секунду в камере проходит', s); } this.modes(); }
  modes() { const g = this.g, u = g.store.s.unlock; if (!u.cond) return; fill(this.eMode, ...[[false, 'Сборка', 'Атомы удерживает оптическая патока. Связи появляются только вручную.'], [true, 'Реактор', 'Атомы движутся свободно. Работают нагрев, давление и реакции.']].map(([v, n, t]) => h('button' + (g.chamber.reactor === v ? '.on' : ''), { title: t + ' Клавиша B', onclick: () => g.setReactor(v) }, n))); this.condBody.classList.toggle('dim', !g.chamber.reactor); }
  readouts() { const c = this.g.chamber; const set = (i, v) => { if (document.activeElement !== i) i.value = v; }; const f = v => v >= 1e5 || v < .01 ? v.toExponential(1).replace('e+', 'e').replace('.', ',') : num(v, 4); set(this.iT, f(c.Tset)); set(this.iP, f(c.Pset)); fill(this.oT, 'сейчас ' + (c.T < 6000 ? fmtTC(c.T) : fmtT(c.T))); fill(this.oP, 'сейчас ' + fmtP(c.P)); }

  // ------------------------------------------------------------------ хранилище
  store() {
    const g = this.g, S = g.store.s, box = S.sandbox, tabs = [['atoms', 'Атомы'], ['mols', 'Вещества']];
    fill(this.eStoreTabs, ...tabs.map(([k, n]) => h('button' + (this.tab === k ? '.on' : ''), { onclick: () => { this.tab = k; this.store(); } }, n)), h('button.all', { onclick: () => g.collectAll(), title: 'Вернуть всё из камеры в хранилище. Клавиша G' }, 'Забрать всё'));
    const top = this.eStore.scrollTop; let kids;
    if (this.tab === 'atoms') {
      const l = box ? EL.slice(1).map(e => [e.z, MAIN_A[e.z], '']) : Object.entries(S.atoms).map(([k, n]) => [...k.split('-').map(Number), n]).sort((a, b) => a[0] - b[0] || (b[1] === MAIN_A[b[0]]) - (a[1] === MAIN_A[a[0]]) || a[1] - b[1]);
      kids = l.map(([z, a, n]) => this.chip(cssColor(z), a === MAIN_A[z] ? EL[z].s : z === 1 && a < 4 ? 'DT'[a - 2] : isoText(z, a), n, `${EL[z].n}-${a}${nuclide(z, a)?.t ? ', период полураспада ' + halfLifeText(nuclide(z, a).t) : ''}`, at => g.putAtom(z, a, at), '', () => { g.proj = [z, a]; this.tools(); }));
      if (box) kids.push(h('form.iso', { onsubmit: e => { e.preventDefault(); const i = e.target.firstChild, m = i.value.trim().match(/^([A-Za-z]{1,2})\s*-?\s*(\d+)$/), z = m && Z_OF[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()]; if (z && nuclide(z, +m[2])) { g.putAtom(z, +m[2]); i.value = ''; } else this.toast('Такого нуклида нет в базе NUBASE. Формат: Ca-48.', 'bad'); } }, h('input', { type: 'text', placeholder: 'Любой изотоп: Ca-48', 'aria-label': 'Добавить изотоп' }), h('button', 'Добавить')));
      if (!l.length) kids = [h('p.empty', 'Пусто. Закройте камеру клавишей E и поймайте несколько атомов.')];
    } else {
      const l = box ? MOLECULES.filter(m => m.tag !== 'ион').map(m => [m.id, '']) : Object.entries(S.mols);
      kids = l.map(([id, n]) => this.chip(null, formula(id), n, MOL[id].n, at => g.putMol(id, at), 'mol')); if (!l.length) kids = [h('p.empty', 'Здесь появятся молекулы, которые вы поймаете или соберёте и заберёте из камеры.')];
    }
    fill(this.eStore, ...kids); this.eStore.scrollTop = top; spectrum(this.cSpec, box ? [1, 2, 11, 10] : [...new Set(Object.keys(S.atoms).map(k => +k.split('-')[0]))].slice(0, 14));
  }
  chip(color, text, n, title, put, cls = '', alt) {
    const e = h('button.chip' + (cls ? '.' + cls : ''), { title }, color && h('i', { style: { '--c': color } }), h('b', text), n !== '' && h('span', n)); let g0 = null;
    e.addEventListener('pointerdown', ev => { if (ev.button) return; g0 = { x: ev.clientX, y: ev.clientY }; e.setPointerCapture(ev.pointerId); });
    e.addEventListener('pointermove', ev => { if (!g0) return; if (!g0.g && Math.hypot(ev.clientX - g0.x, ev.clientY - g0.y) > 7) { g0.g = h('div.ghost', color && h('i', { style: { '--c': color } }), text); document.body.append(g0.g); } if (g0.g) { g0.g.style.left = ev.clientX + 'px'; g0.g.style.top = ev.clientY + 'px'; } });
    const end = ev => { if (!g0) return; const d = g0; g0 = null; if (d.g) { d.g.remove(); if (ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY) === this.g.cv) { this.g.ptr.x = ev.clientX; this.g.ptr.y = ev.clientY; const p = this.g.under(this.g.orbit.dist); put([p.x, p.y, p.z]); } } else if (ev.type === 'pointerup') { if (ev.altKey && alt) return alt(); for (let i = ev.shiftKey ? 5 : 1; i > 0; i--) if (!put()) break; } };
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
        return [k + l.length + st, () => h('div.sp', m.atom && h('i', { style: { '--c': cssColor(t.z) } }), h('b', m.atom ? (t.a === MAIN_A[t.z] ? m.f : isoText(t.z, t.a) + chargeText(m.q)) : m.f), l.length > 1 && h('em', '×' + l.length), h('span', m.name, st && h('small', st)), h('button', { title: 'Забрать в хранилище', onclick: () => g.collectKind(k) }, 'Забрать'))]; });
      const key = 'in' + rows.map(r => r[0]).join('|'); if (key === this.lkey) return; this.lkey = key; fill(this.eList, ...(rows.length ? rows.map(r => r[1]()) : [h('p.empty', 'Камера пуста. Щёлкните по атому в хранилище или перетащите его в пространство.')]));
    } else {
      const key = 'rx' + poss.map(p => p.r.id + JSON.stringify(p.need.map(n => [n.k, n.v?.toPrecision?.(2)])) + p.lack).join('|'); if (key === this.lkey) return; this.lkey = key;
      fill(this.eList, ...(poss.length ? poss.slice(0, 14).map((p, i) => this.rxRow(p, i)) : [h('p.empty', 'Для этих веществ каталог реакций молчит. Добавьте другие: например, H₂ и O₂.')]));
    }
  }
  useful(p) { return !(p.r.C60 || p.r.l.C === 60 && this.g.chamber.counts().C < 20); }
  rxRow(p) {
    const k = this.g.known(p.r), tips = []; for (const [id, n] of p.lack) tips.push(h('li', `не хватает: ${n > 1 ? n + ' ' : ''}${spName(id)}`));
    for (const n of p.need) tips.push(h('li', { heat: () => `нагрейте выше ${fmtTC(n.v)}`, cool: () => `остудите ниже ${fmtTC(n.v)}`, press: () => `сожмите выше ${fmtP(n.v)}`, expand: () => `разредите ниже ${fmtP(n.v)}`, cat: () => 'добавьте катализатор: ' + n.v.map(spName).join(', '), spark: () => 'дайте разряд' }[n.k]()));
    if (p.r.spark && p.r.only !== 'spark' && p.need.length) tips.push(h('li.or', 'или дайте разряд')); if (p.ready && !this.g.chamber.reactor) tips.push(h('li', 'включите режим «Реактор»'));
    return h('div.rx' + (p.ready ? '.go' : ''), { onpointerenter: () => { this.hoverRx = p.r.id; }, onpointerleave: () => { this.hoverRx = null; } }, h('div', equation(p.r, !k)), h('small', k ? p.r.n : 'Ещё не проводилась', p.r.dH ? h('span', `ΔH ${p.r.dH > 0 ? '+' : '−'}${Math.abs(Math.round(p.r.dH))} кДж`) : null), h('ul', p.ready && this.g.chamber.reactor ? h('li.yes', 'идёт') : tips));
  }

  // ------------------------------------------------------------------ карточка атома и связи
  inspect() {
    const g = this.g, a = g.sel, k = g.selBond, E = this.eIns; if (g.mode !== 'lab' || !a && !k) { fill(E); E.hidden = true; return; } E.hidden = false;
    if (k) {
      const D = bondEnergy(k.a.z, k.b.z, k.order), i = ionicity(k.a.z, k.b.z), s = [EL[k.a.z].s, EL[k.b.z].s], sg = ['', '−', '=', '≡'][k.order];
      const can = k.order < 3 && freeValence(k.a) && freeValence(k.b);
      fill(E, h('header', h('b.big', s.join(sg)), h('span', `связь ${bondKind(k.a.z, k.b.z, k.a.q, k.b.q)}`)), h('dl', h('dt', 'Энергия'), h('dd', `${D} кДж/моль`), h('dt', 'Длина'), h('dd', `${num(bondLength(k.a.z, k.b.z, k.order), 3)} Å`), h('dt', 'Ионность'), h('dd', `${Math.round(i * 100)} %`), h('dt', 'Рвётся светом'), h('dd', `короче ${Math.floor(119627 / D)} нм`), h('dt', 'Рвётся теплом'), h('dd', `около ${fmtT(dissociationT(D, g.chamber.P))}`)),
        h('div.row', h('button', { disabled: !can && k.order === 1, onclick: () => { if (!g.chamber.cycleBond(k)) this.toast('Поднять порядок нечем: у атомов не осталось свободных валентностей.', 'bad'); this.inspect(); } }, can ? 'Поднять порядок' : 'Сделать одинарной'), h('button.warn', { onclick: () => g.cut(k) }, 'Разорвать'))); return;
    }
    const e = EL[a.z], n = nuclide(a.z, a.a), v = valences(a.z, a.q), used = usedValence(a), ox = oxidation(a), m = a.mol, metal = isMetal(a.z); this.cloudCv = h('canvas.cloud', { width: 220, height: 220 }); const sp = h('canvas.spec', { width: 440, height: 14 }); spectrum(sp, [a.z]);
    const u = g.store.s.unlock;
    fill(E, h('header', this.cloudCv, h('div', h('b.big', isoText(a.z, a.a) + chargeText(a.q)), h('span', e.n), h('small', configText(a.z, a.q)))), e.l && sp,
      h('div.boxes', boxes(a.z, a.q, a.vi).map(x => h('div', h('span', x.s), x.c.map(c => h('i' + (c === 1 ? '.one' : ''), { style: { '--k': SHELL_COLOR[x.s[1]] } }, ['', '↑', '↑↓'][c]))))),
      h('div.val', h('span', 'Валентность'), v.map((x, i) => h('button' + (Math.min(a.vi, v.length - 1) === i ? '.on' : ''), { disabled: x < used && i !== a.vi, title: x < used ? 'Меньше, чем уже занято связями' : i ? 'Возбуждённое состояние' : 'Основное состояние', onclick: () => { if (g.chamber.setValence(a, i)) g.sound.tone(500 + x * 60, .15, .08, 'triangle'); this.inspect(); } }, ROMAN[x] || x))),
      h('dl', h('dt', 'Степень окисления'), h('dd', ox > 0 ? '+' + ox : ox < 0 ? '−' + -ox : '0'), h('dt', 'Свободных связей'), h('dd', a.strip ? 'плазма' : a.free), h('dt', 'Ионизация'), h('dd', e.ie[a.q + a.strip] ? num(e.ie[a.q + a.strip]) + ' эВ' : 'нет данных'), h('dt', 'Ядро'), h('dd', `${a.z} p, ${a.a - a.z} n, ${n?.t ? 'T½ ' + halfLifeText(n.t) : 'стабильно'}`), u.neutron ? [h('dt', 'Связь нуклона'), h('dd', num(binding(a.z, a.a), 3) + ' МэВ')] : null, h('dt', 'Происхождение'), h('dd', ORIGIN_RU[e.o][0])),
      !m.atom && h('p.mol', h('b', m.f), ' ', m.name + (m.t ? '. ' + m.t.t : m.free ? `: свободных связей ${m.free}` : '')),
      h('div.row', !!u.laser && h('button', { title: 'Отдать электрон лазеру: выставляет подходящую длину волны', onclick: () => { const I = a.q < 0 ? Math.max(.1, e.ea) : e.ie[a.q]; if (!I) return; g.nm = Math.max(1, Math.floor(HC / I)); g.laserAtom(a); this.tools(); } }, 'Отнять e⁻'), !!u.laser && h('button', { onclick: () => g.electron(a) }, 'Добавить e⁻'), h('button', { onclick: () => g.collectMol(m) }, metal || m.atom ? 'Забрать' : 'Забрать молекулу')));
  }
  previewTip() {
    const p = this.g.preview; if (!p) { this.eTgt.classList.remove('lab'); if (this.g.mode === 'lab') fill(this.eTgt); return; } const i = p.info, s = [EL[p.a.z].s, EL[p.b.z].s];
    const t = i.ok ? { pair: () => `${s.join(['', '−', '=', '≡'][i.order])}, ${i.E} кДж/моль, ${bondKind(p.a.z, p.b.z)}`, raise: () => `кратность связи станет ${i.order}`, ion: () => 'ионы обменяются электроном', proton: () => 'протон сядет на неподелённую пару', dative: () => 'донорно-акцепторная связь', lewis: () => 'пара электронов займёт пустую орбиталь', add: () => `присоединение: π-связь раскроется${i.E < i.cost ? `, пинцет затратит ${Math.round(i.cost - i.E)} кДж/моль` : ''}` }[i.kind]() : i.why;
    this.eTgt.className = 'tgt lab' + (i.ok ? ' ok' : ' no'); fill(this.eTgt, t); const z = this.g.pf.p.gfx.ui; this.eTgt.style.left = this.g.ptr.x / z + 'px'; this.eTgt.style.top = this.g.ptr.y / z + 'px';
  }

  // ------------------------------------------------------------------ инструменты
  tools() {
    const g = this.g, u = g.store.s.unlock, open = { hand: 1, laser: u.laser, gun: u.laser, spark: u.spark, neutron: u.neutron, accel: u.accel };
    fill(this.eTools, ...TOOLS.map(([k, n, t], i) => h('button' + (g.tool === k ? '.on' : '') + (open[k] ? '' : '.locked'), { title: open[k] ? t : 'Откроется по ходу заданий', onclick: () => g.useTool(k) }, icon(k), h('span', open[k] ? n : 'Закрыто'), h('kbd', i + 1))));
    const o = this.eOpt; fill(o); if (g.mode !== 'lab') return;
    if (g.tool === 'laser') { const val = h('output'), dot = h('i.dot'), up = () => { const E = HC / g.nm; val.textContent = `${g.nm < 10 ? num(g.nm, 2) : Math.round(g.nm)} нм, ${num(E)} эВ, ${Math.round(E * 96.485)} кДж/моль`; dot.style.background = `rgb(${wavelengthRGB(g.nm).map(v => Math.round(v * 255))})`; }, r = h('input', { type: 'range', min: 0, max: 1000, value: Math.round(1000 * Math.log(g.nm) / Math.log(1100)), 'aria-label': 'Длина волны лазера', oninput: e => { g.nm = Math.max(1, 1100 ** (e.target.value / 1000)); up(); } }); up(); fill(o, dot, 'Длина волны', r, val); } else if (g.tool === 'accel') {
      const l = g.store.s.sandbox ? [[1, 1], [2, 4], [5, 11], [6, 12], [7, 15], [8, 18], [10, 22], [20, 48], [24, 54], [26, 58], [28, 62], [28, 64], [30, 70]] : Object.keys(g.store.s.atoms).map(k => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (g.proj && !l.some(p => p[0] === g.proj[0] && p[1] === g.proj[1])) (g.store.s.sandbox ? l.push(g.proj) : g.proj = null); g.proj ||= l.find(p => p[0] === 20 && p[1] === 48) || l[0] || null;
      const val = h('output'), up = () => { const t = g.sel, p = g.proj; let s = `${Math.round(g.beamE)} МэВ`; if (t && p) { const V = coulombBarrier(p[0], p[1], t.z, t.a), Ec = g.beamE * t.a / (t.a + p[1]), Ex = t.z + p[0] <= 118 ? Ec + excess(p[0], p[1]) + excess(t.z, t.a) - excess(t.z + p[0], t.a + p[1]) : null; s += `; барьер ${isoText(t.z, t.a)}: ${Math.round(V * (t.a + p[1]) / t.a)} МэВ${Ec > V * .94 && Ex != null ? `, возбуждение ${Math.round(Ex)} МэВ` : ', не хватает'}`; } else s += '; щёлкните по мишени'; val.textContent = s; };
      const r = h('input', { type: 'range', min: 0, max: 1000, value: Math.round(1000 * Math.log(g.beamE) / Math.log(450)), 'aria-label': 'Энергия пучка', oninput: e => { g.beamE = Math.max(1, 450 ** (e.target.value / 1000)); up(); } }); this.accUp = up; up();
      fill(o, 'Снаряд', h('select', { onchange: e => { g.proj = e.target.value.split('-').map(Number); e.target.blur(); up(); } }, l.map(p => h('option', { value: p.join('-'), selected: g.proj && p[0] === g.proj[0] && p[1] === g.proj[1] }, isoText(p[0], p[1])))), r, val);
    } else fill(o, TOOLS.find(t => t[0] === g.tool)[2]);
  }

  // ------------------------------------------------------------------ полёт
  target(it) { if (this.g.mode !== 'fly') return; if (it === this.lastT) return; this.lastT = it; this.eTgt.className = 'tgt'; this.eTgt.style.left = this.eTgt.style.top = ''; fill(this.eTgt, ...(it ? [h('b', it.f), h('span', it.name)] : [])); }
  pickup(p) { const e = h('div', !p.mol && h('i', { style: { '--c': cssColor(p.z) } }), h('b', p.f), h('span', p.name)); this.ePick.prepend(e); while (this.ePick.children.length > 6) this.ePick.lastChild.remove(); setTimeout(() => e.classList.add('out'), 3800); setTimeout(() => e.remove(), 4400); }

  // ------------------------------------------------------------------ уведомления
  toast(msg, kind = '', ms = 4600) { const key = typeof msg === 'string' ? msg : null; if (key && key === this.lastMsg && this.t - this.lastAt < 2.5) return; this.lastMsg = key; this.lastAt = this.t; const e = h('div.toast' + (kind ? '.' + kind : ''), ...(Array.isArray(msg) ? msg : [h('span', msg)])); this.eToast.append(e); while (this.eToast.children.length > (innerWidth < 821 ? 1 : this.g.mode === 'lab' ? 3 : 4)) this.eToast.firstChild.remove(); setTimeout(() => e.classList.add('out'), ms); setTimeout(() => e.remove(), ms + 400); }
  discover(kind, id) {
    if (this.g.mode === 'menu') return; if (kind === 'el') { const n = Object.keys(this.g.store.s.seenEl).length, sp = h('canvas.spec', { width: 440, height: 10 }); spectrum(sp, [id]); this.toast([h('strong', h('i', { style: { '--c': cssColor(id) } }), `${EL[id].n}, ${EL[id].s}`), h('span', `Элемент ${n} из 118. ${ORIGIN_RU[EL[id].o][0]}.`), EL[id].l && sp], 'el', 3800); if (id >= 93) this.g.sound.win(); } else { const m = MOL[id]; this.toast([h('strong', `${formula(id)}, ${m.n.toLowerCase()}`), h('span', m.t)], 'mol', 7000); }
  }
  reaction(r, first) { if (first) this.toast([h('strong', r.n), h('span', equation(r)), r.t && h('span', r.t)], 'win', 7500); else this.log(equation(r)); }
  nuclear(d) { const s = nucEq(d.in, d.out, d.lep); this.log(`${s}${d.Q ? `  ${d.Q > 0 ? '+' : '−'}${num(Math.abs(d.Q))} МэВ` : ''}`, d.name + (d.half ? `, T½ ${halfLifeText(d.half)}` : '')); }
  log(t, sub) { const e = h('div', h('b', t), sub && h('span', sub)); this.eLog.append(e); while (this.eLog.children.length > 5) this.eLog.firstChild.remove(); setTimeout(() => e.remove(), 9000); }

  // ------------------------------------------------------------------ окна
  // Окна складываются стопкой: из настроек возвращаемся в паузу, из паузы — в игру.
  open(name) {
    const g = this.g; this.root.hidden = false; if (g.locked) { g.expectUnlock = true; document.exitPointerLock(); } g.release(false); g.keys.clear(); g.hold.clear(); if (this.overlay && this.overlay !== name) this.stack.push(this.overlay); this.show(name); if (name !== 'menu') g.sound.ui();
  }
  show(name) { this.overlay = name; this.overlayKey = ['table', 'map', 'atlas', 'help'].includes(name) ? name : null; this.eModal.className = 'modal m-' + name; fill(this.eModal, OVERLAYS[name](this)); this.eModal.hidden = false; (this.eModal.querySelector('.pri') || this.eModal.querySelector('button,input'))?.focus({ preventScroll: true }); }
  redraw() { if (this.overlay) { const y = this.eModal.querySelector('.scroll')?.scrollTop; this.show(this.overlay); const e = this.eModal.querySelector('.scroll'); if (e && y) e.scrollTop = y; } }
  close(all) { const p = all ? null : this.stack.pop(); if (all) this.stack = []; if (p) { this.show(p); return; } if (this.g.mode === 'menu' && !all) { this.show('menu'); return; } this.overlay = null; this.eModal.hidden = true; fill(this.eModal); this.lkey = ''; this.g.pf.save(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
  achieved(a) { const e = h('div', h('small', 'Достижение'), h('strong', a.n), h('span', a.t)); this.eAch.append(e); this.g.sound.win(); setTimeout(() => e.classList.add('out'), 5200); setTimeout(() => e.remove(), 5700); }
}
