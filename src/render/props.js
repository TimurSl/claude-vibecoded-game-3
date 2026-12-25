// Предметы: всё лепится из простых фигур и красится тем же светом, что и атомы. Готовых моделей в игре нет.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TeapotGeometry } from 'three/examples/jsm/geometries/TeapotGeometry.js';
import { LIGHT } from './batch.js';

const V = /* glsl */`attribute vec3 aC; attribute vec2 aM; varying vec3 vN, vP, vC, vO; varying vec2 vM; uniform vec3 uWave; uniform float uTime;
void main(){ vO = position; vC = aC; vM = aM; vec3 p = position; if (uWave.x > 0.) { float k = smoothstep(uWave.z, -uWave.z, p.z); p.y += sin(p.z*uWave.y + uTime*1.6)*uWave.x*k*k; }
#ifdef USE_INSTANCING
  mat4 M = modelViewMatrix*instanceMatrix; vC *= instanceColor;
#else
  mat4 M = modelViewMatrix;
#endif
  vec4 mv = M*vec4(p, 1.); vP = mv.xyz; vN = (M*vec4(normal, 0.)).xyz; gl_Position = projectionMatrix*mv; }`;
const F = /* glsl */`varying vec3 vN, vP, vC, vO; varying vec2 vM; uniform float uFlash, uFade; uniform vec2 uFront; ${LIGHT}
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 o = vM.y > .01 ? vC*vM.y*(1. + .16*sin(uTime*2.4 + vO.x*7. + vO.y*5.)) : shade(vC, N, normalize(-vP), 10. + vM.x, uFlash, 0., 0., vO*2.);
  float vis = uFade; if (uFront.y > 0.) vis *= mix(.16, 1., smoothstep(uFront.x - uFront.y*.55, uFront.x + uFront.y*.15, -vP.z));      // то, что ближе центра, становится решёткой и не закрывает атомы
  if (vis < 1. && fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00584)))) > vis) discard; gl_FragColor = vec4(o, 1.); }`;
export const propMat = (R, o = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, side: o.side || THREE.FrontSide, uniforms: { ...R.uni, uWave: { value: new THREE.Vector3(...(o.wave || [0, 0, 1])) }, uFlash: { value: 0 }, uFade: { value: 1 }, uFront: { value: new THREE.Vector2(0, 0) } } });

const C = new THREE.Color(), lin = c => { if (Array.isArray(c)) return c; C.set(c); return [C.r, C.g, C.b]; };
// Деталь: [геометрия, цвет, { m: материал, e: свечение, p: сдвиг, r: поворот, s: размер }]
export function part(R, list, o) {
  const G = list.map(([g0, c, q = {}]) => {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(), s = q.s ?? 1; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(q.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(q.r || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))));
    const n = g.attributes.position.count, a = new Float32Array(n * 3), m = new Float32Array(n * 2), l = typeof c === 'function' ? null : lin(c); for (let i = 0; i < n; i++) { const k = l || lin(c(g.attributes.position, i)); a.set(k, i * 3); m[i * 2] = q.m ?? 0; m[i * 2 + 1] = q.e ?? 0; }
    for (const k in g.attributes) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); g.setAttribute('aC', new THREE.BufferAttribute(a, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 2)); return g;
  });
  const m = new THREE.Mesh(mergeGeometries(G), propMat(R, o)); m.frustumCulled = false; return m;
}
export const sph = (r = 1, a = 28, b = 20) => new THREE.SphereGeometry(r, a, b), box = (x, y, z, r = .06, s = 3) => new RoundedBoxGeometry(x, y, z, s, r), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 18) => new THREE.ConeGeometry(r, h, n), tor = (R, r, a = 40, b = 10, arc = 6.2832) => new THREE.TorusGeometry(R, r, b, a, arc), cap = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 14);

export function robot(R, col) {          // БАК-7: игрушка на пружинке, он же бортовой разум. С цветом — робот напарника
  const g = new THREE.Group(), W = '#e9e4f2', D = '#231f38', A = col || '#ffc64b';
  g.add(part(R, [[cyl(.34, .42, .08), D, { p: [0, .04, 0] }], [sph(.36), W, { p: [0, .34, 0], s: [1, .82, .9] }], [cyl(.12, .12, .03), A, { p: [0, .36, .32], r: [1.45, 0, 0], e: 1.5 }], [box(.34, .05, .03), '#ff6f7d', { p: [0, .22, .33], r: [-.3, 0, 0] }], ...[-1, 1].flatMap(s => [[cap(.065, .2), W, { p: [.40 * s, .33, .05], r: [0, 0, .5 * s] }], [sph(.09), D, { p: [.47 * s, .20, .08] }]]), ...[0, 1, 2, 3].map(i => [tor(.10, .022, 24, 8), '#b9bdd0', { p: [0, .62 + i * .045, 0], r: [1.5708, 0, 0], m: 1 }])]));
  const h = g.head = new THREE.Group(); h.position.y = .80; g.add(h);
  h.add(part(R, [[box(.98, .74, .74, .24, 6), W, { p: [0, .36, 0] }], [box(.80, .50, .12, .10, 5), '#0d0b1c', { p: [0, .36, .335] }], ...(col ? [[box(1.0, .10, .76, .05, 3), col, { p: [0, .66, 0] }], [tor(.365, .035, 30, 8), col, { p: [0, -.42, 0], r: [1.5708, 0, 0] }], [cyl(.10, .20, .16, 16), '#4b4866', { p: [0, -.84, 0], m: 1 }]] : []), ...[-1, 1].map(s => [cyl(.13, .13, .10), col || '#5ba8ff', { p: [.51 * s, .36, 0], r: [0, 0, 1.5708], m: 1 }]), [cyl(.015, .015, .26), '#b9bdd0', { p: [.18, .86, 0], m: 1 }]]));
  h.add(h.ball = part(R, [[sph(.06), col || '#ff5d6e', { p: [.18, 1.01, 0], e: 1.8 }]]));
  g.eyes = [-1, 1].map(s => { const e = part(R, [[box(.13, .21, .04, .05), '#66ffd2', { e: 1.7 }]]); e.position.set(.19 * s, .38, .405); h.add(e); return e; });
  h.add(g.mouth = part(R, [[box(.17, .035, .03, .015), '#66ffd2', { e: 1.3, p: [0, .20, .405] }]]));
  g.mood = 'ok'; g.sw = [0, 0, 0, 0];
  g.tick = (dt, t, ax = 0, az = 0) => {      // голова — грузик на пружине: качается от ускорений
    const s = g.sw; dt = Math.min(dt, .033); s[2] += (-s[0] * 90 - s[2] * 5.5 + ax * 26) * dt; s[3] += (-s[1] * 90 - s[3] * 5.5 + az * 26) * dt; s[0] += s[2] * dt; s[1] += s[3] * dt; h.rotation.z = Math.max(-.6, Math.min(.6, s[0])); h.rotation.x = Math.max(-.5, Math.min(.5, s[1])); h.rotation.y = Math.sin(t * .7) * .12;
    const bl = (t % 4.3) < .13, talk = g.talk > 0; if (talk) g.talk -= dt; const e = g.mood === 'joy' ? .45 : g.mood === 'sad' ? .6 : g.mood === 'wow' ? 1.25 : 1; g.eyes.forEach((q, i) => { q.scale.set(g.mood === 'wow' ? 1.2 : 1, bl ? .08 : e, 1); q.rotation.z = g.mood === 'sad' ? (i ? -.35 : .35) : g.mood === 'joy' ? (i ? .25 : -.25) : 0; }); g.mouth.scale.set(g.mood === 'wow' ? .6 : 1, talk ? 1 + 3 * Math.abs(Math.sin(t * 19)) : 1, 1); h.ball.scale.setScalar(1 + .2 * Math.sin(t * 3)); };
  return g;
}
export function duck(R, hat) {
  const Y = '#ffd22e', g = new THREE.Group(); g.add(part(R, [[sph(.42), Y, { p: [0, .32, 0], s: [1, .74, 1.2] }], [sph(.27), Y, { p: [0, .78, .20] }], [sph(.13), '#ff8a1f', { p: [0, .72, .47], s: [1.15, .38, 1] }], [cone(.18, .32), Y, { p: [0, .48, -.50], r: [-1.05, 0, 0] }], ...[-1, 1].flatMap(s => [[sph(.045), '#12101c', { p: [.12 * s, .86, .41] }], [sph(.23), '#ffc21a', { p: [.36 * s, .38, -.04], s: [.32, .62, 1.1] }]])])); if (hat) { const h = santa(R); h.position.set(0, .98, .16); h.scale.setScalar(.9); g.add(h); } return g;
}
export function santa(R) { return part(R, santaParts()); }
export const santaParts = () => [[cone(.22, .46, 20), '#d8213a', { p: [.02, .24, 0], r: [0, 0, -.12], m: 4 }], [tor(.22, .06, 24, 10), '#fbf8ff', { r: [1.5708, 0, 0], p: [0, .03, 0], m: 4 }], [sph(.08, 14, 10), '#fbf8ff', { p: [.09, .47, 0], m: 4 }]];
export function teapot(R) { const g = new THREE.Group(); g.add(part(R, [[new TeapotGeometry(.5, 8), '#f4f1ff'], [tor(.755, .035, 50, 8), '#3b6fd8', { r: [1.5708, 0, 0], p: [0, -.02, 0] }], [tor(.62, .02, 50, 8), '#ffc64b', { r: [1.5708, 0, 0], p: [0, .28, 0], m: 1 }]], { side: THREE.DoubleSide })); return g; }

export function cat(R) {                 // Кот в коробке. Крышка снимается, кот появляется
  const g = new THREE.Group(), K = '#b98b57', K2 = '#8f673b', c1 = '#6d6a80', c2 = '#e9e4f2', w = 1.1, q = [];
  for (const [x, z, a, b] of [[0, w / 2, w, .05], [0, -w / 2, w, .05], [w / 2, 0, .05, w], [-w / 2, 0, .05, w]]) q.push([box(a, .82, b, .015, 1), K, { p: [x, .41, z], m: 4 }]); q.push([box(w, .05, w, .015, 1), K2, { p: [0, .02, 0], m: 4 }], [box(.34, .02, .30, .01, 1), '#f4f1ff', { p: [0, .46, w / 2 + .03], r: [1.5708, 0, 0], m: 4 }], ...[0, 1, 2].map(i => [new THREE.CylinderGeometry(.10, .10, .012, 12, 1, false, i * 2.094, 1.047), '#231f38', { p: [0, .46, w / 2 + .046], r: [1.5708, 0, 0], m: 4 }])); g.add(part(R, q, { side: THREE.DoubleSide }));
  g.lid = [-1, 1].map(s => { const f = new THREE.Group(); f.position.set(0, .82, s * w / 2); f.add(part(R, [[box(w, .03, w / 2, .012, 1), K, { p: [0, 0, -s * w / 4], m: 4 }], [box(.16, .034, w / 2, .012, 1), '#d9c39a', { p: [0, .004, -s * w / 4], m: 4 }]])); g.add(f); return f; });
  const k = g.kit = new THREE.Group(); g.add(k); k.position.y = .1;
  k.add(part(R, [[sph(.40), c1, { p: [0, .34, -.05], s: [.95, .9, .8], m: 4 }], ...[-1, 1].map(s => [cap(.085, .12), c2, { p: [.24 * s, .74, .50], r: [1.2, 0, 0], m: 4 }])]));
  const h = g.hd = new THREE.Group(); h.position.set(0, .92, .08); k.add(h); h.add(part(R, [[sph(.36), c1, { s: [1.08, .92, .95], m: 4 }], [sph(.19), c2, { p: [0, -.10, .26], s: [1.15, .72, .7], m: 4 }], [sph(.045), '#ff8a9a', { p: [0, -.02, .395] }], ...[-1, 1].flatMap(s => [[cone(.13, .26, 4), c1, { p: [.22 * s, .36, 0], r: [0, .785, -.28 * s], m: 4 }], [cone(.075, .16, 4), '#ff9fb0', { p: [.215 * s, .35, .045], r: [0, .785, -.28 * s], m: 4 }], [sph(.085), '#8dff9e', { p: [.145 * s, .07, .295], s: [1, 1, .55] }], ...[-1, 0, 1].map(i => [cyl(.004, .004, .34, 5), '#ffffff', { p: [.30 * s, -.10 + i * .035, .30], r: [0, .2 * s, 1.5708 + i * .16 * s] }])]), ...[0, 1, 2].map(i => [cap(.018, .13), '#4a4760', { p: [(i - 1) * .09, .30, .17], r: [1.0, 0, 0], m: 4 }])]));
  g.pup = [-1, 1].map(s => { const e = part(R, [[sph(.05), '#0c0a16', { s: [.55, 1, .4] }]]); e.position.set(.145 * s, .07, .337); h.add(e); return e; });
  g.tail = part(R, [[cap(.055, .5), c1, { p: [0, .25, 0], m: 4 }], [sph(.075), c2, { p: [0, .55, 0], m: 4 }]]); g.tail.position.set(.2, .62, -.30); k.add(g.tail); g.open = 0; g.want = 0;
  g.tick = (dt, t) => { g.open += (g.want - g.open) * Math.min(1, dt * 4); const o = g.open; g.lid.forEach((f, i) => { f.rotation.x = (i ? 1 : -1) * o * 3.5; }); k.visible = o > .04; k.position.y = -.75 + .85 * o; h.rotation.z = Math.sin(t * 1.1) * .12; h.rotation.y = Math.sin(t * .6) * .3; g.tail.rotation.z = Math.sin(t * 2.3) * .5 - .3; const p = .5 + .5 * Math.sin(t * .8); g.pup.forEach(e => e.scale.set(.6 + p * .9, 1, 1)); };
  g.tick(1, 0); return g;
}
export function whale(R) {               // Кит: туловище — вытянутый шар, хвост ходит волной прямо в шейдере
  const N = sph(1, 64, 40), p = N.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (z + 1) / 2, w = .30 + .74 * Math.sin(Math.PI * Math.min(1, t * .80 + .10)) ** .8; const k = z < -.35 ? Math.max(.10, 1 - (-.35 - z) * 1.42) : 1; p.setXYZ(i, x * w * k * 1.05, y * w * k * (y < 0 ? .92 : .80) + (z < -.3 ? (-.3 - z) * .30 : 0), z * 3.1); } N.computeVertexNormals();
  const top = [.035, .055, .15], bel = [.62, .70, .82], body = (a, i) => { const y = a.getY(i), z = a.getZ(i), g = z > -.4 && y < -.18 ? .5 + .5 * Math.sin(a.getX(i) * 46) : 1, k = Math.min(1, Math.max(0, (-.12 - y) * 5)); return top.map((v, j) => v + (bel[j] * (.45 + .55 * g) - v) * k); };
  const fl = (s, w, l) => { const q = new THREE.Shape(); q.moveTo(0, 0); q.quadraticCurveTo(w * .7, l * .15, w, l * .9); q.quadraticCurveTo(w * .55, l * .72, 0, l * .45); return new THREE.ExtrudeGeometry(q, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .02, bevelSegments: 2, curveSegments: 10 }); };
  const L = [[N, body]], stars = []; for (const s of [-1, 1]) { L.push([fl(s, 1.25, 1.1), top, { p: [0, .26, -2.72], r: [-1.5, 0, 0], s: [s * 1.05, -1.05, 1] }], [fl(s, 1.5, .9), top, { p: [.72 * s, -.35, 1.0], r: [1.35, .25 * s, 0], s: [s, -1, 1] }], [sph(.06, 12, 8), '#f4f1ff', { p: [.80 * s, -.06, 1.95] }], [sph(.036, 10, 8), '#0c0a16', { p: [.835 * s, -.06, 1.985] }]); }
  for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI, z = -2.1 + Math.random() * 4.6, t = (z / 3.1 + 1) / 2, w = .30 + .74 * Math.sin(Math.PI * Math.min(1, t * .80 + .10)) ** .8, k = z / 3.1 < -.35 ? Math.max(.10, 1 - (-.35 - z / 3.1) * 1.42) : 1, r = Math.sqrt(Math.max(0, 1 - (z / 3.1) ** 2)); stars.push([sph(.012 + .022 * Math.random() ** 3, 8, 6), ['#ffffff', '#ffd98a', '#8fc4ff'][i % 3], { e: 1.8, p: [Math.cos(a) * w * k * 1.05 * r, Math.sin(a) * w * k * .80 * r + (z / 3.1 < -.3 ? (-.3 - z / 3.1) * .30 : 0), z] }]); }
  const g = new THREE.Group(), o = { wave: [.42, .9, 3.0], side: THREE.DoubleSide }; g.add(part(R, L, o)); g.add(part(R, stars, o)); return g;
}
// Рекламный щит: текст пишется на холсте
export function billboard(R, title, sub, col = '#ffc64b') {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), f = 'px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; cv.width = 1024; cv.height = 512; x.fillStyle = '#15122b'; x.fillRect(0, 0, 1024, 512); x.fillStyle = col; x.fillRect(0, 0, 1024, 22); x.fillRect(0, 490, 1024, 22);
  const wrap = (t, size, y, c, lh) => { x.font = '800 ' + size + f; x.fillStyle = c; x.textAlign = 'center'; let l = '', o = []; for (const w of t.split(' ')) { if (x.measureText(l + w).width > 930) { o.push(l); l = ''; } l += w + ' '; } o.push(l); o.forEach((q, i) => x.fillText(q.trim(), 512, y + i * lh)); return y + o.length * lh; }; const y = wrap(title, title.length > 34 ? 88 : 116, 160, '#fff', title.length > 34 ? 92 : 112); wrap(sub, 50, Math.max(y + 14, 330), col, 56);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.Group(), pl = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: t, toneMapped: true })); pl.position.z = .09; pl.material.color.setScalar(.92); g.add(pl);
  g.add(part(R, [[box(6.3, 3.3, .14, .05), '#8f93ad', { m: 1 }], ...[-1, 1].flatMap(s => [[cyl(.05, .05, 1.5), '#8f93ad', { p: [2.2 * s, 1.95, .35], r: [.7, 0, 0], m: 1 }], [box(.7, .16, .26, .05), '#231f38', { p: [2.2 * s, 2.35, .85] }], [box(.58, .03, .18, .01), '#fff2c8', { p: [2.2 * s, 2.255, .85], e: 2 }]]), [box(2.4, .5, .7, .1), '#5a5d78', { p: [0, -2.0, -.1], m: 1 }], ...[-1, 1].map(s => [box(2.6, .06, 1.0, .02), '#2b4d9c', { p: [2.7 * s, -2.0, -.1], m: 1 }])])); g.tex = t; return g;
}

export function rocks(R, n) {            // обломки: камень, лёд или металл — по цвету и блеску
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); }, ns = (x, y, z) => { const i = [x, y, z].map(Math.floor), f = [x - i[0], y - i[1], z - i[2]].map(v => v * v * (3 - 2 * v)); let s = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; s += h(i[0] + a, i[1] + b, i[2] + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); } return s; };
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], q = .62 + .5 * ns(...v.map(a => a * 1.3 + 9)) + .22 * ns(...v.map(a => a * 3.1 + 4)); p.setXYZ(i, v[0] * q, v[1] * q * .82, v[2] * q); } g.computeVertexNormals();
  const a = new Float32Array(p.count * 3).fill(1), m = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) m[i * 2] = 4; g.setAttribute('aC', new THREE.BufferAttribute(a, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 2)); g.deleteAttribute('uv');
  const M = new THREE.InstancedMesh(g, propMat(R), n); M.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); M.frustumCulled = false; return M;
}
export function dashboard(R) {           // пульт зонда: профиль, протянутый по дуге перед камерой
  const P = [[-.16, -2.4], [-.16, -1.56], [-.13, -1.48], [-.02, -1.445], [.34, -1.375], [.66, -1.355], [.74, -1.31], [.80, -1.32], [.86, -1.46], [.86, -2.4]], N = 48, A = 1.28, r0 = 2.3, v = [], I = []; for (let i = 0; i <= N; i++) { const a = (i / N * 2 - 1) * A; for (const [d, y] of P) v.push(Math.sin(a) * (r0 + d), y, -Math.cos(a) * (r0 + d)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < P.length - 1; j++) { const a = i * P.length + j, b = a + P.length; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals();
  const at = (a, d) => [Math.sin(a) * (r0 + d), -Math.cos(a) * (r0 + d)], L = [[f, '#2a2542', { m: 4 }]], col = ['#ff6f7d', '#ffc64b', '#5ba8ff', '#57dfa0'];
  for (let i = 0; i < 34; i++) { const a = -.92 + i / 33 * 1.84; if (Math.abs(a) < .13) continue; const [x, z] = at(a, -.075); L.push([box(.045, .02, .045, .008, 1), col[(i * 7) % 4], { p: [x, -1.462, z], r: [.35, -a, 0], e: (i * 5) % 3 ? .5 : 1.7 }]); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * (.20 + i * .105), [x, z] = at(a, .12); L.push([cyl(.035, .042, .05, 16), '#b9bdd0', { p: [x, -1.405, z], r: [.2, 0, 0], m: 1 }]); }
  const trim = []; for (let i = 0; i <= 60; i++) { const a = (i / 60 * 2 - 1) * A, [x, z] = at(a, .765); trim.push(new THREE.Vector3(x, -1.305, z)); } L.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trim), 80, .014, 8), '#ffc64b', { m: 1 }]);
  const m = part(R, L, { side: THREE.DoubleSide }); m.at = at; return m;
}
export function gimbal(R, rad = 1.13, n = 14, col = '#ffc64b') {     // кольцо магнитов вокруг камеры удержания
  const L = [[tor(rad, .011, 160, 10), '#6d7089', { m: 1 }], [tor(rad * 1.019, .0045, 160, 8), col, { m: 1 }]]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * rad, y = Math.sin(a) * rad; L.push([box(.052, .115, .085, .012, 2), '#4b4866', { p: [x, y, 0], r: [0, 0, a], m: 1 }], [tor(.047, .009, 20, 8), '#d98545', { p: [x, y, 0], r: [1.5708, 0, 0], s: [.8, 1.25, 1], m: 1 }], [box(.012, .05, .018, .004, 1), col, { p: [Math.cos(a) * (rad - .032), Math.sin(a) * (rad - .032), 0], r: [0, 0, a], e: 1.6 }]); }
  return part(R, L);
}

export function lamp(R) {                // лавовая лампа
  const g = new THREE.Group(); g.add(part(R, [[cyl(.10, .22, .22), '#8f93ad', { p: [0, .11, 0], m: 1 }], [cyl(.12, .06, .16), '#8f93ad', { p: [0, .92, 0], m: 1 }], [cyl(.12, .17, .62, 24), '#5a2a7a', { p: [0, .53, 0], m: 2 }]])); g.b = [0, 1, 2, 3].map(i => { const m = part(R, [[sph(.075 + .02 * (i % 2), 16, 12), '#ff6f7d', { e: 1.3 }]]); g.add(m); return m; });
  g.tick = (dt, t) => g.b.forEach((m, i) => { const k = (t * (.09 + i * .021) + i * .27) % 2, y = k > 1 ? 2 - k : k; m.position.set(Math.sin(i * 2 + t * .4) * .045, .30 + y * .46, .10 + Math.cos(i * 3 + t * .3) * .03); m.scale.set(1, 1.1 + .5 * Math.sin(t + i), 1); }); g.tick(0, 0); return g;
}
export function tree(R) { const L = [[cyl(.05, .06, .14), '#6b4a2c', { p: [0, .07, 0], m: 4 }]], c = ['#ff5d6e', '#ffc64b', '#5ba8ff', '#f4f1ff']; for (let i = 0; i < 3; i++) { const y = .26 + i * .20, r = .30 - i * .075; L.push([cone(r, .32, 22), '#1f7a4a', { p: [0, y, 0], m: 4 }]); for (let j = 0; j < 6; j++) { const a = j * 1.047 + i * .5; L.push([sph(.026, 10, 8), c[(i + j) % 4], { p: [Math.cos(a) * r * .86, y - .12, Math.sin(a) * r * .86], e: 1.9 }]); } } L.push([new THREE.OctahedronGeometry(.06), '#ffc64b', { p: [0, .86, 0], e: 2 }]); const g = new THREE.Group(); g.add(part(R, L)); return g; }
