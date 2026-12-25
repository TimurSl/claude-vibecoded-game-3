// Справочные данные и быстрый доступ к ним.
import elements from '../data/elements.json' with { type: 'json' };
import nuclides from '../data/nuclides.json' with { type: 'json' };
import molecules from '../data/molecules.json' with { type: 'json' };
import reactions from '../data/reactions.json' with { type: 'json' };

export const R = 8.314462618;           // Дж/(моль·К)
export const kB_eV = 8.617333262e-5;    // эВ/К
export const F_kJ = 96.485;             // кДж/моль на 1 эВ
export const HC = 1239.842;             // эВ·нм

export const EL = [null, ...elements];
export const Z_OF = Object.fromEntries(elements.map(e => [e.s, e.z]));

// ---------------------------------------------------------------- нуклиды
const NUC = new Map();
export const ISOTOPES = {};
for (const [z, list] of Object.entries(nuclides)) {
  ISOTOPES[z] = list.map(([a, ex, t, ab, modes]) => {
    const n = {
      z: +z, a, ex, t, ab,
      modes: modes ? modes.split(',').map(m => { const k = m.match(/^(2?[a-z]+?(?:2n)?)([\d.e+-]+)$/); return { m: k[1], w: +k[2] || 1 }; }) : [],
    };
    NUC.set(z + '-' + a, n);
    return n;
  });
}
export const nuclide = (z, a) => NUC.get(z + '-' + a) || null;
// Изотоп по умолчанию: самый распространённый, иначе самый долгоживущий.
export const mainA = z => {
  const l = ISOTOPES[z]; let b = l[0];
  for (const n of l) if ((n.ab || 0) > (b.ab || 0) || (!b.ab && !n.ab && (n.t || Infinity) > (b.t || Infinity))) b = n;
  return b.a;
};
export const MAIN_A = [0, ...elements.map(e => mainA(e.z))];

// ---------------------------------------------------------------- вещества
export const MOL = Object.fromEntries(molecules.map(m => [m.id, m]));
export const MOLECULES = molecules;
export const RX = reactions.map((r, i) => ({ id: i, ...r }));

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sub = n => String(n).replace(/\d/g, d => SUB[d]);
export const sup = n => String(n).replace(/\d/g, d => SUP[d]).replace('-', '⁻').replace('+', '⁺');
export const chargeText = q => q === 0 ? '' : (Math.abs(q) > 1 ? sup(Math.abs(q)) : '') + (q > 0 ? '⁺' : '⁻');
export const isoText = (z, a) => sup(a) + EL[z].s;

// Формулы, у которых принят особый порядок записи.
const FORMULA = {
  NH3: 'NH₃', N2H4: 'N₂H₄', NH4p: 'NH₄⁺', H3Op: 'H₃O⁺', OHm: 'OH⁻', CNm: 'CN⁻', HeHp: 'HeH⁺', ArHp: 'ArH⁺', OCS: 'OCS', HCN: 'HCN', C2N2: '(CN)₂',
  CH3OH: 'CH₃OH', C2H5OH: 'C₂H₅OH', CH3OCH3: 'CH₃OCH₃', CH2O: 'CH₂O', CH3CHO: 'CH₃CHO', CH3COCH3: '(CH₃)₂CO', HCOOH: 'HCOOH', CH3COOH: 'CH₃COOH',
  HOCH2CHO: 'HOCH₂CHO', CH3SH: 'CH₃SH', CH3CN: 'CH₃CN', CH3NH2: 'CH₃NH₂', HCONH2: 'HCONH₂', CONH22: 'CO(NH₂)₂', C2H8N2: '(CH₃)₂N₂H₂',
  NH2OH: 'NH₂OH', HNO2: 'HNO₂', HNO3: 'HNO₃', H2CO3: 'H₂CO₃', H2SO3: 'H₂SO₃', H2SO4: 'H₂SO₄', H3PO4: 'H₃PO₄', HOCl: 'HClO', HClO3: 'HClO₃', HClO4: 'HClO₄',
  CaOH2: 'Ca(OH)₂', NaOH: 'NaOH', KOH: 'KOH', NaHCO3: 'NaHCO₃', Na2CO3: 'Na₂CO₃', CaCO3: 'CaCO₃', KNO3: 'KNO₃', CuSO4: 'CuSO₄',
  Gly: 'C₂H₅NO₂', Ala: 'C₃H₇NO₂', Adenine: 'C₅H₅N₅', Uracil: 'C₄H₄N₂O₂', Ribose: 'C₅H₁₀O₅', Glucose: 'C₆H₁₂O₆', Caffeine: 'C₈H₁₀N₄O₂', D2O: 'D₂O', D2: 'D₂',
};
export const formula = id => FORMULA[id] || MOL[id]?.f || (MOL[id] ? sub(id) : id);
// Название и формула любой «монеты» реакции: молекулы или простого вещества из атомов.
export const speciesName = id => MOL[id] ? MOL[id].n : EL[Z_OF[id]].n;

export function hill(counts, q = 0) {   // {z: n} → формула по Хиллу
  const e = Object.entries(counts).map(([z, n]) => [EL[z].s, n]);
  const hasC = e.some(x => x[0] === 'C');
  const key = s => hasC ? (s === 'C' ? '0' : s === 'H' ? '1' : '2' + s) : null;
  e.sort((x, y) => hasC ? (key(x[0]) < key(y[0]) ? -1 : 1) : (EL[Z_OF[x[0]]].en || 9) - (EL[Z_OF[y[0]]].en || 9));
  return e.map(([s, n]) => s + (n > 1 ? sub(n) : '')).join('') + chargeText(q);
}
export const isMetal = z => {
  if (!z) return false;
  const s = EL[z].ser;
  return /metals|Lanthan|Actin/i.test(s) && !/Nonmetals/i.test(s) && !/Metalloids/i.test(s);
};
