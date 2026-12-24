// Отрисовка камеры удержания: поле, атомы, свободные валентности, вспышки и лучи.
import * as THREE from 'three';
import { EL, isMetal } from '../core/data.js';
import { lonePairs, usedValence } from '../core/valence.js';
import { ionicity } from '../core/bonds.js';
import { blackbody } from '../core/thermo.js';
import { PACK, CELL, elementColor } from './batch.js';

const rnd = (a = 1) => (Math.random() * 2 - 1) * a, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function wavelengthRGB(nm) {        // видимый спектр; УФ показываем фиолетовым, ИК тёмно-красным
  let r = 0, g = 0, b = 0;
  if (nm < 380) return [.55, .25, 1]; if (nm > 750) return [.7, .05, .02];
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  const k = nm < 420 ? .35 + .65 * (nm - 380) / 40 : nm > 700 ? .35 + .65 * (750 - nm) / 50 : 1; return [r * k, g * k, b * k];
}
const net = z => z === 6 || z === 14 || z === 32;
export class ChamberView {
  constructor(scene, chamber, R) {
    this.c = chamber; this.R = R; this.o = new THREE.Vector3(); this.vis = 0; this.fx = []; this.rings = []; this.shots = []; this.beams = []; this.el = []; this.nuclear = 0; this.time = 0;
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Vector3(.3, .7, 1) }, uT: { value: 0 }, uA: { value: 0 }, uP: { value: 0 }, uK: { value: 0 } },
      vertexShader: 'varying vec3 vN, vP, vO; void main(){ vO = position; vec4 mv = modelViewMatrix*vec4(position,1.); vP = mv.xyz; vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*mv; }',
      fragmentShader: `varying vec3 vN, vP, vO; uniform vec3 uC; uniform float uT, uA, uP, uK;
        void main(){ float nv = abs(dot(normalize(vN), normalize(-vP))); float fr = pow(1.-nv, 4.6);
          float la = asin(clamp(vO.y,-1.,1.)), lo = atan(vO.z, vO.x); float n = 6. + floor(uP*10.);
          float w = fwidth(la)*n*.9, m = abs(fract(la*n/3.14159+.5 - uT*.05*(gl_FrontFacing?1.:1.))-.5); float line = smoothstep(w*.55+.012, .0, m);
          float w2 = fwidth(lo)*6./6.28*1.1; float m2 = abs(fract(lo*6./6.28318+uT*.012)-.5); float line2 = smoothstep(min(w2,.2)+.004,.0,m2)*smoothstep(1.35,.9,abs(la));
          float pulse = uK * smoothstep(.12,.0,abs(fract(la*.32+.5)-uK));
          gl_FragColor = vec4(uC*(fr*.36 + (line*.13+line2*.08)*(.35+fr) + pulse*.5)*uA, 1.); }`,
    }));
    this.shell.renderOrder = 5; scene.add(this.shell);
  }
  burst(p, n, c, v = 9, life = .9, size = .22) { for (let i = 0; i < n; i++) { const u = rnd(), t = Math.random() * 6.28, s = Math.sqrt(1 - u * u), k = v * (.3 + Math.random()); this.fx.push({ x: p[0], y: p[1], w: p[2], vx: s * Math.cos(t) * k, vy: u * k, vw: s * Math.sin(t) * k, l: life * (.5 + Math.random() * .7), L: life, s: size * (.6 + Math.random()), c }); } if (this.fx.length > 2200) this.fx.splice(0, this.fx.length - 2200); }
  ring(p, r, c, t = .7) { this.rings.push({ p, r, c, t, T: t }); }
  shoot(to, c, done, t = .22, size = .5) { const u = rnd(), a = Math.random() * 6.28, s = Math.sqrt(1 - u * u), R = this.c.R * 1.3; this.shots.push({ a: [s * Math.cos(a) * R, u * R, s * Math.sin(a) * R], to, c, done, t: 0, T: t, size }); }
  beam(from, to, c, t = .22) { this.beams.push({ from, to, c, t, T: t }); }
  zap() { this.bolt = 1.1; }
  world(t) { return [this.o.x + t.x, this.o.y + t.y, this.o.z + t.w]; }

  update(dt, open) {
    this.time += dt; this.vis += ((open ? 1 : 0) - this.vis) * Math.min(1, dt * 5);
    for (const f of this.fx) { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.w += f.vw * dt; const k = 1 - dt * 1.4; f.vx *= k; f.vy *= k; f.vw *= k; }
    this.fx = this.fx.filter(f => f.l > 0); for (const r of this.rings) r.t -= dt; this.rings = this.rings.filter(r => r.t > 0); for (const b of this.beams) b.t -= dt; this.beams = this.beams.filter(b => b.t > 0);
    for (const s of this.shots) { s.t += dt; if (s.t >= s.T && !s.fired) { s.fired = 1; s.done?.(); } } this.shots = this.shots.filter(s => s.t < s.T);
    this.bolt = Math.max(0, (this.bolt || 0) - dt);
  }
  // Направления неспаренных электронов и неподелённых пар: расталкиваются от связей и друг от друга.
  dots(t, dt) {
    const f = t.free, lp = t.strip ? 0 : lonePairs(t.z, t.q, usedValence(t), f), n = f + lp; if (!n) { t.dot = null; return 0; }
    if (!t.dot || t.dot.length !== n) { const old = t.dot || []; t.dot = Array.from({ length: n }, (_, i) => old[i] || (() => { const v = [rnd(), rnd(), rnd()], l = Math.hypot(...v) || 1; return v.map(x => x / l); })()); }
    const L = t.bonds.map(k => { const o = k.a === t ? k.b : k.a, d = [o.x - t.x, o.y - t.y, o.w - t.w], l = Math.hypot(...d) || 1; return d.map(x => x / l); });
    const s = Math.min(.25, dt * 5);
    for (let i = 0; i < n; i++) { const d = t.dot[i], F = [0, 0, 0]; for (const q of [...L, ...t.dot]) { if (q === d) continue; const e = [d[0] - q[0], d[1] - q[1], d[2] - q[2]], r = Math.max(.15, Math.hypot(...e)), g = 1 / (r * r * r); F[0] += e[0] * g; F[1] += e[1] * g; F[2] += e[2] * g; } for (let k = 0; k < 3; k++) d[k] += clamp(F[k], -4, 4) * s * .3; const l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l; }
    return f;
  }
  draw(dt, cam, st) {                      // st: { hover, sel, hoverBond, preview, nuclear, slots }
    const C = this.c, R = this.R, o = this.o, T = C.T, v = this.vis; if (v < .01) { this.shell.visible = false; return; }
    const bb = blackbody(T), hot = clamp((Math.log10(T) - 2.85) * .42, 0, T > 2e4 ? .62 : .8); R.uni.uHeat.value.set(bb[0] * bb[0], bb[1] * bb[1], bb[2] * bb[2]);
    const u = this.shell.material.uniforms, cold = clamp(1 - Math.log10(T) / 2.6, 0, 1), k = clamp((Math.log10(T) - 2.9) / 1.2, 0, 1);
    u.uC.value.set(.16 + .25 * (1 - cold) * (1 - k) + bb[0] * k, .55 + (bb[1] * .9 - .45) * k, 1. + (bb[2] - .9) * k); u.uT.value = this.time; u.uA.value = v * (1 + k * .5); u.uP.value = clamp((Math.log10(C.P) + 6) / 26, 0, 1);
    this.shell.visible = true; this.shell.position.copy(o); this.shell.scale.setScalar(C.R * (.6 + .4 * v));
    this.nuclear += ((st.nuclear || T > 1e6 ? 1 : 0) - this.nuclear) * Math.min(1, dt * 5);
    const nu = this.nuclear, big = C.atoms.length > 90, P = t => [o.x + t.x * v, o.y + t.y * v, o.z + t.w * v];
    for (const b of C.bonds) { const { a, b: c } = b, hv = st.hoverBond === b || st.selBond === b; const io = isMetal(a.z) !== isMetal(c.z) && ionicity(a.z, c.z) > .45; R.bond(P(a), P(c), a.z, c.z, b.order, b.ar, io, cam, v * (1 - nu * .55), hv ? .17 : .11); if (hv) { const p = P(a), q = P(c); R.halo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 1.1, .5, .36, .1); } }
    // алмаз, графит, кремний: соседние узлы решётки соединены ковалентными связями
    for (const c of C.crystals.values()) if (c.mols && (c.kind === 'diamond' || c.kind === 'graphite') && nu < .5) for (let i = 0; i < c.mols.length; i++) for (let j = i + 1; j < c.mols.length; j++) { const a = c.mols[i].atoms[0], b = c.mols[j].atoms[0], L = EL[a.z].r[0] * 2.3, dx = a.x - b.x, dy = a.y - b.y, dw = a.w - b.w; if (dx * dx + dy * dy + dw * dw < L * L) R.bond(P(a), P(b), a.z, b.z, 1, 0, false, cam, v); }
    for (const t of C.atoms) {
      const [x, y, z] = P(t), sel = st.sel === t ? 1 : st.hover === t ? .55 : 0;
      if (t.z === 0) { R.nucleon(x, y, z, .2 * v, 0, t.flash); R.halo(x, y, z, .55 * v, .10, .16, .30); continue; }
      const solid = t.mol?.site && t.mol.atom && !net(t.z) ? 1 : 0; t.big = (t.big || 0) + (solid - (t.big || 0)) * Math.min(1, dt * 3); const r = t.r * v * (1 - nu * .92) * (1 + t.big * .62), q = t.q + t.strip;
      if (nu > .02) this.nucleus(t, x, y, z, nu * v, dt);
      if (nu < .97 && r > .03) {
        R.atom(x, y, z, r, t.z, Math.min(1.6, t.flash), hot * (t.strip ? 1.2 : 1), sel);
        R.label(x, y, z, r, t.z === 1 && t.a === 2 ? CELL.D : t.z === 1 && t.a === 3 ? CELL.T : t.z - 1, .74);
        if (q && r > .12) R.label(x, y, z, r, CELL[q > 0 ? (q > 1 ? Math.min(6, q) + '+' : '+') : q < -1 ? '2−' : '−'], .5, .72, .66);
        if (q) R.halo(x, y, z, r * 2.6, ...(q > 0 ? [.26, .05, .06] : [.04, .12, .30]));
      }
      if (t.flash > .05) R.halo(x, y, z, t.r * (2.2 + t.flash * 1.6) * v, .5 * t.flash, .42 * t.flash, .28 * t.flash);
      if (hot > .1) R.halo(x, y, z, t.r * 2.3 * v, bb[0] * hot * .22, bb[1] * hot * .2, bb[2] * hot * .2);
      const { z: Z } = t, un = t.hl && Z ? 1 : 0;
      if (un && nu > .3) R.halo(x, y, z, .5 + .22 * Math.cbrt(t.a) + .15 * Math.sin(this.time * 7 + t.id), .02, .20 * nu, .09 * nu);
      if (nu < .5 && !big && (st.slots || sel) && T < 2.5e4) {
        const f = this.dots(t, dt);
        if (t.dot) t.dot.forEach((d, i) => { const D = r * 1.5, px = x + d[0] * D, py = y + d[1] * D, pz = z + d[2] * D; if (i < f) R.point(px, py, pz, .30, 1.0, .74, .26); else { const s = .1, e = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], K = r * 1.22; for (const g of [s, -s]) R.point(x + d[0] * K + n[0] * g, y + d[1] * K + n[1] * g, z + d[2] * K + n[2] * g, .13, .16, .32, .55); } });
      }
    }
    // свободные электроны плазмы
    let ne = 0; for (const t of C.atoms) ne += t.strip; ne = Math.min(260, ne);
    while (this.el.length < ne) this.el.push([rnd(4), rnd(4), rnd(4), rnd(), rnd(), rnd()]); this.el.length = ne;
    for (const e of this.el) { for (let i = 0; i < 3; i++) { e[i + 3] += rnd(60) * dt; e[i] += e[i + 3] * dt * 6; } const l = Math.hypot(e[0], e[1], e[2]); if (l > C.R - .4) for (let i = 0; i < 3; i++) { e[i] *= (C.R - .5) / l; e[i + 3] *= -.6; } for (let i = 3; i < 6; i++) e[i] *= .985; R.point(o.x + e[0] * v, o.y + e[1] * v, o.z + e[2] * v, .16, .22, .50, 1.0); }
    if (st.preview) { const { a, b, ok } = st.preview, c = ok ? [1, .74, .26] : [1, .2, .28]; R.tube(...P(a), ...P(b), .06, c, c, 3); }
    for (const f of this.fx) { const a = clamp(f.l / f.L, 0, 1); R.point(o.x + f.x, o.y + f.y, o.z + f.w, f.s * (.5 + a), f.c[0] * a, f.c[1] * a, f.c[2] * a); }
    for (const g of this.rings) { const a = g.t / g.T, e = 1 - a * a; R.halo(o.x + g.p[0], o.y + g.p[1], o.z + g.p[2], g.r * (.3 + e), g.c[0] * a, g.c[1] * a, g.c[2] * a); }
    for (const s of this.shots) { const e = s.t / s.T, p = s.to, x = s.a[0] + (p.x - s.a[0]) * e, y = s.a[1] + (p.y - s.a[1]) * e, z = s.a[2] + (p.w - s.a[2]) * e; for (let i = 0; i < 7; i++) { const g = i * .035; R.point(o.x + x - (p.x - s.a[0]) * g, o.y + y - (p.y - s.a[1]) * g, o.z + z - (p.w - s.a[2]) * g, s.size * (1 - i / 8), s.c[0] * (1 - i / 7), s.c[1] * (1 - i / 7), s.c[2] * (1 - i / 7)); } }
    for (const b of this.beams) { const a = b.t / b.T, c = b.c.map(x => x * 2.4 * a), t = P(b.to); R.tube(b.from.x, b.from.y, b.from.z, ...t, .035, c, c, 4); R.halo(...t, 1.4, ...c.map(x => x * .5)); }
    if (this.bolt > 0) this.lightning();
  }
  nucleus(t, x, y, z, k, dt) {
    const n = Math.min(t.a, 300), s = .185, seed = t.id * 1.618; t.spin = (t.spin || seed) + dt * .5; const c = Math.cos(t.spin), sn = Math.sin(t.spin), hot = t.hl ? .035 : .012;
    for (let i = 0; i < n; i++) {
      const p = PACK[i], proton = Math.floor((i + 1) * t.z / t.a + 1e-6) > Math.floor(i * t.z / t.a + 1e-6), j = hot * Math.sin(this.time * 23 + i * 2.1);
      this.R.nucleon(x + (p[0] * c - p[2] * sn) * s * 1.5 * k + j, y + p[1] * s * 1.5 * k + j * .6, z + (p[0] * sn + p[2] * c) * s * 1.5 * k, s * k, proton, Math.min(1.2, t.flash));
    }
    const r = .1 + .155 * Math.cbrt(t.a), col = elementColor(t.z); this.R.halo(x, y, z, r * 2.1 * k, col[0] * .10, col[1] * .10, col[2] * .10);
    if (k > .5) this.R.label(x, y + r * k + .38, z, .5, 1000 + (t.z === 1 && t.a > 1 && t.a < 4 ? (t.a === 2 ? CELL.D : CELL.T) : t.z - 1), .9);
  }
  lightning() {
    const C = this.c, o = this.o, col = [.65, .75, 1.6];
    for (let b = 0; b < 4; b++) { const u = rnd(), a = Math.random() * 6.28, s = Math.sqrt(1 - u * u); let p = [s * Math.cos(a) * C.R, u * C.R, s * Math.sin(a) * C.R], n = 9; const q = p.map(x => -x * (.5 + Math.random() * .5)); for (let i = 1; i <= n; i++) { const e = i / n, w = i < n ? 1.1 : 0, z = p.map((_, j) => p[j] + (q[j] - p[j]) / (n - i + 1) + rnd(w)); this.R.tube(o.x + p[0], o.y + p[1], o.z + p[2], o.x + z[0], o.y + z[1], o.z + z[2], .03 + .03 * Math.random(), col, col, 4); p = z; if (i % 3 === 0) this.R.halo(o.x + p[0], o.y + p[1], o.z + p[2], 1.2, .12 * (1 - e * .3), .14, .32); } }
  }
}
export { EL };
