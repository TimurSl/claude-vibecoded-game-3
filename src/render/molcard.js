// Небольшой портрет молекулы на обычном холсте: шары с бликом и палочки, медленно вращается.
import { EL } from '../core/data.js';
import { cssColor, elementColor } from './batch.js';
const shade = (z, k) => { const c = elementColor(z), f = v => Math.round(255 * Math.min(1, Math.max(0, (v * k) ** (1 / 2.2)))); return `rgb(${c.map(f).join()})`; };
export function drawMol(cv, m, t, o = {}) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, X = m.xyz, n = m.a.length; if (!X?.length) return; let R = 1; for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]) + .75); const k = Math.min(W, H) * .47 / R, c = Math.cos(t), s = Math.sin(t), T = .38, ct = Math.cos(T), st = Math.sin(T); x.clearRect(0, 0, W, H);
  const P = m.a.map(([z], i) => { const a = X[i * 3], b = X[i * 3 + 1], d = X[i * 3 + 2], u = a * c + d * s, v = d * c - a * s, y = b * ct - v * st, w = b * st + v * ct, p = 1 + w / (R * 5.5); return { x: W / 2 + u * k * p, y: H / 2 - y * k * p, w, z, r: Math.max(1.5, .27 * EL[z].rv * (z === 1 ? .82 : 1) * k * p), p }; });
  const D = [...P.map((q, i) => ({ w: q.w, i })), ...m.b.map(b => ({ w: (P[b[0]].w + P[b[1]].w) / 2 - .05, b }))].sort((a, b) => a.w - b.w);
  for (const d of D) {
    const dim = .55 + .45 * Math.min(1, Math.max(0, (d.w / R + 1) / 2)); if (d.b) { const [i, j, q] = d.b, a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = Math.max(1, k * .075), g = q === 1 ? [0] : q === 2 ? [-1.25, 1.25] : [-2, 0, 2], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; x.lineWidth = w * (q > 1 ? .95 : 1.5); x.lineCap = 'round'; for (const e of g) { const ex = nx * e * w, ey = ny * e * w; for (const [p, z] of [[a, a.z], [b, b.z]]) { x.strokeStyle = shade(z, .55 * dim); x.beginPath(); x.moveTo(p.x + ex, p.y + ey); x.lineTo(mx + ex, my + ey); x.stroke(); } } continue; }
    const p = P[d.i], g = x.createRadialGradient(p.x - p.r * .35, p.y - p.r * .4, p.r * .05, p.x, p.y, p.r); g.addColorStop(0, shade(p.z, 1.9 * dim + .25)); g.addColorStop(.45, shade(p.z, .95 * dim)); g.addColorStop(1, shade(p.z, .28 * dim)); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.2832); x.fill(); if (o.labels && p.z !== 1 && p.r > 9) { x.fillStyle = 'rgba(12,8,28,.82)'; x.font = `800 ${Math.round(p.r * 1.05)}px "Sofia Sans Extra Condensed",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(EL[p.z].s, p.x, p.y + p.r * .06); }
  }
}
// Крутит портреты, пока они на странице
export function spin(cv, m, o) { let t = Math.random() * 6; const f = () => { if (!cv.isConnected && t > 100) return; if (!cv.isConnected && (cv._n = (cv._n || 0) + 1) > 20) return; drawMol(cv, m, t += .02, o); setTimeout(f, 40); }; f(); return cv; }
export { cssColor };
