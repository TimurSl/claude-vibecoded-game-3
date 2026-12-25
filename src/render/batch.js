// Пакетная отрисовка: все атомы, связи, подписи и искры кадра уходят на видеокарту несколькими вызовами.
import * as THREE from 'three';
import { EL, ISOTOPES, isMetal } from '../core/data.js';

// Пять материалов: 0 — глянцевый неметалл, 1 — металл, 2 — стекло (благородные газы), 3 — радиоактивный металл, 4 — матовая пластмасса.
// В тумане металлу нечего отражать, поэтому к небу добавлен свет невидимой студии: мягкая лампа сверху и полоса сбоку.
export const LIGHT = /* glsl */`
uniform samplerCube uSky; uniform vec3 uLDir, uLCol; uniform vec3 uHeat; uniform float uTime, uSkin;
float hs(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 studio(vec3 r){ return vec3(.50,.56,.66)*smoothstep(-.15,1.,r.y)*.55 + vec3(1.,.97,.9)*smoothstep(.86,.985,dot(r, vec3(-.52,.62,.587)))*1.5 + vec3(.55,.7,1.)*smoothstep(.93,.99,dot(r, vec3(.83,.05,.555)))*.9 + vec3(.05,.05,.07); }
vec3 shade(vec3 c, vec3 N, vec3 V, float mt, float flash, float heat, float sel, vec3 O) {
  int m = int(mt + .5); if (m > 9) m -= 10; else if (uSkin > .5 && m < 4) m = uSkin < 1.5 ? 4 : uSkin < 2.5 ? 1 : 2;      // от 10 — предметы, на них шкурки атомов не действуют
  vec3 L = normalize((viewMatrix * vec4(uLDir, 0.)).xyz); float nv = max(0., dot(N, V)), fr = pow(1. - nv, 4.);
  if (m == 1 || m == 3) { float g = ns(vec3(O.y*46., O.x*3., O.z*3.)) - .5, q = ns(O*7.) - .5; N = normalize(N + (g*.10 + q*.05)*vec3(.6,1.,.3)); }
  vec3 H = normalize(L + V); float nl = max(0., dot(N, L)), wrap = max(0., (dot(N, L) + .5) / 1.5), nh = max(0., dot(N, H));
  vec3 Nw = (vec4(N, 0.) * viewMatrix).xyz, Rw = (vec4(reflect(-V, N), 0.) * viewMatrix).xyz, amb = textureLod(uSky, Nw, 7.).rgb, o;
  if (m == 1 || m == 3) {
    vec3 F = mix(c*1.25 + .06, vec3(1.), fr*.65), env = textureLod(uSky, Rw, 3.).rgb*2.3 + studio(Rw)*.95;
    o = c*(uLCol*nl*.34 + amb*.7 + .05) + env*F + uLCol*F*(pow(nh, 60.)*1.3 + pow(nh, 10.)*.22);
    if (m == 3) { float v = 1. - abs(ns(O*4.3 + vec3(0., uTime*.13, 0.))*2. - 1.), p = .65 + .35*sin(uTime*2.2 + O.x*3.); o = o*.75 + vec3(.32,1.,.25)*(pow(v, 9.)*1.5*p + fr*.30); }
  } else if (m == 2) {
    vec3 T = (vec4(refract(-V, N, .80), 0.) * viewMatrix).xyz, bg = textureLod(uSky, T, 1.5).rgb; float a = fr*6.28*1.4 + O.y*1.2 + uTime*.25; vec3 film = .5 + .5*cos(a + vec3(0.,2.1,4.2));
    o = bg*1.1*mix(vec3(1.), c*1.4, .45) + c*(.10 + .34*wrap*uLCol) + (textureLod(uSky, Rw, 2.).rgb*1.5 + studio(Rw)*.8)*(.05 + .8*fr) + film*pow(1.-nv, 2.2)*.42 + uLCol*pow(nh, 190.)*2.2 + c*pow(nv, 6.)*.16;
  } else if (m == 4) { o = c*(uLCol*(wrap*.95) + amb*1.6 + .20) + c*fr*.25 + uLCol*pow(nh, 9.)*.06; o *= .94 + .12*ns(O*11.); }
  else {
    vec3 deep = c*c*(3.-2.*c); float tw = smoothstep(-.35,.25,dot(N,L))*smoothstep(.65,.05,dot(N,L));
    o = mix(deep, c, wrap)*(uLCol*(wrap*.72 + nl*.34) + amb*1.5 + .11) + deep*tw*.30*uLCol + c*pow(nv, 3.)*.05 + (textureLod(uSky, Rw, 2.2).rgb*1.8 + studio(Rw))*(.035 + .62*fr) + uLCol*(pow(nh, 240.)*1.9 + pow(nh, 26.)*.13) + mix(c, vec3(1.), .4)*fr*.22;
  }
  o += uHeat*heat*(.35 + .65*nv) + mix(c, vec3(1.), .5)*flash*(.35 + .9*fr);
  return o + vec3(1., .78, .32)*sel*smoothstep(.45, .95, 1. - nv)*1.5;
}`;
const ATOM_V = /* glsl */`
attribute vec4 iPos; attribute vec3 iCol; attribute vec4 iPar; varying vec3 vN, vP, vC, vO; varying vec4 vPar;
void main(){ vO = position; vec4 mv = viewMatrix * vec4(iPos.xyz + position * iPos.w, 1.); vN = normalize((viewMatrix * vec4(position, 0.)).xyz); vP = mv.xyz; vC = iCol; vPar = iPar; gl_Position = projectionMatrix * mv; }`;
const ATOM_F = /* glsl */`
varying vec3 vN, vP, vC, vO; varying vec4 vPar; ${LIGHT}
void main(){ gl_FragColor = vec4(shade(vC, normalize(vN), normalize(-vP), vPar.z, vPar.x, vPar.y, vPar.w, vO), 1.); }`;
const TUBE_V = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec3 iCa, iCb; varying vec3 vN, vP, vCa, vCb; varying float vT, vStyle, vLen;
void main(){ vec3 a = iA.xyz, b = iB.xyz, d = b - a; float L = length(d); d /= max(L, 1e-4);
  vec3 u = normalize(abs(d.y) > .95 ? cross(d, vec3(1,0,0)) : cross(d, vec3(0,1,0))), w = cross(d, u);
  vec3 n = u * position.x + w * position.z; vec3 p = a + d * (position.y * L) + n * iA.w;
  vec4 mv = viewMatrix * vec4(p, 1.); vN = (viewMatrix * vec4(n, 0.)).xyz; vP = mv.xyz; vT = position.y; vLen = L; vCa = iCa; vCb = iCb; vStyle = iB.w; gl_Position = projectionMatrix * mv; }`;
const TUBE_F = /* glsl */`
varying vec3 vN, vP, vCa, vCb; varying float vT, vStyle, vLen; ${LIGHT}
void main(){ int s = int(vStyle + .5); vec3 c = vT < .5 ? vCa : vCb;
  if (s == 4) { gl_FragColor = vec4(mix(vCa, vCb, vT), 1.); return; }
  if (s == 3) { if (fract(vT * vLen * 2.2 - uTime * 1.6) > .55) discard; gl_FragColor = vec4(c * 1.6, 1.); return; }
  if (s == 1 && fract(vT * vLen * 2.6) > .62) discard;
  if (s == 2 && fract(vT * vLen * 3.4) > .55) discard;
  if (s == 1) c = mix(vCa, vCb, smoothstep(.1, .9, vT)) * 1.15;
  float e = min(vT, 1.-vT)*vLen, ao = smoothstep(.0, .42, e); vec3 o = shade(c, normalize(vN), normalize(-vP), 0., 0., 0., 0., vec3(vT*3., vN.xy))*(.42 + .58*ao);
  if (s == 0) { float g = abs(fract(vT*.5 + vLen*3.7 - uTime*.42) - .5)*2.; o += mix(vCa, vCb, vT)*smoothstep(.94, 1., g)*1.1 + vec3(.5,.7,1.)*smoothstep(.965, 1., g)*.7; }
  gl_FragColor = vec4(o, 1.); }`;

const col = new THREE.Color(), COL = [];
export function elementColor(z) {          // цвета CPK/Jmol, слегка поднятые для тёмного неба
  if (!COL[z]) {
    if (!z) COL[z] = [.62, .68, .78]; else { col.set(EL[z].c).convertSRGBToLinear(); const h = {}; col.getHSL(h); col.setHSL(h.h, Math.min(1, h.s * 1.08), Math.max(.17, Math.min(.86, h.l))); COL[z] = [col.r, col.g, col.b]; }
    if (z === 7) COL[z] = [.075, .16, .92];
    if (z === 6) COL[z] = [.12, .125, .14];
  }
  return COL[z];
}
// Из чего сделан шарик: стекло у благородных газов, свечение у тех, у кого нет ни одного стабильного изотопа
const MAT = [];
export function material(z) { if (!z) return 4; return MAT[z] ??= EL[z].g === 18 ? 2 : !ISOTOPES[z].some(i => !i.t) ? 3 : isMetal(z) ? 1 : 0; }
export const cssColor = z => { const c = elementColor(z), s = v => Math.round(255 * Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); return `rgb(${c.map(s).join(',')})`; };

class Batch {
  constructor(scene, geo, mat, spec, cap) {
    this.g = new THREE.InstancedBufferGeometry(); this.g.index = geo.index; for (const k in geo.attributes) this.g.setAttribute(k, geo.attributes[k]);
    this.a = {}; for (const [k, s] of Object.entries(spec)) { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); b.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(k, b); this.a[k] = b; }
    this.cap = cap; this.n = 0; this.mesh = new THREE.Mesh(this.g, mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  end() { this.g.instanceCount = this.n; for (const k in this.a) { const b = this.a[k]; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * b.itemSize); b.needsUpdate = true; } this.mesh.visible = this.n > 0; }
}

const GRID = 12, EXTRA = ['n', 'D', 'T', '+', '2+', '3+', '4+', '−', '2−', 'e⁻', '5+', '6+'];
export const CELL = { n: 118, D: 119, T: 120, '+': 121, '2+': 122, '3+': 123, '4+': 124, '−': 125, '2−': 126, e: 127, '5+': 128, '6+': 129 };
function atlas() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), k = S / GRID;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  [...EL.slice(1).map(e => e.s), ...EXTRA].forEach((s, i) => {
    const px = (i % GRID + .5) * k, py = (Math.floor(i / GRID) + .53) * k, z = i < 118 ? i + 1 : 0, l = elementColor(z), dark = i < 118 && l[0] * .3 + l[1] * .6 + l[2] * .1 > .42;
    x.font = `750 ${k * (s.length > 2 ? .58 : s.length > 1 ? .7 : .8)}px "Sofia Sans Condensed", "Arial Narrow", sans-serif`;
    x.lineWidth = k * .07; x.strokeStyle = dark ? 'rgba(255,255,255,.0)' : 'rgba(6,8,16,.55)'; x.strokeText(s, px, py);
    x.fillStyle = dark ? '#0a0d18' : '#fff'; x.fillText(s, px, py);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

export class Renderer3D {
  constructor(scene, skyTex) {
    this.uni = { uSky: { value: skyTex }, uLDir: { value: new THREE.Vector3(-.5, .6, .4).normalize() }, uLCol: { value: new THREE.Vector3(1, .9, .85) }, uHeat: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSkin: { value: 0 } };
    const mat = (v, f, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: this.uni, ...o });
    const am = mat(ATOM_V, ATOM_F);
    this.atoms = new Batch(scene, new THREE.SphereGeometry(1, 34, 24), am, { iPos: 4, iCol: 3, iPar: 4 }, 1800);
    this.nuc = new Batch(scene, new THREE.IcosahedronGeometry(1, 2), am, { iPos: 4, iCol: 3, iPar: 4 }, 9000);
    this.tubes = new Batch(scene, new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0), mat(TUBE_V, TUBE_F), { iA: 4, iB: 4, iCa: 3, iCb: 3 }, 2600);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.labels = new Batch(scene, quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: atlas() } },
      vertexShader: `attribute vec4 iPos; attribute vec4 iLab; varying vec2 vU; varying float vA, vW;
        void main(){ vW = step(999., iLab.x); float cell = iLab.x - vW*1000.; vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); vec3 f = normalize(-mv.xyz), rt = normalize(cross(vec3(0.,1.,0.), f)), up = cross(f, rt); vec2 o = (position.xy * iLab.y + iLab.zw) * iPos.w; mv.xyz += f * iPos.w * 1.03 + rt * o.x + up * o.y; float s = 1./${GRID}.; vec2 c = vec2(mod(cell, ${GRID}.), floor(cell/${GRID}.+.001)); vU = vec2((c.x + uv.x) * s, 1. - (c.y + 1. - uv.y) * s); vA = smoothstep(75., 30., -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec2 vU; varying float vA, vW; uniform sampler2D uMap; void main(){ vec4 t = texture2D(uMap, vU); if (t.a < .02) discard; gl_FragColor = vec4(mix(t.rgb, vec3(.92,.95,1.), vW), t.a * vA * .95); }',
    }), { iPos: 4, iLab: 4 }, 2200);
    // Глазки: следят за курсором, моргают, а веки зависят от характера элемента
    this.eyes = new Batch(scene, quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: this.uni.uTime },
      vertexShader: 'attribute vec4 iPos; attribute vec4 iEye; varying vec2 vU; varying vec4 vE; varying float vA; void main(){ vec4 mv = viewMatrix*vec4(iPos.xyz,1.); vec3 f = normalize(-mv.xyz), rt = normalize(cross(vec3(0.,1.,0.), f)), up = cross(f, rt); mv.xyz += f*iPos.w*1.02 + (rt*position.x*.82 + up*(position.y*.60 + .20))*iPos.w; vU = position.xy*vec2(.82,.60)/.60; vE = iEye; vA = smoothstep(60., 30., -mv.z); gl_Position = projectionMatrix*mv; }',
      fragmentShader: `varying vec2 vU; varying vec4 vE; varying float vA; uniform float uTime;
        void main(){ float sd = sign(vU.x); vec2 p = vec2(abs(vU.x) - .56, vU.y); float mood = vE.z, ph = vE.w, bl = step(.97, fract(uTime*.23 + ph)) ; float big = mood > 2.5 ? .54 : .47; float r = length(p); if (r > big) discard;
          vec2 g = vec2(vE.x*sd, vE.y)*.20; if (mood > .5 && mood < 1.5) g += vec2(-.06*sd*sd, .0); float pu = mood > 2.5 ? .15 : .21; vec3 c = mix(vec3(.05,.05,.09), vec3(.97,.97,1.), smoothstep(pu, pu+.03, length(p - g))); c = mix(vec3(1.), c, smoothstep(.055, .085, length(p - g - vec2(-.07*sd,.09)))); c = mix(vec3(.10,.10,.16), c, smoothstep(big, big-.06, r));
          float lid = mood < .5 ? .62 : mood < 1.5 ? .02 : mood < 2.5 ? .12 + p.x*.75 : .9; if (bl > .5) lid = -.42; if (p.y > lid) c = mix(vec3(.13,.13,.20), vec3(.30,.30,.42), smoothstep(lid+.10, lid, p.y));
          gl_FragColor = vec4(c, vA*smoothstep(big, big-.03, r)); }`,
    }), { iPos: 4, iEye: 4 }, 600);
    this.halos = new Batch(scene, quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 iPos; attribute vec3 iCol; varying vec2 vU; varying vec3 vC; void main(){ vec4 mv = viewMatrix * vec4(iPos.xyz,1.); mv.xy += position.xy*iPos.w; vU = position.xy; vC = iCol; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float r = length(vU); float a = max(0., 1.-r); gl_FragColor = vec4(vC * a*a*a, 1.); }',
    }), { iPos: 4, iCol: 3 }, 2200);
    const pg = new THREE.BufferGeometry(); this.pCap = 6000; this.pN = 0;
    this.pp = new THREE.BufferAttribute(new Float32Array(this.pCap * 4), 4).setUsage(THREE.DynamicDrawUsage); this.pc = new THREE.BufferAttribute(new Float32Array(this.pCap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute('position', this.pp); pg.setAttribute('aCol', this.pc);
    this.pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec3 aCol; attribute float aS; varying vec3 vC; uniform float uH; void main(){ vec4 mv = viewMatrix * vec4(position.xyz,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(uH * aS / -mv.z, 1.2, 90.); vC = aCol; }',
      fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.; if (r > 1.) discard; float a = 1.-r; gl_FragColor = vec4(vC*(a*a*1.6 + smoothstep(.45,.2,r)), 1.); }',
    });
    this.ps = new THREE.BufferAttribute(new Float32Array(this.pCap), 1).setUsage(THREE.DynamicDrawUsage); pg.setAttribute('aS', this.ps);
    this.points = new THREE.Points(pg, this.pm); this.points.frustumCulled = false; scene.add(this.points);
    this.atoms.mesh.renderOrder = 1; this.tubes.mesh.renderOrder = 1; this.halos.mesh.renderOrder = 3; this.points.renderOrder = 4; this.labels.mesh.renderOrder = 2; this.eyes.mesh.renderOrder = 2; this.eyesOn = false; this.gaze = [0, 0];
  }
  begin() { for (const b of [this.atoms, this.nuc, this.tubes, this.labels, this.eyes, this.halos]) b.n = 0; this.pN = 0; }
  end() {
    for (const b of [this.atoms, this.nuc, this.tubes, this.labels, this.eyes, this.halos]) b.end();
    this.points.geometry.setDrawRange(0, this.pN); for (const a of [this.pp, this.pc, this.ps]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.pN * a.itemSize); a.needsUpdate = true; }
  }
  ball(b, x, y, z, r, c, flash = 0, heat = 0, metal = 0, sel = 0) {
    if (b.n >= b.cap) return; const i = b.n++, p = b.a.iPos.array, k = b.a.iCol.array, q = b.a.iPar.array;
    p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = r; k[i * 3] = c[0]; k[i * 3 + 1] = c[1]; k[i * 3 + 2] = c[2]; q[i * 4] = flash; q[i * 4 + 1] = heat; q[i * 4 + 2] = metal; q[i * 4 + 3] = sel;
  }
  atom(x, y, z, r, Z, flash, heat, sel) { this.ball(this.atoms, x, y, z, r, elementColor(Z), flash, heat, material(Z), sel); }
  // Характер: благородные газы смотрят свысока, галогены злые, щелочные металлы в вечном восторге
  face(x, y, z, r, Z, id) { const b = this.eyes; if (b.n >= b.cap) return; const i = b.n++ * 4, p = b.a.iPos.array, e = b.a.iEye.array, g = EL[Z]?.g; p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = r; e[i] = this.gaze[0]; e[i + 1] = this.gaze[1]; e[i + 2] = g === 18 ? 1 : g === 17 ? 2 : g === 1 && Z > 1 ? 3 : 0; e[i + 3] = (id * .618) % 1; }
  nucleon(x, y, z, r, proton, flash) { this.ball(this.nuc, x, y, z, r, proton ? [.90, .13, .12] : [.34, .46, .74], flash, 0, 0, 0); }
  label(x, y, z, r, cell, size = .74, ox = 0, oy = 0) {
    if (this.eyesOn && !ox && cell < 118) { size *= .62; oy = -.42; }
    const b = this.labels; if (b.n >= b.cap) return; const i = b.n++ * 4, p = b.a.iPos.array, l = b.a.iLab.array;
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = r; l[i] = cell; l[i + 1] = size; l[i + 2] = ox; l[i + 3] = oy;
  }
  halo(x, y, z, r, cr, cg, cb) {
    const b = this.halos; if (b.n >= b.cap) return; const i = b.n++, p = b.a.iPos.array, c = b.a.iCol.array;
    p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = r; c[i * 3] = cr; c[i * 3 + 1] = cg; c[i * 3 + 2] = cb;
  }
  tube(ax, ay, az, bx, by, bz, r, ca, cb, style = 0) {
    const b = this.tubes; if (b.n >= b.cap) return; const i = b.n++, A = b.a.iA.array, B = b.a.iB.array;
    A[i * 4] = ax; A[i * 4 + 1] = ay; A[i * 4 + 2] = az; A[i * 4 + 3] = r; B[i * 4] = bx; B[i * 4 + 1] = by; B[i * 4 + 2] = bz; B[i * 4 + 3] = style;
    b.a.iCa.array.set(ca, i * 3); b.a.iCb.array.set(cb, i * 3);
  }
  point(x, y, z, s, r, g, b) {
    if (this.pN >= this.pCap) return; const i = this.pN++; this.pp.array[i * 4] = x; this.pp.array[i * 4 + 1] = y; this.pp.array[i * 4 + 2] = z; this.ps.array[i] = s; this.pc.array[i * 3] = r; this.pc.array[i * 3 + 1] = g; this.pc.array[i * 3 + 2] = b;
  }
  // Связь с учётом порядка: параллельные трубки раздвигаются поперёк взгляда.
  bond(a, b, za, zb, order, ar, ionic, cam, sc = 1, rad = .11) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], vx = cam.x - a[0], vy = cam.y - a[1], vz = cam.z - a[2];
    let nx = dy * vz - dz * vy, ny = dz * vx - dx * vz, nz = dx * vy - dy * vx; const l = Math.hypot(nx, ny, nz) || 1, k = .19 * sc / l; nx *= k; ny *= k; nz *= k;
    const ca = elementColor(za), cb = elementColor(zb), r = rad * sc, t = (o, st, q = 1) => this.tube(a[0] + nx * o, a[1] + ny * o, a[2] + nz * o, b[0] + nx * o, b[1] + ny * o, b[2] + nz * o, r * q, ca, cb, st);
    if (ionic) { t(0, 1, 1.35); if (order > 1) { t(-1, 1, .8); t(1, 1, .8); } return; }
    if (ar) { t(-.55, 0, .85); t(.75, 2, .7); return; }
    if (order === 1) t(0, 0); else if (order === 2) { t(-.62, 0, .82); t(.62, 0, .82); } else { t(0, 0, .72); t(-1.1, 0, .72); t(1.1, 0, .72); }
  }
}

// Плотная упаковка нуклонов: точки шара, отсортированные от центра.
export const PACK = (() => {
  const p = []; const h = Math.sqrt(2 / 3), s3 = Math.sqrt(3) / 2;
  for (let k = -6; k <= 6; k++) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) p.push([i + j / 2 + (k & 1 ? .5 : 0) - Math.floor(j / 2), j * s3 + (k & 1 ? .289 : 0), k * h]);
  const off = [.21, .13, .3]; for (const q of p) q.forEach((_, i) => { q[i] -= off[i]; });
  return p.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(0, 300);
})();
