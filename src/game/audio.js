// Звук. Каждый атом звучит собственными спектральными линиями, опущенными на 40 октав.
import { EL } from '../core/data.js';

export class Sound {
  constructor() { this.on = true; this.ctx = null; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { this.ctx = new A(); } catch { return; }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? .5 : 0;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.rev = c.createConvolver(); const L = c.sampleRate * 2.6, b = c.createBuffer(2, L, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2.8; }
    this.rev.buffer = b; const rg = c.createGain(); rg.gain.value = .35; this.rev.connect(rg).connect(this.out); this.drone();
  }
  set(on) { this.on = on; if (this.out) this.out.gain.setTargetAtTime(on ? .5 : 0, this.ctx.currentTime, .1); }
  drone() {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = .055; f.type = 'lowpass'; f.frequency.value = 320; g.connect(f).connect(this.out); f.connect(this.rev); this.filter = f;
    for (const [h, d] of [[51.9, 0], [51.9, 7], [77.8, -4], [103.8, 3], [155.6, -6]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.detune.value = d; const lg = c.createGain(); lg.gain.value = .35; const l = c.createOscillator(); l.frequency.value = .03 + Math.random() * .07; const la = c.createGain(); la.gain.value = .25; l.connect(la).connect(lg.gain); o.connect(lg).connect(g); o.start(); l.start(); }
  }
  mood(T) { if (this.filter) this.filter.frequency.setTargetAtTime(180 + 110 * Math.log10(Math.max(3, T)), this.ctx.currentTime, 1.5); }
  tone(f, t = .5, v = .16, type = 'sine', to = 0) {
    if (!this.ctx || !this.on) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), n = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .012); g.gain.exponentialRampToValueAtTime(1e-4, n + t); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(); o.stop(n + t + .05);
  }
  noise(t = .4, v = .2, f = 900, q = .7) {
    if (!this.ctx || !this.on) return; const c = this.ctx, n = c.currentTime, L = c.sampleRate * t, b = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2;
    const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l).connect(g); g.connect(this.out); g.connect(this.rev); s.start(n);
  }
  atom(z) { const l = z && EL[z].l; const f = l ? l.slice(0, 3).map(nm => 2.998e17 / nm / 2 ** 40) : [272.6 * 2 ** ((z * 7 % 24) / 24 + (z > 57 ? -.5 : 0))]; f.forEach((x, i) => setTimeout(() => this.tone(x * (i ? 1 : 1), .55, .13 / (i + 1)), i * 55)); }
  bond(E) { this.tone(310 + E * .5, .35, .14, 'triangle'); this.tone((310 + E * .5) * 1.5, .5, .06); }
  break() { this.tone(420, .22, .1, 'triangle', 160); this.noise(.12, .12, 2200); }
  react(E) { this.noise(.7, Math.min(.5, .15 + E / 4000), 420); this.tone(150, .7, .22, 'sine', 48); }
  fusion() { this.noise(1.1, .4, 220, .5); this.tone(90, 1.2, .35, 'sine', 32); this.tone(1240, .5, .05, 'sine', 2480); }
  decay() { this.noise(.05, .5, 3600, 2); }
  zap() { this.noise(.55, .5, 2600, .4); this.noise(.3, .3, 700); }
  ui() { this.tone(660, .08, .05, 'triangle'); }
  deny() { this.tone(190, .18, .1, 'square', 150); }
  win() { [415, 523, 622, 830].forEach((f, i) => setTimeout(() => this.tone(f, 1.1, .13, 'triangle'), i * 110)); }
}
