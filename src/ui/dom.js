import { EL, formula, isoText, MAIN_A, MOL, Z_OF } from '../core/data.js';
import { wavelengthRGB } from '../render/chamberView.js';

export function h(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  if (attrs != null && (attrs.nodeType || typeof attrs !== 'object' || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') for (const s in v) e.style.setProperty(s, v[s]); else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
// Юникодные индексы превращаем в <sub>/<sup>: тогда цифры рисует основной шрифт, а не запасной.
const RUN = /([₀-₉]+)|([⁰¹²³⁴-⁹⁺⁻]+)/g, PLAIN = '₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻', TO = '01234567890123456789+−', norm = t => [...t].map(c => TO[PLAIN.indexOf(c)]).join('');
function rich(t) {
  if (!/[₀-₉⁰¹²³⁴-⁹⁺⁻]/.test(t)) return [t]; const o = []; let i = 0;
  for (const m of t.matchAll(RUN)) { if (m.index > i) o.push(t.slice(i, m.index)); const e = document.createElement(m[1] ? 'sub' : 'sup'); e.textContent = norm(m[0]); o.push(e); i = m.index + m[0].length; }
  if (i < t.length) o.push(t.slice(i)); return o;
}
function add(e, kids) { for (const c of kids.flat(4)) if (c != null && c !== false && c !== true && c !== '') e.append(...(c.nodeType ? [c] : e.tagName === 'OPTION' ? [String(c)] : rich(String(c)))); }
export function fill(e, ...kids) { e.replaceChildren(); add(e, kids); return e; }
export const $ = s => document.querySelector(s);
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const pow10 = e => '10' + String(e).replace('-', '⁻').replace(/\d/g, d => SUP[d]);
const num = (v, p = 3) => String(+v.toPrecision(p)).replace('.', ',');
export function sci(v, p = 2) { const e = Math.floor(Math.log10(v)), m = +(v / 10 ** e).toPrecision(p); return (m === 1 ? '' : num(m) + '·') + pow10(e); }
export function fmtT(T) {
  if (T >= 1e9) return num(T / 1e9) + ' млрд К'; if (T >= 1e6) return num(T / 1e6) + ' млн К'; if (T >= 1e4) return Math.round(T).toLocaleString('ru-RU') + ' К';
  return (T < 10 ? num(T, 2) : Math.round(T)) + ' К';
}
export const fmtC = T => { const c = Math.round(T - 273.15); return (c < 0 ? '−' + -c : c) + ' °C'; };
export const fmtTC = T => T < 6000 ? `${fmtT(T)} (${fmtC(T)})` : fmtT(T);
export function fmtP(P) { if (P >= 1e5) return sci(P) + ' атм'; if (P >= .01) return num(P, P >= 100 ? 3 : 2) + ' атм'; if (P > 1e-14) return sci(P) + ' атм'; return sci(P) + ' атм'; }
export const spName = id => id === 'n' ? 'n' : MOL[id] ? formula(id) : id;
export const equation = (r, hide) => { const s = o => Object.entries(o).map(([k, n]) => (n > 1 ? n : '') + spName(k)).join(' + '); return s(r.l) + (r.rev || r.back ? ' ⇌ ' : ' → ') + (hide ? '?' : s(r.r)); };
export const nucEq = (L, Rr, lep) => { const s = l => { const c = {}; for (const [z, a] of l) { const k = z ? isoText(z, a) : 'n'; c[k] = (c[k] || 0) + 1; } return Object.entries(c).map(([k, n]) => (n > 1 ? n + '·' : '') + k).join(' + '); }; return s(L) + ' → ' + s(Rr) + (lep ? ' + ' + lep : ''); };

// Полоска настоящих линий испускания: штрих-код элемента.
export function spectrum(cv, zs) {
  const W = cv.width, H = cv.height, x = cv.getContext('2d'); x.clearRect(0, 0, W, H); x.fillStyle = '#04050b'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  for (const z of zs) for (const nm of (EL[z]?.l || [])) {
    const p = (nm - 380) / 400 * W, c = wavelengthRGB(nm).map(v => Math.round(v * 255)), g = x.createLinearGradient(p - W / 60, 0, p + W / 60, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(${c},.35)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(p - W / 60, 0, W / 30, H); x.fillStyle = `rgb(${c})`; x.fillRect(p - Math.max(.6, W / 500), 0, Math.max(1.2, W / 250), H);
  }
  x.globalCompositeOperation = 'source-over';
}
export { num, EL, MAIN_A, Z_OF };
