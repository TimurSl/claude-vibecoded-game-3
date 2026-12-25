// Главный цикл: полёт, сбор вещества, работа с камерой удержания.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Sky } from '../render/sky.js';
import { Renderer3D } from '../render/batch.js';
import { ChamberView, wavelengthRGB } from '../render/chamberView.js';
import { Chamber, MAX_ATOMS } from '../sim/chamber.js';
import { Field } from '../world/field.js';
import { REGION } from '../world/regions.js';
import { Store, fresh } from './state.js';
import { MISSIONS } from './missions.js';
import { Sound } from './audio.js';
import { Profile, PRESETS, DESKTOP } from './settings.js';
import { ACH } from './achievements.js';
import { Forge } from '../forge/forge.js';
import { UI } from '../ui/ui.js';
import { EL, MOL, RX, MAIN_A, Z_OF, nuclide, isoText, isMetal } from '../core/data.js';
import { valences } from '../core/valence.js';
import { nucEq, equation, num, spName } from '../ui/dom.js';
import { LIMITS } from '../ui/tpmap.js';
import { LATTICE_RU } from '../sim/lattice.js';
import { Decor } from '../render/decor.js';
import { reactionStatus } from '../core/thermo.js';
import { Quests, stock } from './quests.js';
import { Orders } from './orders.js';
import { Shop, festive } from './shop.js';
import { Talk } from './talk.js';
import { Gags } from './gags.js';
import { Finds } from './finds.js';
import { Open } from './open.js';
import { Net } from '../net/net.js';

const Q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LAB_FOV = 48, HERO = ['Caffeine', 'Caffeine', 'Adenine', 'Glucose', 'C6H6', 'C10H8', 'S8', 'CH3COOH', 'C2H5OH', 'Gly', 'P4O10', 'XeF6'];
// Настроение картинки в каждом месте: контраст, насыщенность, виньетка, оттенок теней
const MOOD = { orion: [1.10, 1.12, .36, [.010, .002, .018]], cloud: [1.12, 1.05, .40, [.010, .010, .020]], disk: [1.14, 1.08, .40, [.016, .006, .004]], planetary: [1.10, 1.14, .36, [.004, .010, .014]], snr: [1.14, 1.12, .36, [.006, .006, .016]], kilonova: [1.12, 1.12, .40, [.012, .002, .022]], forge: [1.08, 1.06, .30, [.006, .004, .014]] };
const FORGE_SKY = { id: 'forge', n: 'Звёздная кузница', T: 10, light: [1, .95, .9], sky: { type: 6, a: [.42, .52, .85], b: [.85, .62, .42], c: [.30, .22, .50], dust: [.01, .01, .02], dens: .3, seed: 83.5, star: [0, 0, 0] } };

export class Game {
  constructor(canvas) {
    this.cv = canvas; this.pf = new Profile(); this.store = new Store(this.pf.p.slot); this.sound = new Sound(); this.sound.apply(this.pf.p.snd); this.hold = new Set(); this.pads = {}; this.mode = 'menu'; this.time = 0; this.keys = new Set();
    const low = Q.get('q') === 'low'; this.low = low;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.setClearColor(0x03040a);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .1, 1200);
    this.sky = new Sky(r, this.scene, +Q.get('sky') || (low ? 256 : this.pf.p.gfx.sky)); this.R = new Renderer3D(this.scene, this.sky.rt.texture);
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 4 })); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .55, .82); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    // Последний проход: цвет места, виньетка, лёгкая дисперсия по краям, а при перелёте размытие от центра
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uK: { value: new THREE.Vector4(1.1, 1.12, .34, .004) }, uTn: { value: new THREE.Color(0, 0, 0) }, uT: { value: 0 }, uW: { value: 0 }, uCA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 uK; uniform vec3 uTn; uniform float uT, uW, uCA; varying vec2 vU;
      void main(){ vec2 q = vU - .5; float r2 = dot(q,q); vec2 o = q*r2*(.006*uCA + .09*uW); vec3 c = vec3(texture2D(tDiffuse, vU-o).r, texture2D(tDiffuse, vU).g, texture2D(tDiffuse, vU+o).b);
        if (uW > .02) { vec3 a = c; for (int i=1;i<7;i++) a += texture2D(tDiffuse, vU - q*uW*.045*float(i)).rgb; c = a/7.; }
        float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, uK.y); vec3 s = c*c*(3.-2.*c); c = mix(c, s, uK.x-1.+.10); c += uTn*(1.-l)*(1.-l); c *= 1.-uK.z*smoothstep(.12,.62,r2*1.6); c += (fract(sin(dot(vU*917.+uT, vec2(12.98,78.23)))*43758.5)-.5)*(.010+uK.w); gl_FragColor = vec4(max(c,0.),1.); }` }); this.composer.addPass(this.grade);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = .25; this.pitch = .08; this.roll = 0; this.speed = 0;
    this.field = new Field(); this.motes = Array.from({ length: 260 }, () => [0, 0, 0].map(() => (Math.random() - .5) * 60));
    this.order = 0; this.chamber = new Chamber((t, d) => this.event(t, d)); this.view = new ChamberView(this.scene, this.chamber, this.R);
    this.orbit = { yaw: .5, pitch: .25, dist: 27 }; this.tool = 'hand'; this.nm = 80; this.beamE = 245; this.proj = null; this.sel = null; this.selBond = null; this.camK = 0; this.warp = 0;
    this.ptr = { x: 0, y: 0, down: false }; this.ray = new THREE.Raycaster(); this.dir = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.cool = 0; this.perf = { t: 0, n: 0, pr: 1 };
    this.tmp2 = new THREE.Vector3(); this.past = []; this.labSpeed = 1; this.scan = 0; this.scanned = []; this.auto = 0; this.zoomK = 1; this.quests = null; this.decor = new Decor(this.scene, this.R, low); this.shop = new Shop(this); this.talk = new Talk(this); this.gags = new Gags(this); this.net = new Net(this); this.open = new Open(this); this.finds = new Finds(this); this.quests = new Quests(this); this.orders = new Orders(this); this.ui = new UI(this); if (low) this.pf.p.gfx.gas = Math.min(this.pf.p.gfx.gas, 1500); this.forge = new Forge(this); this.applyGfx(); this.bind(); this.resize(); addEventListener('resize', () => this.resize());
  }
  // ------------------------------------------------------------------ запуск
  start(kind, slot = this.store.slot) {
    const S = this.store, forge = kind === 'forge'; S.slot = slot; S.ghost = false; const had = S.load(slot);
    if (kind === 'continue' || forge) { if (had) S.s = had; else { S.s = fresh(false); S.dirty = true; } } else S.reset(kind === 'sandbox');
    if (!S.ghost) { this.pf.p.slot = slot; this.pf.save(); } this.sound.start(); this.chamber.clear(); this.setTime(1); this.chamber.reactor = false; Object.assign(this.chamber, { T: 300, Tset: 300, P: 1, Pset: 1 }); this.mk = null; this.past = []; this.auto = this.scan = 0; this.labSpeed = 1; this.finds.load(); if (S.s.cham) this.load(S.s.cham); S.s.ord ||= []; this.orders.fill(); this.shop.apply();
    this.mode = 'fly'; this.ui.enter(); if (forge) this.enterForge(); else this.region(S.s.region, true); this.ui.refresh(true);
    if (kind === 'sandbox') this.ui.toast('Песочница: все инструменты открыты, атомы бесконечны.', 'good'); else if (had && kind !== 'new') setTimeout(() => this.mode !== 'menu' && this.talk.say(festive() && Math.random() < .5 ? 'xmas' : 'start', true), 1800);
  }
  // Большие уровни устроены одинаково: своя камера, инструменты и панели.
  get big() { return this.mode === 'forge' ? this.forge : null; }
  toMenu() { this.keep(); this.leaveBig(); this.store.save(); this.photoOff?.(); this.auto = this.scan = 0; this.scanned = []; this.open.job = this.open.jv = null; this.open.stun = 0; this.ui.calls = []; this.ui.eCall.hidden = this.ui.eBub.hidden = true; for (const r of this.gags.rain) this.scene.remove(r.d); this.gags.rain = []; this.pf.save(); this.expectUnlock = true; document.exitPointerLock?.(); this.release(false); this.select(null); this.keys.clear(); this.hold.clear(); this.mode = 'menu'; this.view.vis = 0; this.chamber.clear(); this.roll = 0; document.body.classList.remove('playing'); this.ui.refresh(true); this.region('orion', true); this.ui.stack = []; this.ui.open('menu'); }
  quit() { this.keep(); this.store.save(); this.pf.save(); window.close(); }
  leaveBig() { this.big?.leave(); this.sky.group.visible = true; }
  enterForge() {
    if (this.mode === 'lab') { this.toggleLab(); } this.leaveBig(); this.mode = 'forge'; this.view.vis = 0; this.expectUnlock = true; document.exitPointerLock?.(); this.reg = FORGE_SKY; this.sky.bake(FORGE_SKY); this.R.uni.uLCol.value.set(1, .95, .9); this.field.items = []; this.open.region(FORGE_SKY); this.sound.scene('forge'); this.sound.mood(3e3); this.warp = 1; this.auto = 0; this.from = null; this.roll = 0; this.cam.clearViewOffset?.(); this.decor.region({ id: 'forge', sky: FORGE_SKY.sky }, this.pos); this.forge.enter(); this.ui.refresh(true); this.note('go:forge');
    if (!this.pf.p.play.forgeSeen) { this.pf.p.play.forgeSeen = 1; this.ui.toast('Газ уже сжимается под собственной тяжестью. Слева меняются законы природы, внизу инструменты, справа всё о выбранной звезде.', '', 9000); }
  }
  // Законченный уровень можно покинуть в любую область космоса.
  travel(id) { if (id === 'forge') { this.enterForge(); return; } if (this.big) { this.leaveBig(); this.mode = 'fly'; this.from = null; this.sound.scene(id); } if (this.mode === 'lab') this.toggleLab(); this.region(id); this.ui.refresh(true); this.ui.dirty = true; }
  applyGfx() {
    const q = this.pf.p.gfx; this.bloomK = q.bloom; this.bloom.strength = .55 * q.bloom; this.bloom.enabled = q.bloom > .02; this.r.toneMappingExposure = 1.08 * q.exposure; document.documentElement.style.setProperty('--ui', q.ui); this.forge?.setCap(Math.round(q.gas)); this.R.labels.mesh.material.visible = !!q.labels;
    if (!this.low && !Q.get('sky') && this.sky.size !== q.sky) { this.sky.resize(q.sky); this.R.uni.uSky.value = this.sky.rt.texture; if (this.forge) { this.forge.V.sky = this.sky.rt.texture; for (const m of this.forge.V.holes) m.material.uniforms.uSky.value = this.sky.rt.texture; } if (this.reg) this.sky.bake(this.reg); } this.resize();
  }
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => this.ui.toast('Браузер не разрешил полный экран.', 'bad')); }
  region(id, silent) {
    const g = REGION[id]; if (!g.temp) this.store.s.region = id; this.store.s.flags['r_' + id] = 1; this.store.dirty = true; this.reg = g; this.sky.bake(g, !silent && !this.low); this.field.load(g, this.pos); this.decor.region(g, this.pos); this.R.uni.uLCol.value.set(...g.light);
    this.sound.mood(g.T); this.sound.scene(id); if (!silent) { this.warp = 1; this.sound.noise(1.4, .35, 300); } this.ui.region();
    // разворачиваем зонд к небесному объекту
    const o = this.sky.bakeMat.uniforms.uObj.value; this.yaw = Math.atan2(-o.x, -o.z) - .16; this.pitch = Math.atan2(o.y, Math.hypot(o.x, o.z)) - .10; this.vel.set(0, 0, 0);
    this.R.uni.uLDir.value.copy(o).normalize().multiplyScalar(-.25).add(new THREE.Vector3(.45, .65, .5)).normalize(); this.auto = 0; this.forward(this.dir); if (this.mode === 'menu') this.open.clear(); else this.open.region(g); this.gags.region(id); if (!silent) { this.note('go:' + id); this.note('go'); setTimeout(() => this.mode === 'fly' && this.reg.id === id && this.talk.say(id), 2600); }
  }
  get catalog() { return RX; }
  known(r) { return this.store.s.sandbox || !!this.store.s.seenRx[r.n.replace(' (обратно)', '')]; }
  setTime(x) { this.chamber.timeScale = x; }
  setSpeed(v) { this.labSpeed = v; this.sound.ui(); this.ui.labbar(); }

  // ------------------------------------------------------------------ счётчики, награды, связь
  // Любое заметное действие попадает в счётчик: из них складываются поручения, заказы, статистика и достижения
  note(k, n = 1) { const S = this.store.s; if (!S) return 0; S.cnt ||= {}; this.store.dirty = true; return S.cnt[k] = (S.cnt[k] || 0) + n; }
  pay(n) { const S = this.store.s; if (!n || S.sandbox) return; S.kv += n; S.kvAll = (S.kvAll || 0) + n; this.store.dirty = true; this.ui.earn(n); }
  call(who, text, o) { this.ui.call(who, text, o); }
  calm() { return (this.mode === 'fly' || this.mode === 'lab' || this.mode === 'forge') && !this.ui.overlay && !this.photo && (this.store.s.time || 0) > 20 && !this.held && !this.open.jv; }
  readyCount() { const Q = this.quests, O = this.orders, S = this.store.s; return Q.active.filter(({ q, s }) => Q.ready(q, s)).length + S.ord.filter(o => O.ready(o)).length + (S.day && !S.day.end && O.ready(S.day.o) ? 1 : 0); }

  // ------------------------------------------------------------------ камера: снимок состояния, отмена, сборщик
  dump() { const c = this.chamber, A = c.atoms.filter(t => t.z), ix = new Map(A.map((t, i) => [t, i])), r = v => +v.toFixed(2); return { a: A.map(t => [t.z, t.a, t.q, t.vi, t.strip, r(t.x), r(t.y), r(t.w)]), b: c.bonds.filter(k => ix.has(k.a) && ix.has(k.b)).map(k => [ix.get(k.a), ix.get(k.b), k.order, k.ar]), T: c.Tset, P: c.Pset, r: +c.reactor }; }
  load(d) { const c = this.chamber; this.release(false); this.select(null); c.clear(); c.crystals.clear(); const A = d.a.map(([z, a, q, vi, st, x, y, w]) => { const t = c.add(z, a, x, y, w); t.q = q; t.vi = vi; t.strip = st; return t; }); for (const [i, j, o, ar] of d.b) c.link(A[i], A[j], o, ar); c.rebuild(true); Object.assign(c, { T: d.T, Tset: d.T, P: d.P, Pset: d.P, reactor: !!d.r }); }
  keep() { const S = this.store.s; if (!S || this.mode === 'menu') return; S.cham = this.chamber.atoms.length ? this.dump() : null; }
  mark() { const S = this.store.s; this.past.push({ d: this.dump(), a: { ...S.atoms }, m: { ...S.mols } }); if (this.past.length > 30) this.past.shift(); this.ui.dirty = true; }
  undo() { if (this.mode !== 'lab' && !this.actor) return; const p = this.past.pop(), S = this.store.s; if (!p) { this.ui.toast('Отменять больше нечего.'); this.sound.deny(); return; } const c = this.chamber, T = [c.T, c.P, c.Tset, c.Pset]; this.load(p.d); [c.T, c.P, c.Tset, c.Pset] = T; S.atoms = p.a; S.mols = p.m; this.note('undo'); this.sound.tone(520, .16, .08, 'triangle', 300); if (Math.random() < .12) this.talk.say('undo'); this.ui.dirty = true; this.ui.refresh(); }
  center() { this.orbit.yaw = .5; this.orbit.pitch = .25; this.orbit.dist = innerWidth < 760 ? 40 : 30; this.sound.ui(); }
  // Состав вещества и сколько из него уже есть
  recipe(id) { const c = {}; for (const [z] of MOL[id].a) c[z] = (c[z] || 0) + 1; return Object.entries(c).map(([z, need]) => ({ z: +z, need, have: this.store.s.sandbox ? 999 : this.store.count(+z) })); }
  canPrint(id) { return Math.min(...this.recipe(id).map(x => Math.floor(x.have / x.need))) + (this.store.s.sandbox ? 0 : this.store.s.mols[id] || 0); }
  assemble(id, at) {
    const S = this.store, m = MOL[id]; if (S.s.mols[id] && !S.s.sandbox) return this.putMol(id, at); if (!S.s.sandbox && !S.s.seenMol[id] && !m.own) { this.ui.toast('Сборщик повторяет только то, что вы уже получали. Первый раз соберите сами.', 'bad'); this.sound.deny(); return null; }
    const lack = this.recipe(id).filter(x => x.have < x.need); if (lack.length) { this.ui.toast(`Не хватает атомов: ${lack.map(x => `${EL[x.z].s} ×${x.need - x.have}`).join(', ')}.`, 'bad'); this.sound.deny(); return null; } if (!this.room(m.a.length)) return null; this.mark();
    const iso = m.a.map(([z]) => { if (S.s.sandbox) return MAIN_A[z]; const a = (id === 'D2' || id === 'D2O') && z === 1 ? S.isotopes(1).find(i => i.a === 2)?.a : null, u = a || S.isotopes(z)[0].a; S.takeAtom(z, u); return u; }), r = this.chamber.addMolecule(id, ...(at || this.spot())); this.chamber.atoms.slice(-m.a.length).forEach((t, i) => { if (id !== 'D2' && id !== 'D2O') { t.a = iso[i]; t.m = Math.sqrt(t.a) * .6 + .4; } t.flash = 1; }); this.sound.bond(260); setTimeout(() => this.sound.bond(420), 90); this.note('asm'); this.ui.dirty = true; return r;
  }
  // Самое удобное окно реакции в пределах, которые сейчас доступны
  window(r, has = () => true) { const l = LIMITS[this.store.s.unlock.cond]; if (!l) return null; let best = null; for (const P of [1, 5, 20, 50, 100, 200, 500, 1e3, 1e4, 1e5, 1e-2, 1e-6, 1e-12]) { if (P > l[3] || P < l[2]) continue; let a = 0, b = 0; for (let x = Math.log10(l[0]); x < Math.log10(l[1]); x += .01) { const T = 10 ** x; if (reactionStatus(r, T, P, has, r.only === 'spark').ok) { a ||= T; b = T; } else if (a) break; } if (a && b / a > 1.02 && (!best || b / a > best.k * 1.6)) best = { P, T: Math.min(a * 1.06 < b ? a * 1.06 : (a + b) / 2, b), k: b / a }; if (best && best.k > 1.25) break; } if (best && best.T < 295 && reactionStatus(r, 295, best.P, has, r.only === 'spark').ok) best.T = 295; return best; }
  prepare(r) {
    const c = this.chamber, S = this.store, have = c.counts(), miss = []; this.mark(); const add = id => { if (MOL[id]) { if (S.s.mols[id] || S.s.sandbox) return !!this.putMol(id, null, 1); if (S.s.seenMol[id] && this.canPrint(id)) return !!this.assemble(id); return false; } const z = Z_OF[id], i = z && (S.s.sandbox ? { a: MAIN_A[z] } : S.isotopes(z)[0]); return !!i && !!this.putAtom(z, i.a, null, 1); };
    for (const [id, n] of Object.entries(r.l)) for (let k = (have[id] || 0); k < n; k++) if (!add(id)) { miss.push(id); break; } if (r.cat && !r.cat.some(x => c.has(x))) { const x = r.cat.find(x => add(x)); if (!x && !(r.spark || r.Tk)) miss.push(r.cat[0]); } const w = this.window(r, id => c.has(id)) || (r.cat && !r.Tk ? this.window(r) : null); if (w) { c.Tset = w.T; c.Pset = w.P; } if (S.s.unlock.cond && !c.reactor) this.setReactor(true); this.note('prep');
    if (miss.length) this.ui.toast(`Не нашлось: ${[...new Set(miss)].map(spName).join(', ')}. Остальное готово.`, 'bad'); else if (!w && !r.spark) this.ui.toast('Реагенты на месте, но нужных температуры и давления пока не достать: их откроют задания.', 'bad'); else if (r.only === 'spark') { this.ui.toast('Всё готово. Дайте разряд: клавиша 4.', 'good'); } else this.ui.toast('Реагенты и условия готовы.', 'good'); this.ui.dirty = true; this.ui.refresh();
  }
  pin(id) { const S = this.store.s; S.pin ||= []; S.pin = S.pin.includes(id) ? S.pin.filter(x => x !== id) : [...S.pin, id].slice(-3); this.store.dirty = true; this.ui.qkey = ''; this.ui.quests(); this.sound.ui(); }

  // ------------------------------------------------------------------ сканер и автопилот
  // Что нужно прямо сейчас: сюжет, поручения, заказы и закреплённые рецепты, разложенные до атомов
  wants() {
    const S = this.store.s, W = new Map(), add = (id, k) => { if (k > 0) W.set(id, (W.get(id) || 0) + k); }, need = (id, k) => { const left = k - stock(S, id); if (left <= 0) return; if (MOL[id]) { add(id, left); for (const x of this.recipe(id)) add(EL[x.z].s, x.need * left - x.have); } else add(id, left); };
    const m = MISSIONS[S.mission]; for (const [id, k] of Object.entries(!S.sandbox && m?.need || {})) need(id, k); for (const { q, s } of this.quests.active) { if (s.off) continue; for (const [id, k] of Object.entries(q.want || {})) need(id, k); for (const g of q.do || []) { const [t, x] = g[1].split(':'); if (t === 'mk' && MOL[x]) for (const a of this.recipe(x)) add(EL[a.z].s, a.need - a.have); if (t === 'got' && x) add(EL[+x].s, g[2]); } } for (const o of [S.day && !S.day.end ? S.day.o : null, ...S.ord]) if (o?.pin) for (const [id, k] of Object.entries(o.want || {})) need(id, k); for (const id of S.pin || []) for (const x of this.recipe(id)) add(EL[x.z].s, x.need - x.have); return W;
  }
  toggleScan() { this.scan = +!this.scan; this.scT = 0; if (this.scan) { this.note('scan'); this.sound.tone(700, .5, .06, 'sine', 1400); const W = this.wants(); if (!W.size) this.ui.toast('Для заданий сейчас ничего не нужно. Сканер показывает новые для вас элементы. Закрепить рецепт можно в «Веществах».'); else { const h = new Set(Object.keys(this.reg.mix || {})), no = [...W.keys()].filter(k => !MOL[k] && !h.has(k)); if (no.length && no.length === [...W.keys()].filter(k => !MOL[k]).length) this.ui.toast(`Здесь нет: ${no.slice(0, 5).join(', ')}. Где искать, написано в таблице Менделеева.`); } } else this.scanned = []; this.ui.hud(); }
  scanStep(dt) { if (!this.scan && !this.auto) { this.scanned = []; return; } if ((this.scT = (this.scT || 0) - dt) > 0) return; this.scT = .4; const W = this.wants(), S = this.store.s, L = this.field.items.filter(i => i.mol ? W.has(i.id) || MOL[i.id].a.length < 5 && MOL[i.id].a.every(([z]) => W.has(EL[z].s)) && !W.has(i.id) && false : i.z && (W.size ? W.has(EL[i.z].s) : !S.seenEl[i.z])); if (!W.size) for (const i of this.field.items) if (i.mol && !S.seenMol[i.id]) L.push(i); this.scanned = L.sort((a, b) => a.d - b.d).slice(0, [4, 8, 14][Math.min(2, this.shop.lv('scan'))]); }
  toggleAuto() { if (this.mode !== 'fly') return; this.auto = +!this.auto; if (this.auto) { this.note('auto'); this.goal = null; if (!this.scan) this.scT = 0; this.sound.tone(300, .4, .08, 'triangle', 600); } this.ui.hud(); }
  steer(dt) {                              // плавно разворачиваемся к ближайшему нужному и летим
    let t = this.goal; if (!t || !this.field.items.includes(t)) t = this.goal = this.scanned[0] || this.field.items.filter(i => i.z !== 0).sort((a, b) => a.d - b.d)[0]; if (!t) return; const dx = t.x - this.pos.x, dy = t.y - this.pos.y, dz = t.w - this.pos.z, l = Math.hypot(dx, dy, dz) || 1, y = Math.atan2(-dx, -dz), p = Math.asin(clamp(dy / l, -1, 1)); let d = (y - this.yaw) % 6.28318; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; const k = 1 - Math.exp(-dt * 2.6); this.yaw += d * k; this.pitch += (p - this.pitch) * k; if (l > 2 && Math.abs(d) < 1.1) this.vel.addScaledVector(this.tmp2.set(dx / l, dy / l, dz / l), dt * 40 * (1 + .3 * this.shop.lv('engine'))); if (l < 12) t.pull = true;
  }

  // ------------------------------------------------------------------ фото
  photoOn() { if (this.mode === 'menu' || this.photo) return; this.photo = 1; this.auto = 0; if (this.locked) { this.expectUnlock = true; document.exitPointerLock(); } this.ui.root.classList.add('shoot'); const e = this.ui.ePhoto; e.hidden = false; const b = (t, f, c = '') => { const x = document.createElement('button'); x.textContent = t; x.className = c; x.onclick = f; return x; }; e.replaceChildren(b('Снять', () => this.snap(), 'pri'), b(this.noCock ? 'Вернуть пульт' : 'Убрать пульт', ev => { this.noCock = !this.noCock; ev.target.textContent = this.noCock ? 'Вернуть пульт' : 'Убрать пульт'; }), b('Готово', () => this.photoOff())); this.sound.ui(); }
  photoOff() { this.photo = 0; this.noCock = false; this.ui.root.classList.remove('shoot'); this.ui.ePhoto.hidden = true; }
  snap() { this.sound.shutter(); this.composer.render(0); this.cv.toBlob(b => { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = `nucleosynthesis-${this.reg.id}-${Date.now().toString(36)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }, 'image/png'); this.note('photo'); this.ui.root.classList.add('flash'); setTimeout(() => this.ui.root.classList.remove('flash'), 260); if (Math.random() < .5) setTimeout(() => this.talk.say('photo', true), 900); }

  // ------------------------------------------------------------------ управление
  get locked() { return document.pointerLockElement === this.cv; }
  bind() {
    const cv = this.cv, P = this.ptr;
    addEventListener('keydown', e => {
      if (this.rebind) { e.preventDefault(); const f = this.rebind; this.rebind = null; f(e.code); return; }
      if (this.pf.action(e.code) === 'full') { e.preventDefault(); if (!e.repeat) this.fullscreen(); return; }
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type) || e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'Escape') e.target.blur(); if ((e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.code === 'KeyZ' && this.mode === 'lab' && !this.ui.overlay) { e.preventDefault(); this.undo(); } if (e.code === 'KeyK' && this.mode !== 'menu') { e.preventDefault(); this.ui.open('find'); } } return; }
      if (this.big && !this.ui.overlay && ['Tab', 'F5', 'F9'].includes(e.code)) e.preventDefault(); if (e.code === 'Tab' && this.mode !== 'menu' && !this.big && !this.ui.overlay) { e.preventDefault(); this.toggleLab(); return; } if (e.code === 'Space' && !this.ui.overlay) e.preventDefault();
      this.keys.add(e.code); if (e.repeat) return; this.key(e.code, e);
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.hold.clear(); P.down = false; this.auto = 0; if (this.pf.p.play.blur && this.mode !== 'menu' && !this.ui.overlay && !this.halt) this.ui.open('pause'); });
    document.addEventListener('visibilitychange', () => this.sound.pause(document.hidden));
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      this.sound.start(); document.activeElement?.blur?.(); if (this.mode === 'menu') return; P.x = e.clientX; P.y = e.clientY; P.type = e.pointerType;
      if (this.big) { const F = this.big; try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ } if (e.pointerType === 'touch') { this.touch ??= new Map(); this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 2) { F.orb = null; F.aim = null; F.p.down = false; this.pinch = this.pinchD(); return; } } F.down(e); return; }
      if (this.mode === 'fly') {
        if (this.photo) { this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ } return; } this.auto = 0; this.ui.hud();
        if (e.pointerType === 'touch' || this.noLock && e.button === 0) { try { cv.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } const it = this.field.aim(this.cam.position, this.rayTo(e.clientX, e.clientY), .09) || this.decor.aim(this.cam.position, this.rayTo(e.clientX, e.clientY)); if (it) { P.down = true; P.id = e.pointerId; } else this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
        if (e.button === 0) { if (!this.locked) this.lock(); P.down = this.pf.p.play.sticky ? !P.down : true; } else if (e.button === 2) { this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ } }
        return;
      }
      try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ }
      if (e.pointerType === 'touch') { this.touch ??= new Map(); this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 2) { this.release(false); this.orb = null; this.pinch = this.pinchD(); return; } }
      this.press(e);
    });
    cv.addEventListener('pointermove', e => {
      if (this.mode === 'menu') return; P.x = e.clientX; P.y = e.clientY;
      if (this.big) { const F = this.big; if (this.touch?.has(e.pointerId)) { this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 2) { const d = this.pinchD(); F.cam.dist = clamp(F.cam.dist * this.pinch / d, ...F.zoom); this.pinch = d; return; } } F.move(e); return; }
      if (this.mode === 'fly') { if (this.locked) this.turn(e.movementX, e.movementY); else if (this.look && this.look.id === e.pointerId) { this.turn((e.clientX - this.look.x) * 1.6, (e.clientY - this.look.y) * 1.6); this.look.x = e.clientX; this.look.y = e.clientY; } return; }
      if (this.touch?.has(e.pointerId)) { this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 2) { const d = this.pinchD(); this.orbit.dist = clamp(this.orbit.dist * this.pinch / d, 12, 60); this.pinch = d; return; } }
      if (this.orb) { this.orbit.yaw -= (e.clientX - this.orb.x) * .006; this.orbit.pitch = clamp(this.orbit.pitch + (e.clientY - this.orb.y) * .006, -1.45, 1.45); this.orb.x = e.clientX; this.orb.y = e.clientY; this.orb.m = 1; }
    });
    const up = e => { this.touch?.delete(e.pointerId); if (this.big) { this.big.up(e); return; } if (this.look?.id === e.pointerId) this.look = null; if (this.mode === 'lab') { if (this.orb && !this.orb.m && this.orb.click) { this.select(null); } this.orb = null; this.release(true); } if (!(this.pf.p.play.sticky && this.mode === 'fly' && e.pointerType === 'mouse')) P.down = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.big?.wheel(e); if (this.mode === 'fly') this.zoomK = clamp(this.zoomK * (1 - e.deltaY * .0011), 1, 4); if (this.mode === 'lab') this.orbit.dist = clamp(this.orbit.dist * (1 + e.deltaY * .0011), 12, 60); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.ui.root.classList.toggle('locked', this.locked); if (this.locked) { this.expectUnlock = false; return; } P.down = false; const mine = this.expectUnlock; this.expectUnlock = false; if (!mine && this.mode === 'fly' && !this.ui.overlay && !this.photo && document.hasFocus()) this.ui.open('pause'); });
    document.addEventListener('pointerlockerror', () => this.unlockable());
    cv.addEventListener('dblclick', e => { this.big?.dbl?.(e.clientX, e.clientY); if (this.mode === 'lab' && this.tool === 'hand') { const h = this.pick(e.clientX, e.clientY); if (h?.atom) { this.release(false); this.mark(); this.collectMol(h.atom.mol); } } });
    addEventListener('beforeunload', () => { if (this.mode !== 'menu') { this.keep(); this.store.save(); } this.pf.save(); });
  }
  lock() { try { const p = this.cv.requestPointerLock?.(); if (p?.catch) p.catch(() => this.unlockable()); if (!this.cv.requestPointerLock) this.unlockable(); } catch { this.unlockable(); } }
  unlockable() { if (this.noLock) return; this.noLock = true; this.ui.root.classList.add('free'); this.ui.toast('Браузер не разрешил захватить курсор. Тяните мышью пустое место, чтобы осмотреться, и нажимайте на атомы, чтобы притянуть их.', '', 8000); }
  pinchD() { const [a, b] = [...this.touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }
  turn(dx, dy) { const c = this.pf.p.ctl, k = .0021 * c.sens / this.zoomK; this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k * (c.invert ? -1 : 1), -1.5, 1.5); }
  on(a) { return this.hold.has(a) || !!this.pads[a] || this.pf.codes(a).some(c => c && this.keys.has(c)); }
  key(c, e) {
    if (this.mode !== 'menu') this.gags.code(c); if (this.photo) { if (c === 'Escape' || this.pf.action(c) === 'photo') this.photoOff(); if (c === 'Enter' || c === 'Space') this.snap(); return; } if (!this.ui.overlay && this.ui.calls.length && c === 'Enter') { this.ui.hang(); return; }
    if (this.ui.overlay && /^(Digit|Numpad)\d$/.test(c) && ['menu', 'map'].includes(this.ui.overlay)) { const b = this.ui.eModal.querySelector(`[data-key="${c.slice(-1)}"]`); if (b) { (b.tagName === 'BUTTON' ? b : b.querySelector('button'))?.click(); return; } }
    if (this.ui.overlay) { if (c === 'Escape' || this.ui.overlayKey && this.pf.key(this.ui.overlayKey) === c) this.ui.close(); return; } if (this.mode === 'menu') return;
    if (this.big?.hot?.(c)) return; if (c === 'Escape') return this.ui.open('pause'); const a = this.pf.action(c); if (['table', 'map', 'atlas', 'help', 'journal', 'shop', 'find', 'finds'].includes(a) || c === 'F1') { e.preventDefault(); return this.ui.open(a || 'help'); } if (this.net.on && (a === 'say' || a === 'mate')) { e.preventDefault(); return a === 'say' ? this.ui.chatOpen() : this.net.mark(); } if (a === 'photo') return this.photoOn(); if (a === 'horn') return this.gags.horn(); if (c === 'F2') { e.preventDefault(); this.ui.root.classList.toggle('bare'); return; }
    if (this.big) { this.big.key(a, c); return; } if (a === 'lab') return this.toggleLab(); if (a === 'scan') return this.toggleScan(); if (a === 'auto') return this.toggleAuto(); if (this.mode !== 'lab') { if (this.open.on) { if (/^Digit[1-5]$/.test(c)) return this.open.use(+c[5] - 1); if (a === 'slower' || a === 'faster') return this.open.next(a === 'faster' ? 1 : -1); if (a === 'follow' && this.open.stow()) return; if (c === 'Backspace' && this.open.jv?.k === 'poly') { e?.preventDefault?.(); return this.open.retry(); } } if (this.auto && ['forward', 'back', 'left', 'right', 'up', 'down'].includes(a)) { this.auto = 0; this.ui.hud(); } return; } if (a === 'freeze') return this.setSpeed(this.labSpeed ? 0 : 1); if (a === 'slower' || a === 'faster') { const l = [0, .25, 1, 4], i = l.indexOf(this.labSpeed) + (a === 'faster' ? 1 : -1); return this.setSpeed(l[clamp(i, 0, 3)]); } if (a === 'follow') return this.center(); if (a === 'mode') return this.setReactor(!this.chamber.reactor); if (a === 'collect') return this.collectAll();
    const t = { Digit1: 'hand', Digit2: 'laser', Digit3: 'gun', Digit4: 'spark', Digit5: 'neutron', Digit6: 'accel' }[c]; if (t) return this.useTool(t);
    if (c === 'Delete' || c === 'Backspace' || a === 'cut') { if (this.selBond) this.cut(this.selBond); else if (this.sel) { this.mark(); this.collectMol(this.sel.mol); } }
  }
  // Геймпад: левый стик — движение, правый — обзор, A — луч, X — камера, Y — таблица, Start — пауза.
  gamepad(dt) {
    const p = [...(navigator.getGamepads?.() || [])].find(x => x?.connected); if (!p) return; const d = v => Math.abs(v) < .16 ? 0 : v, x = d(p.axes[0] || 0), y = d(p.axes[1] || 0), rx = d(p.axes[2] || 0), ry = d(p.axes[3] || 0), B = i => !!p.buttons[i]?.pressed, hit = i => B(i) && !this.pb?.[i];
    if (x || y) { this.joy = [x, y]; this.padJoy = true; } else if (this.padJoy) { this.joy = null; this.padJoy = false; } this.pads = { up: B(5), down: B(4), boost: B(10) || B(6) };
    if (this.ui.overlay) { if (hit(12) || hit(13)) { const l = [...this.ui.eModal.querySelectorAll('button:not(:disabled),input,select')], i = l.indexOf(document.activeElement); l[(i + (hit(13) ? 1 : -1) + l.length) % l.length]?.focus(); } if (hit(0)) document.activeElement?.click?.(); if (hit(1) || hit(9)) this.ui.close(); } else if (this.mode !== 'menu') {
      if (this.mode === 'fly') { this.turn(rx * dt * 900, ry * dt * 900); if (hit(0) || hit(7)) { this.ptr.down = true; this.ptr.type = 'pad'; this.ptr.x = innerWidth / 2; this.ptr.y = innerHeight / 2; } else if (this.ptr.type === 'pad' && !B(0) && !B(7)) this.ptr.down = false; } else { const o = this.big ? this.big.cam : this.orbit; o.yaw -= rx * dt * 1.8; o.pitch = clamp(o.pitch + ry * dt * 1.4, -1.45, 1.45); o.dist = clamp(o.dist * (1 + ((B(7) ? -1 : 0) + (B(6) ? 1 : 0)) * dt), ...(this.big?.zoom || [4, 460])); }
      if (hit(2) && !this.big) this.toggleLab(); if (hit(3)) this.ui.open('table'); if (hit(9)) this.ui.open('pause');
    } this.pb = p.buttons.map(b => b.pressed);
  }
  toggleLab() {
    if (this.mode === 'fly') {
      this.auto = 0; this.zoomK = 1; if (this.open.jv) { this.ui.toast('На площадке камера закрыта: тут работают снаружи.'); this.sound.deny(); return; } if (!this.store.s.unlock.lab) { this.ui.toast('Камера удержания откроется после первого задания: соберите 6 атомов водорода и атом кислорода.'); this.sound.deny(); return; }
      if (this.locked) this.expectUnlock = true; document.exitPointerLock?.(); this.forward(this.dir); if (this.net.labOpen) this.dir.copy(this.view.o).sub(this.pos).normalize(); else this.view.o.copy(this.pos).addScaledVector(this.dir, 27); this.orbit = { yaw: Math.atan2(-this.dir.x, -this.dir.z), pitch: Math.asin(clamp(-this.dir.y, -1, 1)), dist: innerWidth < 760 ? 40 : 30 };
      this.from = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), f: this.cam.fov }; this.camK = 0; this.mode = 'lab'; this.ptr.down = false; this.look = null;
    } else {
      this.mode = 'fly'; this.release(false); this.select(null); this.pos.copy(this.cam.position); this.tmp.copy(this.view.o).sub(this.pos).normalize(); this.yaw = Math.atan2(-this.tmp.x, -this.tmp.z); this.pitch = Math.asin(clamp(this.tmp.y, -1, 1)); this.vel.set(0, 0, 0);
      this.from = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), f: this.cam.fov }; this.camK = 0;
    }
    this.sound.ui(); this.ui.refresh(true);
  }
  forward(v) { return v.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  rayTo(x, y) { const v = new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); this.ray.setFromCamera(v, this.cam); return this.ray.ray.direction; }

  // ------------------------------------------------------------------ камера: выбор и перетаскивание
  pick(x, y) {
    const d = this.rayTo(x, y), o = this.cam.position, V = this.view, nu = V.nuclear > .5; let best = null, bt = 1e9;
    for (const t of this.chamber.atoms) { if (!t.z) continue; const [px, py, pz] = V.world(t), r = (nu ? .35 + .16 * Math.cbrt(t.a) : t.r * 1.12), ex = px - o.x, ey = py - o.y, ez = pz - o.z, b = ex * d.x + ey * d.y + ez * d.z, c = ex * ex + ey * ey + ez * ez - b * b; if (c < r * r && b < bt) { bt = b; best = { atom: t }; } }
    if (!nu) for (const k of this.chamber.bonds) { const p = V.world(k.a), q = V.world(k.b); for (let i = 2; i <= 8; i++) { const e = i / 10, ex = p[0] + (q[0] - p[0]) * e - o.x, ey = p[1] + (q[1] - p[1]) * e - o.y, ez = p[2] + (q[2] - p[2]) * e - o.z, b = ex * d.x + ey * d.y + ez * d.z, c = ex * ex + ey * ey + ez * ez - b * b; if (c < .055 && b < bt - .05) { bt = b; best = { bond: k }; } } }
    return best;
  }
  press(e) {
    const hit = this.pick(e.clientX, e.clientY);
    if (e.button === 2 || !hit) { this.orb = { x: e.clientX, y: e.clientY, click: e.button === 0 }; if (e.button === 2 && hit?.bond) this.cut(hit.bond); return; }
    if (hit.bond) return this.tool === 'laser' ? this.laserBond(hit.bond) : this.select(null, hit.bond);
    const a = hit.atom;
    if (this.tool === 'laser') { this.select(a); return this.laserAtom(a); }
    if (this.tool === 'gun') { this.select(a); return this.electron(a); }
    if (this.tool === 'neutron') { this.select(a); this.nhold = a; return this.neutron(a); }
    if (this.tool === 'accel') { this.select(a); return this.accelerate(a); }
    this.select(a); this.grab(a);
  }
  grab(a) { const p = this.tmp.set(...this.view.world(a)); this.held = { a, d: p.sub(this.cam.position).dot(this.cam.getWorldDirection(new THREE.Vector3())), t: 0 }; a.drag = [a.x, a.y, a.w]; }
  // Точка под курсором на глубине d.
  under(d) { const v = this.rayTo(this.ptr.x, this.ptr.y), f = this.cam.getWorldDirection(new THREE.Vector3()), k = d / Math.max(.2, v.dot(f)); const p = this.cam.position.clone().addScaledVector(v, k).sub(this.view.o); const l = p.length(), R = this.chamber.R - .8; if (l > R) p.multiplyScalar(R / l); return p; }
  dragStep(dt) {
    const H = this.held; if (!H) { this.preview = null; return; } const a = H.a; if (!this.chamber.atoms.includes(a)) { this.held = null; return; } H.t += dt;
    // ближайший на экране атом, с которым можно связаться
    let best = null, bd = 62; const f = this.cam.getWorldDirection(new THREE.Vector3());
    for (const t of this.chamber.atoms) {
      if (t === a || !t.z || t.mol === a.mol && (t.bonds.some(k => k.a === a || k.b === a) || !(t.free && a.free))) continue;
      this.tmp.set(...this.view.world(t)); const dep = this.tmp.clone().sub(this.cam.position).dot(f); this.tmp.project(this.cam); const s = Math.hypot((this.tmp.x + 1) / 2 * innerWidth - this.ptr.x, (1 - this.tmp.y) / 2 * innerHeight - this.ptr.y); if (s < bd) { bd = s; best = { t, dep }; }
    }
    const moved = H.moved ||= Math.hypot(this.ptr.x - (H.sx ??= this.ptr.x), this.ptr.y - (H.sy ??= this.ptr.y)) > 5;
    if (best && moved) { H.d += (best.dep - H.d) * Math.min(1, dt * 9); const i = this.chamber.canBond(a, best.t); this.preview = { a, b: best.t, ok: i.ok, info: i }; } else this.preview = null;
    if (moved) { const p = this.under(H.d); a.drag = [p.x, p.y, p.z]; }
  }
  release(commit) {
    const H = this.held; this.nhold = null; if (!H) return; H.a.drag = null; this.held = null; const p = this.preview; this.preview = null;
    if (!commit || !p) return;
    if (p.ok) this.join(p.a, p.b, p.info); else { this.ui.toast(p.info.why, 'bad'); this.sound.deny(); }
  }
  // Связать два атома с выбранным порядком связи
  join(a, b, i = this.chamber.canBond(a, b)) { if (!i.ok) { this.ui.toast(i.why, 'bad'); this.sound.deny(); return; } this.mark(); const w = this.order; if (w && (i.kind === 'pair' || i.kind === 'add')) i.order = Math.min(i.order, i.max = w); const k = this.chamber.bond(a, b, i); if (k && w) { k.fix = 1; for (const t of [k.a, k.b]) for (const x of t.bonds) x.fix = 1; } if (!k) this.past.pop(); if (k) { this.note('bond'); this.store.s.stats.bonds++; this.sel = a; } }
  valence(a, i) { this.mark(); const r = this.chamber.setValence(a, i); if (r) this.sound.tone(500 + i * 60, .15, .08, 'triangle'); return r; }
  cycle(k) { this.mark(); const r = this.chamber.cycleBond(k); if (!r) this.ui.toast('Поднять порядок нечем: у атомов не осталось свободных валентностей.', 'bad'); return r; }
  zapLab() { this.note('zap'); const n = this.chamber.spark(); this.view.zap(); this.sound.zap(); if (!n && !this.chamber.atoms.length) this.ui.toast('В камере пусто: разряду не на что действовать.'); }
  select(a, b = null) { this.sel = a; this.selBond = b; this.ui.inspect(); }
  cut(k) { this.mark(); this.note('cut'); this.chamber.breakBond(k); this.selBond = null; this.ui.inspect(); }

  // ------------------------------------------------------------------ инструменты
  useTool(t) {
    const u = this.store.s.unlock, need = { laser: 'laser', gun: 'laser', spark: 'spark', neutron: 'neutron', accel: 'accel' }[t];
    if (need && !u[need]) { this.ui.toast('Этот инструмент ещё закрыт. Его откроет одно из заданий.'); this.sound.deny(); return; }
    if (t === 'spark') { this.zapLab(); return; }
    this.tool = t; this.sound.ui(); this.ui.tools();
  }
  beamFrom() { if (this.actor?.remote) return this.actor.pos.clone(); return new THREE.Vector3(5.5, -4.2, -7).applyMatrix4(this.cam.matrixWorld); }
  laserAtom(a) {
    this.mark(); this.note('las');     this.view.beam(this.beamFrom(), a, wavelengthRGB(this.nm)); const r = this.chamber.ionize(a, this.nm);
    if (r.ok) { this.note('ion'); this.store.s.flags.ionized = 1; this.sound.tone(880, .2, .1, 'sawtooth', 1760); this.ui.toast(`Фотон ${num(r.hv)} эВ выбил электрон: энергия ионизации ${num(r.I)} эВ, остаток унёс электрон.`, 'good'); this.view.burst([a.x, a.y, a.w], 5, [.3, .6, 1.4], 14, .7); } else { this.sound.deny(); this.ui.toast(r.why || `Фотону ${num(r.hv)} эВ не хватает энергии: нужно ${num(r.I)} эВ, то есть свет короче ${Math.floor(1239.8 / r.I)} нм. Яркость не поможет, важна длина волны.`, 'bad'); }
    this.ui.inspect();
  }
  laserBond(k) {
    this.mark(); this.note('las');     this.view.beam(this.beamFrom(), k.a, wavelengthRGB(this.nm)); const r = this.chamber.photolyse(k, this.nm);
    if (r.ok) { this.sound.break(); this.ui.toast(`Фотодиссоциация: ${Math.round(r.E)} кДж/моль хватило, чтобы разорвать связь ${Math.round(r.D)} кДж/моль.`, 'good'); this.select(null); } else { this.sound.deny(); this.ui.toast(`Квант несёт ${Math.round(r.E)} кДж/моль, а связь держит ${Math.round(r.D)}. Нужен свет короче ${Math.floor(119627 / r.D)} нм.`, 'bad'); }
  }
  electron(a) { this.mark(); const r = this.chamber.attach(a); if (r.ok) this.note('att'); this.view.shoot(a, [.3, .7, 1.6], null, .12, .3); if (r.ok) { this.sound.tone(520, .2, .1, 'triangle', 390); if (r.E) this.ui.toast(`${EL[a.z].n} принял электрон и отдал ${num(r.E)} эВ.`, 'good'); } else { this.sound.deny(); this.ui.toast(r.why, 'bad'); } this.ui.inspect(); }
  neutron(a) {
    if (this.cool > 0) return; this.cool = .24; this.sound.tone(240, .1, .06, 'square');
    this.view.shoot(a, [.45, .75, 1.2], () => { if (!this.chamber.atoms.includes(a)) return; const from = a.z; const r = this.chamber.neutronHit(a); if (!r.ok) { this.ui.toast(r.why, 'bad'); this.nhold = null; } else if (r.kind === 'fission') { this.nhold = null; } else if (from) this.ui.inspect(); }, .2);
  }
  accelerate(a) {
    const p = this.proj; if (!p) { this.ui.toast('Выберите снаряд: любой атом из хранилища.', 'bad'); return; } if (this.cool > 0) return; this.cool = .6;
    if (!this.store.takeAtom(p[0], p[1])) { this.ui.toast('Снаряды этого вида закончились.', 'bad'); this.proj = null; this.ui.tools(); return; }
    this.sound.tone(120, .5, .2, 'sawtooth', 900);
    this.view.shoot(a, [1.4, .8, .35], () => {
      if (!this.chamber.atoms.includes(a)) return; const T = [a.z, a.a], r = this.chamber.bombard(a, p[0], p[1], this.beamE);
      if (r.kind === 'scatter') this.ui.toast(`Рассеяние: энергии в системе центра масс ${num(r.Ecm)} МэВ, а кулоновский барьер ${num(r.V)} МэВ. Ядра оттолкнулись.`, 'bad');
      else if (r.kind === 'fission' && !r.out) this.ui.toast(r.why, 'bad'); else if (r.kind === 'fusion') this.ui.toast(`Составное ядро с возбуждением ${num(r.Ex)} МэВ испарило нейтронов: ${r.x}. ${nucEq([p, T], r.out)}`, 'good'); else if (r.kind === 'spall') this.store.s.flags.spall = 1;
      this.ui.dirty = true;
    }, .35, .9);
  }
  setReactor(on) { if (on && !this.store.s.unlock.cond) { this.ui.toast('Режим «Реактор» откроется вместе с нагревом и давлением.'); this.sound.deny(); return; } this.chamber.reactor = on; this.sound.ui(); this.ui.refresh(); }

  // ------------------------------------------------------------------ хранилище ↔ камера
  spot() { const R = this.chamber.R * .55; for (let k = 0; k < 40; k++) { const p = [0, 0, 0].map(() => (Math.random() * 2 - 1) * R); if (Math.hypot(...p) < R && this.chamber.atoms.every(t => Math.hypot(t.x - p[0], t.y - p[1], t.w - p[2]) > 2.6)) return p; } return [0, 0, 0].map(() => (Math.random() * 2 - 1) * R); }
  room(n) { if (this.chamber.atoms.length + n <= MAX_ATOMS - 10) return true; this.ui.toast('Камера заполнена. Заберите часть вещества.', 'bad'); this.sound.deny(); return false; }
  putAtom(z, a, at, quiet) { if (!this.room(1)) return null; if (!quiet) this.mark(); if (!this.store.takeAtom(z, a)) { if (!quiet) this.past.pop(); return null; } this.note('put'); const t = this.chamber.add(z, a, ...(at || this.spot())); t.flash = 1; this.chamber.rebuild(true); this.sound.atom(z); this.ui.dirty = true; return t; }
  putMol(id, at, quiet) { if (!this.room(MOL[id].a.length)) return null; if (!quiet) this.mark(); if (!this.store.takeMol(id)) { if (!quiet) this.past.pop(); return null; } this.note('put'); const m = this.chamber.addMolecule(id, ...(at || this.spot())); for (const t of m.atoms) t.flash = .8; this.sound.bond(200); this.ui.dirty = true; return m; }
  collectMol(m) {
    if (!m || !this.chamber.mols.includes(m)) return; const S = this.store; let whole = m.id && !m.atom && !m.q;
    const iso = m.atoms.some(t => t.a !== MAIN_A[t.z]) && !(m.id === 'D2' || m.id === 'D2O'); if (whole && !iso) S.addMol(m.id); else { for (const t of m.atoms) if (t.z) S.addAtom(t.z, t.a); if (!m.atom) this.ui.toast(iso && whole ? 'Молекула с редкими изотопами разобрана, чтобы их не потерять.' : 'Незавершённая молекула разобрана на атомы.'); }
    for (const t of m.atoms) this.view.burst([t.x, t.y, t.w], 3, [.25, .7, .6], 5, .5, .16);
    if (this.sel?.mol === m) this.select(null); if (this.selBond && m.atoms.includes(this.selBond.a)) this.select(null); this.chamber.removeAtoms(new Set(m.atoms)); this.chamber.rebuild(true); this.sound.tone(520, .15, .08, 'triangle', 780); this.ui.dirty = true;
  }
  // Достраивает молекулу водородом из хранилища: свободные связи закрываются по одной
  hydrate(m) {
    const c = this.chamber; if (!m || !c.mols.includes(m)) return 0; const need = m.atoms.reduce((s, t) => s + (t.z === 1 || t.q ? 0 : t.free), 0); if (!need) return 0; if (!this.store.s.sandbox && this.store.count(1) < need) { this.ui.toast(`Нужно водорода: ${need}. В хранилище ${this.store.count(1)}.`, 'bad'); this.sound.deny(); return 0; } if (!this.room(need)) return 0; this.mark(); let n = 0;
    for (const t of [...m.atoms]) for (let g = 0; g < 6 && t.z !== 1 && !t.q && t.free > 0; g++) { const a = this.store.s.sandbox ? 1 : this.store.isotopes(1)[0].a; this.store.takeAtom(1, a); let v = [0, 0, 0]; for (const k of t.bonds) { const o = k.a === t ? k.b : k.a, d = Math.hypot(o.x - t.x, o.y - t.y, o.w - t.w) || 1; v = [v[0] - (o.x - t.x) / d, v[1] - (o.y - t.y) / d, v[2] - (o.w - t.w) / d]; } v = v.map(x => x + (Math.random() - .5) * 1.2); const l = Math.hypot(...v) || 1, h = c.add(1, a, t.x + v[0] / l * 1.1, t.y + v[1] / l * 1.1, t.w + v[2] / l * 1.1); c.link(t, h, 1); h.flash = 1; n++; }
    c.dirty = true; c.rebuild(); this.note('hyd'); this.sound.bond(300); setTimeout(() => this.sound.bond(420), 80); this.ui.dirty = true; return n;
  }
  collectKind(key) { this.mark(); for (const m of [...this.chamber.mols]) if (this.ui.kindKey(m) === key) this.collectMol(m); }
  collectAll() { const l = [...this.chamber.mols]; if (!l.length) return; this.mark(); for (const m of l) this.collectMol(m); this.chamber.crystals.clear(); }

  // ------------------------------------------------------------------ события симуляции
  event(t, d) {
    const S = this.store?.s; if (!S || !this.view) return;
    if (t === 'molecule') { const m = d.mol; if (!m.id && !d.silent) this.finds.see(m); if (m.id && !m.atom) { if (!d.silent) { S.flags['made_' + m.id] = 1; if (m.said !== m.id) { m.said = m.id; this.note('mk:' + m.id); this.note('mk'); } } if (!S.seenMol[m.id] && !MOL[m.id].own) { S.seenMol[m.id] = 1; this.store.dirty = true; if (this.mode !== 'menu') { this.ui.discover('mol', m.id); this.finds.check(); } } } this.ui.dirty = true; } else if (t === 'bond') { this.sound.bond(Math.abs(d.E)); const p = [(d.a.x + d.b.x) / 2, (d.a.y + d.b.y) / 2, (d.a.w + d.b.w) / 2]; this.view.ring(p, 2.2, [.55, .42, .18], .5); this.view.burst(p, 6, [1, .7, .3], 5, .5, .14); this.ui.dirty = true; } else if (t === 'break') { this.sound.break(); this.view.burst([(d.a.x + d.b.x) / 2, (d.a.y + d.b.y) / 2, (d.a.w + d.b.w) / 2], 5, [1, .3, .3], 6, .4, .14); this.ui.dirty = true; } else if (t === 'reaction') {
      const n = d.r.n.replace(' (обратно)', ''), first = !S.seenRx[n]; S.seenRx[n] = (S.seenRx[n] || 0) + 1; S.stats.reactions++; this.store.dirty = true; this.note('rx:' + n); this.note('rx'); this.view.hit(d.pos); const hot = d.r.dH < 0; this.sound.react(Math.abs(d.r.dH));
      this.view.ring(d.pos, 5 + Math.min(6, Math.abs(d.r.dH) / 260), hot ? [1.1, .62, .25] : [.2, .5, 1], .9); this.view.burst(d.pos, 40, hot ? [1.4, .7, .25] : [.3, .7, 1.3], 13, 1); this.ui.reaction(d.r, first); this.ui.dirty = true;
    } else if (t === 'nuclear') this.nuclear(d); else if (t === 'crystal') { if (d.kind === 'diamond' && d.id === 'C') S.flags.diamond = 1; if (d.id === 'Fe') S.flags.crFe = Math.max(S.flags.crFe || 0, d.n); if (d.n >= 4) this.ui.log(`Растёт кристалл: ${(MOL[d.id] ? MOL[d.id].n : EL.find(e => e?.s === d.id)?.n).toLowerCase()}`, LATTICE_RU[d.kind]); } else if (t === 'valence' || t === 'charge' || t === 'order') { if (d.a) this.view.ring([d.a.x, d.a.y, d.a.w], 1.9, [.2, .6, .55], .5); this.ui.dirty = true; }
  }
  nuclear(d) {
    const S = this.store.s, f = S.flags; this.store.dirty = true; S.stats.MeV += Math.max(0, d.Q || 0); const p = d.pos;
    const key = d.kind === 'fusion' ? 'fus_' : d.kind === 'decay' ? 'dec_' : 'cap_'; for (const [z, a] of d.out) if (z) { f[key + z + '-' + a] = 1; this.note((d.kind === 'fusion' ? 'fus:' : d.kind === 'decay' ? 'dec:' : 'cap:') + z + '-' + a); this.seeElement(z); S.seenNuc[z + '-' + a] = 1; }
    if (d.kind === 'capture') this.note('cap'); if (d.kind === 'fusion') this.note('fus'); if (d.kind === 'fission') this.note('fiss'); this.view.hit(p);
    if (d.kind === 'decay') { S.stats.decays++; this.sound.decay(); this.view.ring(p, 2.4, [.2, .9, .45], .5); this.view.burst(p, 7, [.4, 1.3, .7], 18, .6, .16); const o = d.out[0]; if (d.in[0][0] < o[0] && o[0] >= 29 && o[0] <= 40) f.sproc = 1; } else { if (d.kind === 'fusion') S.stats.fusions++; if (d.kind === 'fission') f.fission = 1; if (d.kind === 'capture') this.sound.tone(700, .12, .07, 'triangle'); else this.sound.fusion(); const k = d.kind === 'capture' ? .4 : 1; this.view.ring(p, 6 * k, d.kind === 'photo' ? [.4, .28, .95] : [1, .74, .46], .7); this.view.burst(p, 60 * k, [1.6, 1.2, .8], 22 * k + 4, 1.1); if (d.kind === 'fission' && !this.pf.p.gfx.calm) this.shake = .5; }
    if (d.name === 'деление ядра' && this.sel && !this.chamber.atoms.includes(this.sel)) this.select(null);
    this.ui.nuclear(d); this.ui.dirty = true;
  }
  seeElement(z, quiet) { const S = this.store.s; if (!z || S.seenEl[z]) return; S.seenEl[z] = 1; this.store.dirty = true; if (!quiet) this.ui.discover('el', z); if (z === 118) this.sound.win(); }

  // ------------------------------------------------------------------ кадр
  resize() {
    const w = innerWidth, hh = innerHeight; this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); const pr = this.low ? .6 : Math.min(window.devicePixelRatio || 1, 2) * this.pf.p.gfx.scale * this.perf.pr;
    this.r.setPixelRatio(pr); this.r.setSize(w, hh, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, hh); this.sky.setPixelRatio(pr); this.R.pm.uniforms.uH.value = hh * pr * .9;
  }
  adapt(dt) {                              // если видеокарта не справляется, снижаем разрешение, а не частоту
    const p = this.perf; p.t += dt; p.n++; if (p.t < 2.5) return; const fps = p.n / p.t; p.t = p.n = 0; this.fps = fps; if (this.low || document.hidden || this.pf.p.gfx.preset !== 'auto') { if (p.pr !== 1) { p.pr = 1; this.resize(); } return; }
    if (fps < 38 && p.pr > .5) { p.pr = Math.max(.5, p.pr - .15); p.hold = 8; this.resize(); } else if (fps > 58 && p.pr < 1 && --p.hold < 0) { p.pr = Math.min(1, p.pr + .1); p.hold = 12; this.resize(); }
  }
  frame(dt) {
    dt = Math.min(dt, .05); this.time += dt; this.cool -= dt; this.R.uni.uTime.value = this.time; const lab = this.mode === 'lab', S = this.store.s;
    if (this.mode === 'menu') { this.yaw += dt * .018; this.pitch = .1 + Math.sin(this.time * .11) * .06; this.tmp.set(0, 0, 0); this.pos.addScaledVector(this.forward(this.dir), dt * 1.3); }
    const net = this.net, frozen = !!this.ui.overlay && this.mode !== 'menu' && !net.on, forge = this.big, far = net.labOpen && !lab; this.labK = (this.labK || 0) + ((lab ? 1 : 0) - (this.labK || 0)) * Math.min(1, dt * 5); this.gamepad(dt); if (!frozen && this.mode !== 'menu') { this.pf.p.time += dt; if (S) S.time = (S.time || 0) + dt; }
    if (this.mode === 'fly' && !frozen) { this.fly(dt); this.gags.fly(dt); }
    if (lab) this.lab(dt); if (!forge && this.mode !== 'menu' && !frozen) this.open.tick(dt);
    if (forge) forge.frame(dt, frozen);
    // положение камеры наблюдателя
    const cam = this.cam; this.camK = Math.min(1, this.camK + dt * 1.6); const k = this.camK * this.camK * (3 - 2 * this.camK), p = new THREE.Vector3(), q = new THREE.Quaternion(); let fov;
    if (forge) { forge.target(p); q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, forge.focus, new THREE.Vector3(0, 1, 0))); fov = 50; } else if (lab) { const o = this.orbit; p.set(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch)).multiplyScalar(o.dist).add(this.view.o); q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, this.view.o, new THREE.Vector3(0, 1, 0))); fov = LAB_FOV; } else { p.copy(this.pos); q.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ')); fov = (this.pf.p.gfx.fov + this.speed * .35) / this.zoomK; }
    if (this.from && k < 1) { cam.position.lerpVectors(this.from.p, p, k); cam.quaternion.slerpQuaternions(this.from.q, q, k); cam.fov = this.from.f + (fov - this.from.f) * k; } else { cam.position.copy(p); cam.quaternion.copy(q); cam.fov = fov; }
    if (this.warp > 0) { this.warp = Math.max(0, this.warp - dt * .8); cam.fov += this.warp ** 2 * 60; } if (this.shake > 0) { this.shake -= dt; cam.position.x += (Math.random() - .5) * this.shake * .4; cam.position.y += (Math.random() - .5) * this.shake * .4; }
    const w = innerWidth, hh = innerHeight, sh = net.on ? this.labK : this.view.vis; if (sh > .01) { const tall = w < 821; cam.setViewOffset(w, hh, tall ? 0 : 38 * sh, tall ? hh * .21 * sh : 0, w, hh); } else if (forge) { const wide = w > 820, o = forge.off || [wide ? 26 : 0, wide ? 0 : hh * .2]; cam.setViewOffset(w, hh, ...o, w, hh); } else if (cam.view?.enabled) cam.clearViewOffset();   // центр камеры — между панелями
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (lab && !this.ui.overlay) this.dragStep(dt);
    const open = lab || far; net.tick(dt); if (!forge && this.mode !== 'menu' && (open || this.view.vis > .02 || this.chamber.timeScale > 1)) this.simulate(dt); if (!frozen) this.view.update(dt, open);
    this.decor.update(frozen ? 0 : dt, cam, { on: !forge, fly: this.mode === 'fly' && !this.noCock, vel: this.vel, warp: this.warp, hole: this.view.vis > .02 ? { x: this.view.o.x, y: this.view.o.y, z: this.view.o.z, r: this.chamber.R * 1.2 * this.view.vis } : null }); if (!forge && !frozen) this.scanStep(dt);
    if (!forge) this.field.step(frozen ? 0 : dt, cam.position, this.view.vis > .02 ? { x: this.view.o.x, y: this.view.o.y, z: this.view.o.z, r: this.chamber.R * this.view.vis + 6 } : null);
    if (this.mode === 'menu') {               // на заставке рядом с названием покачивается молекула: лицом к зрителю, плоские вещества ребром не видны
      const H = this.field.hero ??= this.field.make(this.pos, true, HERO[Math.floor(Math.random() * HERO.length)]), f = this.dir.set(0, 0, -1).applyQuaternion(cam.quaternion), rt = this.tmp.set(1, 0, 0).applyQuaternion(cam.quaternion), w = Math.min(1, cam.aspect / 1.7), D = 21;
      H.x = cam.position.x + f.x * D + rt.x * 6.6 * w; H.y = cam.position.y + f.y * D + rt.y * 6.6 * w + (w > .9 ? 2.6 : 5.5); H.w = cam.position.z + f.z * D + rt.z * 6.6 * w; H.d = D; H.born = 1; H.ph = this.yaw + .2 + .75 * Math.sin(this.time * .32); H.ax = H.az = 0; H.ay = 1;
    } else this.field.hero = null;
    // сцена
    const R = this.R; R.begin(); let mask = null; if (lab) { const v = this.tmp.copy(this.view.o).sub(cam.position), D = v.length(); v.divideScalar(D); mask = { x: v.x, y: v.y, z: v.z, d: D, cos: Math.cos(Math.asin(Math.min(.98, this.chamber.R / D)) + .07) }; }
    this.field.draw(R, cam.position, this.mode === 'fly' ? this.target : null, mask);
    if (!forge) this.motesDraw(R); if (this.mode === 'fly' && this.ptr.down && !(this.open.on && (this.open.tool !== 'grab' || this.open.me.tow))) this.tractor(R); if (!forge && this.mode !== 'menu') this.open.draw(frozen ? 0 : dt, cam, mask);
    if (net.on) net.draw(dt, cam); this.view.draw(dt, cam.position, { hover: this.hover, sel: this.sel, hoverBond: this.hoverB, selBond: this.selBond, preview: this.preview, nuclear: lab && (this.tool === 'neutron' || this.tool === 'accel'), slots: !this.chamber.reactor, hats: this.hats });
    if (forge) forge.draw(frozen ? 0 : dt, cam); R.end(); this.sky.dome.material.uniforms.uGain.value = 1 + this.warp * 2.2 + this.open.V.flash * .5 - (net.on ? this.labK : this.view.vis) * .55 + (forge ? forge.V.flash * 2.4 : 0);
    /* смена разрешения очищает холст, поэтому она идёт до кадра */ this.adapt(dt); this.sky.tick(this.time); const G = this.grade.uniforms, M = MOOD[this.reg?.id] || MOOD.orion; this.bloom.strength = .5 * this.bloomK; this.bloom.threshold = 1.25; G.uK.value.set(M[0], M[1], M[2], 0); G.uTn.value.setRGB(...M[3]); G.uT.value = performance.now() / 1000 % 7; G.uW.value = this.pf.p.gfx.calm ? 0 : this.warp ** 2; G.uCA.value = this.pf.p.gfx.calm ? 0 : 1; this.R.gaze[0] = clamp((this.ptr.x / innerWidth - .5) * 2.4, -1, 1); this.R.gaze[1] = clamp(-(this.ptr.y / innerHeight - .5) * 2.4, -1, 1);
    if (!this.blind) this.composer.render(dt); this.ui.tick(dt); if (this.mode !== 'menu' && !frozen) { this.gags.tick(dt); this.finds.tick(dt); this.quests.tick(dt); this.talk.tick(dt, this.mode !== 'fly' || this.speed > 3 || this.ptr.down); }
    if (S && this.mode !== 'menu') { this.saveT = (this.saveT || 0) + dt; if (this.saveT > 8 && this.store.dirty && !this.store.ghost) { this.saveT = 0; this.keep(); this.store.save(); this.ui.saved(); } this.checkMission(); this.checkAch(dt); }
  }
  simulate(dt) {
    const c = this.chamber, S = this.store.s, l = LIMITS[S.unlock.cond]; if (!this.ui.overlay && this.mode === 'lab') this.condKeys(dt); c.Tset = clamp(c.Tset, l[0], l[1]); c.Pset = clamp(c.Pset, l[2], l[3]); if (this.ui.overlay && !this.net.on || !this.labSpeed) return; let q = dt * this.labSpeed; while (q > 1e-4) { c.step(Math.min(q, 1 / 30)); q -= 1 / 30; }
    if ((this.phT = (this.phT || 0) - dt) < 0) { this.phT = .4; if (c.reactor) for (const m of c.mols) { if (m.id && m.pr?.tb) { const k = m.id + ':' + c.phaseOf(m); if (!S.phases[k] && c.T === c.Tset) { S.phases[k] = 1; this.store.dirty = true; } } } if (c.atoms.filter(t => t.z === 1 && t.strip).length > 1) S.flags.plasma = 1; const fe = c.crystals.get('Fe'); if (fe) S.flags.crFe = Math.max(S.flags.crFe || 0, fe.n || 0); }
    if (this.nhold && this.tool === 'neutron' && this.chamber.atoms.includes(this.nhold)) this.neutron(this.nhold);
  }
  condKeys(dt) {
    if (!this.store.s.unlock.cond) return; const c = this.chamber, f = (this.on('boost') ? .25 : 1) * 2 ** this.shop.lv('heat'), st = this.ui.map.view === 'star', a = (st ? 1.6 : .45) * dt * f, b = (st ? 4 : 1.6) * dt * f;
    if (this.on('forward')) c.Tset *= 10 ** a; if (this.on('back')) c.Tset /= 10 ** a; if (this.on('right')) c.Pset *= 10 ** b; if (this.on('left')) c.Pset /= 10 ** b;
  }
  fly(dt) {
    const out = this.open.stun > 0; if (out) { this.yaw += dt * (this.spin || 1) * 5.5 * Math.min(1, this.open.stun); this.roll = Math.sin(this.time * 7) * .5 * Math.min(1, this.open.stun); }
    const K = a => !out && !this.ui.overlay && this.on(a) ? 1 : 0, f = this.forward(this.dir), rt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), a = new THREE.Vector3(), J = !out && this.joy || [0, 0];
    a.addScaledVector(f, K('forward') - K('back') - J[1]); a.addScaledVector(rt, K('right') - K('left') + J[0]); a.y += K('up') - K('down');
    const boost = (K('boost') ? 2.4 : 1) * [1, 1.35, 1.75, 2.3][this.shop.lv('engine')] * (1 + (this.open.jv?.up?.engine || 0) * .33); if (a.lengthSq() > 1) a.normalize(); this.vel.addScaledVector(a, dt * 46 * boost); this.vel.multiplyScalar(Math.exp(-dt * 2.3)); if (this.auto) this.steer(dt); this.pos.addScaledVector(this.vel, dt); this.speed = this.vel.length(); this.km = (this.km || 0) + this.speed * dt; if (this.km > 20) { this.note('m', Math.round(this.km)); this.km = 0; } this.roll += (-a.dot(rt) * .06 - this.roll) * dt * 4;
    const o = this.cam.position, d = this.locked || this.ptr.type !== 'touch' && !this.noLock && !this.ptr.down ? f : this.rayTo(this.ptr.x, this.ptr.y), guest = this.guest = this.decor.aim(o, d), it = this.target = guest ? null : this.field.aim(o, d); (this.aimDir ||= new THREE.Vector3()).copy(d); const act = this.open.on && this.open.tool !== 'grab', tow = this.open.me.tow; this.ui.target(guest || it || (this.open.on ? this.open.aim(o, this.aimDir) : null)); if (guest) { guest.pull = this.ptr.down && guest.kind !== 'whale'; if (this.ptr.down && (guest.d < 7.5 || guest.kind === 'whale' || guest.kind === 'ad' && guest.d < 26)) { if (!guest.hit) { guest.hit = 1; this.gags.meet(guest); } } else guest.hit = 0; } const bm = this.shop.lv('beam'), mg = [7, 11, 15, 20, 27][this.shop.lv('magnet')], cone = .075 * [1, 1.15, 1.6, 2.2][bm], str = [1, 1.5, 2, 2.8][bm];
    for (const p of this.field.items) {
      p.pull = false; const dx = this.pos.x - p.x, dy = this.pos.y - .8 - p.y, dz = this.pos.z - p.w, l = p.d; const aimed = this.ptr.down && !act && !tow && l < 56 && (p === it || Math.acos(clamp(-(dx * d.x + dy * d.y + dz * d.z) / l, -1, 1)) < cone);
      if (aimed || l < mg && !(p.z === 0)) { p.pull = true; const g = (aimed ? 90 * str : 60) * dt / l; p.vx += dx * g + this.vel.x * dt * 2; p.vy += dy * g + this.vel.y * dt * 2; p.vw += dz * g + this.vel.z * dt * 2; }
      if (l < 2.6 + p.r * .5) this.grabField(p);
    }
  }
  grabField(p) {
    const S = this.store, s = S.s; if (p.mol) { S.addMol(p.id); if (!s.seenMol[p.id]) { s.seenMol[p.id] = 1; this.ui.discover('mol', p.id); } for (const [z] of MOL[p.id].a) this.seeElement(z); this.sound.atom(MOL[p.id].a[0][0]); this.sound.bond(150); } else if (p.z === 0) { this.ui.toast('Свободный нейтрон распался по дороге: он живёт около 15 минут, а поле его не удержит.'); this.field.replace(p, this.pos); return; } else { S.addAtom(p.z, p.a); this.seeElement(p.z); this.sound.atom(p.z); if (p.z === 1) s.flags.gotH = (s.flags.gotH || 0) + 1; if (p.z === 8) s.flags.gotO = 1; }
    s.stats.got++; this.note('got'); this.note(p.mol ? 'gm:' + p.id : 'got:' + p.z); if (s.stats.got === 400) this.talk.say('many'); this.ui.pickup(p); this.field.replace(p, this.pos); if (this.target === p) this.target = null; this.ui.dirty = true;
  }
  tractor(R) {
    const o = this.cam.position, f = this.locked ? this.forward(new THREE.Vector3()) : this.rayTo(this.ptr.x, this.ptr.y).clone(), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.cam.quaternion), r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion);
    for (let i = 0; i < 90; i++) { const k = ((i * .618 + this.time * -1.3) % 1 + 1) % 1, l = 3 + k * 42, a = i * 2.4 + l * .16 + this.time * 2, w = .25 + l * .062; const x = Math.cos(a) * w, y = Math.sin(a) * w - 1.1 * (1 - k); R.point(o.x + f.x * l + r.x * x + u.x * y, o.y + f.y * l + r.y * x + u.y * y, o.z + f.z * l + r.z * x + u.z * y, .10 + .05 * k, .12 * (1 - k * .5), .62 * (1 - k * .6), .52 * (1 - k * .5)); }
  }
  motesDraw(R) { const c = this.cam.position, L = 30; for (const m of this.motes) { for (let i = 0; i < 3; i++) { const v = i === 0 ? c.x : i === 1 ? c.y : c.z; if (m[i] - v > L) m[i] -= 2 * L; else if (m[i] - v < -L) m[i] += 2 * L; if (Math.abs(m[i] - v) > L) m[i] = v + (Math.random() - .5) * 2 * L; } R.point(m[0], m[1], m[2], .035, .11, .13, .18); } }
  lab(dt) {
    if (this.sel && !this.chamber.atoms.includes(this.sel)) this.select(null); if (this.selBond && !this.chamber.bonds.includes(this.selBond)) this.select(null);
    if ((this.hv = (this.hv || 0) - dt) < 0 && !this.held && !this.orb) { this.hv = .05; const p = this.ptr.type === 'touch' ? null : this.pick(this.ptr.x, this.ptr.y); this.hover = p?.atom || null; this.hoverB = p?.bond || null; this.cv.style.cursor = p ? 'pointer' : ''; }
  }
  checkAch(dt) { if ((this.at = (this.at || 0) - dt) > 0) return; this.at = 1; const A = this.pf.p.ach; for (const a of ACH) if (!A[a.id] && a.f(this.store.s, this.pf.p)) { if (this.store.s.sandbox && ['og', 'el50', 'el118'].includes(a.id) && Object.keys(this.store.s.seenEl).length < 59 && a.id !== 'og') continue; A[a.id] = Date.now(); this.pf.save(); this.ui.achieved(a); } }
  checkMission() {
    const S = this.store.s; if (S.sandbox || S.mission >= MISSIONS.length) return; const m = MISSIONS[S.mission]; const p = m.goals.map(g => g.f(S, this.pf.p)); const k = p.map(x => x[0]).join(); if (k !== this.mk) { this.mk = k; this.ui.mission(); }
    if (p.every(([a, b]) => a >= b)) { m.give(S.unlock, this); S.mission++; this.mk = null; this.pay(25 + S.mission * 3); this.note('story'); this.store.save(); this.sound.win(); this.ui.missionDone(m); this.ui.refresh(true); }
  }
}
export { nuclide, isoText, isMetal, valences, equation, PRESETS, DESKTOP };
