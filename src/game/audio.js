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
    const c = this.ctx; if (!c || c.state !== 'running' || !this.v.music) return; if (this.jz) { this.swing(); return; } while (this.next < c.currentTime + 1) { const t = Math.max(this.next, c.currentTime + .05), D = 11, h = CHORDS[this.k % CHORDS.length], f = s => 65.41 * 2 ** ((s + this.root) / 12); this.k += Math.random() < .25 ? 2 : 1;
      for (const s of h.slice(0, 4)) for (const d of [-6, 6]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f(s) * (s === h[0] ? 1 : 1); o.detune.value = d + Math.random() * 4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s === h[0] ? .05 : .026, t + 4); g.gain.setValueAtTime(s === h[0] ? .05 : .026, t + D - 3); g.gain.linearRampToValueAtTime(0, t + D + 3); o.connect(g).connect(this.filter); o.start(t); o.stop(t + D + 3.2); }
      for (let i = 0; i < 6; i++) if (Math.random() < .72) { const s = h[Math.floor(Math.random() * h.length)] + (Math.random() < .5 ? 24 : 36), at = t + 1 + i * 1.7 + Math.random() * .6, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f(s); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.035, at + .02); g.gain.exponentialRampToValueAtTime(1e-4, at + 3.2); o.connect(g); g.connect(this.mrev); g.connect(this.mus); o.start(at); o.stop(at + 3.3); }
      this.next = t + D; }
  }
  // Джаз для бара: шагающий бас, тарелка, приглушённые аккорды и редкая мелодия, каждый раз другая
  jazz(on) { if (!!this.jz === !!on) return; this.jz = on ? { b: 0, t: 0, m: 7 } : null; if (this.filter && this.ctx) { this.next = this.ctx.currentTime + .4; } }
  swing() {
    const c = this.ctx, J = this.jz, B = 60 / 104, P = [[2, 'm'], [7, '7'], [0, 'm'], [0, 'm'], [5, 'm'], [10, '7'], [3, 'M'], [8, 'M'], [2, 'm'], [7, '7'], [0, 'm'], [7, '7']], Q = { m: [0, 3, 7, 10, 14], 7: [0, 4, 10, 13, 16], M: [0, 4, 7, 11, 14] }, S = { m: [0, 2, 3, 5, 7, 9, 10], 7: [0, 1, 4, 5, 7, 8, 10], M: [0, 2, 4, 5, 7, 9, 11] }, f = n => 65.41 * 2 ** (n / 12); if (J.t < c.currentTime) J.t = c.currentTime + .12;
    const v = (fr, at, d, g, o = {}) => { const s = c.createOscillator(), a = c.createGain(), l = c.createBiquadFilter(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(fr * (o.b || 1), at); if (o.b) s.frequency.exponentialRampToValueAtTime(fr, at + .07); l.type = 'lowpass'; l.frequency.setValueAtTime(o.c || 1800, at); if (o.c2) l.frequency.exponentialRampToValueAtTime(o.c2, at + d); a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + (o.a || .012)); a.gain.exponentialRampToValueAtTime(1e-4, at + d); s.connect(l).connect(a); a.connect(this.mus); if (o.r) a.connect(this.mrev); s.start(at); s.stop(at + d + .05); }, hat = (at, g, d) => { const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; l.type = 'highpass'; l.frequency.value = 6200; a.gain.value = g; s.connect(l).connect(a).connect(this.mus); s.start(at); };
    while (J.t < c.currentTime + .9) { const bar = Math.floor(J.b / 4) % P.length, k = J.b % 4, [r, q] = P[bar], nx = P[(bar + 1) % P.length][0], at = J.t, sw = B * .66, bass = k === 0 ? r : k === 3 ? nx + (Math.random() < .5 ? 1 : -1) : r + Q[q][k === 1 ? 1 : 2]; v(f((bass % 12) + (bass % 12 > 7 ? 0 : 12)) / 1, at, B * .95, .15, { w: 'triangle', c: 620, a: .008 }); hat(at, k % 2 ? .05 : .035, .16); if (k % 2) hat(at + sw, .03, .09); if (k === 1 || k === 3) hat(at, .028, .03);
      if (k === 0 && Math.random() < .8 || k === 2 && Math.random() < .35) { const o = at + (Math.random() < .5 ? sw : 0); Q[q].slice(1, 5).forEach((s, i) => { const n = f(((r + s) % 12) + 36 + (i > 2 ? 12 : 0)); v(n, o + i * .012, B * 1.9, .030, { r: 1, c: 1500 }); v(n * 2, o + i * .012, B * .7, .010, { r: 1 }); }); }
      if (bar % 4 < 3 && Math.random() < .55) for (const o of Math.random() < .5 ? [0, sw] : [sw]) if (Math.random() < .8) { const L = S[q]; J.m = Math.max(0, Math.min(13, J.m + Math.floor(Math.random() * 5) - 2)); const n = r + L[J.m % 7] + 12 * Math.floor(J.m / 7); v(f((n % 24) + 36), at + o, B * (.5 + Math.random() * 1.1), .034, { w: 'sawtooth', c: 1500, c2: 480, b: .965, a: .03, r: 1 }); }
      J.t += B; J.b++; }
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
  decay() { this.noise(.05, .5, 3600, 2); }
  zap() { this.noise(.55, .5, 2600, .4); this.noise(.3, .3, 700); }
  ui() { this.tone(660, .08, .05, 'triangle'); }
  deny() { this.tone(190, .18, .1, 'square', 150); }
  win() { [415, 523, 622, 830].forEach((f, i) => setTimeout(() => this.tone(f, 1.1, .13, 'triangle'), i * 110)); }
}
