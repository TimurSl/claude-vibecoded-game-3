// Электронное облако атома: точки разбросаны по |ψ|² слейтеровских орбиталей.
import { config, sortedShells } from '../core/valence.js';

export const SHELL_COLOR = { s: '#ffc247', p: '#3fe0c0', d: '#ff5a78', f: '#a78bff' };
const NSTAR = [0, 1, 2, 3, 3.7, 4, 4.2, 4.2];
function slaterZ(z, o, n, l) {            // эффективный заряд ядра по правилам Слейтера
  let s = 0;
  for (const [k, c] of Object.entries(o)) {
    const nn = +k[0], ll = k[1], sp = ll === 's' || ll === 'p';
    if (l === 's' || l === 'p') { if (nn === n && sp) s += c * (n === 1 ? .30 : .35); else if (nn === n - 1) s += c * .85; else if (nn < n - 1) s += c; } else if (nn === n && ll === l) s += c * .35; else if (nn < n || nn === n && (sp || l === 'f' && ll === 'd')) s += c;
  }
  return Math.max(1, z - (s - (l === 's' || l === 'p' ? (n === 1 ? .30 : .35) : .35)));
}
const ANG = {
  s: [() => 1], p: [(x) => x * x, (x, y) => y * y, (x, y, z) => z * z],
  d: [(x, y, z) => (3 * z * z - 1) ** 2 / 4, (x, y, z) => 3 * x * x * z * z, (x, y, z) => 3 * y * y * z * z, (x, y) => 3 * x * x * y * y, (x, y) => .75 * (x * x - y * y) ** 2],
  f: [(x, y, z) => (5 * z ** 3 - 3 * z) ** 2 / 4, (x, y, z) => .375 * (x * (5 * z * z - 1)) ** 2, (x, y, z) => .375 * (y * (5 * z * z - 1)) ** 2, (x, y, z) => 3.75 * (z * (x * x - y * y)) ** 2, (x, y, z) => 15 * (x * y * z) ** 2, (x, y) => .625 * (x * (x * x - 3 * y * y)) ** 2, (x, y) => .625 * (y * (3 * x * x - y * y)) ** 2],
};
const cache = new Map();
export function cloud(z, q = 0) {
  const key = z + ',' + q; if (cache.has(key)) return cache.get(key);
  const o = config(z, q), sh = sortedShells(o), nmax = Math.max(1, ...sh.map(s => +s[0])), out = []; let rv = 0;
  for (const s of sh) {
    const n = +s[0], l = s[1], ze = slaterZ(z, o, n, l) / NSTAR[n], c = o[s], outer = n >= nmax - (l === 'd' ? 1 : l === 'f' ? 2 : 0), m = outer ? 1500 : 180, orb = ANG[l];
    if (n === nmax) rv = Math.max(rv, NSTAR[n] / ze * 1.15);
    const filled = Math.min(orb.length, c);                  // сколько орбиталей подоболочки занято (правило Хунда)
    for (let i = 0; i < m; i++) {
      let r = 0; for (let k = 0; k < 2 * n + 1; k++) r -= Math.log(1 - Math.random()); r /= 2 * ze;
      const f = c >= orb.length * 1 ? orb[i % orb.length] : orb[i % filled]; let x, y, w;
      do { w = Math.random() * 2 - 1; const t = Math.random() * 6.2832, u = Math.sqrt(1 - w * w); x = u * Math.cos(t); y = u * Math.sin(t); } while (Math.random() * 1.05 > f(x, y, w));
      out.push(x * r, y * r, w * r, 'spdf'.indexOf(l));
    }
  }
  const res = { p: new Float32Array(out), R: rv || 1, z }; cache.set(key, res); return res;
}
export function drawCloud(cv, z, q, t) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, c = q >= z ? null : cloud(z, q);
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  if (c) {
    const s = Math.min(W, H) * .29 / c.R, ca = Math.cos(t * .5), sa = Math.sin(t * .5), cb = Math.cos(.42), sb = Math.sin(.42), d = W < 250 ? 1.6 : W / 200, col = ['#ffc247', '#3fe0c0', '#ff5a78', '#a78bff'];
    for (let l = 0; l < 4; l++) {
      x.fillStyle = col[l]; x.globalAlpha = W < 250 ? .8 : .42;
      for (let i = l === 0 ? 0 : 0; i < c.p.length; i += 4) { if (c.p[i + 3] !== l) continue; const X = c.p[i] * ca - c.p[i + 1] * sa, Y = c.p[i] * sa + c.p[i + 1] * ca, Z = c.p[i + 2]; x.fillRect(W / 2 + X * s, H / 2 - (Z * cb + Y * sb) * s, d, d); }
    }
  }
  x.globalAlpha = 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, H / 2, W / 130, 0, 7); x.fill();
}
