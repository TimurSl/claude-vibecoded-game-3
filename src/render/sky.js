// Небо каждой области рисуется шейдером один раз в кубическую карту: дальше это обычная текстура.
import * as THREE from 'three';
import { blackbody } from '../core/thermo.js';

const FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform vec3 uA, uB, uC, uDust; uniform float uDens, uSeed; uniform int uType; uniform vec3 uObj;
float h(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 M = mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=M*p*2.03; a*=.5; } return s; }
float ridge(vec3 p){ float s=0.,a=.5,w=1.; for(int i=0;i<6;i++){ float v=1.-abs(n(p)*2.-1.); v*=v*w; w=clamp(v*1.8,0.,1.); s+=a*v; p=M*p*2.05; a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
void main(){
  vec3 d = normalize(vDir), p = d*1.6 + uSeed;
  vec3 q = vec3(fbm(p*1.3), fbm(p*1.3+7.3), fbm(p*1.3+13.7));
  float f = fbm(p*1.5 + 2.4*q), g = ridge(p*1.9 + 1.3*q), k = fbm(p*4.0 + 3.0*q.zxy);
  float cloud = smoothstep(.38,.86,f), fil = pow(g, 1.7);
  // система координат небесного объекта
  vec3 o = normalize(uObj), ux = normalize(cross(vec3(0,1,0), o)), uy = cross(o, ux);
  float ang = acos(clamp(dot(d,o),-1.,1.)); vec2 uv = vec2(dot(d,ux), dot(d,uy)) / max(.15, dot(d,o)); float front = smoothstep(.1,.35,dot(d,o)); if (uType > 1 && uType < 6) uv *= 1.75;
  float dust = smoothstep(.50,.78, fbm(p*2.2 - 1.8*q.yzx));
  vec3 col = vec3(.0025,.003,.006);
  // межзвёздный фон и дальний млечный путь
  float band = exp(-pow((d.y*.86 + d.x*.42 + (q.x-.5)*.22)*3.2, 2.));
  col += mix(vec3(.10,.09,.12), vec3(.16,.13,.10), k) * band * (.25+.6*k) * (1.-.8*dust) * .55;
  float glow = exp(-ang*1.55);
  if (uType == 0) {            // область H II: светящаяся полость и тёмные прожилки
    float core = exp(-ang*2.6);
    col += uA * cloud * (.12 + .75*glow) * (.35+fil*1.5) * uDens * .8;
    col += uB * pow(max(0., k*1.5-.45), 1.6) * core * 1.15;
    col += uC * smoothstep(.55,.95,q.y+.12) * .10 * (1.-core);
    col += vec3(1.,.62,.62) * core*core * .30 * (.2+f);
    col *= 1. - .82*dust*(1.-core*.7);
    col += vec3(.75,.85,1.) * exp(-ang*42.) * 2.6;
  } else if (uType == 1) {     // тёмное облако: почти всё закрыто пылью, края подсвечены
    float den = smoothstep(.36,.66, fbm(p*1.7 + 2.1*q)), edge = den*(1.-den)*4.;
    col += uA * (cloud*.34 + .08) * (1.-den*.85);
    col += uB * edge * (.14 + 1.1*glow) * (.35+fil);
    col = mix(col, uDust*(1.+2.*k), den*.88);
    col += uB * vec3(1.,.75,.55) * exp(-ang*9.) * .9 * (.4+k);
  } else if (uType == 2) {     // протопланетный диск под углом
    vec2 e = rot(.42) * uv; e.y *= 2.7; float r = length(e), a = atan(e.y, e.x);
    float gaps = 1. - .82*exp(-pow((r-.34)*34.,2.)) - .72*exp(-pow((r-.52)*30.,2.)) - .6*exp(-pow((r-.70)*26.,2.)) - .4*exp(-pow((r-.86)*26.,2.));
    float disk = smoothstep(1.12,.72,r) * smoothstep(.03,.09,r) * gaps * front;
    float tex = .72 + .4*fbm(vec3(r*26., a*1.4, uSeed)) ;
    col += (mix(uB*1.5, uA*.55, smoothstep(.05,.55,r)) * disk * tex) * (.85/(1.+r*3.2));
    vec2 jt = rot(.42)*uv; float jet = exp(-pow(jt.x*(26./(1.+abs(jt.y)*7.)),2.)) * exp(-abs(jt.y)*1.7) * front * smoothstep(.02,.12,abs(jt.y));
    col += vec3(.45,.65,1.) * jet * .55 * (.6+k);
    col += uC * cloud * (.18+.6*glow) * uDens; col *= 1.-.55*dust*(1.-disk);
    col += vec3(1.,.86,.62) * exp(-ang*52.) * 3.2 * front;
  } else if (uType == 3) {     // планетарная туманность: вложенные оболочки
    vec2 e = rot(-.35)*uv; e *= vec2(1.15,.92); float r = length(e), a = atan(e.y,e.x);
    float wob = .035*sin(a*2.+.6) + .16*(fbm(vec3(cos(a)*2.,sin(a)*2.,uSeed)*1.6)-.5) + .05*(fbm(vec3(e*7.,uSeed))-.5);
    float knots = .25 + 2.1*pow(ridge(vec3(e*3.6,uSeed)+.9*q), 1.5);
    float s1 = exp(-pow((r-.20-wob)*30.,2.)), s2 = exp(-pow((r-.36-wob*1.6)*17.,2.)), s3 = exp(-pow((r-.62-wob*2.)*7.,2.));
    float rays = .55+.9*pow(fbm(vec3(cos(a)*6.,sin(a)*6.,r*1.2+uSeed)),2.)*2.;
    float halo = 0.; for (int i=0;i<6;i++) halo += exp(-pow((r-.86-float(i)*.13)*42.,2.)) * .10;
    col += front*(uB*(s1*.80*(.4+knots*.6) + smoothstep(.36,.0,r)*.12) + uC*s2*.46*knots + uA*(s3*.40*rays*knots + s2*.20) + uB*halo*.34*(.4+k));
    col += uA*cloud*.10; col += vec3(.75,.9,1.)*exp(-ang*60.)*5.;
  } else if (uType == 4) {     // остаток сверхновой: рваная оболочка из волокон
    float r = length(uv), a = atan(uv.y,uv.x);
    vec3 s = vec3(uv*3.4, uSeed); vec3 w = vec3(fbm(s), fbm(s+4.1), fbm(s+9.2));
    float R = .56 + .10*(w.x-.5)*2.; float shell = exp(-pow((r-R)*9.,2.)) + .45*smoothstep(R,.12,r);
    float fl = pow(ridge(s*1.25+2.6*w),1.5)*2.0, fl2 = pow(ridge(s*2.3-1.9*w.zxy),1.8)*1.8;
    float edge = exp(-pow((r-R-.10)*30.,2.));
    col += front*shell*(mix(uA,uC,smoothstep(.42,.62,w.y))*fl + uB*fl2*smoothstep(.40,.65,w.z)*1.1) * .95;
    col += front*uB*edge*.55*(.4+w.x); col += front*uA*smoothstep(R,.0,r)*.07;
    col += (uA*.5+uB*.4)*cloud*.10; col += vec3(.7,.8,1.)*exp(-ang*80.)*3.;
  } else if (uType == 6) {     // межгалактический простор: млечный путь
    float mw = exp(-pow((d.y*.92 + d.z*.30 + (q.x-.5)*.16)*4.6, 2.)); col += mix(uA, uB, k) * mw * (.10+.42*k*k) * (1.-.88*smoothstep(.44,.66,fbm(p*3.1-1.4*q.yzx)));
    col += uC * cloud * .045;
  } else {                     // килоновая: голубые полярные выбросы, красный тор, джет
    vec2 e = rot(.62)*uv; float r = length(e);
    float cone = exp(-pow(e.x/(.05+abs(e.y)*.62),2.)) * exp(-r*2.5);
    float tor = exp(-pow((length(e*vec2(1.,2.2))-.36)*8.,2.));
    float t = .45+1.2*fbm(vec3(e*5.,uSeed)+q), fl = ridge(vec3(e*4.2,uSeed)+1.6*q);
    col += front*(uA*cone*.85*t*(.4+1.1*fl) + uB*tor*(.12+1.2*fl) + uC*exp(-r*3.4)*.22*t);
    float jet = exp(-pow(e.x*(48./(1.+abs(e.y)*5.)),2.)) * exp(-abs(e.y)*1.4) * front;
    col += vec3(.7,.8,1.)*jet*.9; float ring = exp(-pow((r-.95)*22.,2.)) + .6*exp(-pow((r-1.28)*18.,2.)); col += uC*ring*.045*front*(.3+1.4*k);
    col += uC*cloud*.10; col += vec3(.95,.92,1.)*exp(-ang*60.)*4.;
  }
  col = max(col, 0.); col = col * (1. + col) / (1. + col*1.35); gl_FragColor = vec4(col, 1.);
}`;

export class Sky {
  constructor(renderer, scene, size = 1024) {
    this.r = renderer; this.scene = scene; this.size = size; this.group = new THREE.Group(); scene.add(this.group);
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.bakeMat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uDust: { value: new THREE.Color() }, uDens: { value: 1 }, uSeed: { value: 1 }, uType: { value: 0 }, uObj: { value: new THREE.Vector3(-.35, .18, -1) } },
    });
    this.bakeScene = new THREE.Scene(); this.bakeScene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.bakeMat));
    this.cubeCam = new THREE.CubeCamera(.1, 10, this.rt);
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(900, 900, 900), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uSky: { value: this.rt.texture }, uGain: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: 'varying vec3 vD; uniform samplerCube uSky; uniform float uGain; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(textureCube(uSky, d).rgb * uGain, 1.); }',
    }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; this.group.add(this.dome);
    this.stars = this.makeStars(5200); this.group.add(this.stars);
  }
  makeStars(n) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, t = Math.random() * 6.2832, s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(t) * 400, u * 400, s * Math.sin(t) * 400], i * 3);
      const T = 2800 + 22000 * Math.random() ** 3, c = blackbody(T), m = Math.random() ** 9;        // звёздных гигантов мало, тусклых карликов много
      col.set(c.map(v => v * (.25 + 1.9 * m)), i * 3); sz[i] = 1.1 + 3.4 * m;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uPR: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: 'attribute float aS; varying vec3 vC; uniform float uPR; void main(){ vC = color; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position,1.); gl_Position = p.xyww; gl_PointSize = aS*uPR; }',
      fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vC*exp(-r*r*3.5), 1.); }',
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -9; return p;
  }
  bake(region) {
    const s = region.sky, u = this.bakeMat.uniforms;
    u.uA.value.setRGB(...s.a); u.uB.value.setRGB(...s.b); u.uC.value.setRGB(...s.c); u.uDust.value.setRGB(...s.dust); u.uDens.value = s.dens; u.uSeed.value = s.seed; u.uType.value = s.type;
    const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cubeCam.update(this.r, this.bakeScene); this.r.toneMapping = tm;
  }
  resize(n) { this.size = n; this.rt.dispose(); this.rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cubeCam = new THREE.CubeCamera(.1, 10, this.rt); this.dome.material.uniforms.uSky.value = this.rt.texture; }
  setPixelRatio(v) { this.stars.material.uniforms.uPR.value = v; }
}
