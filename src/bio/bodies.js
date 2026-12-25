// Кому какое тело: звери лепятся по генам, прямоходящие получают лицо, руки и одежду.
import * as THREE from 'three';
import { G } from './life.js';
import { Beast, tint } from './beast.js';
import { Figure, hsl } from './figure.js';
import { Shape } from './sdf.js';
import { skinMat } from './light.js';
const { min, max, sin, cos, PI, floor } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, mx = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const SKIN = t => t < .5 ? mx([.13, .065, .042], [.42, .235, .15], t * 2) : mx([.42, .235, .15], [.78, .53, .42], t * 2 - 1);
const HC = [[.035, .022, .02], [.06, .032, .02], [.13, .06, .028], [.26, .12, .045], [.40, .25, .11], [.30, .075, .03], [.34, .33, .32]], HS = { m: ['wild', 'short', 'long', 'bun', 'braids'], f: ['long', 'braids', 'bun', 'crown', 'braid', 'wild'] }, FR = ['part', 'side', 'curl', 'full', null], EYE = [[.20, .10, .045], [.30, .17, .06], [.14, .24, .10], [.12, .22, .34], [.10, .07, .05]];
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// Человек по генам и зерну: от австралопитека до сапиенса
export function human(g, o = {}) {
  const k = clamp((g[G.brain] - .62) / .36), R = rnd(1 + (o.seed || 1) * 7919 % 99991), sex = o.sex || (R() < .5 ? 'f' : 'm'), old = o.age ?? 0, kid = o.kid, f = sex === 'f', wild = o.wild, tn = clamp(g[G.tone] * 1.05), skin = o.skin || (wild ? SKIN(tn) : tint(g)[0]), fur = wild ? k < .30 : g[G.fur] > .3, hs = HS[sex], hc = old > .6 ? HC[6] : HC[floor(R() * 6)], lv = o.lv || 1, hide = [[.42, .28, .16], [.50, .37, .23], [.30, .20, .12], [.55, .45, .32]][floor(R() * 4)];
  return { q: o.q || 1.35, sex, h: mix(1.22, f ? 1.62 : 1.75, k), head: kid ? 1.42 : mix(1.14, 1.17, k), fat: .12 + R() * .4, mus: (f ? .2 : .45) + R() * .35, age: old, up: wild ? mix(.70, 1, clamp(k * 1.6)) : 1, arm: mix(1.17, 1, k), leg: mix(.85, 1, k), brain: mix(.55, 1, k), brow: (1 - k) * .9 + (f ? 0 : .08), snout: max((1 - k) * .55, wild ? 0 : g[G.snout] * .6), nose: .85 + R() * .5, lips: .85 + R() * .5, fur: fur ? 1 : 0, skin, eye: EYE[floor(R() * 5)], beard: f || kid ? 0 : R() < .7 ? .15 + R() * .8 : 0, freck: tn > .55 && R() < .4 ? .8 : 0, ears: wild ? null : 'elf', tail: !wild && g[G.tail] > .12 ? { t: 'none', c: skin, m: fur ? 9 : 0 } : null, hair: k < .30 ? { s: 'none', c: HC[0] } : { s: hs[floor(R() * hs.length)], c: hc, c2: hc.map(v => v * 1.6), fr: FR[floor(R() * 5)], seed: 3 + floor(R() * 90) }, wear: { t: 'hide', c: hide, c2: hide.map(v => v * .6), lv, bead: 3 + floor(R() * 7) }, ...o.spec };
}
// Предметы в руках
const KIT = {
  spear: S => S.tube([[0, -.05, -.75], [0, -.05, 0], [0, -.05, .85]], .012, 8, 3, [.36, .24, .13], 0).tube([[0, -.05, .84], [0, -.05, .92], [0, -.05, 1.06]], t => .030 * (1 - t * .95), 6, 5, [.55, .52, .48], 0, { flat: .4 }).tube([[0, -.05, .80], [0, -.05, .87]], .018, 8, 1, [.6, .45, .3], 0),
  torch: S => S.tube([[0, -.05, -.18], [0, -.05, .32]], t => .014 + t * .008, 8, 3, [.30, .19, .10], 0).ball([0, -.05, .36], [.04, .04, .06], 7, [2.4, 1.0, .2], 0, { st: 7, sd: 10 }),
  cup: S => S.tube([[0, -.075, -.03], [0, -.075, -.02], [0, -.075, .06], [0, -.075, .075]], t => t < .3 ? .026 : .034, 14, 13, [.75, .52, .25], 0).ball([0, -.075, .066], [.030, .030, .006], 13, [.55, .10, .08], 0),
  glass: S => S.tube([[0, -.075, -.045], [0, -.075, -.038]], .028, 14, 11, [.75, .85, .9], 0).tube([[0, -.075, -.038], [0, -.075, .02]], .005, 8, 11, [.75, .85, .9], 0).tube([[0, -.075, .02], [0, -.075, .035], [0, -.075, .075], [0, -.075, .10]], t => .012 + .028 * min(1, t * 2.2), 16, 11, [.70, .82, .88], 0).ball([0, -.075, .062], [.030, .030, .028], 7, [1.0, .35, .12], 0),
  staff: S => S.tube([[0, -.05, -.95], [0, -.05, 0], [.01, -.05, .75]], .015, 8, 3, [.30, .20, .12], 0).ball([.01, -.05, .80], .045, 7, [1.6, 1.3, .6], 0),
  oar: S => S.tube([[0, -.05, -1.2], [0, -.05, .8]], .020, 8, 3, [.24, .19, .15], 0).tube([[0, -.05, -1.75], [0, -.05, -1.5], [0, -.05, -1.15]], t => .10 * sin(min(1, t * .9 + .1) * PI) + .01, 10, 3, [.24, .19, .15], 0, { flat: .16 }),
  shaker: S => S.tube([[0, -.075, -.09], [0, -.075, .06], [0, -.075, .09], [0, -.075, .12]], t => t < .6 ? .036 + t * .01 : .040 - (t - .6) * .055, 16, 4, [.75, .75, .78], 0),
  book: S => S.tube([[-.10, -.06, .02], [.10, -.06, .02]], .012, 4, 3, [.30, .08, .07], 0).ball([0, -.055, .03], [.10, .014, .13], 1, [.80, .74, .60], 0, { st: 6, sd: 8 }),
};
const kits = {}; export function hold(fig, side, k) { const b = fig.b['h' + side]; if (fig.held?.[side] === k) return; fig.held ||= {}; fig.held[side] = k; const old = b.children.find(q => q.kit); if (old) b.remove(old); if (!k) return; if (!kits[k]) { const S = new Shape(); KIT[k](S); kits[k] = S.geo(); } const m = new THREE.Mesh(kits[k], fig.mat); m.kit = 1; m.cast = true; m.frustumCulled = false; const s = side === 'L' ? 1 : -1; m.position.set(s * .045, -.065, .035); m.rotation.set(-.15, 0, 0); b.add(m); }
export const stand = g => { const up = g[G.up], Lb = .5 + .75 * g[G.long] * (1 - up * .42), R = .115 + .19 * g[G.girth], Hs = (.075 + .115 * g[G.head]) * (1 + .38 * g[G.brain]), nk = .06 + .85 * g[G.neck] * (1 - up * .8); return .2 + .78 * g[G.leg] + R * .35 + Lb * sin(up * 1.45) + nk + R * .5 + Hs * 1.7; };
export function body(u, g, o = {}) { const up = g[G.up] > .5; if (!up) { const b = new Beast(u, g, { q: o.q || 1.35, si: o.si }); b.kind = 'beast'; b.high = b.D.top; b.k0 = 1; return b; } const f = new Figure(u, o.fig || human(g, { ...o, si: undefined })); f.kind = 'man'; f.k0 = stand(g) / f.spec.h; f.high = stand(g); return f; }
// Изменённый человек: внешность зависит от того, что поставлено в лаборатории
export function posthuman(b, set, si, o = {}) { const skin = b.green ? [.22, .42, .12] : set.has('skin') ? [.50, .52, .57] : o.skin || [.70, .46, .35]; return { q: .95, sex: o.sex || 'm', h: o.sex === 'f' ? 1.68 : 1.76, head: 1.12 + (b.iq > 5 ? .10 : 0), brain: b.iq > 5 ? 1.12 : 1, fat: .12, mus: clamp(.35 + (b.muscle - 1) * .4, .3, 1.35), skin: si ? [.45, .62, .70] : skin, skm: si ? 11 : 0, eye: si ? [.3, 1.5, 1.4] : [.18, .32, .42], hair: si ? { s: 'none', c: [.1, .1, .1] } : o.sex === 'f' ? { s: 'bun', c: [.10, .05, .03] } : { s: 'short', c: [.09, .05, .03] }, bci: set.has('bci') || si, wear: (o.suit || set.has('exo')) && !si ? { t: 'suit', c: [.42, .44, .48], c2: [.08, .11, .16], c3: [.62, .30, .10], helm: o.helm ? 1 : 0 } : { t: 'shirt', c: [.36, .40, .46], c2: [.10, .12, .16], sl: .7, belt: [.06, .06, .07], c3: [.5, .5, .55] } }; }
export { hsl };
