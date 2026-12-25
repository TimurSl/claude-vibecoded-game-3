// Кооператив на 2–4 человек. Мир считает ведущий: химия снаружи, камера, хранилище и задания живут у него,
// гости присылают свои движения и просьбы, а получают снимки. Атомы, что плавают вокруг, у каждого свои, хранилище общее.
import * as THREE from 'three';
import { Link, newCode, showCode, cleanCode } from './link.js';
import { Dict, packSpace, unpackSpace, applySpace, glideSpace, packChamber, unpackChamber, chamberStruct, chamberSig } from './wire.js';
import { fresh } from '../game/state.js';
import { MOL, RX, EL, Z_OF, formula, isMetal } from '../core/data.js';
import { REGION } from '../world/regions.js';
import { Atom } from '../sim/chamber.js';
import { KIT } from '../game/open.js';
import * as P from '../render/props.js';

const { min, max, hypot, round, exp } = Math, clamp = (x, a, b) => min(b, max(a, x)), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, VER = 7, MAX = 4, TOOLS = KIT.map(k => k[0]);
export const COLORS = ['#ffc64b', '#62adff', '#5fe0a4', '#ff7486'];
export const PHRASES = ['Осторожно, рванёт!', 'Поджигай!', 'Не поджигай!!!', 'Тащи сюда', 'Помоги дотащить', 'Это был не я', 'Красиво', 'Кря'];
const NAMES = ['Протон', 'Нейтрино', 'Кварк', 'Фотон', 'Мюон', 'Гелий', 'Радикал', 'Изомер', 'Катион', 'Анион', 'Бозон', 'Плазмоид', 'Кислотник', 'Лигандыч'];
const text = (t, n = 80) => String(t ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n), nums = (a, n) => Array.isArray(a) && a.length >= n && a.slice(0, n).every(v => typeof v === 'number' && isFinite(v));
// Что гость может попросить сделать в камере, и чем проверяются аргументы: A атом, M молекула, B связь, n число, s строка, v точка или пусто, b да/нет
const CALLS = { putAtom: 'nnv', putMol: 'sv', collectMol: 'M', collectKind: 's', collectAll: '', hydrate: 'M', assemble: 'sv', prepare: 'R', undo: '', cut: 'B', laserAtom: 'A', laserBond: 'B', electron: 'A', neutron: 'A', accelerate: 'A', setReactor: 'b', join: 'AA', valence: 'An', cycle: 'B', zapLab: '', setTime: 'n', setSpeed: 'n' };
const CTX = ['sel', 'selBond', 'order', 'nm', 'beamE', 'proj', 'tool', 'held', 'preview', 'nhold', 'cool'];
// Общее для всей команды. Мастерская, шкурки и закреплённые рецепты остаются личными
const SHARED = ['sandbox', 'kv', 'kvAll', 'ch', 'ord', 'day', 'cnt', 'finds', 'ser', 'poly', 'shift', 'region', 'atoms', 'mols', 'seenEl', 'seenMol', 'seenRx', 'seenNuc', 'phases', 'flags', 'mission', 'unlock', 'stats'];
const NOTIFY = ['discover', 'reaction', 'nuclear', 'missionDone', 'series', 'found', 'chain', 'earn', 'call'], VFX = ['burst', 'ring', 'hit', 'zap', 'beam', 'shoot'], SFX = ['bond', 'break', 'react', 'decay', 'fusion', 'atom', 'zap'];

class Mate {
  constructor(id, name, color) { Object.assign(this, { id, name, color, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), vel: new THREE.Vector3(), to: new THREE.Vector3(), tool: 'grab', ammo: null, on: false, ko: 0, mode: 'fly', bag: {}, lv: 1, remote: true, seen: 0, ping: 0, ctx: { order: 0, nm: 80, beamE: 245, proj: null, tool: 'hand', cool: 0 }, say: '', sayT: 0 }); }
}
export class Net {
  constructor(g) { this.g = g; this.role = null; this.mates = new Map(); this.id = 'me'; this.chat = []; this.pings = []; this.D = new Dict(); this.t = 0; this.state = ''; this.err = ''; }
  get on() { return !!this.role; } get host() { return this.role === 'host'; } get guest() { return this.role === 'guest'; }
  get actors() { return [...this.mates.values()]; }
  get me() { return (this.g.pf.p.net ||= { name: NAMES[Math.floor(Math.random() * NAMES.length)] }); }
  get labOpen() { return this.on && (this.g.mode === 'lab' || this.actors.some(m => m.mode === 'lab')); }
  nameOf(by) { if (by === this.id || by === 'me' && this.host) return 'Вы'; if (by === 'me') return this.mates.get('h')?.name || 'Ведущий'; return this.mates.get(by)?.name || 'Напарник'; }

  // ------------------------------------------------------------------ вход и выход
  link() { this.L?.close(); this.err = ''; return this.L = new Link({ join: id => this.joined(id), leave: id => this.left(id), msg: (id, d) => { try { this.recv(id, d); } catch (e) { console.warn('сеть', e); } }, fail: t => { this.err = t; this.g.ui.netRedraw(); } }); }
  // Стать ведущим: игра уже запущена
  open(way = 'room') { const g = this.g; this.leave(); if (g.big) g.travel(g.store.s.region); this.role = 'host'; this.id = 'me'; this.color = COLORS[0]; this.mates.clear(); this.ids = new Map(); this.D = new Dict(); this.shadow = null; this.link(); this.way = way; if (way === 'room') { this.code = newCode(); this.L.room(this.code); } this.hook(); g.ui.netRedraw(); }
  async invite() { if (!this.host) this.open('text'); return this.L.invite(); }
  join(code) { this.leave(); this.role = null; this.code = code; this.want = 1; this.state = 'Ищем комнату…'; this.link().room(code); clearTimeout(this.wt); this.wt = setTimeout(() => { if (this.want && !this.role) { this.state = 'Пока никого. Проверьте код и что у ведущего открыто окно «Вместе». Поиск продолжается.'; this.g.ui.netRedraw(); } }, 25000); this.g.ui.netRedraw(); }
  async answer(t) { this.leave(); this.role = null; this.want = 1; this.code = null; return this.link().answer(t); }
  joined(pid) { if (this.want && !this.role) { this.L.send(pid, { k: 'hi', v: VER, name: this.me.name, lv: this.g.store.s?.up?.beam || 0 }); return; } if (this.host) setTimeout(() => { if (!this.ids.get(pid)) this.L.drop(pid); }, 15000); }
  left(pid) {
    if (this.guest) { if (pid === this.hostPid) this.leave('Ведущий отключился. Комната закрыта.'); return; } if (!this.host) return; const id = this.ids.get(pid), m = this.mates.get(id); this.ids.delete(pid); if (!m) return; this.gone(m); this.mates.delete(id); this.g.ui.toast(`${m.name} отключился.`); this.L.all({ k: 'bye', id }); this.g.ui.netRedraw();
  }
  gone(m) { if (m.bot) { this.g.scene.remove(m.bot); m.bot.traverse(o => { o.geometry?.dispose?.(); }); m.bot = null; } if (m.tow) m.tow.tow = 0; if (m.drag) { const a = this.g.chamber.atoms.find(t => t.id === m.drag.id); if (a) a.drag = null; } }
  leave(why) {
    const g = this.g, was = this.role; if (!was && !this.want) return; clearTimeout(this.wt); if (this.host) this.L?.all({ k: 'end' }); this.unhook(); for (const m of this.mates.values()) this.gone(m); this.mates.clear(); this.role = null; this.want = 0; this.state = ''; this.code = null; const L = this.L; this.L = null; setTimeout(() => L?.close(), 200); this.pings = []; this.chat = [];
    if (was === 'guest') this.home(why); else { if (why) g.ui.toast(why); g.ui.netRedraw(); } g.ui.mates(); g.ui.dirty = true;
  }
  kick(id) { for (const [pid, i] of this.ids) if (i === id) { this.L.send(pid, { k: 'end', t: 'Ведущий закрыл вам доступ.' }); setTimeout(() => { this.L?.drop(pid); this.left(pid); }, 300); } }

  // ------------------------------------------------------------------ гость приходит в чужой мир и возвращается домой
  arrive(d) {
    const g = this.g, st = g.store; if (g.mode !== 'menu') { g.keep(); st.save(); } const own = st.load() || fresh(); this.own = { up: own.up, own: own.own, look: own.look, pin: own.pin }; this.kv = 0; this.got = {}; st.ghost = true; st.s = { ...fresh(!!d.S.sandbox), ...this.own, ...d.S }; st.net = this; g.leaveBig?.(); g.chamber.clear(); g.past = []; g.mk = null; g.auto = g.scan = 0; g.finds.load(); g.shop.apply(); this.shadow = null; g.sound.start(); g.mode = 'fly'; g.open.job = null; g.open.jv = null; g.open.host = false; g.ui.enter(); this.hook();
    this.go(d.region, d.pos); if (d.jv) { g.open.jv = d.jv; } g.ui.refresh(true); g.ui.toast(`Вы в мире игрока ${this.mates.get('h').name}. Хранилище и задания общие, сохраняются у ведущего. Свои открытия и кванты заберёте с собой.`, 'good', 9000);
  }
  go(id, pos, z) { const g = this.g; g.pos.set(pos[0], pos[1], pos[2]); g.region(REGION[id] ? id : 'orion'); const k = +(this.id.slice(1) || 1), a = k * 2.1; if (z !== undefined) { g.open.park(z, (k - 2) * 7); g.pos.y = 2; } else { g.pos.set(pos[0] + Math.cos(a) * 9, pos[1] + 2, pos[2] + Math.sin(a) * 9); } g.from = null; }
  home(why) {
    const g = this.g, st = g.store, F = st.s.finds || {}, mine = Object.values(F).filter(r => r.by === this.me.name); st.net = null; g.open.host = true; g.toMenu(); st.ghost = false; const own = st.load(); if (own) { for (const r of mine) if (!own.finds[r.id]) own.finds[r.id] = { ...r, by: undefined }; own.kv += own.sandbox ? 0 : this.kv; own.kvAll = (own.kvAll || 0) + this.kv; own.cnt ||= {}; own.cnt.coop = (own.cnt.coop || 0) + 1; st.s = own; st.save(); } else st.s = fresh(); const bits = [this.kv && `${this.kv} кв`, mine.length && `открытий: ${mine.length}`].filter(Boolean); g.ui.show('menu'); g.ui.toast([why, own && bits.length ? `Перенесено в ваше сохранение: ${bits.join(', ')}.` : ''].filter(Boolean).join(' ') || 'Вы вышли из комнаты.', '', 7000);
  }

  // ------------------------------------------------------------------ сообщения
  recv(pid, d) {
    if (d instanceof Uint8Array) { if (!this.guest || pid !== this.hostPid) return; if (d[0] === 1) { const now = performance.now(); applySpace(this.g.open.S, unpackSpace(d, this.D), min(.4, (now - (this.sT || now - 100)) / 1000)); this.sT = now; } else if (d[0] === 2) this.labTo = unpackChamber(d); return; }
    if (!d || typeof d !== 'object') return; if (this.host) { const m = this.mates.get(this.ids.get(pid)); if (d.k === 'hi') return this.greet(pid, d); if (m) this.fromGuest(m, d, pid); } else if (this.want || pid === this.hostPid) this.fromHost(pid, d);
  }
  greet(pid, d) {
    const g = this.g, no = t => { this.L.send(pid, { k: 'end', t }); }; if (this.ids.has(pid)) return; if (d.v !== VER) return no('У вас разные версии игры. Обновите обе до последней.'); if (this.mates.size >= MAX - 1) return no('В комнате уже четверо, это предел.'); let i = 1; while (this.mates.has('p' + i)) i++; const id = 'p' + i, m = new Mate(id, text(d.name, 18) || NAMES[i], COLORS[i]); m.lv = clamp(+d.lv || 0, 0, 3); m.pos.copy(g.pos); m.to.copy(g.pos); this.gifts(m); this.mates.set(id, m); this.ids.set(pid, id); this.D.sent = 0; const fr = this.D.fresh();
    this.L.send(pid, { k: 'wel', id, color: m.color, S: this.shared(), region: g.reg.id, pos: g.pos.toArray().map(r2), jv: g.open.jv, ids: fr, mates: [['h', this.me.name, this.color], ...this.actors.filter(x => x !== m).map(x => [x.id, x.name, x.color])] }); this.L.all({ k: 'new', m: [id, m.name, m.color] }, pid); this.sig = 0; g.note('coop'); g.sound.quest(); g.ui.toast(`${m.name} присоединился.`, 'good'); if (g.ui.overlay === 'net') g.ui.netRedraw(); g.ui.mates();
  }
  gifts(m) { m.got = (id, n) => this.toMate(m, { k: 'pick', id, n }); m.take = (id, n) => this.g.open.take(id, n); }
  toMate(m, d) { for (const [pid, id] of this.ids) if (id === m.id) this.L.send(pid, d); }
  fromGuest(m, d, pid) {
    const g = this.g, S = g.store; m.seen = this.t; switch (d.k) {
      case 'p': { const a = d.a; if (!nums(a, 11)) return; m.to.set(a[0], a[1], a[2]); if (m.to.distanceTo(m.pos) > 60) m.pos.copy(m.to); m.dir.set(a[3], a[4], a[5]).normalize(); m.vel.set(a[6], a[7], a[8]); if (m.vel.length() > 200) m.vel.setLength(200); m.on = !!(a[9] & 1); m.ko = a[9] & 2 ? 1 : 0; m.mode = a[9] & 4 ? 'lab' : 'fly'; m.tool = TOOLS[a[10]] || 'grab'; m.ammo = MOL[d.m] || Z_OF[d.m] ? d.m : null; return; }
      case 'got': for (const [id, a, n] of (d.l || []).slice(0, 60)) { const k = clamp(n | 0, 1, 200); if (typeof id === 'string') { if (!MOL[id]) continue; S.addMol(id, k); if (!S.s.seenMol[id]) { S.s.seenMol[id] = 1; g.ui.discover('mol', id); } } else if (EL[id] && a > 0 && a < 400) { S.addAtom(id, a | 0, k); g.seeElement(id); if (id === 1) S.s.flags.gotH = (S.s.flags.gotH || 0) + k; if (id === 8) S.s.flags.gotO = 1; } S.s.stats.got += k; } g.ui.dirty = true; return;
      case 'n': for (const [k, n] of Object.entries(d.n || {}).slice(0, 80)) if (typeof k === 'string' && k.length < 60 && n > 0 && n < 5000) g.note(k, n); return;
      case 'call': return this.exec(m, d); case 'drag': m.drag = d.d && nums(d.d, 4) ? { id: d.d[0], p: d.d.slice(1, 4) } : null; return;
      case 'cond': { const c = g.chamber, k = S.s.unlock.cond; if (!k || !nums(d.c, 2)) return; c.Tset = clamp(d.c[0], .001, 1e12); c.Pset = clamp(d.c[1], 1e-20, 1e20); return; }
      case 'lab': if (nums(d.o, 3) && !this.labOpen) { g.view.o.set(...d.o); } m.mode = 'lab'; this.sendLab(1); return;
      case 'stow': g.open.stow(m); return; case 'name': if (typeof d.id === 'string' && S.s.finds[d.id]) { g.finds.rename(d.id, text(d.t, 48)); } return; case 'turn': if (typeof d.id === 'string') { if (d.o) { const o = [S.s.day?.o, ...S.s.ord].find(o => o && String(o.id) === d.id); if (o) g.orders.turn(o); } else g.quests.turn(d.id); g.past = []; } return;
      case 'say': case 'mark': return this.gossip({ ...d, id: m.id }, pid); case 'ko': g.open.job?.on('ko', { by: m.id }); return; case 'pong': m.ping = round(performance.now() - (this.pt || 0)); return;
    }
  }
  fromHost(pid, d) {
    const g = this.g; switch (d.k) {
      case 'wel': if (this.role) return; this.role = 'guest'; this.want = 0; clearTimeout(this.wt); this.hostPid = pid; this.id = d.id; this.color = d.color; this.state = ''; this.D = new Dict(); if (d.ids) this.D.take(d.ids); this.mates.clear(); for (const [id, n, c] of d.mates) this.mates.set(id, new Mate(id, n, c)); this.shown = new Set(); this.arrive(d); g.ui.mates(); return;
      case 'end': if (this.role) this.leave(d.t || 'Ведущий закрыл комнату.'); else { this.want = 0; this.L?.close(); this.state = ''; this.err = d.t || 'Комната закрыта.'; g.ui.netRedraw(); } return;
    } if (!this.guest) return; switch (d.k) {
      case 'new': this.mates.set(d.m[0], new Mate(...d.m)); g.ui.toast(`${d.m[1]} присоединился.`, 'good'); g.ui.mates(); return; case 'bye': { const m = this.mates.get(d.id); if (m) { this.gone(m); this.mates.delete(d.id); g.ui.toast(`${m.name} отключился.`); g.ui.mates(); } return; }
      case 'pl': for (const a of d.l) { const m = this.mates.get(a[0]); if (!m) continue; m.to.set(a[1], a[2], a[3]); if (m.to.distanceTo(m.pos) > 60) m.pos.copy(m.to); m.dir.set(a[4], a[5], a[6]); m.vel.set(a[7], a[8], a[9]); m.on = !!(a[10] & 1); m.ko = a[10] & 2 ? 1 : 0; m.mode = a[10] & 4 ? 'lab' : 'fly'; m.tool = TOOLS[a[11]]; m.hold = a[12] || 0; m.ping = a[13]; } this.L.send(pid, { k: 'pong' }); return;
      case 'S': return this.patch(d.p); case 'ids': this.D.take(d.d); return; case 'jv': { const was = g.open.jv, v = d.v; g.open.jv = v; if (!!was !== !!v) g.ui.refresh(true); g.ui.job(); return; }
      case 'go': if (g.mode === 'lab') g.toggleLab(); this.go(d.id, d.pos); g.open.jv = null; g.ui.refresh(true); return; case 'start': if (g.mode === 'lab') g.toggleLab(); if (g.reg.id !== d.id) this.go(d.id, [0, 0, 0], d.z); else g.open.park(d.z, (+this.id.slice(1) - 2) * 7); g.open.shown = 0; g.open.jv = d.jv; if (g.ui.overlay === 'job' || g.ui.overlay === 'poly') g.ui.close(true); g.ui.refresh(true); if (g.open.tool !== 'grab' && !d.jv.kit.includes(g.open.tool)) g.open.tool = g.open.me.tool = d.jv.kit[0]; g.sound.quest(); return;
      case 'jsay': g.open.say(d.t, null, d.big); return; case 'jnews': g.open.news(d.t, d.i); return; case 'fx': return g.open.show(d.t, d.d);
      case 'st': return this.struct(d); case 'ui': return this.heard(d); case 'vfx': return this.vfx(d); case 'snd': if (SFX.includes(d.f) && (g.mode === 'lab' || g.view.o.distanceTo(g.pos) < 60)) g.sound[d.f](...(d.a || [])); return;
      case 'toast': g.ui.toast(d.t, d.c); if (d.c === 'bad') g.sound.deny(); return; case 'pick': g.ui.pickup({ f: formula(d.id), name: MOL[d.id] ? MOL[d.id].n : EL[Z_OF[d.id]]?.n, mol: !!MOL[d.id], z: Z_OF[d.id] }); g.sound.atom(Z_OF[d.id] || 8); return; case 'say': case 'mark': return this.gossip(d);
    }
  }
  // Реплики и метки: показываем у себя, ведущий рассылает остальным
  gossip(d, from) {
    const g = this.g, m = this.mates.get(d.id), me = d.id === this.id, name = me ? this.me.name : m?.name || '?', color = me ? this.color : m?.color || '#fff'; if (d.k === 'say') { const t = text(d.t, 90); if (!t) return; this.chat.push({ name, color, t, at: this.t }); if (this.chat.length > 30) this.chat.shift(); if (m) { m.say = t; m.sayT = 5; } g.sound.tone(me ? 620 : 780, .09, .06, 'triangle'); if (/^кря/i.test(t)) g.sound.quack(1); g.ui.chatLog(); } else if (nums(d.p, 3)) { this.pings = this.pings.filter(p => p.id !== d.id); this.pings.push({ id: d.id, x: d.p[0], y: d.p[1], z: d.p[2], t: 7, color, name, w: text(d.w, 40) }); g.sound.tone(990, .1, .08, 'sine'); } if (this.host) this.L.all({ ...d, id: d.id === 'me' ? 'h' : d.id, t: d.t && text(d.t, 90) }, from);
  }
  say(t, o) { if (t === 'ko') { if (this.guest) this.L.send(this.hostPid, { k: 'ko' }); return; } const d = { k: 'say', t: text(t, 90), id: this.id }; if (this.guest) this.L.send(this.hostPid, d); if (this.on) this.gossip(d); }
  // Метка: туда, куда смотрим
  mark() { if (!this.on || this.g.mode !== 'fly') return; const g = this.g, o = g.cam.position, d = g.aimDir || g.dir, h = g.open.aim(o, d), l = h ? h.d : 38, D = { k: 'mark', id: this.id, p: [o.x + d.x * l, o.y + d.y * l, o.z + d.z * l].map(r2), w: h?.f && h.k ? Object.keys(h.k.c).slice(0, 1).map(formula).join('') || '' : '' }; if (this.guest) this.L.send(this.hostPid, D); this.gossip(D); }

  // ------------------------------------------------------------------ перехват: одна и та же игра, другой адресат
  hook() {
    const g = this.g, U = g.ui, H = this.un = [], own = (o, k, f) => { const had = Object.hasOwn(o, k), was = o[k]; o[k] = f; H.push(() => { if (had) o[k] = was; else delete o[k]; }); return was; };
    own(g, 'start', (...a) => { this.leave(this.guest ? 'Вы вышли из комнаты.' : 'Комната закрыта: вы сменили сохранение.'); g.start(...a); });
    if (this.host) {
      let deep = 0; for (const k of NOTIFY) { const f = own(U, k, (...a) => { if (!deep && this.mates.size) { const p = this.pack(k, a); if (p) this.L.all({ k: 'ui', f: k, a: p }); } deep++; try { return f.apply(U, a); } finally { deep--; } }); }
      const toast = own(U, 'toast', (t, c, ms) => { const m = g.actor; if (m?.remote) { this.toMate(m, { k: 'toast', t: this.plain(t), c }); return; } return toast.call(U, t, c, ms); }); const ins = own(U, 'inspect', () => { if (!g.actor?.remote) ins.call(U); }), tl = own(U, 'tools', () => { if (!g.actor?.remote) tl.call(U); });
      const deny = own(g.sound, 'deny', () => { if (!g.actor?.remote) deny.call(g.sound); }); for (const k of SFX) { const f = own(g.sound, k, (...a) => { if (this.labOpen && this.mates.size) this.L.all({ k: 'snd', f: k, a: a.filter(v => typeof v === 'number').map(r2) }); f.apply(g.sound, a); }); }
      for (const k of VFX) { const f = own(g.view, k, (...a) => { if (this.mates.size && (deep < 1 || 1)) this.sendVfx(k, a); const z = k === 'zap'; if (z) this.mute = 1; try { return f.apply(g.view, a); } finally { if (z) this.mute = 0; } }); }
      const reg = own(g, 'region', (id, s) => { reg.call(g, id, s); if (this.mates.size && g.mode !== 'menu' && !REGION[id]?.job) this.L.all({ k: 'go', id, pos: g.pos.toArray().map(r2) }); }); own(g, 'toMenu', () => { this.leave(); g.toMenu(); }); own(g, 'enterForge', () => { U.toast('Кузница рассчитана на одного. Закройте комнату, чтобы туда войти.', 'bad'); g.sound.deny(); });
    } else {
      for (const k in CALLS) own(g, k, (...a) => this.call(k, a)); const no = t => () => { U.toast(t); g.sound.deny(); }; own(g, 'mark', () => {}); own(g, 'seeElement', () => {}); own(g, 'pay', () => {}); own(g, 'note', (k, n = 1) => { (this.nq ||= {})[k] = (this.nq[k] || 0) + n; return 0; }); own(g, 'checkMission', () => {}); own(g, 'checkAch', () => {}); own(g, 'travel', no('Курс прокладывает ведущий.')); own(g, 'enterForge', no('Курс прокладывает ведущий.')); own(g, 'simulate', dt => this.mirrorLab(dt)); own(g, 'keep', () => {});
      own(g.quests, 'tick', () => {}); own(g.finds, 'tick', () => {}); own(g.finds, 'check', () => {}); own(g.finds, 'rename', (id, t) => { this.L.send(this.hostPid, { k: 'name', id, t }); const r = g.store.s.finds[id], n = text(t, 48); if (r && MOL[id]) { r.my = n || undefined; MOL[id].n = n || r.n; } }); own(g.quests, 'turn', id => { this.L.send(this.hostPid, { k: 'turn', id }); return true; }); own(g.orders, 'turn', o => { this.L.send(this.hostPid, { k: 'turn', id: String(o.id), o: 1 }); return true; }); own(g.orders, 'skip', no('Заказами распоряжается ведущий.')); own(g.shop, 'buy', no('Мастерская у каждого своя. Покупки доступны в своей игре.')); own(g.shop, 'buyOwn', no('Покупки доступны в своей игре.'));
      own(g.open, 'poly', no('Задачу выбирает ведущий.')); own(g.open, 'shift', no('Смену начинает ведущий.')); own(g.open, 'retry', no('Начать заново может ведущий.')); own(g.open, 'leave', () => {}); const disc = own(U, 'discover', (k, id) => { if (this.shown.has(k + id)) return; this.shown.add(k + id); disc.call(U, k, id); }); const ern = own(U, 'earn', n => { this.kv += n; ern.call(U, n); }); own(g, 'release', c => this.release(c)); const tog = own(g, 'toggleLab', () => { const was = g.mode; tog.call(g); if (was === 'fly' && g.mode === 'lab') { if (!this.actors.some(m => m.mode === 'lab')) this.L.send(this.hostPid, { k: 'lab', o: g.view.o.toArray().map(r2) }); else this.L.send(this.hostPid, { k: 'lab' }); } }); own(g, 'toMenu', () => this.leave('Вы вышли из комнаты.'));
    }
  }
  unhook() { for (const f of (this.un || []).reverse()) f(); this.un = []; }
  plain(t) { return typeof t === 'string' ? t : Array.isArray(t) ? t.map(x => this.plain(x)).filter(Boolean).join('. ') : t?.textContent || ''; }
  // Что именно показали ведущему — в виде, который можно переслать
  pack(k, a) { if (k === 'reaction') return [a[0].n, !!a[1]]; if (k === 'nuclear') { const d = a[0]; return [{ in: d.in, out: d.out, lep: d.lep, Q: d.Q, name: d.name, half: d.half, kind: d.kind }]; } if (k === 'missionDone') return [{ n: a[0].n, reward: a[0].reward }]; if (k === 'series') return [{ n: a[0].n, t: a[0].t, kv: a[0].kv }]; if (k === 'call') return [a[0], a[1], { title: a[2]?.title }]; if (k === 'found') return [a[0]]; return a.filter(v => typeof v !== 'object' && typeof v !== 'function'); }
  heard(d) { const g = this.g, U = g.ui, a = d.a || []; if (!NOTIFY.includes(d.f)) return; if (d.f === 'reaction') { const r = RX.find(r => r.n === a[0]); if (r) { U.reaction(r, a[1]); } return; } if (d.f === 'found') { const r = a[0]; if (r?.id?.[0] === '~') { g.store.s.finds[r.id] ||= r; g.finds.wire(r); U.found(r); g.sound.win(); } return; } if (d.f === 'missionDone') { g.sound.win(); U.missionDone(a[0]); U.refresh(true); return; } if (d.f === 'call' && !U.calls) return; U[d.f](...a); if (d.f === 'series') g.sound.win(); }
  sendVfx(f, a) { if (this.mute || !this.labOpen) return; const num = v => typeof v === 'number' ? r2(v) : Array.isArray(v) ? v.map(num) : v instanceof THREE.Vector3 ? { v: v.toArray().map(r2) } : v instanceof Atom ? { A: v.id } : null; this.L.all({ k: 'vfx', f, a: a.map(num) }); }
  vfx(d) { const g = this.g; if (!VFX.includes(d.f)) return; const a = (d.a || []).map(v => v && v.v ? new THREE.Vector3(...v.v) : v && v.A ? g.chamber.atoms.find(t => t.id === v.A) : v); if ((d.f === 'beam' || d.f === 'shoot') && !a[d.f === 'beam' ? 1 : 0]) return; if (d.f === 'shoot') a[2] = null; g.view[d.f](...a.map(v => v === null ? undefined : v)); }

  // ------------------------------------------------------------------ камера: просьбы гостя и их исполнение
  call(f, a) {
    const g = this.g, E = v => v && v.z !== undefined && v.bonds ? { A: v.id } : v && v.atoms ? { M: v.atoms[0].id } : v && v.a?.bonds ? { B: v.id } : v && v.n && v.l ? { R: v.n } : v === undefined ? null : v; this.L.send(this.hostPid, { k: 'call', f, a: a.map(E), c: { nm: g.nm, beamE: g.beamE, order: g.order, proj: g.proj, tool: g.tool } }); if (f === 'collectMol' || f === 'cut') g.select(null); return true;
  }
  exec(m, d) {
    const g = this.g, c = g.chamber, sig = Object.hasOwn(CALLS, d.f) ? CALLS[d.f] : null; if (sig === null || !Array.isArray(d.a)) return; const bad = {}, A = [...sig].map((t, i) => { const v = d.a[i]; if (t === 'n') return typeof v === 'number' && isFinite(v) ? v : bad; if (t === 's') return typeof v === 'string' && v.length < 80 ? v : bad; if (t === 'b') return !!v; if (t === 'v') return nums(v, 3) && hypot(...v) < c.R ? v.slice(0, 3) : undefined; if (t === 'A') return c.atoms.find(x => x.id === v?.A) || bad; if (t === 'M') return c.atoms.find(x => x.id === v?.M)?.mol || bad; if (t === 'B') return c.bonds.find(x => x.id === v?.B) || bad; if (t === 'R') return RX.find(r => r.n === v?.R) || bad; return bad; }); if (A.includes(bad)) return; if (['putMol', 'assemble'].includes(d.f) && !MOL[A[0]] || d.f === 'putAtom' && !EL[A[0]]) return;
    const q = d.c || {}, x = m.ctx; if (q.nm > 0 && q.nm < 5000) x.nm = q.nm; if (q.beamE > 0 && q.beamE < 2000) x.beamE = q.beamE; if ([0, 1, 2, 3].includes(q.order)) x.order = q.order; if (nums(q.proj, 2)) x.proj = q.proj.slice(0, 2); this.as(m, () => g[d.f](...A));
  }
  as(m, f) { const g = this.g, keep = {}; for (const k of CTX) { keep[k] = g[k]; g[k] = m.ctx[k] ?? null; } if (g.cool == null) g.cool = 0; g.actor = m; try { f(); } finally { for (const k of CTX) { m.ctx[k] = g[k]; g[k] = keep[k]; } g.actor = null; m.ctx.sel = m.ctx.selBond = m.ctx.held = m.ctx.preview = m.ctx.nhold = null; g.ui.dirty = true; } }
  release(commit) { const g = this.g, H = g.held; g.nhold = null; if (!H) return; H.a.drag = null; g.held = null; const p = g.preview; g.preview = null; this.dragOut(null); if (!commit || !p) return; if (p.ok) { this.call('join', [p.a, p.b]); g.sel = p.a; } else { g.ui.toast(p.info.why, 'bad'); g.sound.deny(); } }
  dragOut(d) { const k = JSON.stringify(d); if (k === this.dk) return; this.dk = k; this.L.send(this.hostPid, { k: 'drag', d }); }
  sendLab(force) { const g = this.g, c = g.chamber; if (!this.mates.size) return; const s = chamberSig(c); if (force || s !== this.sig || g.view.o.x !== this.lo) { this.sig = s; this.lo = g.view.o.x; this.L.all({ k: 'st', ...chamberStruct(c), o: g.view.o.toArray().map(r2), sp: g.labSpeed }); } this.L.all(packChamber(c)); }
  struct(d) {
    const g = this.g, c = g.chamber, old = new Map(c.atoms.map(t => [t.id, t])), ix = new Map(); g.view.o.set(...d.o); c.atoms = d.a.map(([id, z, a, q, vi, st, busy]) => { let t = old.get(id); if (!t || t.z !== z) { t = new Atom(z, a, 0, 0, 0); t.id = id; t.fresh = 1; } Object.assign(t, { a, q, vi, strip: st, busy, bonds: [] }); ix.set(id, t); return t; }); const kb = new Map(c.bonds.map(k => [k.id, k])); c.bonds = d.b.flatMap(([id, a, b, order, ar, fix]) => { const A = ix.get(a), B = ix.get(b); if (!A || !B) return []; const k = kb.get(id) || { id, age: 1 }; Object.assign(k, { a: A, b: B, order, ar, fix }); A.bonds.push(k); B.bonds.push(k); return [k]; });
    c.crystals = new Map(d.x.map(([id, kind, n]) => [id, { id, kind, n, x: 0, y: 0, w: 0, rot: 0 }])); g.labSpeed = d.sp; c.dirty = true; if (this.labTo) this.place(1); c.rebuild(true); if (g.sel && !c.atoms.includes(g.sel)) g.select(null); if (g.held && !c.atoms.includes(g.held.a)) g.held = null; g.ui.dirty = true;
  }
  place(k) { const s = this.labTo; for (const t of this.g.chamber.atoms) { const p = s.p.get(t.id); if (!p) continue; const q = t.fresh ? 1 : k; if (t.fresh) t.fresh = 0; t.x += (p[0] - t.x) * q; t.y += (p[1] - t.y) * q; t.w += (p[2] - t.w) * q; t.flash = max(t.flash * .9, p[3]); } }
  // Камера у гостя: своего счёта нет, атомы едут к присланным местам, а ручки условий уходят ведущему
  mirrorLab(dt) {
    const g = this.g, c = g.chamber, s = this.labTo; if (!g.ui.overlay && g.mode === 'lab') g.condKeys(dt); if (s) { this.place(1 - exp(-dt * 13)); const L = this.lc; if (L && (Math.abs(c.Tset / L[0] - 1) > 1e-6 || Math.abs(c.Pset / L[1] - 1) > 1e-6)) { this.mine = .5; if ((this.ct = (this.ct || 0) - dt) < 0) { this.ct = .08; this.L.send(this.hostPid, { k: 'cond', c: [c.Tset, c.Pset] }); } } if (!((this.mine = (this.mine || 0) - dt) > 0)) { c.Tset = s.Tset; c.Pset = s.Pset; } this.lc = [c.Tset, c.Pset]; c.T = s.T; c.P = s.P; if (c.reactor !== s.reactor || c.timeScale !== s.timeScale) { c.reactor = s.reactor; c.timeScale = s.timeScale; g.ui.refresh(); } c.t += dt; for (const t of c.atoms) t.flash = max(0, t.flash - dt * 2); }
    if (g.nhold && g.tool === 'neutron' && c.atoms.includes(g.nhold) && g.cool <= 0) { g.cool = .24; this.call('neutron', [g.nhold]); }
  }

  // ------------------------------------------------------------------ общее состояние: сначала целиком, потом только изменения
  shared() { const S = this.g.store.s, o = {}; for (const k of SHARED) if (S[k] !== undefined) o[k] = S[k]; return JSON.parse(JSON.stringify(o)); }
  diff() {
    const S = this.g.store.s, first = !this.shadow, H = this.shadow ||= {}, out = {}; let any = 0; for (const k of SHARED) { const v = S[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { const h = H[k] ||= new Map(), d = {}; let n = 0; for (const i in v) { const q = typeof v[i] === 'object' ? JSON.stringify(v[i]) : v[i]; if (h.get(i) !== q) { h.set(i, q); d[i] = v[i]; n++; } } if (h.size > Object.keys(v).length) for (const i of [...h.keys()]) if (!(i in v)) { h.delete(i); d[i] = null; n++; } if (n) { out[k] = { d }; any = 1; } } else { const q = JSON.stringify(v ?? null); if (H[k] !== q) { H[k] = q; out[k] = { v: v ?? null }; any = 1; } } } return any && !first ? out : null;
  }
  patch(p) { const g = this.g, S = g.store.s; for (const k in p) { if (!SHARED.includes(k)) continue; if ('v' in p[k]) S[k] = p[k].v; else { const o = S[k] ||= {}; for (const i in p[k].d) if (p[k].d[i] === null) delete o[i]; else o[i] = p[k].d[i]; } } if (p.finds) for (const r of Object.values(S.finds)) { const m = g.finds.wire(r); if (m) m.n = r.my || r.n; } g.ui.dirty = true; if (p.mission || p.unlock) g.ui.refresh(true); else if (p.flags || p.stats || p.atoms || p.mols || p.seenEl) g.ui.mission(); if (p.kv) g.ui.hud(); if (p.atoms || p.mols) g.ui.kit(); }
  // Гость поймал атом или молекулу: в общее хранилище
  add(id, a, n) { (this.gq ||= []).push([id, a, n]); }

  // ------------------------------------------------------------------ для Open: события, снимки, просьбы
  fx(t, d) { if (!this.host || !this.mates.size || t === 'rx' || t === 'bump' && !(d.k > .5)) return; const o = {}; for (const k in d) if (typeof d[k] === 'number') o[k] = r2(d[k]); else if (typeof d[k] === 'string' || typeof d[k] === 'boolean') o[k] = d[k]; this.L.all({ k: 'fx', t, d: o }); }
  ask(k) { if (this.guest) this.L.send(this.hostPid, { k }); }
  job(k, d) { if (!this.host || !this.mates.size) return; const g = this.g; if (k === 'start') this.L.all({ k: 'start', id: g.open.job.rid, z: g.open.job.kind === 'shift' ? 34 : 6, jv: g.open.job.view(g.pos) }); else if (k === 'say') this.L.all({ k: 'jsay', ...d }); else if (k === 'news') this.L.all({ k: 'jnews', t: d.t, i: d.k }); else if (k === 'end') this.L.all({ k: 'jv', v: null }); }
  mirror(dt) {
    const g = this.g, O = g.open, S = O.S; glideSpace(S, dt); S.puffs = S.puffs.filter(p => p.n > .02); for (const p of O.players) { p.hit = null; if (!p.on || p.ko > 0) { p.tow = null; continue; } const h = S.ray(p.pos, p.dir, 72, 1.1); if (p.tool === 'grab') { if (!p.tow || !S.chunks.includes(p.tow)) p.tow = h.k && h.t < 64 && !h.k.fix ? h.k : null; p.hit = p.tow; } else p.hit = O.at(p.pos, p.dir, min(p.tool === 'cool' ? 42 : 72, h.t)); }
    for (const p of O.players) for (const k of S.chunks) { if (!p.me || k === p.tow) continue; const dx = k.x - p.pos.x, dy = k.y - p.pos.y, dz = k.z - p.pos.z, l = hypot(dx, dy, dz) || 1, R = k.r + 1.7; if (l < R) { const q = (R - l) / l; p.pos.x -= dx * q; p.pos.y -= dy * q; p.pos.z -= dz * q; } }
  }

  // ------------------------------------------------------------------ каждый кадр
  tick(dt) {
    if (!this.on) return; const g = this.g, L = this.L; this.t += dt; const every = (k, s) => (this[k] = (this[k] || 0) - dt) < 0 && (this[k] = s, true); for (const m of this.mates.values()) { m.to.addScaledVector(m.vel, dt); m.pos.lerp(m.to, 1 - exp(-dt * 12)); m.sayT -= dt; if (m.ctx.cool > 0) m.ctx.cool -= dt; } this.pings = this.pings.filter(p => (p.t -= dt) > 0);
    const me = () => { const lab = g.mode === 'lab', p = lab ? g.cam.position : g.pos, d = g.open.me.dir, v = lab ? { x: 0, y: 0, z: 0 } : g.vel; return [r2(p.x), r2(p.y), r2(p.z), r3(d.x), r3(d.y), r3(d.z), r2(v.x), r2(v.y), r2(v.z), (g.open.me.on ? 1 : 0) + (g.open.stun > 0 ? 2 : 0) + (lab ? 4 : 0), max(0, TOOLS.indexOf(g.open.tool))]; };
    if (this.guest) {
      if (every('t1', 1 / 15)) L.send(this.hostPid, { k: 'p', a: me(), m: g.open.ammo }); if (g.held && every('t2', 1 / 20) && g.held.a.drag) this.dragOut([g.held.a.id, ...g.held.a.drag.map(r2)]); if (every('t3', .2)) { if (this.gq?.length) { L.send(this.hostPid, { k: 'got', l: this.gq }); this.gq = []; } if (this.nq) { L.send(this.hostPid, { k: 'n', n: this.nq }); this.nq = null; } } return;
    }
    // ведущий: чужие руки в камере
    const c = g.chamber; for (const m of this.mates.values()) { const d = m.drag, a = d && c.atoms.find(t => t.id === d.id); if (m.da && m.da !== a) { if (m.da !== g.held?.a) m.da.drag = null; m.da = null; } if (a && !a.busy) { m.da = a; const o = g.held?.a === a && g.held.moved ? a.drag : null; a.drag = o ? o.map((v, i) => (v + d.p[i]) / 2) : d.p; } m.hold = a?.id || 0; }
    if (!this.mates.size) return;
    if (every('t4', 1 / 15)) { this.pt = performance.now(); const h = me(); L.all({ k: 'pl', l: [['h', ...h, g.held?.a.id || 0, 0], ...this.actors.map(m => [m.id, r2(m.pos.x), r2(m.pos.y), r2(m.pos.z), r3(m.dir.x), r3(m.dir.y), r3(m.dir.z), r2(m.vel.x), r2(m.vel.y), r2(m.vel.z), (m.on ? 1 : 0) + (m.ko > 0 ? 2 : 0) + (m.mode === 'lab' ? 4 : 0), TOOLS.indexOf(m.tool), m.hold || 0, m.ping])] }); }
    if (every('t5', .11) && g.mode !== 'menu') { const u = packSpace(g.open.S, this.D, g.pos), f = this.D.fresh(); if (f) L.all({ k: 'ids', d: f }); L.all(u); } if (this.labOpen && every('t6', 1 / 13)) this.sendLab(); if (every('t7', .25)) { const p = this.diff(); if (p) L.all({ k: 'S', p }); }
    if (every('t8', .2)) { const v = g.open.jv, k = v ? JSON.stringify(v) : ''; if (k !== this.jk) { this.jk = k; if (v) L.all({ k: 'jv', v }); } }
  }
  // Напарники в космосе: робот своего цвета, дюзы, луч, нитка к атому в камере
  draw(dt, cam) {
    const g = this.g, R = g.R, t = g.time; for (const m of this.mates.values()) {
      if (!m.bot) { m.bot = P.robot(R, m.color); m.bot.rotation.order = 'YXZ'; g.scene.add(m.bot); } const b = m.bot, p = m.pos, l = p.distanceTo(cam.position), hide = l < 2.2; b.visible = !hide; if (!hide) { b.position.set(p.x, p.y - 1.1 + Math.sin(t * 1.6 + p.x) * .12, p.z); const s = 1.75; b.scale.setScalar(s); if (m.ko > 0) { b.rotation.y += dt * 7; b.rotation.z = Math.sin(t * 7) * .8; b.mood = 'wow'; } else { const y = Math.atan2(m.dir.x, m.dir.z); let q = (y - b.rotation.y) % 6.2832; if (q > Math.PI) q -= 6.2832; if (q < -Math.PI) q += 6.2832; b.rotation.y += q * min(1, dt * 9); b.rotation.x = -Math.asin(clamp(m.dir.y, -1, 1)) * .6; b.rotation.z *= .9; b.mood = m.sayT > 0 ? 'joy' : 'ok'; } if (m.sayT > 4.2) b.talk = .3; b.tick(dt, t + m.pos.x * .01, 0, 0); const v = m.vel.length(), c = this.rgb(m); R.halo(p.x, p.y - 1.5, p.z, .8 + min(1.6, v * .04), c[0] * .5, c[1] * .5, c[2] * .5); if (v > 3) for (let i = 0; i < 6; i++) { const k = ((i * .17 + t * 2.2) % 1), q = k * min(5, v * .13); R.point(p.x - m.vel.x / v * q + Math.sin(i * 9 + t * 5) * .2, p.y - 1.5 - m.vel.y / v * q, p.z - m.vel.z / v * q + Math.cos(i * 7 + t * 6) * .2, .2 * (1 - k), c[0] * (1 - k) * 2, c[1] * (1 - k) * 2, c[2] * (1 - k) * 2); } }
      if (m.hold && this.labOpen) { const a = g.chamber.atoms.find(x => x.id === m.hold); if (a) { const w = g.view.world(a), c = this.rgb(m), dx = w[0] - p.x, dy = w[1] - p.y, dz = w[2] - p.z; for (let i = 0; i < 40; i++) { const k = (i / 40 + t * .35) % 1; R.point(p.x + dx * k, p.y + dy * k, p.z + dz * k, .1, c[0], c[1], c[2]); } R.halo(w[0], w[1], w[2], a.r * 2.2, c[0] * .5, c[1] * .5, c[2] * .5); } }
    }
    for (const q of this.pings) { const c = q.rgb ||= new THREE.Color(q.color).toArray(), k = 1 + .25 * Math.sin(t * 7); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + t; R.point(q.x + Math.cos(a) * 1.6 * k, q.y + Math.sin(a * 2) * .3, q.z + Math.sin(a) * 1.6 * k, .13, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); } }
  }
  rgb(m) { return m.rgb ||= new THREE.Color(m.color).toArray(); }
  marks() { const p = this.g.cam.position, o = []; if (!this.on) return o; for (const m of this.mates.values()) o.push({ x: m.pos.x, y: m.pos.y, w: m.pos.z, r: 1.7, d: m.pos.distanceTo(p), f: m.sayT > 0 ? m.say : m.name, mate: 1, c: m.color, say: m.sayT > 0 }); for (const q of this.pings) o.push({ x: q.x, y: q.y, w: q.z, r: 1.8, d: hypot(q.x - p.x, q.y - p.y, q.z - p.z), f: q.w || 'Сюда', mate: 1, c: q.color }); return o; }
}
export { showCode, cleanCode, NAMES, isMetal };
