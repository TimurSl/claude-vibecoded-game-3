// Термодинамика: фазы, диссоциация, ионизация, направление реакций.
import { EL, MOL, Z_OF, R, kB_eV, RX, isMetal } from './data.js';
import { bondEnergy } from './bonds.js';

export const ATM = 101325;
export const T_MIN = 2.7, T_MAX = 1.2e10, P_MIN = 1e-18, P_MAX = 1e20;   // К, атм

// ---------------------------------------------------------------- диссоциация связи
// ΔG = D − T(ΔS° − R ln P). При распаде одной частицы на две энтропия растёт примерно на 120 Дж/(моль·К).
// Проверка: H₂ при 1 атм → ~3630 К, N₂ → ~7900 К, Cl₂ → ~2000 К: близко к измеренным 50 %.
const DS = 120;
export const dissociationT = (D, P) => D * 1000 / Math.max(25, DS - R * Math.log(P));
export const bondT = (z1, z2, order, P) => dissociationT(bondEnergy(z1, z2, order), P);

// ---------------------------------------------------------------- фазы
// Вещество: { tm, tb, tc, pc, hv, sub }. Кипение — Клапейрон — Клаузиус, теплота испарения по Трутону, если не измерена.
export const props = id => {
  if (MOL[id]) return MOL[id];
  const e = EL[Z_OF[id]];
  return { tm: e.tm, tb: e.tb, el: e.z };
};
export function estimateProps(mass, hbonds) {               // для веществ вне каталога
  const tb = 55 + 14 * Math.sqrt(mass) * (1 + 0.35 * Math.min(4, hbonds));
  return { tm: tb * 0.62, tb, est: 1 };
}
export function boilingT(p, P) {
  const tb = p.tb; if (!tb) return null;
  const Hv = (p.hv ? p.hv * 1000 : 88 * tb) * (p.sub ? 1.25 : 1);
  const inv = 1 / tb - R * Math.log(P) / Hv;
  let t = inv > 0 ? 1 / inv : Infinity;
  const tc = p.tc || tb * 1.6;
  return Math.min(t, tc);
}
// Линия плавления воды: лёд Ih отступает под давлением, а лёд VI–VII плавится уже выше 0 °C (IAPWS R14-08).
const ICE = [[1, 273.15], [600, 268.5], [2045, 251.2], [3400, 256.2], [6240, 273.3], [2.2e4, 355], [5e4, 500], [1e5, 700], [4e5, 1200], [1e6, 2500]];
export function meltingT(p, P, id) {
  if (!p.tm) return id === 'He' && P > 25 ? 1.0 + 0.02 * P ** 0.85 : null;
  if (id === 'H2O' || id === 'D2O') {
    const d = id === 'D2O' ? 3.8 : 0;
    if (P <= 1) return 273.15 + d;
    for (let i = 1; i < ICE.length; i++) if (P <= ICE[i][0]) {
      const [p0, t0] = ICE[i - 1], [p1, t1] = ICE[i];
      return t0 + (t1 - t0) * (Math.log(P / p0) / Math.log(p1 / p0)) + d;
    }
    return 2500;
  }
  if (P <= 1) return p.tm;
  const a = p.tb < 700 ? 3000 : 2e5;                         // Симон — Глатцель, порядок величины
  return Math.min(p.tm * (1 + P / a) ** 0.55, 2e4);
}
export function phase(id, T, P, pr = props(id)) {
  const tb = boilingT(pr, P);
  if (!tb) return 'gas';
  let tm = meltingT(pr, P, id);
  if (T >= tb) {
    const tc = pr.tc || pr.tb * 1.6, pc = pr.pc || 60;
    return T > tc && P > pc ? 'super' : 'gas';
  }
  if (tm === null) return 'liquid';
  if (pr.sub && P < 1.0001) return 'solid';
  return T < tm ? 'solid' : 'liquid';
}
export const PHASE_RU = { solid: 'твёрдое', liquid: 'жидкость', gas: 'газ', super: 'сверхкритический флюид', plasma: 'плазма' };

// Граница графит — алмаз (Berman & Simon): P[ГПа] = 0,71 + 0,0027·T
export const diamondP = T => (0.71 + 0.0027 * T) * 1e9 / ATM;
export function allotrope(z, T, P) {
  if (z === 6) return P > diamondP(T) ? 'алмаз' : 'графит';
  if (z === 50) return T < 286 ? 'серое олово (α)' : 'белое олово (β)';
  if (z === 26) return T < 1185 ? 'феррит (α-Fe)' : T < 1667 ? 'аустенит (γ-Fe)' : 'δ-железо';
  if (z === 22) return T < 1155 ? 'α-титан' : 'β-титан';
  return null;
}

// ---------------------------------------------------------------- ионизация (уравнение Саха)
export function density(T, P) { return P * ATM / (1.380649e-23 * T) * 1e-6; }     // частиц в см³
export function meanCharge(z, T, P) {
  if (T < 1500) return 0;
  const n = density(T, P), ie = EL[z].ie, kT = kB_eV * T;
  if (n > 3e24 && T > 1e5) return z;                          // атомы «раздавлены»: ионизация давлением
  const A = 4.829e15 * T ** 1.5 / Math.max(n * 0.5, 1);
  let lnw = 0, sum = 1, mean = 0, best = 0, acc = [0];
  for (let i = 0; i < Math.min(z, ie.length || z); i++) {
    lnw += Math.log(A) - (ie[i] ?? 13.6 * (i + 1) ** 2) / kT;
    acc.push(lnw); if (lnw > best) best = lnw;
  }
  sum = 0;
  acc.forEach((l, i) => { const w = Math.exp(l - best); sum += w; mean += w * i; });
  return mean / sum;
}

// ---------------------------------------------------------------- реакции
export const deltaG = (r, T, P) => r.dH - T * (r.dS - R * r.dn * Math.log(P)) / 1000;     // кДж
export const equilibriumT = (r, P) => { const s = r.dS - R * r.dn * Math.log(P); return r.dH * 1000 / s; };

// Что мешает реакции: { ok, dir, need: [...] }. has(id) — есть ли в камере катализатор.
export function reactionStatus(r, T, P, has, spark = false) {
  const need = [];
  const cat = (r.cat || []).find(has);
  let Tk = Infinity;
  if (r.Tk) Tk = r.Tk;
  if (cat && r.Tc) Tk = Math.min(Tk, r.Tc);
  if (spark && r.spark) Tk = 0;
  // Канал разряда раскалён, а продукты мгновенно остывают: годится любая из двух температур.
  const g = r.nog ? -1 : spark && r.spark ? Math.min(deltaG(r, T, P), deltaG(r, 3000, P)) : deltaG(r, T, P);
  if (r.only === 'spark' && !spark) need.push({ k: 'spark' });
  else if (Tk === Infinity) need.push({ k: 'cat', v: r.cat });
  else if (T < Tk) need.push({ k: 'heat', v: Tk });
  if (r.P && P < r.P) need.push({ k: 'press', v: r.P });
  if (r.Tmax && T > r.Tmax) need.push({ k: 'cool', v: r.Tmax });
  if (r.Pmax && P > r.Pmax) need.push({ k: 'expand', v: r.Pmax });
  if (g > 0) {
    // Ле Шателье: в какую сторону двигать условия
    const s = r.dS - R * r.dn * Math.log(P);
    if (r.dH < 0 || s <= 0) {
      const teq = r.dH < 0 && s < 0 ? r.dH * 1000 / s : 0;
      if (teq > Math.min(Tk, 1e9)) need.push({ k: 'cool', v: teq });
      else if (r.dn < 0) { // нужно давление, при котором ΔG(Tk) = 0
        const t = Math.max(Tk === Infinity ? T : Tk, 1);
        need.push({ k: 'press', v: Math.exp((r.dS - r.dH * 1000 / t) / (R * r.dn)) });
      } else need.push({ k: 'cool', v: teq || T / 2 });
    } else need.push({ k: 'heat', v: r.dH * 1000 / s });
  }
  // не дублируем «нагреть» дважды
  const heat = need.filter(n => n.k === 'heat');
  if (heat.length > 1) { const v = Math.max(...heat.map(x => x.v)); for (const x of heat) need.splice(need.indexOf(x), 1); need.unshift({ k: 'heat', v }); }
  return { ok: need.length === 0, need, g, Tk, cat };
}
// Обратное направление обратимой реакции.
export const REV = RX.filter(r => r.rev).map(r => ({ ...r, l: r.r, r: r.l, dH: -r.dH, dS: -r.dS, dn: -r.dn, back: 1, id: r.id + 1000, n: r.n + ' (обратно)' }));
export const ALL_RX = [...RX, ...REV];

export function blackbody(T) {                                // цвет теплового излучения, [r,g,b] 0..1
  const t = Math.min(40000, Math.max(1000, T)) / 100;
  let r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  let g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755;
  let b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  return [r, g, b].map(v => Math.min(255, Math.max(0, v)) / 255);
}
export { isMetal };
