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
import { Bio } from '../bio/bio.js';
import { UI } from '../ui/ui.js';
import { EL, MOL, MAIN_A, nuclide, isoText, isMetal } from '../core/data.js';
import { valences } from '../core/valence.js';
import { nucEq, equation, num } from '../ui/dom.js';
import { LIMITS } from '../ui/tpmap.js';
import { LATTICE_RU } from '../sim/lattice.js';

const Q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LAB_FOV = 48;
const BIO_SKY = { id: 'bio', n: 'Древо жизни', T: 300, light: [1, 1, 1], sky: { type: 6, a: [.2, .5, .4], b: [.5, .6, .3], c: [.2, .3, .5], dust: [.01, .01, .02], dens: .2, seed: 41.5 } };
const FORGE_SKY = { id: 'forge', n: 'Звёздная кузница', T: 10, light: [1, .95, .9], sky: { type: 6, a: [.42, .52, .85], b: [.85, .62, .42], c: [.30, .22, .50], dust: [.01, .01, .02], dens: .3, seed: 83.5 } };

export class Game {
  constructor(canvas) {
    this.cv = canvas; this.pf = new Profile(); this.store = new Store(this.pf.p.slot); this.sound = new Sound(); this.sound.apply(this.pf.p.snd); this.hold = new Set(); this.pads = {}; this.mode = 'menu'; this.time = 0; this.keys = new Set();
    const low = Q.get('q') === 'low'; this.low = low;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.setClearColor(0x03040a);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .1, 1200);
    this.sky = new Sky(r, this.scene, low ? 256 : this.pf.p.gfx.sky); this.R = new Renderer3D(this.scene, this.sky.rt.texture);
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 4 })); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .55, .82); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    // Цветокоррекция живого мира: контраст, насыщенность, виньетка и оттенок тени
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uK: { value: new THREE.Vector4(1.1, 1.12, .3, 0) }, uTn: { value: new THREE.Color(0, 0, 0) }, uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; uniform vec4 uK; uniform vec3 uTn; uniform float uT; varying vec2 vU; void main(){ vec3 c=texture2D(tDiffuse,vU).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uK.y); vec3 s=c*c*(3.-2.*c); c=mix(c,s,uK.x-1.+.18); c+=uTn*(1.-l)*(1.-l); vec2 q=vU-.5; c*=1.-uK.z*smoothstep(.12,.62,dot(q,q)*1.6); c+=(fract(sin(dot(vU*917.+uT,vec2(12.98,78.23)))*43758.5)-.5)*(.012+uK.w); gl_FragColor=vec4(max(c,0.),1.); }' }); this.grade.enabled = false; this.composer.addPass(this.grade);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = .25; this.pitch = .08; this.roll = 0; this.speed = 0;
    this.field = new Field(); this.motes = Array.from({ length: 260 }, () => [0, 0, 0].map(() => (Math.random() - .5) * 60));
    this.chamber = new Chamber((t, d) => this.event(t, d)); this.view = new ChamberView(this.scene, this.chamber, this.R);
    this.orbit = { yaw: .5, pitch: .25, dist: 27 }; this.tool = 'hand'; this.nm = 80; this.beamE = 245; this.proj = null; this.sel = null; this.selBond = null; this.camK = 0; this.warp = 0;
    this.ptr = { x: 0, y: 0, down: false }; this.ray = new THREE.Raycaster(); this.dir = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.cool = 0; this.perf = { t: 0, n: 0, pr: 1 };
    this.ui = new UI(this); if (low) this.pf.p.gfx.gas = Math.min(this.pf.p.gfx.gas, 1500); this.forge = new Forge(this); this.bio = new Bio(this); this.applyGfx(); this.bind(); this.resize(); addEventListener('resize', () => this.resize());
  }
  // ------------------------------------------------------------------ запуск
  start(kind, slot = this.store.slot) {
    const S = this.store, forge = kind === 'forge', bio = kind === 'bio'; S.slot = slot; S.ghost = false; const had = S.load(slot);
    if (kind === 'continue' || forge || bio) { if (had) S.s = had; else { S.s = fresh(false); S.dirty = true; } } else S.reset(kind === 'sandbox');
    if (!S.ghost) { this.pf.p.slot = slot; this.pf.save(); } this.sound.start(); this.chamber.clear(); this.setTime(1); this.chamber.reactor = false; Object.assign(this.chamber, { T: 300, Tset: 300, P: 1, Pset: 1 }); this.mk = null;
    this.mode = 'fly'; this.ui.enter(); if (forge) this.enterForge(); else if (bio) this.enterBio(...(this.want || [])); else this.region(S.s.region, true); this.ui.refresh(true);
    if (kind === 'sandbox') this.ui.toast('Песочница: все инструменты открыты, атомы бесконечны.', 'good');
  }
  // Большие уровни устроены одинаково: своя камера, инструменты и панели.
  get big() { return this.mode === 'forge' ? this.forge : this.mode === 'bio' ? this.bio : null; }
  toMenu() { this.leaveBig(); this.store.save(); this.pf.save(); this.expectUnlock = true; document.exitPointerLock?.(); this.release(false); this.select(null); this.keys.clear(); this.hold.clear(); this.mode = 'menu'; this.view.vis = 0; this.chamber.clear(); this.roll = 0; document.body.classList.remove('playing'); this.ui.refresh(true); this.region('orion', true); this.ui.stack = []; this.ui.open('menu'); }
  quit() { this.store.save(); this.pf.save(); window.close(); }
  leaveBig() { this.big?.leave(); this.sky.group.visible = true; }
  enterBio(mode = 'lab', act, clean) {
    if (this.mode === 'lab') this.toggleLab(); this.leaveBig(); this.mode = 'bio'; this.view.vis = 0; this.expectUnlock = true; document.exitPointerLock?.(); this.reg = BIO_SKY; this.sky.group.visible = false; this.field.items = []; this.sound.scene('bio'); this.warp = 1; this.from = null; this.roll = 0; this.cam.clearViewOffset?.(); this.bio.enter(mode, act, clean); this.ui.refresh(true);
    if (mode === 'lab' && !this.pf.p.play.bioSeen) { this.pf.p.play.bioSeen = 1; this.ui.toast('Лужа то высыхает, то наполняется, и в ней сами собираются цепи РНК. Слева эпохи и среда, внизу инструменты, справа всё о выбранном.', '', 10000); }
  }
  enterForge() {
    if (this.mode === 'lab') { this.toggleLab(); } this.leaveBig(); this.mode = 'forge'; this.view.vis = 0; this.expectUnlock = true; document.exitPointerLock?.(); this.reg = FORGE_SKY; this.sky.bake(FORGE_SKY); this.R.uni.uLCol.value.set(1, .95, .9); this.field.items = []; this.sound.scene('forge'); this.sound.mood(3e3); this.warp = 1; this.from = null; this.roll = 0; this.cam.clearViewOffset?.(); this.forge.enter(); this.ui.refresh(true);
    if (!this.pf.p.play.forgeSeen) { this.pf.p.play.forgeSeen = 1; this.ui.toast('Газ уже сжимается под собственной тяжестью. Слева меняются законы природы, внизу инструменты, справа всё о выбранной звезде.', '', 9000); }
  }
  // Законченный уровень можно покинуть в любую область космоса.
  travel(id) { if (id === 'forge') { this.enterForge(); return; } if (id === 'bio') { this.enterBio(...(this.want || [])); return; } if (this.big) { this.leaveBig(); this.mode = 'fly'; this.from = null; this.sound.scene(id); } if (this.mode === 'lab') this.toggleLab(); this.region(id); this.ui.refresh(true); this.ui.dirty = true; }
  applyGfx() {
    const q = this.pf.p.gfx; this.bloomK = q.bloom; this.bloom.strength = .55 * q.bloom; this.bloom.enabled = q.bloom > .02; this.r.toneMappingExposure = 1.08 * q.exposure; document.documentElement.style.setProperty('--ui', q.ui); this.forge?.setCap(Math.round(q.gas)); this.bio?.setCap(); this.R.labels.mesh.material.visible = !!q.labels;
    if (!this.low && this.sky.size !== q.sky) { this.sky.resize(q.sky); this.R.uni.uSky.value = this.sky.rt.texture; if (this.forge) { this.forge.V.sky = this.sky.rt.texture; for (const m of this.forge.V.holes) m.material.uniforms.uSky.value = this.sky.rt.texture; } if (this.reg) this.sky.bake(this.reg); } this.resize();
  }
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => this.ui.toast('Браузер не разрешил полный экран.', 'bad')); }
  region(id, silent) {
    const g = REGION[id]; this.store.s.region = id; this.store.s.flags['r_' + id] = 1; this.store.dirty = true; this.reg = g; this.sky.bake(g); this.field.load(g, this.pos); this.R.uni.uLCol.value.set(...g.light);
    this.sound.mood(g.T); this.sound.scene(id); if (!silent) { this.warp = 1; this.sound.noise(1.4, .35, 300); } this.ui.region();
    // разворачиваем зонд к небесному объекту
    const o = this.sky.bakeMat.uniforms.uObj.value; this.yaw = Math.atan2(-o.x, -o.z) - .16; this.pitch = Math.atan2(o.y, Math.hypot(o.x, o.z)) - .10; this.vel.set(0, 0, 0);
    this.R.uni.uLDir.value.copy(o).normalize().multiplyScalar(-.25).add(new THREE.Vector3(.45, .65, .5)).normalize();
  }
  known(r) { return this.store.s.sandbox || !!this.store.s.seenRx[r.n.replace(' (обратно)', '')]; }
  setTime(x) { this.chamber.timeScale = x; }

  // ------------------------------------------------------------------ управление
  get locked() { return document.pointerLockElement === this.cv; }
  bind() {
    const cv = this.cv, P = this.ptr;
    addEventListener('keydown', e => {
      if (this.rebind) { e.preventDefault(); const f = this.rebind; this.rebind = null; f(e.code); return; }
      if (this.pf.action(e.code) === 'full') { e.preventDefault(); if (!e.repeat) this.fullscreen(); return; }
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type) || e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'Escape') e.target.blur(); return; }
      if (e.code === 'Tab' && this.mode !== 'menu' && !this.big && !this.ui.overlay) { e.preventDefault(); this.toggleLab(); return; } if (e.code === 'Space' && !this.ui.overlay) e.preventDefault();
      this.keys.add(e.code); if (e.repeat) return; this.key(e.code, e);
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.hold.clear(); P.down = false; if (this.pf.p.play.blur && this.mode !== 'menu' && !this.ui.overlay && !this.halt) this.ui.open('pause'); });
    document.addEventListener('visibilitychange', () => this.sound.pause(document.hidden));
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      this.sound.start(); document.activeElement?.blur?.(); if (this.mode === 'menu') return; P.x = e.clientX; P.y = e.clientY; P.type = e.pointerType;
      if (this.big) { const F = this.big; try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ } if (e.pointerType === 'touch') { this.touch ??= new Map(); this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 2) { F.orb = null; F.aim = null; F.p.down = false; this.pinch = this.pinchD(); return; } } F.down(e); return; }
      if (this.mode === 'fly') {
        if (e.pointerType === 'touch' || this.noLock && e.button === 0) { try { cv.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } const it = this.field.aim(this.cam.position, this.rayTo(e.clientX, e.clientY), .09); if (it) { P.down = true; P.id = e.pointerId; } else this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
        if (e.button === 0) { if (!this.locked) this.lock(); P.down = true; } else if (e.button === 2) { this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch { /* пусто */ } }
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
    const up = e => { this.touch?.delete(e.pointerId); if (this.big) { this.big.up(e); return; } if (this.look?.id === e.pointerId) this.look = null; if (this.mode === 'lab') { if (this.orb && !this.orb.m && this.orb.click) { this.select(null); } this.orb = null; this.release(true); } P.down = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.big?.wheel(e); if (this.mode === 'lab') this.orbit.dist = clamp(this.orbit.dist * (1 + e.deltaY * .0011), 12, 60); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.ui.root.classList.toggle('locked', this.locked); if (this.locked) { this.expectUnlock = false; return; } P.down = false; const mine = this.expectUnlock; this.expectUnlock = false; if (!mine && this.mode === 'fly' && !this.ui.overlay && document.hasFocus()) this.ui.open('pause'); });
    document.addEventListener('pointerlockerror', () => this.unlockable());
    addEventListener('beforeunload', () => { if (this.mode !== 'menu') this.store.save(); this.pf.save(); });
  }
  lock() { try { const p = this.cv.requestPointerLock?.(); if (p?.catch) p.catch(() => this.unlockable()); if (!this.cv.requestPointerLock) this.unlockable(); } catch { this.unlockable(); } }
  unlockable() { if (this.noLock) return; this.noLock = true; this.ui.root.classList.add('free'); this.ui.toast('Браузер не разрешил захватить курсор. Тяните мышью пустое место, чтобы осмотреться, и нажимайте на атомы, чтобы притянуть их.', '', 8000); }
  pinchD() { const [a, b] = [...this.touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }
  turn(dx, dy) { const c = this.pf.p.ctl, k = .0021 * c.sens; this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k * (c.invert ? -1 : 1), -1.5, 1.5); }
  on(a) { return this.hold.has(a) || !!this.pads[a] || this.pf.codes(a).some(c => c && this.keys.has(c)); }
  key(c, e) {
    if (this.ui.overlay) { if (c === 'Escape' || this.ui.overlayKey && this.pf.key(this.ui.overlayKey) === c) this.ui.close(); return; } if (this.mode === 'menu') return;
    if (this.big?.hot?.(c)) return; if (c === 'Escape') return this.ui.open('pause'); const a = this.pf.action(c); if (['table', 'map', 'atlas', 'help'].includes(a) || c === 'F1') { e.preventDefault(); return this.ui.open(a || 'help'); }
    if (this.big) { this.big.key(a, c); return; } if (a === 'lab') return this.toggleLab(); if (this.mode !== 'lab') return; if (a === 'mode') return this.setReactor(!this.chamber.reactor); if (a === 'collect') return this.collectAll();
    const t = { Digit1: 'hand', Digit2: 'laser', Digit3: 'gun', Digit4: 'spark', Digit5: 'neutron', Digit6: 'accel' }[c]; if (t) return this.useTool(t);
    if (c === 'Delete' || c === 'Backspace' || a === 'cut') { if (this.selBond) this.cut(this.selBond); else if (this.sel) this.collectMol(this.sel.mol); }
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
      if (!this.store.s.unlock.lab) { this.ui.toast('Камера удержания откроется после первого задания: соберите 6 атомов водорода и атом кислорода.'); this.sound.deny(); return; }
      if (this.locked) this.expectUnlock = true; document.exitPointerLock?.(); this.forward(this.dir); this.view.o.copy(this.pos).addScaledVector(this.dir, 27); this.orbit = { yaw: Math.atan2(-this.dir.x, -this.dir.z), pitch: Math.asin(clamp(-this.dir.y, -1, 1)), dist: innerWidth < 760 ? 40 : 30 };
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
    if (p.ok) { const k = this.chamber.bond(p.a, p.b); if (k) { this.store.s.stats.bonds++; this.sel = p.a; } } else { this.ui.toast(p.info.why, 'bad'); this.sound.deny(); }
  }
  select(a, b = null) { this.sel = a; this.selBond = b; this.ui.inspect(); }
  cut(k) { this.chamber.breakBond(k); this.selBond = null; this.ui.inspect(); }

  // ------------------------------------------------------------------ инструменты
  useTool(t) {
    const u = this.store.s.unlock, need = { laser: 'laser', gun: 'laser', spark: 'spark', neutron: 'neutron', accel: 'accel' }[t];
    if (need && !u[need]) { this.ui.toast('Этот инструмент ещё закрыт. Его откроет одно из заданий.'); this.sound.deny(); return; }
    if (t === 'spark') { const n = this.chamber.spark(); this.view.zap(); this.sound.zap(); if (!n && !this.chamber.atoms.length) this.ui.toast('В камере пусто: разряду не на что действовать.'); return; }
    this.tool = t; this.sound.ui(); this.ui.tools();
  }
  beamFrom() { return new THREE.Vector3(5.5, -4.2, -7).applyMatrix4(this.cam.matrixWorld); }
  laserAtom(a) {
    this.view.beam(this.beamFrom(), a, wavelengthRGB(this.nm)); const r = this.chamber.ionize(a, this.nm);
    if (r.ok) { this.store.s.flags.ionized = 1; this.sound.tone(880, .2, .1, 'sawtooth', 1760); this.ui.toast(`Фотон ${num(r.hv)} эВ выбил электрон: энергия ионизации ${num(r.I)} эВ, остаток унёс электрон.`, 'good'); this.view.burst([a.x, a.y, a.w], 5, [.3, .6, 1.4], 14, .7); } else { this.sound.deny(); this.ui.toast(r.why || `Фотону ${num(r.hv)} эВ не хватает энергии: нужно ${num(r.I)} эВ, то есть свет короче ${Math.floor(1239.8 / r.I)} нм. Яркость не поможет, важна длина волны.`, 'bad'); }
    this.ui.inspect();
  }
  laserBond(k) {
    this.view.beam(this.beamFrom(), k.a, wavelengthRGB(this.nm)); const r = this.chamber.photolyse(k, this.nm);
    if (r.ok) { this.sound.break(); this.ui.toast(`Фотодиссоциация: ${Math.round(r.E)} кДж/моль хватило, чтобы разорвать связь ${Math.round(r.D)} кДж/моль.`, 'good'); this.select(null); } else { this.sound.deny(); this.ui.toast(`Квант несёт ${Math.round(r.E)} кДж/моль, а связь держит ${Math.round(r.D)}. Нужен свет короче ${Math.floor(119627 / r.D)} нм.`, 'bad'); }
  }
  electron(a) { const r = this.chamber.attach(a); this.view.shoot(a, [.3, .7, 1.6], null, .12, .3); if (r.ok) { this.sound.tone(520, .2, .1, 'triangle', 390); if (r.E) this.ui.toast(`${EL[a.z].n} принял электрон и отдал ${num(r.E)} эВ.`, 'good'); } else { this.sound.deny(); this.ui.toast(r.why, 'bad'); } this.ui.inspect(); }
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
  putAtom(z, a, at) { if (!this.room(1) || !this.store.takeAtom(z, a)) return null; const t = this.chamber.add(z, a, ...(at || this.spot())); t.flash = 1; this.chamber.rebuild(true); this.sound.atom(z); this.ui.dirty = true; return t; }
  putMol(id, at) { if (!this.room(MOL[id].a.length) || !this.store.takeMol(id)) return null; const m = this.chamber.addMolecule(id, ...(at || this.spot())); for (const t of m.atoms) t.flash = .8; this.sound.bond(200); this.ui.dirty = true; return m; }
  collectMol(m) {
    if (!m || !this.chamber.mols.includes(m)) return; const S = this.store; let whole = m.id && !m.atom && !m.q;
    const iso = m.atoms.some(t => t.a !== MAIN_A[t.z]) && !(m.id === 'D2' || m.id === 'D2O'); if (whole && !iso) S.addMol(m.id); else { for (const t of m.atoms) if (t.z) S.addAtom(t.z, t.a); if (!m.atom) this.ui.toast(iso && whole ? 'Молекула с редкими изотопами разобрана, чтобы их не потерять.' : 'Незавершённая молекула разобрана на атомы.'); }
    for (const t of m.atoms) this.view.burst([t.x, t.y, t.w], 3, [.25, .7, .6], 5, .5, .16);
    if (this.sel?.mol === m) this.select(null); if (this.selBond && m.atoms.includes(this.selBond.a)) this.select(null); this.chamber.removeAtoms(new Set(m.atoms)); this.chamber.rebuild(true); this.sound.tone(520, .15, .08, 'triangle', 780); this.ui.dirty = true;
  }
  collectKind(key) { for (const m of [...this.chamber.mols]) if (this.ui.kindKey(m) === key) this.collectMol(m); }
  collectAll() { const l = [...this.chamber.mols]; if (!l.length) return; for (const m of l) this.collectMol(m); this.chamber.crystals.clear(); }

  // ------------------------------------------------------------------ события симуляции
  event(t, d) {
    const S = this.store?.s; if (!S || !this.view) return;
    if (t === 'molecule') { const m = d.mol; if (m.id && !m.atom) { if (!d.silent) S.flags['made_' + m.id] = 1; if (!S.seenMol[m.id]) { S.seenMol[m.id] = 1; this.store.dirty = true; if (this.mode !== 'menu') this.ui.discover('mol', m.id); } } this.ui.dirty = true; } else if (t === 'bond') { this.sound.bond(Math.abs(d.E)); const p = [(d.a.x + d.b.x) / 2, (d.a.y + d.b.y) / 2, (d.a.w + d.b.w) / 2]; this.view.ring(p, 2.2, [.55, .42, .18], .5); this.view.burst(p, 6, [1, .7, .3], 5, .5, .14); this.ui.dirty = true; } else if (t === 'break') { this.sound.break(); this.view.burst([(d.a.x + d.b.x) / 2, (d.a.y + d.b.y) / 2, (d.a.w + d.b.w) / 2], 5, [1, .3, .3], 6, .4, .14); this.ui.dirty = true; } else if (t === 'reaction') {
      const n = d.r.n.replace(' (обратно)', ''), first = !S.seenRx[n]; S.seenRx[n] = (S.seenRx[n] || 0) + 1; S.stats.reactions++; this.store.dirty = true; const hot = d.r.dH < 0; this.sound.react(Math.abs(d.r.dH));
      this.view.ring(d.pos, 5 + Math.min(6, Math.abs(d.r.dH) / 260), hot ? [1.1, .62, .25] : [.2, .5, 1], .9); this.view.burst(d.pos, 40, hot ? [1.4, .7, .25] : [.3, .7, 1.3], 13, 1); this.ui.reaction(d.r, first); this.ui.dirty = true;
    } else if (t === 'nuclear') this.nuclear(d); else if (t === 'crystal') { if (d.kind === 'diamond' && d.id === 'C') S.flags.diamond = 1; if (d.id === 'Fe') S.flags.crFe = Math.max(S.flags.crFe || 0, d.n); if (d.n >= 4) this.ui.log(`Растёт кристалл: ${(MOL[d.id] ? MOL[d.id].n : EL.find(e => e?.s === d.id)?.n).toLowerCase()}`, LATTICE_RU[d.kind]); } else if (t === 'valence' || t === 'charge' || t === 'order') { if (d.a) this.view.ring([d.a.x, d.a.y, d.a.w], 1.9, [.2, .6, .55], .5); this.ui.dirty = true; }
  }
  nuclear(d) {
    const S = this.store.s, f = S.flags; this.store.dirty = true; S.stats.MeV += Math.max(0, d.Q || 0); const p = d.pos;
    const key = d.kind === 'fusion' ? 'fus_' : d.kind === 'decay' ? 'dec_' : 'cap_'; for (const [z, a] of d.out) if (z) { f[key + z + '-' + a] = 1; this.seeElement(z); S.seenNuc[z + '-' + a] = 1; }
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
    const frozen = !!this.ui.overlay && this.mode !== 'menu', forge = this.big; this.gamepad(dt); if (!frozen && this.mode !== 'menu') { this.pf.p.time += dt; if (S) S.time = (S.time || 0) + dt; }
    if (this.mode === 'fly' && !frozen) this.fly(dt);
    if (lab) this.lab(dt);
    if (forge) forge.frame(dt, frozen);
    // положение камеры наблюдателя
    const cam = this.cam; this.camK = Math.min(1, this.camK + dt * 1.6); const k = this.camK * this.camK * (3 - 2 * this.camK), p = new THREE.Vector3(), q = new THREE.Quaternion(); let fov;
    if (forge) { forge.target(p); q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, forge.focus, new THREE.Vector3(0, 1, 0))); fov = 50; } else if (lab) { const o = this.orbit; p.set(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch)).multiplyScalar(o.dist).add(this.view.o); q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, this.view.o, new THREE.Vector3(0, 1, 0))); fov = LAB_FOV; } else { p.copy(this.pos); q.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ')); fov = this.pf.p.gfx.fov + this.speed * .35; }
    if (this.from && k < 1) { cam.position.lerpVectors(this.from.p, p, k); cam.quaternion.slerpQuaternions(this.from.q, q, k); cam.fov = this.from.f + (fov - this.from.f) * k; } else { cam.position.copy(p); cam.quaternion.copy(q); cam.fov = fov; }
    if (this.warp > 0) { this.warp = Math.max(0, this.warp - dt * .8); cam.fov += this.warp ** 2 * 60; } if (this.shake > 0) { this.shake -= dt; cam.position.x += (Math.random() - .5) * this.shake * .4; cam.position.y += (Math.random() - .5) * this.shake * .4; }
    const w = innerWidth, hh = innerHeight, sh = this.view.vis; if (sh > .01) { const tall = w < 821; cam.setViewOffset(w, hh, tall ? 0 : 38 * sh, tall ? hh * .21 * sh : 0, w, hh); } else if (forge) { const wide = w > 820, o = forge.off || [wide ? 26 : 0, wide ? 0 : hh * .2]; cam.setViewOffset(w, hh, ...o, w, hh); } else if (cam.view?.enabled) cam.clearViewOffset();   // центр камеры — между панелями
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (lab && !this.ui.overlay) this.dragStep(dt);
    const open = lab; if (!forge && this.mode !== 'menu' && (open || this.view.vis > .02 || this.chamber.timeScale > 1)) this.simulate(dt); if (!frozen) this.view.update(dt, open);
    if (!forge) this.field.step(frozen ? 0 : dt, cam.position, this.view.vis > .02 ? { x: this.view.o.x, y: this.view.o.y, z: this.view.o.z, r: this.chamber.R * this.view.vis + 6 } : null);
    if (this.mode === 'menu') {               // на заставке рядом с названием медленно вращается молекула
      const H = this.field.hero ??= this.field.make(this.pos, true, 'Caffeine'), f = this.dir.set(0, 0, -1).applyQuaternion(cam.quaternion), rt = this.tmp.set(1, 0, 0).applyQuaternion(cam.quaternion), w = Math.min(1, cam.aspect / 1.7), D = 21;
      H.x = cam.position.x + f.x * D + rt.x * 6.6 * w; H.y = cam.position.y + f.y * D + rt.y * 6.6 * w - (1 - w) * 5; H.w = cam.position.z + f.z * D + rt.z * 6.6 * w; H.d = D; H.born = 1; H.ph += dt * .22; H.ax = .3; H.ay = 1; H.az = .2;
    } else this.field.hero = null;
    // сцена
    const R = this.R; R.begin(); let mask = null; if (lab) { const v = this.tmp.copy(this.view.o).sub(cam.position), D = v.length(); v.divideScalar(D); mask = { x: v.x, y: v.y, z: v.z, d: D, cos: Math.cos(Math.asin(Math.min(.98, this.chamber.R / D)) + .07) }; }
    this.field.draw(R, cam.position, this.mode === 'fly' ? this.target : null, mask);
    if (!forge) this.motesDraw(R); if (this.mode === 'fly' && this.ptr.down) this.tractor(R);
    this.view.draw(dt, cam.position, { hover: this.hover, sel: this.sel, hoverBond: this.hoverB, selBond: this.selBond, preview: this.preview, nuclear: lab && (this.tool === 'neutron' || this.tool === 'accel'), slots: !this.chamber.reactor });
    if (forge) forge.draw(frozen ? 0 : dt, cam); R.end(); this.sky.dome.material.uniforms.uGain.value = 1 + this.warp * 2.2 - this.view.vis * .55 + (forge ? forge.V.flash * 2.4 : 0);
    /* смена разрешения очищает холст, поэтому она идёт до кадра */ this.adapt(dt); const B = this.bio?.V.g.visible, L = B ? this.bio.V.mood() : null; this.bloom.strength = (L ? L.bloom : .55) * this.bloomK; this.bloom.threshold = L ? L.thr : .82; this.grade.enabled = !!L; if (L) { this.grade.uniforms.uK.value.set(L.con, L.sat, L.vig, L.grain || 0); this.grade.uniforms.uTn.value.setRGB(...(L.tint || [0, 0, 0])); this.grade.uniforms.uT.value = performance.now() / 1000 % 7; } if (B) { this.bio.V.vh = this.r.domElement.height; this.bio.V.lowQ = this.pf.p.gfx.scale < .8; this.bio.V.shadows(this.r, this.pf.p.gfx.scale > .7); } this.composer.render(dt); this.ui.tick(dt);
    if (S && this.mode !== 'menu') { this.saveT = (this.saveT || 0) + dt; if (this.saveT > 6 && this.store.dirty) { this.saveT = 0; this.store.save(); } this.checkMission(); this.checkAch(dt); }
  }
  simulate(dt) {
    const c = this.chamber, S = this.store.s, l = LIMITS[S.unlock.cond]; if (!this.ui.overlay && this.mode === 'lab') this.condKeys(dt); c.Tset = clamp(c.Tset, l[0], l[1]); c.Pset = clamp(c.Pset, l[2], l[3]); if (this.ui.overlay) return; c.step(dt);
    if ((this.phT = (this.phT || 0) - dt) < 0) { this.phT = .4; if (c.reactor) for (const m of c.mols) { if (m.id && m.pr?.tb) { const k = m.id + ':' + c.phaseOf(m); if (!S.phases[k] && c.T === c.Tset) { S.phases[k] = 1; this.store.dirty = true; } } } if (c.atoms.filter(t => t.z === 1 && t.strip).length > 1) S.flags.plasma = 1; const fe = c.crystals.get('Fe'); if (fe) S.flags.crFe = Math.max(S.flags.crFe || 0, fe.n || 0); }
    if (this.nhold && this.tool === 'neutron' && this.chamber.atoms.includes(this.nhold)) this.neutron(this.nhold);
  }
  condKeys(dt) {
    if (!this.store.s.unlock.cond) return; const c = this.chamber, f = this.on('boost') ? .25 : 1, st = this.ui.map.view === 'star', a = (st ? 1.6 : .45) * dt * f, b = (st ? 4 : 1.6) * dt * f;
    if (this.on('forward')) c.Tset *= 10 ** a; if (this.on('back')) c.Tset /= 10 ** a; if (this.on('right')) c.Pset *= 10 ** b; if (this.on('left')) c.Pset /= 10 ** b;
  }
  fly(dt) {
    const K = a => this.on(a) ? 1 : 0, f = this.forward(this.dir), rt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), a = new THREE.Vector3(), J = this.joy || [0, 0];
    a.addScaledVector(f, K('forward') - K('back') - J[1]); a.addScaledVector(rt, K('right') - K('left') + J[0]); a.y += K('up') - K('down');
    const boost = K('boost') ? 2.4 : 1; if (a.lengthSq() > 1) a.normalize(); this.vel.addScaledVector(a, dt * 46 * boost); this.vel.multiplyScalar(Math.exp(-dt * 2.3)); this.pos.addScaledVector(this.vel, dt); this.speed = this.vel.length(); this.roll += (-a.dot(rt) * .06 - this.roll) * dt * 4;
    const o = this.cam.position, d = this.locked || this.ptr.type !== 'touch' && !this.noLock && !this.ptr.down ? f : this.rayTo(this.ptr.x, this.ptr.y), it = this.target = this.field.aim(o, d); this.ui.target(it);
    for (const p of this.field.items) {
      p.pull = false; const dx = this.pos.x - p.x, dy = this.pos.y - .8 - p.y, dz = this.pos.z - p.w, l = p.d; const aimed = this.ptr.down && l < 56 && (p === it || Math.acos(clamp(-(dx * d.x + dy * d.y + dz * d.z) / l, -1, 1)) < .075);
      if (aimed || l < 7) { p.pull = true; const g = (aimed ? 90 : 60) * dt / l; p.vx += dx * g + this.vel.x * dt * 2; p.vy += dy * g + this.vel.y * dt * 2; p.vw += dz * g + this.vel.z * dt * 2; }
      if (l < 2.6 + p.r * .5) this.grabField(p);
    }
  }
  grabField(p) {
    const S = this.store, s = S.s; if (p.mol) { S.addMol(p.id); if (!s.seenMol[p.id]) { s.seenMol[p.id] = 1; this.ui.discover('mol', p.id); } for (const [z] of MOL[p.id].a) this.seeElement(z); this.sound.atom(MOL[p.id].a[0][0]); this.sound.bond(150); } else if (p.z === 0) { this.ui.toast('Свободный нейтрон распался по дороге: он живёт около 15 минут, а поле его не удержит.'); this.field.replace(p, this.pos); return; } else { S.addAtom(p.z, p.a); this.seeElement(p.z); this.sound.atom(p.z); if (p.z === 1) s.flags.gotH = (s.flags.gotH || 0) + 1; if (p.z === 8) s.flags.gotO = 1; }
    s.stats.got++; this.ui.pickup(p); this.field.replace(p, this.pos); if (this.target === p) this.target = null; this.ui.dirty = true;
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
    if (p.every(([a, b]) => a >= b)) { m.give(S.unlock, this); S.mission++; this.mk = null; this.store.save(); this.sound.win(); this.ui.missionDone(m); this.ui.refresh(true); }
  }
}
export { nuclide, isoText, isMetal, valences, equation, PRESETS, DESKTOP };
