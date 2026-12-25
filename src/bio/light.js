// Общий свет всех эпох: солнце с тенями, небо, огонь, дымка. И материал фигур: кожа, ткань, волосы, металл, мех, глаза.
import * as THREE from 'three';
export const LIT = /* glsl */`
uniform vec3 uSun, uSunC, uSkyC, uGndC, uFogC; uniform float uFogD, uTime; uniform vec4 uFire[4]; uniform vec3 uFireC, uFireC2; uniform mat4 uShM; uniform float uShOn; uniform highp sampler2DShadow uShT;
vec3 wpos(vec3 v){ return cameraPosition-v/gl_FragCoord.w/max(.05,dot(v,vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))); }
float shade(vec3 w, vec3 n){ if(uShOn<.5) return 1.; vec4 q=uShM*vec4(w+n*.05,1.); vec3 p=q.xyz*.5+.5; if(any(lessThan(p.xy,vec2(.01)))||any(greaterThan(p.xy,vec2(.99)))||p.z>1.) return 1.; float s=0.; vec2 t=vec2(1.1/2048.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=texture(uShT,vec3(p.xy+vec2(i,j)*t*1.3,p.z-.0012)); vec2 e=smoothstep(.0,.08,min(p.xy,1.-p.xy)); return mix(1.,s/9.,e.x*e.y); }
vec3 fire(vec3 n, vec3 v){ vec3 s=vec3(0.); if(uFire[0].w+uFire[1].w+uFire[2].w+uFire[3].w<=0.) return s; vec3 w=wpos(v); for(int i=0;i<4;i++){ float R=uFire[i].w; if(R<=0.) continue; vec3 L=uFire[i].xyz-w; float q=dot(L,L); vec3 C=i<2?uFireC:uFireC2; s+=C*(max(0.,dot(n,L/sqrt(q+.01)))*.75+.25)*exp(-q/(R*R)*1.6)*(C.b>1.?1.:.9+.1*sin(uTime*11.+float(i)*3.)*sin(uTime*7.3)); } return s; }
vec3 lit(vec3 c, vec3 n, vec3 v){ float d = max(0., (dot(n,uSun)+.25)/1.25); d*=mix(1.,shade(wpos(v),n),step(0.001,uShOn)*smoothstep(-.1,.15,dot(n,uSun))); return c*(uSunC*d + mix(uGndC,uSkyC,n.y*.5+.5) + fire(n,v)) + pow(clamp(1.-dot(n,v),0.,1.),3.5)*uSkyC*.35*(.4+c); }
vec3 fog(vec3 c, float d){ return mix(uFogC, c, exp(-d*uFogD)); }
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.15+ns(p*8.3)*.08; }
`;
const C3 = (...a) => new THREE.Color(...a);
export const lights = () => ({ uSun: { value: new THREE.Vector3(.45, .75, .35).normalize() }, uSunC: { value: C3(1.5, 1.4, 1.2) }, uSkyC: { value: C3(.4, .5, .65) }, uGndC: { value: C3(.18, .16, .14) }, uFogC: { value: C3(.1, .2, .3) }, uFogD: { value: .01 }, uTime: { value: 0 }, uFireC: { value: C3(2.3, 1.02, .32) }, uFireC2: { value: C3(2.3, 1.02, .32) }, uFire: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uShM: { value: new THREE.Matrix4() }, uShOn: { value: 0 }, uShT: { value: null } });

// Материалы частей: 0 кожа, 1 ткань, 2 волосы, 3 кожа выделанная, 4 металл, 5 рог и кость, 6 глаз, 7 свечение, 8 перепонка, 9 мех, 10 чешуя, 11 кристалл, 12 тень рта, 13 лоск
export const VS = /* glsl */`
attribute vec4 aC; attribute vec2 aA; attribute vec3 aT; varying vec3 vN,vV,vP,vT,vC; varying float vD; varying vec3 vM;
#include <skinning_pars_vertex>
void main(){ vec3 objectNormal=normal, transformed=position; vec3 tg=aT;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_SKINNING
 if(aC.w!=6.) tg=(skinMatrix*vec4(aT,0.)).xyz;
#endif
 vP=position; vC=aC.rgb; vM=vec3(aC.w,aA); mat3 mm=mat3(modelMatrix); vec4 w=modelMatrix*vec4(transformed,1.); vN=normalize(mm*objectNormal); vT=aC.w==6.?aT:mm*tg; vV=normalize(cameraPosition-w.xyz); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
export const FS = LIT + /* glsl */`
uniform vec3 uTint,uCol2,uGlow; uniform float uHurt,uSel,uFreck,uPatt,uFur,uGhost,uWet,uIce,uFlat; varying vec3 vN,vV,vP,vT,vC; varying float vD; varying vec3 vM;
float ggx(float nh,float r){ float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d+1e-5); }
void main(){ float k=floor(vM.x+.5), ao=vM.y; vec3 n=normalize(vN), v=normalize(vV), c=vC*uTint, w=wpos(v), h=normalize(v+uSun); float nl=dot(n,uSun), nv=clamp(dot(n,v),0.,1.), fr=pow(1.-nv,4.); vec3 o;
 if(k==6.){ vec3 d=normalize(vT); float a=acos(clamp(d.z,-1.,1.)), ir=.70, an=atan(d.y,d.x); float rays=.75+.35*ns(vec3(an*7.,a*5.,3.))+.15*sin(an*24.); vec3 iris=c*(.45+1.5*smoothstep(ir*.35,ir,a)*.7+.9*smoothstep(.25,-.6,d.y/ir))*rays; iris=mix(iris,vec3(.02,.015,.02),smoothstep(ir*.42+.05,ir*.42-.02,a)); iris*=smoothstep(ir+.02,ir-.13,a)*.88+.12; vec3 q=mix(iris,vec3(.93,.92,.94)*(.72+.28*smoothstep(.95,.2,abs(d.x))),smoothstep(ir-.02,ir+.035,a)); float up=smoothstep(.62,.05,d.y+.12); q*=.34+.66*up; float sh=shade(w,n); o=q*(uSunC*(.25+.5*max(0.,nl))*(.5+.5*sh)+uSkyC*.9+uGndC*.4+fire(n,v)*.9); vec3 g=normalize(vec3(.32,.42,.85)); float s1=smoothstep(.15,.10,distance(d*vec3(1.,1.,1.),g)), s2=smoothstep(.075,.05,distance(d,normalize(vec3(-.25,-.28,.93)))); o+=(s1*1.5+s2*.6)*(uSunC*.4+uSkyC*.6+.25+fire(n,v)*.2); o+=uGlow*smoothstep(ir,ir*.5,a)*.6; o=mix(o,vec3(dot(o,vec3(.33))),uGhost*.6); gl_FragColor=vec4(fog(o,vD),1.); return; }
 if(k==7.){ o=c*(1.6+.35*sin(uTime*3.+vP.y*9.)); gl_FragColor=vec4(fog(o,vD*.6),1.); return; }
 if(k==12.){ gl_FragColor=vec4(fog(c*(uSkyC+uSunC*.2+fire(n,v)*.3),vD),1.); return; }
 float sh=shade(w,n), rough=.6, spec=.25, sheen=0., sss=0.; vec3 F=vec3(.04);
 if(k==0.){ float f=fb(vP*vec3(46.)); c*=.93+.14*f; if(uPatt>.3){ float st=sin(vP.z*17.+fb(vP*3.)*7.), sp=smoothstep(.48,.60,fb(vP*7.+3.)), m=uPatt<.66?sp:smoothstep(-.1,.5,st); c=mix(c,uCol2*(.55+.5*ao),m*.75*smoothstep(.25,.5,uPatt)*vM.z); c*=.80+.35*smoothstep(.35,.75,fb(vP*26.)); float e=ns(vP*70.); n=normalize(n+(vec3(e,ns(vP*70.+5.),ns(vP*70.+9.))-.5)*.28); } if(uFreck>0.&&vP.z>0.){ float q=smoothstep(.70,.80,ns(vP*vec3(150.,150.,60.)))*uFreck*vM.z; c=mix(c,c*vec3(.62,.42,.34),q); } sss=.9; rough=.48; spec=.35; }
 else if(k==1.){ float wv=sin(vP.x*620.)*sin(vP.y*620.)*.05*smoothstep(3.,1.,vD); float f=fb(vP*vec3(9.,3.,9.)); n=normalize(n+(vec3(ns(vP*vec3(16.,4.,16.)),ns(vP*vec3(12.,6.,12.)+5.),ns(vP*vec3(16.,4.,16.)+9.))-.5)*.34*(1.-vM.z)); c*=.84+.3*f+wv; sheen=.55; rough=.85; spec=.12; }
 else if(k==2.){ float s=ns(vec3(dot(vP,vec3(90.,6.,90.)),vP.y*7.,vP.x*60.)); c*=.68+.6*s; rough=.4; spec=0.; }
 else if(k==3.){ c*=.75+.45*fb(vP*22.); rough=.42; spec=.6; n=normalize(n+(vec3(ns(vP*60.),ns(vP*60.+4.),ns(vP*60.+8.))-.5)*.14); }
 else if(k==4.){ F=c; c*=.12; rough=.26; spec=1.4; }
 else if(k==5.){ c*=.72+.5*fb(vP*vec3(18.,60.,18.)); rough=.35; spec=.7; }
 else if(k==8.){ float vein=smoothstep(.06,.0,abs(fb(vP*7.)-.5)); c=mix(c,c*vec3(.55,.35,.4),vein*.6); float back=max(0.,-nl)*.8+max(0.,nl)*.25; sss=.5; o=c*uSunC*back*sh; }
 else if(k==9.||k==10.){ float st=sin(vP.z*20.+fb(vP*4.)*6.), sp=smoothstep(.50,.60,fb(vP*8.+3.)), m=uPatt<.33?0.:uPatt<.66?sp:smoothstep(.0,.35,st); c=mix(c,uCol2*(.6+.4*ao),m*.8*smoothstep(.25,.5,uPatt)*vM.z); if(k==9.){ vec3 T=normalize(vT+1e-4); float f=ns(vP*vec3(70.,70.,70.)+T*ns(vP*30.)*3.), g=ns(vP*vec3(150.)); c*=.62+.42*f+.30*g; n=normalize(n+(vec3(f,g,ns(vP*90.+7.))-.5)*.55); sheen=.8*uFur; rough=.8; spec=.12; } else { vec3 q=vP*34.; vec2 cell=vec2(q.x+q.z*.6,q.y+floor(q.z)*.5); float e=ns(vP*52.); float sc=smoothstep(.32,.62,e); c*=.62+.55*sc; n=normalize(n+(vec3(e,ns(vP*52.+5.),ns(vP*52.+9.))-.5)*.5); rough=.4; spec=.45; } }
 else if(k==11.){ vec3 q=floor(vP*16.); n=normalize(n+(vec3(h1(q),h1(q+3.),h1(q+7.))-.5)*.9); rough=.12; spec=1.3; sss=.35; }
 else if(k==13.){ rough=.16; spec=.9; }
 if(uIce>0.){ float f=smoothstep(.62-uIce*.5,.75,fb(vP*6.)+n.y*.25); c=mix(c,vec3(.72,.86,.98),f*.85); spec+=f*.8; rough=mix(rough,.2,f); }
 if(uWet>0.){ c*=1.-.4*uWet; spec+=uWet*.8; rough=mix(rough,.18,uWet); }
 float wrap=sss>0.?.45:.18, d=max(0.,(nl+wrap)/(1.+wrap)); vec3 dif=vec3(d)*mix(sh,1.,sss*.12); if(sss>0.) dif=pow(vec3(d),vec3(.88,1.05,1.12))*mix(sh,1.,.1); vec3 amb=mix(uGndC,uSkyC,n.y*.5+.5); float av=ao*ao*.35+ao*.65; vec3 L=uSunC*dif*mix(1.,ao,.45)+amb*av+fire(n,v)*mix(1.,ao,.6);
 vec3 col=c*L; if(k==8.) col=mix(col,o+c*amb,.5); if(sss>0.&&k==0.) col+=c*vec3(.8,.30,.20)*pow(clamp(1.-abs(nl),0.,1.),3.)*uSunC*.10*sh;
 float nh=max(0.,dot(n,h)); if(k==2.){ vec3 T=normalize(vT+n*(ns(vec3(vP.x*80.,vP.y*5.,vP.z*80.))-.5)*.5); float th=dot(T,h), s=sqrt(max(0.,1.-th*th)), l1=pow(s,110.), th2=dot(normalize(T+n*.22),h), l2=pow(sqrt(max(0.,1.-th2*th2)),22.); vec3 fl=fire(n,v); float tv=pow(sqrt(max(0.,1.-dot(T,v)*dot(T,v))),12.); col+=(l1*.32*uSunC*sh+l2*.35*c*3.*uSunC*sh)*max(0.,nl*.7+.3)*ao+(c*2.2+.06)*tv*.18*(uSkyC+fl*.8)*ao; }
 else { float g=ggx(nh,rough); col+=(F+(1.-F)*pow(1.-max(0.,dot(h,v)),5.))*g*spec*uSunC*sh*max(0.,nl)*2.2*ao; vec3 rf=reflect(-v,n), env=mix(uGndC*1.4,uSkyC*1.7,smoothstep(-.35,.6,rf.y))+uSunC*.35*pow(max(0.,dot(rf,uSun)),24.)*sh+fire(rf,v)*.7; col+=env*(F+(1.-F)*fr)*(1.-rough)*(1.-rough)*spec*2.*ao; }
 col+=sheen*pow(1.-nv,3.)*(uSkyC*.8+uSunC*.18*sh)*(c*1.4+.05)*ao; col+=fr*uSkyC*.30*ao;
 col=mix(col,vec3(.9,.12,.08)*(.4+L*.5),uHurt*.55); col+=uSel*pow(1.-nv,3.)*vec3(.34,.24,.10);
 if(uGhost>0.){ float g=dot(col,vec3(.3,.5,.2)); float e=pow(1.-nv,1.8); col=mix(col,vec3(g)*uGlow*1.1+uGlow*(e*.9+.06),uGhost); }
 gl_FragColor=vec4(fog(col,vD),1.); }`;
export function skinMat(u, o = {}) { const c = (v, d) => ({ value: C3(...(v || d)) }); return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: o.side ?? THREE.FrontSide, uniforms: { ...u, uTint: c(o.tint, [1, 1, 1]), uCol2: c(o.col2, [.2, .15, .1]), uGlow: c(o.glow, [0, 0, 0]), uHurt: { value: 0 }, uSel: { value: 0 }, uFreck: { value: o.freck || 0 }, uPatt: { value: o.patt || 0 }, uFur: { value: o.fur ?? 1 }, uGhost: { value: o.ghost || 0 }, uWet: { value: o.wet || 0 }, uIce: { value: o.ice || 0 }, uFlat: { value: 0 } } }); }

// Карта теней: сцена рисуется глазами солнца. Чтобы шаг и взмах руки отбрасывали верную тень, вершинный шейдер берём у самого тела.
export class Shadows {
  constructor(u, size = 2048) { this.u = u; this.size = size; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200); this.twins = new WeakMap(); this.list = []; this.v = new THREE.Vector3(); }
  init() { const t = new THREE.DepthTexture(this.size, this.size, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(this.size, this.size, { depthTexture: t, depthBuffer: true, stencilBuffer: false }); this.u.uShT.value = t; }
  twin(m) { let t = this.twins.get(m); if (!t) { t = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', uniforms: m.uniforms, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); this.twins.set(m, t); } return t; }
  // root: группа, где у тел стоит cast = true. at: центр, R: полуширина
  render(r, root, at, R) {
    if (!this.rt) this.init(); const u = this.u, c = this.cam, d = u.uSun.value; if (d.y < .08) { u.uShOn.value = 0; return; } c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = R * 5; const px = R * 2 / this.size; c.position.copy(at).addScaledVector(d, R * 2.4); c.up.set(0, 1, .01); c.lookAt(at); c.updateMatrixWorld(); /* шаг сетки, чтобы тень не дрожала */ this.v.copy(at).applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()); c.updateProjectionMatrix(); const sw = []; root.traverseVisible(o => { if (o.isMesh || o.isSkinnedMesh) { sw.push([o, o.material, o.visible]); if (o.cast && o.material.isShaderMaterial) o.material = this.twin(o.material); else o.layers.disable(0); } }); const sib = []; for (const q of root.parent.children) if (q !== root && q.visible) { q.visible = false; sib.push(q); } const old = r.getRenderTarget(), au = r.autoClear; u.uShOn.value = 0; const held = u.uShT.value; u.uShT.value = null; r.setRenderTarget(this.rt); r.clear(); r.render(root.parent, c); for (const q of sib) q.visible = true; r.setRenderTarget(old); r.autoClear = au; for (const [o, m] of sw) { o.material = m; o.layers.enable(0); } u.uShT.value = held; u.uShOn.value = 1; u.uShM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
}
