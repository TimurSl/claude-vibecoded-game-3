// Жизнь звезды. Всё зависит от одного числа: приведённой массы m̂ = M·(G/G₀)^{3/2}.
// Именно так с гравитацией масштабируются и предел Чандрасекара, и минимальная масса звезды:
// максимальная температура ядра, которую допускает давление вырожденных электронов, растёт как (G^{3/2}·M)^{4/3}.
import { qValue } from '../core/nuclear.js';

export const SP = ['H', 'He', 'C', 'N', 'O', 'Ne', 'Mg', 'Si', 'S', 'Fe', 's', 'r'];
export const SP_RU = { H: 'водород', He: 'гелий', C: 'углерод', N: 'азот', O: 'кислород', Ne: 'неон', Mg: 'магний', Si: 'кремний', S: 'сера', Fe: 'железо', s: 'элементы s-процесса', r: 'элементы r-процесса' };
export const SP_COL = { H: '#ff6f86', He: '#ffd98a', C: '#8d96ad', N: '#5f86ff', O: '#3fe0c0', Ne: '#ff9a4d', Mg: '#a6e35f', Si: '#e0b07a', S: '#f2e14c', Fe: '#c96a4a', s: '#b98aff', r: '#ffc247' };
export const PRIMORDIAL = [.752, .248, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const SOLAR = [.7154, .2703, .0025, .0008, .0060, .0013, .0007, .0007, .0004, .0013, 2e-6, 2e-7];
export const metallicity = c => { const s = c.reduce((a, b) => a + b, 0); return s ? Math.max(0, 1 - (c[0] + c[1]) / s) : 0; };

export const NUCLEAR = { on: true, rate: 1, pp: true, cno: true, he: true, heavy: true };
const { min, max, log10, sqrt, exp, random } = Math, clamp = (x, a, b) => min(b, max(a, x));

// Критические массы в массах Солнца. Скорость реакций сдвигает порог слабо: T ∝ ε^(−1/ν), где ν — показатель чувствительности.
export function limits(g, nuc = NUCLEAR, hasC = true) {
  if (g <= 0) return { deut: Infinity, H: Infinity, He: Infinity, C: Infinity, SN: Infinity, chandra: Infinity, tov: Infinity, bh: Infinity, pair: Infinity, pairEnd: Infinity };
  const k = g ** -1.5, r = max(1e-6, nuc.rate), on = nuc.on;
  const H = !on ? Infinity : nuc.pp ? .075 * r ** (-3 / 16) : nuc.cno ? (hasC ? .22 * r ** (-3 / 68) : nuc.he ? 1.1 : Infinity) : Infinity;
  return { deut: on ? .0124 * k * r ** (-3 / 48) : Infinity, H: H * k, He: on && nuc.he ? .47 * k * r ** (-3 / 160) : Infinity, C: on && nuc.heavy ? 8 * k * r ** (-3 / 116) : Infinity, SN: 9 * k, chandra: 1.44 * k, tov: 2.2 * k, bh: 22 * k, pair: 140 * k, pairEnd: 260 * k };
}

// ---------------------------------------------------------------- наблюдаемые величины
const mix = m => clamp(log10(max(m, 1e-9)), 0, 1);                 // 0 у солнцеподобных, 1 у массивных
export function mainSequence(m, g = 1, rate = 1) {
  const e = 7 - 3 * mix(m);                                        // L ∝ G⁷ при крамерсовой непрозрачности (Теллер, 1948), G⁴ при томсоновской
  const L = (m < .43 ? .23 * m ** 2.3 : m < 2 ? m ** 4 : m < 55 ? 1.4 * m ** 3.5 : 32000 * m) * g ** e;
  const u = mix(m / 1.0), R = (m < 1 ? m ** .8 : m ** .57) * g ** (-.43 + 1.08 * u) * rate ** (.143 - .093 * u);
  const Tc = 1.57e7 * (m < 1 ? m ** .5 : m ** .3) * g ** (1.43 - 1.08 * u) * rate ** (-.143 + .093 * u);
  const life = 1e10 * m / L * (m < .35 ? 8 : m > 10 ? 1.5 : 1);     // лет; маленькие звёзды перемешиваются целиком и сжигают весь водород
  return { L, R, Tc, T: teff(L, R), life };
}
export const teff = (L, R) => 5772 * (L / (R * R)) ** .25;
export const radius = (L, T) => sqrt(L) * (5772 / T) ** 2;
export function spectral(T) {
  const b = [[30000, 'O'], [10000, 'B'], [7500, 'A'], [6000, 'F'], [5200, 'G'], [3700, 'K'], [2400, 'M'], [1300, 'L'], [600, 'T'], [0, 'Y']], i = b.findIndex(x => T >= x[0]), hi = i ? b[i - 1][0] : 50000;
  return b[i][1] + clamp(Math.floor(10 * (hi - T) / (hi - b[i][0])), 0, 9);
}
// Доля энергии CNO-цикла (Kippenhahn & Weigert): при T ядра выше ~18 МК он обгоняет pp-цепочку.
export function cnoShare(Tc, X, Zcno, nuc = NUCLEAR) {
  const t = (Tc / 1e9) ** (1 / 3), pp = nuc.pp ? 2.4e4 * X * X * exp(-3.38 / t) : 0, cn = nuc.cno ? 1.5e25 * X * Zcno * exp(-15.228 / t) : 0;
  return pp + cn ? cn / (pp + cn) : 0;
}

// ---------------------------------------------------------------- стадии
export const STAGES = {
  planet: 'планета', proto: 'протозвезда', bd: 'коричневый карлик', ms: 'главная последовательность', rgb: 'красный гигант', hb: 'горение гелия', agb: 'асимптотический гигант', pn: 'сброс оболочки',
  c: 'горение углерода', ne: 'горение неона', o: 'горение кислорода', si: 'горение кремния', wd: 'белый карлик', ns: 'нейтронная звезда', bh: 'чёрная дыра',
};
const Q = (L, R) => qValue(L, R), H1 = [1, 1], A = [2, 4], C12 = [6, 12], O16 = [8, 16], NE = [10, 20], MG = [12, 24], SI = [14, 28], NI = [28, 56];
export const BURN = {
  pp: { n: 'pp-цепочка', eq: '4 ¹H → ⁴He + 2e⁺ + 2ν', Q: Q([H1, H1, H1, H1], [A]), T: 4e6 },
  cno: { n: 'CNO-цикл', eq: '¹²C + 4 ¹H → ¹²C + ⁴He + 2e⁺ + 2ν', Q: Q([H1, H1, H1, H1], [A]), T: 1.7e7 },
  d: { n: 'горение дейтерия', eq: '²H + ¹H → ³He + γ', Q: Q([[1, 2], H1], [[2, 3]]), T: 1e6 },
  he: { n: 'тройной альфа-процесс', eq: '3 ⁴He → ¹²C + γ', Q: Q([A, A, A], [C12]), T: 1e8 },
  he2: { n: 'захват альфа-частицы', eq: '¹²C + ⁴He → ¹⁶O + γ', Q: Q([C12, A], [O16]), T: 1.8e8 },
  c: { n: 'горение углерода', eq: '¹²C + ¹²C → ²⁰Ne + ⁴He', Q: Q([C12, C12], [NE, A]), T: 6e8 },
  ne: { n: 'горение неона', eq: '2 ²⁰Ne → ¹⁶O + ²⁴Mg', Q: Q([NE, NE], [O16, MG]), T: 1.2e9 },
  o: { n: 'горение кислорода', eq: '¹⁶O + ¹⁶O → ²⁸Si + ⁴He', Q: Q([O16, O16], [SI, A]), T: 1.5e9 },
  si: { n: 'горение кремния', eq: '²⁸Si + 7 ⁴He → ⁵⁶Ni', Q: Q([SI, A, A, A, A, A, A, A], [NI]), T: 2.7e9 },
};

let UID = 1;
export class Star {
  constructor(m, comp, o = {}) {
    Object.assign(this, { id: UID++, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, spin: .3, age: 0, p: 0, stage: 'proto', born: 0, flash: 0, name: '' }, o);
    const s = comp.reduce((a, b) => a + b, 0) || 1; this.comp = comp.map(v => v / s * m); this.m = m; this.core = 0; this.burnt = 0; this.L = .01; this.R = 1; this.T = 1000; this.Tc = 1e4; this.rgb = 0; this.trail = [];
  }
  frac(i) { return this.comp[i] / this.m; }
  add(m, comp) { const s = comp.reduce((a, b) => a + b, 0) || 1; for (let i = 0; i < SP.length; i++) this.comp[i] += comp[i] / s * m; this.m += m; }
  get Z() { return metallicity(this.comp); }
  get compact() { return this.stage === 'wd' || this.stage === 'ns' || this.stage === 'bh'; }
  get burning() { return ['ms', 'rgb', 'hb', 'agb', 'c', 'ne', 'o', 'si'].includes(this.stage); }
}
const go = (s, stage) => { s.stage = stage; s.p = 0; s.flash = 1; };
// Превращение вещества: m масс Солнца вида a становятся видом b.
const burn = (s, a, b, m) => { const i = SP.indexOf(a), k = min(s.comp[i], max(0, m)); s.comp[i] -= k; s.comp[SP.indexOf(b)] += k; return k; };

// Реальные длительности стадий, лет (Woosley et al., 2002, звезда 15 M☉), и время на экране, с.
export function stageYears(s, g, nuc) {
  const M = mainSequence(s.m, g, nuc.rate), mh = s.m * g ** 1.5, f = clamp(mh / 15, .5, 4);
  return { proto: 3e7 * s.m ** -2.5 * g ** -1, ms: M.life, rgb: M.life * (mh > 2.3 ? .004 : .1), hb: M.life * .11, agb: M.life * .002, pn: 2e4, c: 2000 / f ** 2, ne: .7 / f, o: 2.6 / f, si: .05 / f }[s.stage] ?? 1e10;
}
const SCREEN = { proto: 7, rgb: 9, hb: 11, agb: 9, pn: 4, c: 7, ne: 5, o: 5.5, si: 5 };
const screenTime = (s, yr) => s.stage === 'ms' ? clamp(95 * (yr / 1e10) ** .24, 9, 400) : SCREEN[s.stage] || 10;

// Один шаг. Возвращает список событий: вспышки, сбросы вещества, превращения.
export function evolve(s, dt, g, nuc = NUCLEAR) {
  const ev = [], hasC = s.frac(2) + s.frac(4) > 1e-6, lim = limits(g, nuc, hasC), m = s.m; s.flash = max(0, s.flash - dt * .6);
  const yr = stageYears(s, g, nuc), adv = d => { s.p += d; s.age += yr * d; };
  const lerpTo = (k, v, r = 2.2) => { s[k] *= (v / s[k]) ** min(1, dt * r); };
  if (g < .02 && !s.compact && s.stage !== 'planet') { ev.push({ k: 'disperse', s }); return ev; }           // без тяготения давление разносит звезду

  if (s.stage === 'planet' || s.stage === 'bd') {
    s.age += dt * 2e8; const target = m >= lim.H ? 'proto' : m >= lim.deut || (!nuc.on && m > .0124 * g ** -1.5) ? 'bd' : 'planet';
    if (target !== s.stage) { go(s, target); ev.push({ k: 'stage', s }); }
    const bd = s.stage === 'bd'; lerpTo('T', bd ? 900 + 1900 * exp(-s.p) : 120 + 700 * exp(-s.p * 2), .8); s.p += dt * .05;
    lerpTo('R', m < 3e-5 ? .009 * (m / 3e-6) ** .27 : .1, 1.5); s.L = s.R ** 2 * (s.T / 5772) ** 4; lerpTo('Tc', max(3e3, bd ? 3e6 * (m * g ** 1.5 / .05) ** 1.33 : 2e4 * (m * g / .001)), 1); return ev;
  }
  if (s.stage === 'proto') {
    adv(dt / SCREEN.proto * clamp(sqrt(g), .4, 3) * clamp(m ** .4, .6, 4)); const M = mainSequence(m, g, nuc.rate), k = (1 - min(1, s.p)) ** 2;
    s.R = M.R * (1 + 5 * k); s.T = max(2600, M.T * (1 - k) + 3600 * k); s.L = s.R ** 2 * (s.T / 5772) ** 4; s.Tc = M.Tc * (.04 + .96 * (1 - k)) * (m < lim.H ? min(1, (m / min(lim.H, .075 * g ** -1.5)) ** 1.33) : 1);
    if (s.p >= 1) {
      if (m >= lim.H) { go(s, 'ms'); s.x0 = s.comp[0]; ev.push({ k: 'ignite', s }); } else if (m < (isFinite(lim.H) ? lim.H : .075 * g ** -1.5)) { go(s, 'bd'); ev.push({ k: 'stage', s }); } else ev.push(...collapse(s, g, nuc, 'dark'));   // реакции запрещены: сжатие уже ничто не остановит
    }
    return ev;
  }
  if (s.stage === 'ms') {
    if (m < lim.H * .97) { go(s, m < lim.deut ? 'planet' : 'bd'); ev.push({ k: 'quench', s }); return ev; }
    const M = mainSequence(m, g, nuc.rate), d = dt / screenTime(s, M.life); adv(d); s.x0 ??= s.comp[0];
    const f = m < .35 ? .95 : clamp(.1 + .28 * mix(m), .1, .45); burn(s, 'H', 'He', s.x0 * f * d);
    s.cno = cnoShare(M.Tc * (1 + .25 * s.p), max(.05, .72 * (1 - s.p)), s.frac(2) + s.frac(3) + s.frac(4) * .3, nuc); if (s.cno > .02) burn(s, 'C', 'N', s.comp[2] * .5 * d * s.cno);
    s.L = M.L * (.72 + .75 * s.p); s.R = M.R * (.9 + .35 * s.p + (m > 3 ? .7 : .1) * s.p ** 3); s.T = teff(s.L, s.R); s.Tc = M.Tc * (1 + .25 * s.p); s.core = f * s.p;
    if (s.p >= 1) { s.core = f; if (m < .35 * g ** -1.5) ev.push(...collapse(s, g, nuc, 'helium')); else { go(s, 'rgb'); s.L0 = s.L; ev.push({ k: 'stage', s }); } }
    return ev;
  }
  const mh = m * g ** 1.5, big = mh >= 8;
  if (s.stage === 'rgb') {
    adv(dt / SCREEN.rgb); const e = min(1, s.p) ** 1.4, L1 = big ? s.L0 * 1.35 : max(s.L0 * 1.5, 2300 * g ** 2); s.L = s.L0 * (L1 / s.L0) ** e; s.T = teffPath(s, big ? 3600 : 3300, e); s.R = radius(s.L, s.T); s.Tc = 3e7 * (3.6) ** e; s.core = min(.35, s.core + dt * .01); burn(s, 'H', 'He', m * .02 * dt / SCREEN.rgb);
    if (s.p >= 1) { if (m >= lim.He) { const flash = mh < 2.3; go(s, 'hb'); s.he0 = s.comp[1]; s.L0 = big ? s.L : max(50, s.L * .03); if (flash) ev.push({ k: 'heflash', s }); else ev.push({ k: 'stage', s }); } else ev.push(...collapse(s, g, nuc, 'helium')); }
    return ev;
  }
  if (s.stage === 'hb') {
    const d = dt / SCREEN.hb; adv(d); lerpTo('L', s.L0 * 1.1, 1.4); lerpTo('T', big ? (mh > 40 ? 45000 : 4200) : mh > 3 ? 7500 : 4900, 1.2); s.R = radius(s.L, s.T); s.Tc = 1.3e8 + 9e7 * s.p; const c = m * clamp(.12 + .12 * mix(m / 2), .1, .3) * d; burn(s, 'He', 'C', c * .45); burn(s, 'He', 'O', c * .55); burn(s, 'H', 'He', c * .5);
    if (s.p >= 1) { s.L0 = s.L; go(s, m >= lim.C ? 'c' : big ? 'pn' : 'agb'); if (s.stage === 'pn' && big) { ev.push(...collapse(s, g, nuc, 'co')); return ev; } ev.push({ k: 'stage', s }); }
    return ev;
  }
  if (s.stage === 'agb') {
    adv(dt / SCREEN.agb); const e = min(1, s.p), pulse = 1 + .28 * Math.sin(s.p * 44); s.L = s.L0 * (max(s.L0 * 2, 6000 * mh ** 1.2) / s.L0) ** e * pulse; s.T = teffPath(s, 2900, e); s.R = radius(s.L, s.T); s.Tc = 2.2e8; const d = dt / SCREEN.agb; burn(s, 'He', 'C', m * .006 * d); burn(s, 'C', 'N', m * .001 * d); if (s.frac(9) > 1e-6) burn(s, 'Fe', 's', m * 6e-6 * max(1, mh) * d);
    ev.push({ k: 'wind', s, m: m * .12 * d }); if (s.p >= 1) { go(s, 'pn'); ev.push(...collapse(s, g, nuc, 'agb')); } return ev;
  }
  const ON = { c: ['ne', 'C', 'Ne', 'Mg', 8e8, .04], ne: ['o', 'Ne', 'O', 'Mg', 1.5e9, .015], o: ['si', 'O', 'Si', 'S', 1.95e9, .02], si: ['', 'Si', 'Fe', 'Fe', 3.4e9, .02] }[s.stage];
  if (ON) {
    const d = dt / SCREEN[s.stage]; adv(d); s.Tc += (ON[4] - s.Tc) * min(1, dt * 2); lerpTo('T', mh > 40 ? 60000 : 3500, .5); lerpTo('L', s.L0 * 1.15, .6); s.R = radius(s.L, s.T); burn(s, ON[1], ON[2], m * ON[5] * .7 * d); burn(s, ON[1], ON[3], m * ON[5] * .3 * d);
    if (s.p >= 1) { if (s.stage === 'o' && m >= lim.pair && m < lim.pairEnd) { ev.push(pairInstability(s)); return ev; } if (ON[0]) { go(s, ON[0]); ev.push({ k: 'stage', s }); } else ev.push(...collapse(s, g, nuc, 'iron')); }
    return ev;
  }
  // компактные остатки
  s.age += dt * 1e8; s.p += dt;
  if (s.stage === 'wd') { s.R = .0126 * (max(.02, m * g ** 1.5) / .6) ** (-1 / 3) * g ** -.5 * sqrt(max(.02, 1 - (m / lim.chandra) ** (4 / 3))); lerpTo('T', 9000, .04); s.L = s.R ** 2 * (s.T / 5772) ** 4; lerpTo('Tc', 1.2e7, .1); if (m >= lim.chandra) ev.push(...(s.comp[2] + s.comp[4] > m * .4 && nuc.on && nuc.heavy ? [thermonuclear(s)] : toNeutron(s, g))); } else if (s.stage === 'ns') { s.R = 1.7e-5; lerpTo('T', 6e5, .05); s.L = s.R ** 2 * (s.T / 5772) ** 4; s.Tc = 1e9; if (m >= lim.tov) { go(s, 'bh'); s.L = 1e-9; s.T = 1; ev.push({ k: 'bh', s }); } } else { s.R = 4.24e-6 * m * g; s.Tc = 0; s.T = 1; }
  if (s.stage !== 'bh' && g < .02) ev.push({ k: 'disperse', s });
  return ev;
}
const teffPath = (s, T, e) => { s.T0 = s.p < .02 || !s.T0 ? s.T : s.T0; return s.T0 * (T / s.T0) ** e; };

// ---------------------------------------------------------------- смерть
const pack = (s, mEj, heavy) => {           // состав выброса: новые элементы плюс вещество оболочки
  const out = new Array(SP.length).fill(0); let h = 0; for (const [k, v] of Object.entries(heavy)) h += v;
  const q = h > mEj * .85 ? mEj * .85 / h : 1; for (const [k, v] of Object.entries(heavy)) out[SP.indexOf(k)] += v * q; h *= q;
  const env = s.comp.map((v, i) => i < 2 ? v : v * .25), t = env.reduce((a, b) => a + b, 0) || 1; env.forEach((v, i) => { out[i] += v / t * (mEj - h); }); return out;
};
const remnant = (s, m, comp) => { const f = s.m; s.m = m; const t = comp.reduce((a, b) => a + b, 0); s.comp = comp.map(v => v / t * m); s.lost = f - m; };
export function yieldsSN(mh) {              // массы новых элементов, M☉ (приближение к таблицам Nomoto et al., 2006)
  const x = max(0, mh - 9); return { He: .22 * mh, C: .02 * mh ** .9, N: .003 * mh, O: .03 + .085 * x ** 1.12, Ne: .008 + .021 * x ** 1.12, Mg: .004 + .007 * x ** 1.1, Si: .06 + .003 * mh, S: .025 + .0015 * mh, Fe: .072, s: 8e-7 * mh, r: 2e-6 };
}
export function collapse(s, g, nuc, why) {
  const lim = limits(g, nuc), m = s.m, mh = m * g ** 1.5, k = g ** -1.5;
  if (why === 'iron') {
    const y = yieldsSN(mh); for (const e in y) y[e] *= m / mh;
    if (mh >= 260 || mh >= 45 && mh < 140) { const mr = m * (mh > 200 ? .98 : .55); const ej = pack(s, m - mr, { He: (m - mr) * .4 }); remnant(s, mr, SP.map((_, i) => i === 9 ? 1 : 0)); go(s, 'bh'); s.T = 1; s.L = 1e-9; return [{ k: 'failed', s, ej, m: s.lost }]; }
    const bh = mh >= 22, mr = min(m * .6, bh ? (2.4 + .28 * (mh - 22)) * k : clamp(1.25 + .03 * (mh - 9), 1.25, 1.85) * k), ej = pack(s, m - mr, bh ? { ...y, Fe: y.Fe * .5 } : y); remnant(s, mr, SP.map((_, i) => i === 9 ? 1 : 0)); go(s, bh ? 'bh' : 'ns'); s.T = bh ? 1 : 3e6; s.spin = 3 + 5 * random(); return [{ k: 'sn2', s, ej, m: s.lost, bh }];
  }
  if (why === 'agb') { const mr = clamp((.109 * mh + .394) * k, 0, min(m * .9, lim.chandra * .97)), ej = pack(s, m - mr, { He: .03 * m, C: .004 * m, N: .003 * m, s: 4e-6 * m }); remnant(s, mr, [0, .01, .45, 0, .54, 0, 0, 0, 0, 0, 0, 0]); go(s, 'wd'); s.T = 9e4; s.Tc = 1e8; return [{ k: 'pn', s, ej, m: s.lost }]; }
  if (why === 'helium') { const mr = min(m * .97, max(m * (m < .5 * k ? .97 : .45), .12 * k)); const ej = pack(s, m - mr, {}); const he = m >= lim.chandra * 2.4; if (he) return toRemnant(s, g, ej, m - mr, mr); remnant(s, mr, [.02, .98, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); go(s, 'wd'); s.T = 5e4; return [{ k: 'pn', s, ej, m: s.lost }]; }
  if (why === 'co') { const mr = m * .35, ej = pack(s, m - mr, { He: .1 * m, C: .02 * m, O: .02 * m }); return toRemnant(s, g, ej, m - mr, mr); }
  // 'dark': термоядерные реакции выключены
  if (m < lim.chandra * 1.0) { go(s, 'wd'); s.T = 3e4; return [{ k: 'darkwd', s }]; }
  return toRemnant(s, g, pack(s, m * .1, {}), m * .1, m * .9);
}
function toRemnant(s, g, ej, me, mr) { const t = 2.2 * g ** -1.5; remnant(s, mr, SP.map((_, i) => i === 9 ? 1 : 0)); go(s, mr > t ? 'bh' : 'ns'); s.T = mr > t ? 1 : 3e6; s.spin = 5; return [{ k: 'dark', s, ej, m: me }]; }
function toNeutron(s, g) { const me = s.m * .02, ej = pack(s, me, { Fe: me * .3 }); s.m -= me; go(s, s.m > 2.2 * g ** -1.5 ? 'bh' : 'ns'); s.T = s.stage === 'bh' ? 1 : 3e6; s.spin = 8; s.comp = SP.map((_, i) => i === 9 ? s.m : 0); return [{ k: 'aic', s, ej, m: me }]; }
export function thermonuclear(s) { const m = s.m, f = { C: .03, O: .10, Ne: .01, Mg: .02, Si: .16, S: .08, Fe: .60 }, ej = SP.map(k => (f[k] || 0) * m); return { k: 'sn1a', s, ej, m, gone: true }; }
export function pairInstability(s) { const m = s.m, f = { H: .08, He: .32, C: .02, O: .26, Ne: .03, Mg: .03, Si: .12, S: .05, Fe: .09 }; return { k: 'pisn', s, ej: SP.map(k => (f[k] || 0) * m), m, gone: true }; }

// Столкновение двух тел: a остаётся, b исчезает.
export function merge(a, b, g, nuc = NUCLEAR) {
  const lim = limits(g, nuc), M = a.m + b.m, pair = [a.stage, b.stage].sort().join('+'), ka = a.compact, kb = b.compact;
  const sum = () => { for (let i = 0; i < SP.length; i++) a.comp[i] += b.comp[i]; a.m = M; };
  if (a.stage === 'bh' || b.stage === 'bh') { const loss = pair === 'bh+bh' ? .05 * min(a.m, b.m) : 0; sum(); a.m -= loss; a.stage = 'bh'; a.T = 1; a.flash = 1; return { k: pair === 'bh+bh' ? 'gw' : 'swallow', s: a, b }; }
  if (pair === 'ns+ns') { const me = .04 * M; sum(); a.m -= me; a.stage = a.m > lim.tov ? 'bh' : 'ns'; a.T = a.stage === 'bh' ? 1 : 5e6; a.flash = 1; const ej = SP.map(k => ({ r: me * .9, Fe: me * .05, s: me * .05 })[k] || 0); return { k: 'kilonova', s: a, b, ej, m: me }; }
  if (pair === 'wd+wd' && M >= lim.chandra) { sum(); return a.comp[2] + a.comp[4] > M * .4 && nuc.on && nuc.heavy ? thermonuclear(a) : { ...toNeutron(a, g)[0] }; }
  if (ka !== kb || pair === 'ns+wd') { const c = ka ? a : b; if (!ka) { a.stage = b.stage; a.R = b.R; a.T = b.T; a.spin = b.spin; } const keep = ka && kb ? 1 : .35, me = (M - c.m) * (1 - keep), eaten = ka ? b : a, ej = eaten.comp.map(v => v * (1 - keep)); const st = c.stage; a.comp = a.comp.map((v, i) => (ka ? v : b.comp[i]) + eaten.comp[i] * keep); a.m = M - me; a.stage = st; a.flash = 1; return { k: 'tidal', s: a, b, ej, m: me }; }
  const young = a.stage === 'planet' && b.stage === 'planet'; sum(); if (!young && a.stage !== 'proto') { if (b.m > a.m * .3 || a.stage === 'planet' || a.stage === 'bd') { a.stage = a.m < lim.H ? a.stage : 'proto'; a.p = .3; a.x0 = undefined; } } a.flash = 1; return { k: young ? 'impact' : 'merge', s: a, b };
}

// ---------------------------------------------------------------- строение для разреза: слои от центра, радиус условный
export function layers(s) {
  const l = (r, sp, n, hot = 0) => ({ r, sp, n, hot }), z = s.stage;
  if (z === 'planet') return s.m < 3e-5 ? [l(.5, 'Fe', 'железное ядро'), l(.95, 'Si', 'мантия'), l(1, 'O', 'кора')] : [l(.18, 'O', 'ядро из льда и камня'), l(.75, 'H', 'металлический водород'), l(1, 'He', 'молекулярный водород')];
  if (z === 'proto') return [l(.3, 'H', 'горячее ядро', s.p), l(1, 'H', 'сжимающийся газ')]; if (z === 'bd') return [l(.35, 'He', 'вырожденное ядро', .2), l(1, 'H', 'конвективная оболочка')];
  if (z === 'ms') { const c = s.p > .5 ? 'He' : 'H'; return s.m < .35 ? [l(.4, c, 'ядро: водород горит', 1), l(1, 'H', 'вся звезда перемешана')] : s.m < 1.3 ? [l(.25, c, 'ядро: водород горит', 1), l(.71, 'H', 'лучистая зона'), l(1, 'H', 'конвективная зона')] : [l(.3, c, 'конвективное ядро: водород горит', 1), l(1, 'H', 'лучистая зона')]; }
  if (z === 'rgb') return [l(.2, 'He', 'гелиевое ядро'), l(.27, 'H', 'слой: водород горит', 1), l(1, 'H', 'раздутая оболочка')];
  if (z === 'hb') return [l(.18, s.p > .5 ? 'O' : 'C', 'ядро: гелий горит', 1), l(.34, 'He', 'гелиевый слой'), l(.4, 'H', 'слой: водород горит', .8), l(1, 'H', 'оболочка')];
  if (z === 'agb') return [l(.16, 'O', 'ядро из углерода и кислорода'), l(.21, 'He', 'слой: гелий горит', 1), l(.3, 'He', 'гелий'), l(.35, 'H', 'слой: водород горит', .8), l(1, 'H', 'пульсирующая оболочка')];
  const on = [[z === 'si' ? .1 : 0, 'Fe', 'железное ядро'], ['o', 'si'].includes(z) ? [.2, 'Si', z === 'o' ? 'ядро: кислород горит' : 'кремний горит'] : [0], ['ne', 'o', 'si'].includes(z) ? [.32, 'O', z === 'ne' ? 'ядро: неон горит' : 'кислород'] : [0], [.44, 'Ne', z === 'c' ? 'ядро: углерод горит' : 'неон и магний'], [.56, 'C', 'углерод и кислород'], [.7, 'He', 'гелий'], [1, 'H', 'водород']];
  if (['c', 'ne', 'o', 'si'].includes(z)) { let first = true; return on.filter(x => x[0]).map(x => { const h = /горит/.test(x[2]) ? 1 : .15; first = false; return l(x[0], x[1], x[2], h); }); }
  if (z === 'wd') return s.comp[1] > s.m * .5 ? [l(.94, 'He', 'вырожденный гелий'), l(1, 'H', 'водород')] : s.comp[0] > s.m * .5 ? [l(1, 'H', 'вырожденный водород')] : [l(.5, 'O', 'кислородное ядро, местами кристалл'), l(.96, 'C', 'углерод'), l(1, 'He', 'тонкий слой гелия')];
  if (z === 'ns') return [l(.35, 'r', 'внутреннее ядро: возможно, кварки', .3), l(.88, 'N', 'нейтронная жидкость'), l(1, 'Fe', 'железная кора')]; return [];
}
export function reactions(s, nuc = NUCLEAR) {
  const z = s.stage, r = []; if (!nuc.on) return r; const H = () => { const c = s.cno ?? 0; if (nuc.pp && c < .98) r.push([BURN.pp, 1 - c]); if (nuc.cno && c > .02) r.push([BURN.cno, c]); };
  if (z === 'bd') r.push([BURN.d, 1]); if (z === 'ms') H(); if (['rgb', 'hb', 'agb'].includes(z) && nuc.cno) r.push([BURN.cno, .6]); if (['hb', 'agb'].includes(z)) r.push([BURN.he, .5], [BURN.he2, .4]); if (['c', 'ne', 'o', 'si'].includes(z)) r.push([BURN[z], 1]); return r;
}
