// Звук. Каждый атом звучит собственными спектральными линиями, опущенными на 40 октав. Музыка сочиняется на ходу.
import { EL } from '../core/data.js';

const CHORDS = [[0, 7, 12, 16, 19], [-4, 3, 8, 15, 19], [-7, 5, 9, 12, 16], [-2, 5, 10, 14, 17], [-5, 2, 7, 11, 14], [-9, 3, 7, 10, 15]], ROOT = { orion: 0, cloud: -3, disk: 2, planetary: 5, snr: -5, kilonova: -7, forge: -2 };
export class Sound {
  constructor() { this.v = { master: .8, music: .55, sfx: .8 }; this.ctx = null; this.root = 0; this.k = 0; }
  get on() { return this.v.master > 0; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.muted) this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.ctx = new A(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.connect(comp).connect(c.destination); this.out = c.createGain(); this.out.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master);
    const L = c.sampleRate * 3.4, b = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3; }
    const verb = to => { const r = c.createConvolver(), g = c.createGain(); r.buffer = b; g.gain.value = .4; r.connect(g).connect(to); return r; }; this.rev = verb(this.out); this.mrev = verb(this.mus);
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 520; this.filter.Q.value = .4; this.filter.connect(this.mus); this.filter.connect(this.mrev); this.apply(); this.next = c.currentTime + .2;
    this.timer = setInterval(() => this.compose(), 400);
  }
  apply(v) { if (v) this.v = v; if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.v.master * .75, t, .05); this.mus.gain.setTargetAtTime(this.v.music * .8, t, .05); this.out.gain.setTargetAtTime(this.v.sfx * .8, t, .05); }
  pause(on) { this.muted = on; if (this.ctx) on ? this.ctx.suspend?.() : this.ctx.resume?.(); }
  scene(id) { this.root = ROOT[id] ?? 0; }
  mood(T) { if (this.filter) this.filter.frequency.setTargetAtTime(280 + 150 * Math.log10(Math.max(3, T)), this.ctx.currentTime, 2); }
  compose() {                              // медленные аккорды и редкие ноты поверх
    const c = this.ctx; if (!c || c.state !== 'running' || !this.v.music) return; while (this.next < c.currentTime + 1) { const t = Math.max(this.next, c.currentTime + .05), D = 11, h = CHORDS[this.k % CHORDS.length], f = s => 65.41 * 2 ** ((s + this.root) / 12); this.k += Math.random() < .25 ? 2 : 1;
      for (const s of h.slice(0, 4)) for (const d of [-6, 6]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f(s) * (s === h[0] ? 1 : 1); o.detune.value = d + Math.random() * 4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s === h[0] ? .05 : .026, t + 4); g.gain.setValueAtTime(s === h[0] ? .05 : .026, t + D - 3); g.gain.linearRampToValueAtTime(0, t + D + 3); o.connect(g).connect(this.filter); o.start(t); o.stop(t + D + 3.2); }
      for (let i = 0; i < 6; i++) if (Math.random() < .72) { const s = h[Math.floor(Math.random() * h.length)] + (Math.random() < .5 ? 24 : 36), at = t + 1 + i * 1.7 + Math.random() * .6, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f(s); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.035, at + .02); g.gain.exponentialRampToValueAtTime(1e-4, at + 3.2); o.connect(g); g.connect(this.mrev); g.connect(this.mus); o.start(at); o.stop(at + 3.3); }
      this.next = t + D; }
  }
  tone(f, t = .5, v = .16, type = 'sine', to = 0) {
    if (!this.ctx || !this.v.sfx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), n = c.currentTime; o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .012); g.gain.exponentialRampToValueAtTime(1e-4, n + t); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(); o.stop(n + t + .05);
  }
  noise(t = .4, v = .2, f = 900, q = .7) {
    if (!this.ctx || !this.v.sfx) return; const c = this.ctx, n = c.currentTime, L = Math.floor(c.sampleRate * t), b = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2;
    const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l).connect(g); g.connect(this.out); g.connect(this.rev); s.start(n);
  }
  atom(z) { const l = z && EL[z].l; const f = l ? l.slice(0, 3).map(nm => 2.998e17 / nm / 2 ** 40) : [272.6 * 2 ** ((z * 7 % 24) / 24 + (z > 57 ? -.5 : 0))]; f.forEach((x, i) => setTimeout(() => this.tone(x, .55, .13 / (i + 1)), i * 55)); }
  bond(E) { this.tone(310 + E * .5, .35, .14, 'triangle'); this.tone((310 + E * .5) * 1.5, .5, .06); }
  break() { this.tone(420, .22, .1, 'triangle', 160); this.noise(.12, .12, 2200); }
  react(E) { this.noise(.7, Math.min(.5, .15 + E / 4000), 420); this.tone(150, .7, .22, 'sine', 48); }
  fusion() { this.noise(1.1, .4, 220, .5); this.tone(90, 1.2, .35, 'sine', 32); this.tone(1240, .5, .05, 'sine', 2480); }
  nova(k = 1) { this.noise(3.2 * k, .75 * k, 130, .4); this.tone(70, 3 * k, .5 * k, 'sine', 22); this.noise(1.6 * k, .3 * k, 700, .3); }
  chirp() { this.tone(38, 1.7, .4, 'sine', 420); setTimeout(() => this.tone(300, .5, .12, 'sine', 60), 1700); }
  ignite() { this.tone(110, 2.2, .22, 'triangle', 220); this.tone(330, 1.8, .07, 'sine', 660); this.noise(1.6, .14, 360); }
  // Взрыв снаружи: k — громкость, wait — задержка, будто звук летит. В вакууме его нет вовсе, его добавляет БАК
  boom(k = 1, wait = 0) { if (k < .03) return; setTimeout(() => { const q = Math.min(1.6, k); this.noise(.5 + q * 1.1, Math.min(.8, .32 * q), 150 + 260 / (1 + q * 2), .4); this.tone(92, .5 + q * .7, Math.min(.55, .3 * q), 'sine', 26); if (q > .35) this.noise(.22, .2 * q, 1500, .3); }, Math.min(900, wait * 1000)); }
  decay() { this.noise(.05, .5, 3600, 2); }
  zap() { this.noise(.55, .5, 2600, .4); this.noise(.3, .3, 700); }
  // Голоса: всё из одного и того же осциллятора
  slide(pts, v = .2, type = 'sawtooth', f = 1800) { if (!this.ctx || !this.v.sfx) return; const c = this.ctx, n = c.currentTime + .01, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(), T = pts[pts.length - 1][0]; o.type = type; l.type = 'lowpass'; l.frequency.value = f; l.Q.value = 3; o.frequency.setValueAtTime(pts[0][1], n); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + Math.min(.05, T * .2)); for (const [t, q] of pts.slice(1)) o.frequency.linearRampToValueAtTime(q, n + t); g.gain.setValueAtTime(v, n + T * .7); g.gain.linearRampToValueAtTime(0, n + T); o.connect(l).connect(g); g.connect(this.out); g.connect(this.rev); o.start(n); o.stop(n + T + .05); }
  meow(k = 1) { this.slide([[0, 430 * k], [.14, 820 * k], [.34, 760 * k], [.66, 380 * k]], .17, 'sawtooth', 1500); }
  quack(k = 1) { this.slide([[0, 520 * k], [.05, 330 * k], [.17, 260 * k]], .20, 'square', 1100); setTimeout(() => this.slide([[0, 470 * k], [.05, 300 * k], [.20, 230 * k]], .17, 'square', 1000), 210); }
  horn() { for (const f of [233, 294, 349]) this.slide([[0, f * .97], [.08, f], [.75, f]], .10, 'sawtooth', 1400); }
  whale() { this.slide([[0, 90], [.9, 210], [1.7, 150], [2.6, 260], [3.6, 80]], .16, 'sine', 900); this.slide([[0, 182], [.9, 424], [1.7, 300], [2.6, 524], [3.6, 160]], .05, 'triangle', 1200); }
  coin() { this.tone(988, .09, .10, 'square'); setTimeout(() => this.tone(1319, .28, .09, 'square'), 80); }
  quest() { [392, 494, 587, 784].forEach((f, i) => setTimeout(() => this.tone(f, .5, .11, 'triangle'), i * 85)); }
  call() { this.tone(740, .10, .06, 'sine'); setTimeout(() => this.tone(990, .16, .06, 'sine'), 110); }
  shutter() { this.noise(.05, .35, 3000, 1.5); setTimeout(() => this.noise(.07, .25, 1800, 1.5), 90); }
  ui() { this.tone(660, .08, .05, 'triangle'); }
  deny() { this.tone(190, .18, .1, 'square', 150); }
  win() { [415, 523, 622, 830].forEach((f, i) => setTimeout(() => this.tone(f, 1.1, .13, 'triangle'), i * 110)); }
}
