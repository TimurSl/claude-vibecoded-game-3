// Карта условий: главный прибор игры. По вертикали температура, по горизонтали давление, обе шкалы логарифмические.
import { h } from './dom.js';
import { reactionStatus, boilingT, meltingT, props, blackbody } from '../core/thermo.js';
import { MOL, formula } from '../core/data.js';

const L = Math.log10, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const VIEWS = {
  chem: { t: [.45, 3.85], p: [-4, 5], vac: 1e-14, tt: [10, 30, 100, 300, 1000, 3000], pt: [-2, 0, 2, 4], marks: [['Молекулярное облако', 10, 1e-14], ['Титан', 94, 1.45], ['Земля', 288, 1], ['Венера', 737, 92], ['Марс', 210, .006], ['Юпитер, облака', 165, 2]] },
  star: { t: [2.9, 10.1], p: [-6, 20], tt: [1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10], pt: [0, 5, 10, 15, 20], marks: [['Поверхность Солнца', 5772, .1], ['Центр Земли', 5700, 3.6e6], ['Ядро Солнца', 1.57e7, 2.5e11], ['Красный гигант', 1.5e8, 1e15], ['Горение углерода', 8e8, 1e17], ['Предсверхновая', 3.4e9, 1e18], ['Токамак', 1.5e8, 10]] },
};
const HUES = ['255,194,71', '63,224,192', '255,90,120', '125,180,255'];
export const LIMITS = { 0: [2.7, 400, 1e-17, 10], 1: [2.7, 4000, 1e-17, 1e3], 1.5: [2.7, 6500, 1e-17, 1e6], 2: [2.7, 2.2e8, 1e-17, 1e16], 3: [2.7, 1.2e10, 1e-17, 1e20] };

export class TPMap {
  constructor(game) {
    this.g = game; this.view = 'chem'; this.W = 316; this.H = 268; this.cv = h('canvas.tp', { tabindex: 0, 'aria-label': 'Карта условий: температура и давление' }); this.win = []; this.focus = null; this.key = '';
    const d = Math.min(2, window.devicePixelRatio || 1); this.d = d; this.cv.width = this.W * d; this.cv.height = this.H * d;
    const mv = e => { const r = this.cv.getBoundingClientRect(); this.set((e.clientX - r.left) / r.width * this.W, (e.clientY - r.top) / r.height * this.H); };
    this.cv.addEventListener('pointerdown', e => { if (!game.store.s.unlock.cond) return; this.cv.setPointerCapture(e.pointerId); this.drag = true; mv(e); });
    this.cv.addEventListener('pointermove', e => { if (this.drag) mv(e); }); for (const n of ['pointerup', 'pointercancel']) this.cv.addEventListener(n, () => { this.drag = false; });
  }
  get lim() { return LIMITS[this.g.store.s.unlock.cond]; }
  v() { return VIEWS[this.view]; }
  X(P) { const v = this.v(), x0 = 30; const lp = L(P); if (v.vac && lp < v.p[0]) return x0 + 9; const a = v.vac ? x0 + 20 : x0; return a + (lp - v.p[0]) / (v.p[1] - v.p[0]) * (this.W - 6 - a); }
  Y(T) { const v = this.v(); return 6 + (v.t[1] - L(T)) / (v.t[1] - v.t[0]) * (this.H - 26); }
  inv(x, y) { const v = this.v(), x0 = 30, a = v.vac ? x0 + 20 : x0; const T = 10 ** (v.t[1] - (y - 6) / (this.H - 26) * (v.t[1] - v.t[0])); const P = v.vac && x < a ? v.vac : 10 ** (v.p[0] + (x - a) / (this.W - 6 - a) * (v.p[1] - v.p[0])); return [T, P]; }
  set(x, y) { const v = this.v(); let [T, P] = this.inv(clamp(x, 30, this.W - 6), clamp(y, 6, this.H - 20)); const l = this.lim, c = this.g.chamber; c.Tset = clamp(T, l[0], l[1]); c.Pset = clamp(P, l[2], l[3]); }

  // Окна реакций: где ΔG < 0 и преодолён кинетический порог.
  windows(list) {
    const key = this.view + '|' + list.map(p => p.r.id + (p.cat || '')).join(); if (key === this.key) return; this.key = key; this.win = [];
    const nx = 56, ny = 52, x0 = this.view === 'chem' ? 30 : 30, c = this.g.chamber;
    for (const { r } of list.slice(0, 4)) {
      const m = document.createElement('canvas'); m.width = nx; m.height = ny; const q = m.getContext('2d'), im = q.createImageData(nx, ny), hue = HUES[this.win.length].split(',').map(Number); let n = 0, sx = 0, sy = 0, top = 1e9;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const X = x0 + (i + .5) / nx * (this.W - 6 - x0), Y = 6 + (j + .5) / ny * (this.H - 26), [T, P] = this.inv(X, Y);
        if (!reactionStatus(r, T, P, id => c.has(id)).ok) continue; const k = (j * nx + i) * 4; im.data[k] = hue[0]; im.data[k + 1] = hue[1]; im.data[k + 2] = hue[2]; im.data[k + 3] = 255; n++; sx += X; sy += Y; top = Math.min(top, Y);
      }
      if (!n) continue; q.putImageData(im, 0, 0); this.win.push({ r, m, c: HUES[this.win.length], x: sx / n, y: sy / n });
    }
  }
  draw(poss, hover) {
    const x = this.cv.getContext('2d'), W = this.W, H = this.H, v = this.v(), c = this.g.chamber, l = this.lim; x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, W, H);
    const x0 = 30, y1 = H - 20, w = W - 6 - x0;
    // фон: цвет теплового излучения
    const g = x.createLinearGradient(0, 6, 0, y1); for (let i = 0; i <= 12; i++) { const T = 10 ** (v.t[1] - i / 12 * (v.t[1] - v.t[0])), b = blackbody(T), k = clamp((L(T) - 2.7) * .16, 0, .2), z = clamp((2.6 - L(T)) * .05, 0, .1); g.addColorStop(i / 12, `rgb(${[8 + b[0] * 255 * k + z * 30, 11 + b[1] * 255 * k * .8 + z * 90, 22 + b[2] * 255 * k * .75 + z * 220].map(Math.round)})`); }
    x.fillStyle = g; x.fillRect(x0, 6, w, y1 - 6); if (v.vac) { x.fillStyle = 'rgba(120,150,220,.10)'; x.fillRect(x0, 6, 18, y1 - 6); }
    x.save(); x.beginPath(); x.rect(x0, 6, w, y1 - 6); x.clip();
    // недоступная зона
    const yl = this.Y(l[1]), xl = this.X(l[3]); x.fillStyle = 'rgba(2,3,8,.62)'; if (yl > 6) x.fillRect(x0, 6, w, yl - 6); if (xl < W - 6) x.fillRect(xl, Math.max(6, yl), W - 6 - xl, y1);
    x.imageSmoothingEnabled = true;
    for (const q of this.win) { const on = hover == null || hover === q.r.id; x.globalAlpha = on ? .34 : .07; x.drawImage(q.m, x0, 6, w, y1 - 6); x.globalAlpha = 1; }
    x.lineWidth = 1; x.strokeStyle = 'rgba(170,190,240,.10)'; x.beginPath(); for (const t of v.tt) { const y = Math.round(this.Y(t)) + .5; x.moveTo(x0, y); x.lineTo(W, y); } for (const p of v.pt) { const X = Math.round(this.X(10 ** p)) + .5; x.moveTo(X, 6); x.lineTo(X, y1); } x.stroke();
    this.phaseLines(x, c);
    x.font = '500 10.5px "Sofia Sans Condensed", sans-serif'; x.textBaseline = 'middle';
    for (const [n, T, P] of v.marks) { const X = this.X(P), Y = this.Y(T), rt = X > W * .62; x.fillStyle = 'rgba(200,212,245,.55)'; x.beginPath(); x.arc(X, Y, 1.8, 0, 7); x.fill(); x.textAlign = rt ? 'right' : 'left'; x.fillText(n, X + (rt ? -5 : 5), Y); }
    x.font = '600 11.5px "Sofia Sans Condensed", sans-serif'; x.textAlign = 'center'; const used = [];
    for (const q of this.win) { if (hover != null && hover !== q.r.id) continue; let Y = q.y; while (used.some(u => Math.abs(u - Y) < 13)) Y += 13; used.push(Y); const known = this.g.known(q.r), s = known ? q.r.n : 'Неизвестная реакция', tw = x.measureText(s).width / 2 + 3, X = clamp(q.x, x0 + tw, W - 8 - tw); x.lineWidth = 3; x.strokeStyle = 'rgba(5,7,15,.8)'; x.strokeText(s, X, Y); x.fillStyle = `rgb(${q.c})`; x.fillText(s, X, Y); }
    // цель и текущая точка
    const tx = clamp(this.X(c.Pset), x0 + 7, W - 13), ty = clamp(this.Y(c.Tset), 14, y1 - 8), cx = clamp(this.X(c.P), x0 + 7, W - 13), cy = clamp(this.Y(c.T), 14, y1 - 8); x.strokeStyle = 'rgba(255,255,255,.35)'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(cx, cy); x.lineTo(tx, ty); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(tx, ty, 6.5, 0, 7); x.stroke(); const b = blackbody(Math.max(1000, c.T)); x.fillStyle = c.T > 900 ? `rgb(${b.map(k => Math.round(k * 255))})` : '#7db4ff'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill();
    x.restore();
    x.fillStyle = 'rgba(190,203,238,.8)'; x.font = '500 10.5px "Sofia Sans Condensed", sans-serif'; x.textAlign = 'right';
    const pw = (e, X, Y, right) => { const f = x.font, s = String(e).replace('-', '−'); x.font = '500 8px "Sofia Sans Condensed", sans-serif'; const w = x.measureText(s).width; x.font = f; const b = x.measureText('10').width, l = right ? X - w - b : Math.min(X - (w + b) / 2, W - w - b); x.textAlign = 'left'; x.fillText('10', l, Y); x.font = '500 8px "Sofia Sans Condensed", sans-serif'; x.fillText(s, l + b, Y - 4); x.font = f; };
    for (const t of v.tt) if (t >= 1e4) pw(L(t), x0 - 4, this.Y(t), 1); else { x.textAlign = 'right'; x.fillText(t, x0 - 4, this.Y(t)); }
    for (const p of v.pt) if (p) pw(p, this.X(10 ** p), H - 10); else { x.textAlign = 'center'; x.fillText('1', this.X(1), H - 10); } x.textAlign = 'center'; if (v.vac) x.fillText('вак.', x0 + 9, H - 10);
    x.textAlign = 'left'; x.fillText('К', 2, 12); x.fillText('атм', 2, H - 10);
  }
  // Кривые плавления и кипения самого обильного вещества.
  phaseLines(x, c) {
    if (this.view !== 'chem') return;
    const n = {}; for (const m of c.mols) if (m.id && !m.q && m.pr.tb && (!m.atom || !m.free || m.id === 'C' || m.id === 'Si' || m.id === 'B')) n[m.id] = (n[m.id] || 0) + m.atoms.length + 1; const id = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (!id) return;
    const p = props(id), ln = (f, col) => { x.strokeStyle = col; x.lineWidth = 1.4; x.beginPath(); let on = 0; for (let i = 0; i <= 60; i++) { const X = 51 + i / 60 * (this.W - 57), P = this.inv(X, 20)[1], T = f(P); if (!T || !isFinite(T)) { on = 0; continue; } const Y = this.Y(T); on ? x.lineTo(X, Y) : x.moveTo(X, Y); on = 1; } x.stroke(); };
    const tc = p.tc || p.tb * 1.6; ln(P => { const t = boilingT(p, P); return t < tc ? t : null; }, 'rgba(255,255,255,.62)'); ln(P => { const m = meltingT(p, P, id), b = boilingT(p, P); return m && b && m < b ? m : null; }, 'rgba(125,180,255,.75)');
    x.font = '500 10.5px "Sofia Sans Condensed", sans-serif'; x.textAlign = 'right'; const P = 10 ** 1.6, tb = boilingT(p, P), tm = meltingT(p, P, id), f = MOL[id] ? formula(id) : id; x.fillStyle = 'rgba(255,255,255,.75)'; if (tb) x.fillText('кипение ' + f, this.W - 9, this.Y(tb) - 7); x.fillStyle = 'rgba(125,180,255,.9)'; if (tm && tm < tb) x.fillText('плавление ' + f, this.W - 9, this.Y(tm) + 8);
  }
}

