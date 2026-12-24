// Длины и энергии связей.
import { EL, Z_OF, isMetal, F_kJ } from './data.js';

// Средние энергии связей, кДж/моль (CRC Handbook, Huheey, Luo). Остальное — по формуле Полинга.
const T = { 1: {}, 2: {}, 3: {} };
const put = (o, s) => s.split(/\s+/).forEach(t => { const [k, v] = t.split('='); const [a, b] = k.split('-').map(x => Z_OF[x]); T[o][Math.min(a, b) + '-' + Math.max(a, b)] = +v; });
put(1, `H-H=436 H-C=413 H-N=391 H-O=463 H-F=567 H-Si=318 H-P=322 H-S=347 H-Cl=431 H-Br=366 H-I=299 H-Se=276 H-B=389 H-Li=238 H-Na=186 H-K=175 H-Mg=197 H-Al=285 H-Be=200 H-He=178 H-Ar=371
C-C=347 C-N=305 C-O=358 C-F=485 C-Si=301 C-P=264 C-S=272 C-Cl=339 C-Br=285 C-I=218 C-B=356 N-N=163 N-O=201 N-F=283 N-Cl=200 N-B=389 N-Si=355 O-O=146 O-F=190 O-Si=452 O-P=335 O-S=265 O-Cl=203 O-Br=201 O-I=201 O-B=536
F-F=157 F-Si=565 F-P=490 F-S=327 F-Cl=253 F-Br=249 F-I=278 F-Xe=131 F-Kr=50 F-B=613 F-Al=583 Cl-Cl=243 Cl-Si=381 Cl-P=326 Cl-S=255 Cl-Br=218 Cl-I=208 Cl-B=456 Cl-Al=420 Si-Si=222 Si-S=293 P-P=201 S-S=265 Br-Br=193 Br-I=175 Br-P=264 Br-Si=310 I-I=151 Se-Se=172 Te-Te=138 As-As=146 Ge-Ge=188
Na-Cl=412 Na-F=477 Na-O=270 K-Cl=433 K-F=489 K-O=271 Li-F=577 Li-Cl=469 Li-O=340 Mg-Cl=390 Mg-F=513 Mg-O=330 Ca-F=562 Ca-Cl=448 Ca-O=350 Al-O=440 Fe-O=390 Fe-Cl=335 Ti-Cl=430 Ti-O=560 Ag-Cl=314 Cu-O=287 Cs-F=517 Ba-O=450`);
put(2, `C-C=614 C-N=615 C-O=745 O-O=498 N-N=418 N-O=607 O-S=532 S-S=425 C-S=573 O-P=544 O-Si=640 O-Cl=265 Fe-O=407 Mg-O=358 O-Ca=402 O-Al=502 O-Ti=662 O-Cu=287 O-Zn=280 O-Hg=269 O-Mn=362 O-Pb=382 O-W=632 O-U=710 S-Fe=322 S-Zn=225 S-Hg=217 S-Pb=398 S-Cu=274 O-B=732 O-Xe=84 P-S=335 O-Se=400 P-P=310 O-Sr=426 O-Ba=562 O-Ni=366 O-Co=397`);
put(3, `C-C=839 C-N=891 C-O=1072 N-N=945 P-P=485 N-P=617 O-Si=798 C-S=713 C-P=508 B-N=560`);

const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
const homo = z => T[1][z + '-' + z] || (isMetal(z) ? (EL[z].b === 's' ? 80 : 150) : 170);
const EN = z => EL[z].en || 1.8;

export function bondEnergy(z1, z2, order = 1) {
  const v = T[order][key(z1, z2)];
  if (v) return v;
  const one = T[1][key(z1, z2)] || Math.sqrt(homo(z1) * homo(z2)) + F_kJ * (EN(z1) - EN(z2)) ** 2;
  return Math.round(one * [0, 1, 1.75, 2.4][order]);
}
export const bondEnergyKnown = (z1, z2, order) => !!T[order][key(z1, z2)];
export function bondLength(z1, z2, order = 1) {
  if (z1 === 1 && z2 === 1) return 0.74;
  const r = z => EL[z].r[order - 1] || EL[z].r[0] * [1, 0.92, 0.86][order - 1] || 1.4;
  return r(z1) + r(z2);
}
// Доля ионности по Полингу: 1 − exp(−Δχ²/4)
export const ionicity = (z1, z2) => 1 - Math.exp(-((EN(z1) - EN(z2)) ** 2) / 4);
export function bondKind(z1, z2, q1 = 0, q2 = 0) {
  const d = Math.abs(EN(z1) - EN(z2));
  if (q1 * q2 < 0) return 'донорно-акцепторная';
  if (z1 === z2 || d < 0.4) return 'ковалентная неполярная';
  if (isMetal(z1) !== isMetal(z2) && d >= 1.7) return 'ионная';
  return 'ковалентная полярная';
}
