// Пакетная отрисовка: все атомы, связи, подписи и искры кадра уходят на видеокарту несколькими вызовами.
import * as THREE from 'three';
import { EL, isMetal } from '../core/data.js';

const LIGHT = /* glsl */`
uniform samplerCube uSky; uniform vec3 uLDir, uLCol; uniform vec3 uHeat;
vec3 shade(vec3 c, vec3 N, vec3 V, float metal, float flash, float heat, float sel) {
  vec3 L = normalize((viewMatrix * vec4(uLDir, 0.)).xyz), H = normalize(L + V);
  float nl = max(0., dot(N, L)), wrap = max(0., (dot(N, L) + .45) / 1.45), nv = max(0., dot(N, V)), fr = pow(1. - nv, 4.);
  vec3 Nw = (vec4(N, 0.) * viewMatrix).xyz, Rw = (vec4(reflect(-V, N), 0.) * viewMatrix).xyz;
  vec3 amb = textureLod(uSky, Nw, 7.).rgb, env = textureLod(uSky, Rw, mix(2.5, 4., 1. - metal)).rgb;
  vec3 dif = c * (uLCol * (wrap * .74 + nl * .30) + amb * 1.4 + .13) * mix(1., .66, metal);
  vec3 spc = uLCol * (pow(max(0., dot(N, H)), 70.) * .85 + pow(max(0., dot(N, H)), 14.) * .10) * mix(vec3(1.), c * 1.5, metal);
  vec3 rfl = env * mix(vec3(.05 + .7 * fr), c * (.75 + .5 * fr), metal) * 1.7;
  vec3 rim = mix(c, vec3(1.), .35) * fr * .35;
  vec3 o = dif + spc + rfl + rim + uHeat * heat * (.35 + .65 * nv) + mix(c, vec3(1.), .5) * flash * (.35 + .9 * fr);
  return o + vec3(1., .78, .32) * sel * smoothstep(.45, .95, 1. - nv) * 1.5;
}`;
const ATOM_V = /* glsl */`
attribute vec4 iPos; attribute vec3 iCol; attribute vec4 iPar; varying vec3 vN, vP, vC; varying vec4 vPar;
void main(){ vec4 mv = viewMatrix * vec4(iPos.xyz + position * iPos.w, 1.); vN = normalize((viewMatrix * vec4(position, 0.)).xyz); vP = mv.xyz; vC = iCol; vPar = iPar; gl_Position = projectionMatrix * mv; }`;
const ATOM_F = /* glsl */`
varying vec3 vN, vP, vC; varying vec4 vPar; ${LIGHT}
void main(){ gl_FragColor = vec4(shade(vC, normalize(vN), normalize(-vP), vPar.z, vPar.x, vPar.y, vPar.w), 1.); }`;
const TUBE_V = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec3 iCa, iCb; varying vec3 vN, vP, vCa, vCb; varying float vT, vStyle, vLen;
void main(){ vec3 a = iA.xyz, b = iB.xyz, d = b - a; float L = length(d); d /= max(L, 1e-4);
  vec3 u = normalize(abs(d.y) > .95 ? cross(d, vec3(1,0,0)) : cross(d, vec3(0,1,0))), w = cross(d, u);
  vec3 n = u * position.x + w * position.z; vec3 p = a + d * (position.y * L) + n * iA.w;
  vec4 mv = viewMatrix * vec4(p, 1.); vN = (viewMatrix * vec4(n, 0.)).xyz; vP = mv.xyz; vT = position.y; vLen = L; vCa = iCa; vCb = iCb; vStyle = iB.w; gl_Position = projectionMatrix * mv; }`;
const TUBE_F = /* glsl */`
varying vec3 vN, vP, vCa, vCb; varying float vT, vStyle, vLen; uniform float uTime; ${LIGHT}
void main(){ int s = int(vStyle + .5); vec3 c = vT < .5 ? vCa : vCb;
  if (s == 4) { gl_FragColor = vec4(mix(vCa, vCb, vT), 1.); return; }
  if (s == 3) { if (fract(vT * vLen * 2.2 - uTime * 1.6) > .55) discard; gl_FragColor = vec4(c * 1.6, 1.); return; }
  if (s == 1 && fract(vT * vLen * 2.6) > .62) discard;
  if (s == 2 && fract(vT * vLen * 3.4) > .55) discard;
  if (s == 1) c = mix(vCa, vCb, smoothstep(.1, .9, vT)) * 1.15;
  gl_FragColor = vec4(shade(c, normalize(vN), normalize(-vP), .0, 0., 0., 0.), 1.); }`;

const col = new THREE.Color(), COL = [];
export function elementColor(z) {          // цвета CPK/Jmol, слегка поднятые для тёмного неба
  if (!COL[z]) {
    if (!z) COL[z] = [.62, .68, .78]; else { col.set(EL[z].c).convertSRGBToLinear(); const h = {}; col.getHSL(h); col.setHSL(h.h, Math.min(1, h.s * 1.08), Math.max(.17, Math.min(.86, h.l))); COL[z] = [col.r, col.g, col.b]; }
    if (z === 7) COL[z] = [.075, .16, .92];
    if (z === 6) COL[z] = [.12, .125, .14];
  }
  return COL[z];
}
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
    this.uni = { uSky: { value: skyTex }, uLDir: { value: new THREE.Vector3(-.5, .6, .4).normalize() }, uLCol: { value: new THREE.Vector3(1, .9, .85) }, uHeat: { value: new THREE.Vector3() }, uTime: { value: 0 } };
    const mat = (v, f, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: this.uni, ...o });
    const am = mat(ATOM_V, ATOM_F);
    this.atoms = new Batch(scene, new THREE.SphereGeometry(1, 28, 18), am, { iPos: 4, iCol: 3, iPar: 4 }, 1800);
    this.nuc = new Batch(scene, new THREE.IcosahedronGeometry(1, 2), am, { iPos: 4, iCol: 3, iPar: 4 }, 9000);
    this.tubes = new Batch(scene, new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0), mat(TUBE_V, TUBE_F), { iA: 4, iB: 4, iCa: 3, iCb: 3 }, 2600);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.labels = new Batch(scene, quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: atlas() } },
      vertexShader: `attribute vec4 iPos; attribute vec4 iLab; varying vec2 vU; varying float vA, vW;
        void main(){ vW = step(999., iLab.x); float cell = iLab.x - vW*1000.; vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); vec3 f = normalize(-mv.xyz), rt = normalize(cross(vec3(0.,1.,0.), f)), up = cross(f, rt); vec2 o = (position.xy * iLab.y + iLab.zw) * iPos.w; mv.xyz += f * iPos.w * 1.03 + rt * o.x + up * o.y; float s = 1./${GRID}.; vec2 c = vec2(mod(cell, ${GRID}.), floor(cell/${GRID}.+.001)); vU = vec2((c.x + uv.x) * s, 1. - (c.y + 1. - uv.y) * s); vA = smoothstep(75., 30., -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec2 vU; varying float vA, vW; uniform sampler2D uMap; void main(){ vec4 t = texture2D(uMap, vU); if (t.a < .02) discard; gl_FragColor = vec4(mix(t.rgb, vec3(.92,.95,1.), vW), t.a * vA * .95); }',
    }), { iPos: 4, iLab: 4 }, 2200);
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
    this.atoms.mesh.renderOrder = 1; this.tubes.mesh.renderOrder = 1; this.halos.mesh.renderOrder = 3; this.points.renderOrder = 4; this.labels.mesh.renderOrder = 2;
  }
  begin() { for (const b of [this.atoms, this.nuc, this.tubes, this.labels, this.halos]) b.n = 0; this.pN = 0; }
  end() {
    for (const b of [this.atoms, this.nuc, this.tubes, this.labels, this.halos]) b.end();
    this.points.geometry.setDrawRange(0, this.pN); for (const a of [this.pp, this.pc, this.ps]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.pN * a.itemSize); a.needsUpdate = true; }
  }
  ball(b, x, y, z, r, c, flash = 0, heat = 0, metal = 0, sel = 0) {
    if (b.n >= b.cap) return; const i = b.n++, p = b.a.iPos.array, k = b.a.iCol.array, q = b.a.iPar.array;
    p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = r; k[i * 3] = c[0]; k[i * 3 + 1] = c[1]; k[i * 3 + 2] = c[2]; q[i * 4] = flash; q[i * 4 + 1] = heat; q[i * 4 + 2] = metal; q[i * 4 + 3] = sel;
  }
  atom(x, y, z, r, Z, flash, heat, sel) { this.ball(this.atoms, x, y, z, r, elementColor(Z), flash, heat, Z && isMetal(Z) ? 1 : 0, sel); }
  nucleon(x, y, z, r, proton, flash) { this.ball(this.nuc, x, y, z, r, proton ? [.88, .16, .13] : [.42, .52, .70], flash, 0, 0, 0); }
  label(x, y, z, r, cell, size = .74, ox = 0, oy = 0) {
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
