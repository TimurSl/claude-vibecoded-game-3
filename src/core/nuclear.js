// Ядерная физика. Все Q — из измеренных масс нуклидов (AME), периоды полураспада — NUBASE.
import { EL, nuclide, ISOTOPES, isoText } from './data.js';

const KT = 8.617333262e-11;              // МэВ/К
const EX_N = 8.071, EX_P = 7.289, EX_A = 2.425;
export const N = [0, 1];                 // нейтрон как [Z, A]

const BW = (z, a) => {                   // формула Вайцзеккера: избыток массы, МэВ
  const n = a - z, d = a % 2 ? 0 : z % 2 ? -1 : 1;
  const B = 15.75 * a - 17.8 * a ** (2 / 3) - 0.711 * z * (z - 1) / a ** (1 / 3) - 23.7 * (a - 2 * z) ** 2 / a + d * 11.18 / Math.sqrt(a);
  return z * EX_P + n * EX_N - B;
};
export function excess(z, a) {
  if (z === 0) return a * EX_N;
  const e = nuclide(z, a);
  if (e) return e.ex;
  const l = ISOTOPES[z];
  if (!l) return BW(z, a);
  let c = l[0]; for (const n of l) if (Math.abs(n.a - a) < Math.abs(c.a - a)) c = n;
  return BW(z, a) + c.ex - BW(z, c.a);   // экстраполяция от ближайшего известного изотопа
}
export const qValue = (L, Rr) => L.reduce((s, [z, a]) => s + excess(z, a), 0) - Rr.reduce((s, [z, a]) => s + excess(z, a), 0);
export const binding = (z, a) => (z * EX_P + (a - z) * EX_N - excess(z, a)) / a;       // МэВ на нуклон
export const Sn = (z, a) => excess(z, a - 1) + EX_N - excess(z, a);
export const Sp = (z, a) => z < 2 ? Infinity : excess(z - 1, a - 1) + EX_P - excess(z, a);
export const Sa = (z, a) => z < 3 ? Infinity : excess(z - 2, a - 4) + EX_A - excess(z, a);

// ---------------------------------------------------------------- термоядерный синтез
// Показатель Гамова τ = 42,46·(Z₁²Z₂²μ/T₆)^⅓. Реакция «загорается», когда τ падает примерно до 57.
// Формула даёт 13,7 МК для ¹²C+p, 178 МК для ¹²C+α, 338 МК для ¹⁶O+α — как в моделях звёзд.
export const ignitionT = (z1, a1, z2, a2) => 0.413e6 * z1 * z1 * z2 * z2 * (a1 * a2 / (a1 + a2));

const ch = (name, out, w = 1, extra) => ({ name, out, w, ...extra });
const k2 = (z1, a1, z2, a2) => z1 < z2 || (z1 === z2 && a1 <= a2) ? `${z1},${a1}+${z2},${a2}` : `${z2},${a2}+${z1},${a1}`;
const TN = {
  '1,1+1,1': { T: 8e6, P: 1e9, slow: 1, c: [ch('pp-цепочка: первый шаг', [[1, 2]], 1, { lep: 'e⁺ + ν' })] },
  '1,2+1,2': { T: 3e6, P: 1, c: [ch('слияние дейтерия', [[2, 3], [0, 1]]), ch('слияние дейтерия', [[1, 3], [1, 1]])] },
  '1,2+1,3': { T: 5e6, P: 1, c: [ch('дейтерий-тритиевый синтез', [[2, 4], [0, 1]])] },
  '1,3+1,3': { T: 5e6, P: 1, c: [ch('слияние трития', [[2, 4], [0, 1], [0, 1]])] },
  '1,2+2,3': { T: 1.5e7, P: 1, c: [ch('дейтерий и гелий-3', [[2, 4], [1, 1]])] },
  '2,3+2,3': { T: 1e7, P: 1e6, c: [ch('pp-цепочка: рождение гелия-4', [[2, 4], [1, 1], [1, 1]])] },
  '1,1+3,7': { T: 2.5e6, P: 1e6, c: [ch('горение лития', [[2, 4], [2, 4]])] },
  '1,1+3,6': { T: 2e6, P: 1e6, c: [ch('горение лития-6', [[2, 3], [2, 4]])] },
  '1,2+3,6': { T: 3e6, P: 1, c: [ch('дейтерид лития', [[2, 4], [2, 4]])] },
  '1,1+4,9': { T: 4e6, P: 1e6, c: [ch('горение бериллия', [[3, 6], [2, 4]])] },
  '1,1+5,11': { T: 6e6, P: 1e6, c: [ch('протон и бор: три альфа', [[2, 4], [2, 4], [2, 4]])] },
  '1,1+5,10': { T: 6e6, P: 1e6, c: [ch('горение бора-10', [[4, 7], [2, 4]])] },
  '1,1+7,15': { T: 1.8e7, P: 1e9, c: [ch('CNO-цикл замкнулся', [[6, 12], [2, 4]])] },
  '1,1+8,17': { T: 2.5e7, P: 1e9, c: [ch('CNO-цикл, ветвь II', [[7, 14], [2, 4]])] },
  '1,1+8,18': { T: 2.5e7, P: 1e9, c: [ch('CNO-цикл, ветвь III', [[7, 15], [2, 4]])] },
  '1,1+9,19': { T: 3e7, P: 1e9, c: [ch('CNO-цикл, ветвь IV', [[8, 16], [2, 4]])] },
  '1,1+11,23': { T: 6e7, P: 1e9, c: [ch('Ne–Na-цикл', [[10, 20], [2, 4]], 2), ch('утечка из Ne–Na-цикла', [[12, 24]])] },
  '2,4+6,13': { T: 9e7, P: 1e11, c: [ch('источник нейтронов ¹³C(α,n)', [[8, 16], [0, 1]])] },
  '2,4+10,22': { T: 3e8, P: 1e11, c: [ch('источник нейтронов ²²Ne(α,n)', [[12, 25], [0, 1]])] },
  '6,12+6,12': { T: 6e8, P: 1e13, c: [ch('горение углерода', [[10, 20], [2, 4]], 5), ch('горение углерода', [[11, 23], [1, 1]], 5), ch('горение углерода', [[12, 23], [0, 1]], 0.5)] },
  '6,12+8,16': { T: 1e9, P: 1e13, c: [ch('углерод и кислород', [[12, 24], [2, 4]], 1), ch('углерод и кислород', [[13, 27], [1, 1]], 1)] },
  '8,16+8,16': { T: 1.5e9, P: 1e13, c: [ch('горение кислорода', [[14, 28], [2, 4]], 34), ch('горение кислорода', [[15, 31], [1, 1]], 56), ch('горение кислорода', [[16, 31], [0, 1]], 5)] },
};
const GAMMA_BLOCK = 12;                  // захват не удерживается, если Q < 12 kT: гамма-кванты тут же выбивают частицу
export function fusion(z1, a1, z2, a2) {
  const k = k2(z1, a1, z2, a2);
  if (TN[k]) return TN[k];
  if (z1 > z2 || (z1 === z2 && a1 > a2)) [z1, a1, z2, a2] = [z2, a2, z1, a1];
  const isP = z1 === 1 && a1 === 1, isA = z1 === 2 && a1 === 4, isD = z1 === 1 && a1 === 2;
  if (!(isP || isA && z2 >= 6 || isD && z2 <= 2)) return null;
  const Z = z1 + z2, A = a1 + a2;
  if (!nuclide(Z, A) || z2 > 28) return null;
  const Q = qValue([[z1, a1], [z2, a2]], [[Z, A]]);
  if (Q <= 0) return null;
  const name = isP ? (z2 >= 6 && z2 <= 8 ? 'CNO-цикл: захват протона' : 'захват протона') : isA ? (z2 >= 14 ? 'альфа-лестница' : 'захват альфа-частицы') : 'захват дейтрона';
  return { T: Math.min(2.8e9, Math.max(5e5, ignitionT(z1, a1, z2, a2))), P: isP ? (z2 <= 2 ? 1e6 : 1e9) : 1e11, Q, c: [ch(name, [[Z, A]], 1, { gamma: 1 })] };
}
export const holds = (Q, T) => Q > GAMMA_BLOCK * KT * T;
export const TRIPLE_ALPHA = { T: 1e8, P: 1e11, name: 'тройной альфа-процесс', out: [[6, 12]] };

// Фотодиссоциация: гамма-кванты выбивают из ядра самую слабо связанную частицу.
export function photodisintegration(z, a, T) {
  if (z < 3 || T < 5e8) return null;
  const opts = [[Sn(z, a), [0, 1], [z, a - 1]], [Sp(z, a), [1, 1], [z - 1, a - 1]], [Sa(z, a), [2, 4], [z - 2, a - 4]]]
    .filter(o => isFinite(o[0]) && o[0] > 0 && (o[2][0] === 0 || nuclide(o[2][0], o[2][1])));
  if (!opts.length) return null;
  const m = opts.reduce((x, y) => x[0] < y[0] ? x : y), x = m[0] / (KT * T);
  const lim = z <= 14 ? 40 : 10;         // лёгкие ядра без высокого кулоновского барьера «плавятся» раньше железа
  if (x > lim) return null;
  if (z === 6 && a === 12) return { S: 7.275, out: [[2, 4], [2, 4], [2, 4]], rate: 0.3 };
  return { S: m[0], out: [m[1], m[2]], rate: Math.min(2, 0.15 * Math.exp(Math.min(3, (lim - x) / 4))) };
}

// ---------------------------------------------------------------- нейтроны
const FISSILE = new Set(['92-233', '92-235', '94-239', '94-241', '95-242', '96-243', '96-245', '96-247', '98-249', '98-251', '99-254']);
export function captureNeutron(z, a, rnd = Math.random) {
  if (FISSILE.has(z + '-' + a) && rnd() < 0.8) return { kind: 'fission', ...fission(z, a + 1, rnd) };
  if (!nuclide(z, a + 1)) return { kind: 'drip' };
  const Q = Sn(z, a + 1);
  return Q <= 0 ? { kind: 'drip' } : { kind: 'capture', out: [[z, a + 1]], Q };
}
export function fission(z, a, rnd = Math.random) {
  const nu = z >= 98 ? 3 + (rnd() < 0.5) : 2 + (rnd() < 0.45);
  const A = a - nu;
  for (let k = 0; k < 40; k++) {        // двугорбое распределение: тяжёлый осколок около A = 139
    const g = (rnd() + rnd() + rnd() - 1.5) * 9;
    const aH = Math.round((A > 256 ? A / 2 + 4 : 139 + (A - 233) * 0.1) + g), aL = A - aH;
    const zH = Math.round(z * aH / a - 0.6 + (rnd() - 0.5)), zL = z - zH;
    if (nuclide(zH, aH) && nuclide(zL, aL)) {
      const out = [[zL, aL], [zH, aH], ...Array(nu).fill([0, 1])];
      return { out, Q: qValue([[z, a]], out) };
    }
  }
  return { out: [[z, a]], Q: 0 };
}

// ---------------------------------------------------------------- распад
export function decay(z, a, rnd = Math.random) {
  const n = nuclide(z, a);
  if (!n || !n.t || !n.modes.length) return null;
  let tot = n.modes.reduce((s, m) => s + m.w, 0) * rnd(), md = n.modes[0].m;
  for (const m of n.modes) { tot -= m.w; if (tot <= 0) { md = m.m; break; } }
  const o = {
    b: [[z + 1, a]], e: [[z - 1, a]], a: [[z - 2, a - 4], [2, 4]], n: [[z, a - 1], [0, 1]], p: [[z - 1, a - 1], [1, 1]],
    '2n': [[z, a - 2], [0, 1], [0, 1]], '2p': [[z - 2, a - 2], [1, 1], [1, 1]], bn: [[z + 1, a - 1], [0, 1]], b2n: [[z + 1, a - 2], [0, 1], [0, 1]],
    ep: [[z - 2, a - 1], [1, 1]], '2b': [[z + 2, a]], ba: [[z - 1, a - 4], [2, 4]], ea: [[z - 3, a - 4], [2, 4]],
  }[md];
  if (md === 'f') { const f = fission(z, a, rnd); return { mode: 'f', ...f }; }
  if (!o) return null;
  for (const [zz, aa] of o) if (zz < 0 || (zz > 0 && !nuclide(zz, aa))) {
    // дочернего ядра нет в таблице: оно само мгновенно теряет нуклон, для игры берём соседний изотоп
    return null;
  }
  return { mode: md, out: o, Q: qValue([[z, a]], o) };
}
export const MODE_RU = { b: 'β⁻-распад', e: 'β⁺-распад или захват электрона', a: 'α-распад', f: 'спонтанное деление', n: 'испускание нейтрона', p: 'испускание протона', '2n': 'испускание двух нейтронов', '2p': 'испускание двух протонов', bn: 'β⁻-распад с нейтроном', b2n: 'β⁻-распад с двумя нейтронами', ep: 'β⁺-распад с протоном', '2b': 'двойной β-распад', ba: 'β⁻- и α-распад', ea: 'β⁺- и α-распад' };

// ---------------------------------------------------------------- ускоритель
export const coulombBarrier = (z1, a1, z2, a2) => 1.44 * z1 * z2 / (1.41 * (a1 ** (1 / 3) + a2 ** (1 / 3)));      // МэВ, система центра масс
export function collide(p, t, Elab, rnd = Math.random) {
  const [z1, a1] = p, [z2, a2] = t, Ecm = Elab * a2 / (a1 + a2), V = coulombBarrier(z1, a1, z2, a2);
  const Z = z1 + z2, A = a1 + a2, info = { Ecm, V, Z, A };
  if (Ecm < V * 0.94) return { ...info, kind: 'scatter' };
  if (z1 === 1 && z2 >= 6 && z2 <= 8 && Elab >= 40) return { ...info, kind: 'spall', out: spallation(z1, a1, z2, a2, rnd) };
  if (Z > 118) return { ...info, kind: 'fission', out: null };
  const Ex = Ecm + qValue([[z1, a1], [z2, a2]], [[Z, A]]);
  info.Ex = Ex;
  if (Ex < 0) return { ...info, kind: 'scatter' };
  if (Ex > (Z > 90 ? 62 : 150)) return { ...info, kind: 'fission', out: Z > 60 ? fission(Z, A, rnd).out : null };
  // составное ядро остывает, испаряя нейтроны: каждый уносит энергию связи и ~2kT
  let x = Math.max(0, Math.round(Ex / 10.5));
  for (const d of [0, 1, -1, 2, -2]) {
    const y = x + d;
    if (y >= 0 && nuclide(Z, A - y) && (A - y) > Z) {
      const out = [[Z, A - y], ...Array(y).fill([0, 1])];
      if (Ecm + qValue([[z1, a1], [z2, a2]], out) < 0) continue;
      return { ...info, kind: 'fusion', x: y, out };
    }
  }
  return { ...info, kind: 'fission', out: Z > 60 ? fission(Z, A, rnd).out : null };
}
function spallation(z1, a1, z2, a2, rnd) {
  const Z = z1 + z2, A = a1 + a2;
  const frag = [[3, 6], [3, 7], [4, 7], [4, 9], [5, 10], [5, 11]].filter(([z, a]) => z <= Z - 1 && a <= A - 1);
  for (let k = 0; k < 60; k++) {
    const f = frag[Math.floor(rnd() * frag.length)];
    let z = Z - f[0], n = A - f[1] - z; const out = [f];
    if (n < 0) continue;
    while (z >= 2 && n >= 2) { out.push([2, 4]); z -= 2; n -= 2; }
    while (z > 0) { out.push([1, 1]); z--; }
    while (n > 0) { out.push([0, 1]); n--; }
    return out;
  }
  return [[z1, a1], [z2, a2]];
}

export function halfLifeText(t) {
  if (!t) return 'стабилен';
  const Y = 31556926, u = [[1e9 * Y, 'млрд лет'], [1e6 * Y, 'млн лет'], [1e3 * Y, 'тыс. лет'], [Y, 'лет'], [86400, 'сут'], [3600, 'ч'], [60, 'мин'], [1, 'с'], [1e-3, 'мс'], [1e-6, 'мкс'], [1e-9, 'нс']];
  for (const [s, n] of u) if (t >= s) { const v = t / s; return (v >= 1e4 ? v.toExponential(1).replace('e+', '·10^') : +v.toPrecision(3)).toString().replace('.', ',') + ' ' + n; }
  return t.toExponential(1).replace('.', ',') + ' с';
}
export const nucText = ([z, a]) => z === 0 ? 'n' : isoText(z, a);
export { EL };
