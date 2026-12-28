// Peças do app em vidro grosso na cor Croco (degradê do Crocord: limão #8BD45E -> turquesa #3EC6C6)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const S = () => new THREE.Shape(), rr = (w, h, r, s = S(), x = -w / 2, y = -h / 2) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
const liso = P => { const s = S(); s.setFromPoints(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p, 0)), true, 'centripetal').getPoints(P.length * 10).map(p => new THREE.Vector2(p.x, p.y))); return s; };
const polar = (n, f) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI + Math.PI / 2, r = f(i, a); return [Math.cos(a) * r, Math.sin(a) * r]; });
const cruz = (a, l) => { const k = .09, P = [[l, a], [a, a], [a, l], [-a, l], [-a, a], [-l, a], [-l, -a], [-a, -a], [-a, -l], [a, -l], [a, -a], [l, -a]], s = S(), n = P.length; P.forEach((p, i) => { const q = P[(i + n - 1) % n], w = P[(i + 1) % n], m = (u) => { const d = Math.hypot(u[0] - p[0], u[1] - p[1]); return [p[0] + (u[0] - p[0]) / d * k, p[1] + (u[1] - p[1]) / d * k]; }, A = m(q), B = m(w); i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(...p, ...B); }); return s; };
// telefone: cabo em arco e as duas pontas gordinhas
const fone = () => { const s = S(); s.absarc(0, -.10, .36, Math.PI * .16, Math.PI * .84); s.absarc(0, -.10, .235, Math.PI * .84, Math.PI * .16, true); s.closePath(); const p = m => { const q = S(), c = m * .285; rr(.21, .235, .075, q, c - .105, -.115); return q; }; return [s, p(-1), p(1)]; };
const extr = (s, d, b, seg = 7) => { let g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 20 }); g.translate(0, 0, -(d - 2 * b) / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g; };
const D = .30, B = .105;
export const TIPOS = {
  ladrilho: { corpo: rr(1.02, 1.02, .26) },
  balao: { corpo: liso([[-.58, .28], [-.40, .47], [0, .51], [.40, .47], [.58, .28], [.60, .02], [.50, -.22], [.20, -.33], [-.08, -.35], [-.30, -.58], [-.40, -.57], [-.36, -.32], [-.52, -.20], [-.61, .02]]), leite: [-.27, 0, .27].map(x => { const s = S(); s.absarc(x, .08, .105, 0, Math.PI * 2); return s; }) },
  ligar: { corpo: liso(polar(24, () => .52)), leite: fone(), giro: 2.36 },
  insignia: { corpo: liso(polar(20, i => i % 2 ? .53 : .60)), leite: [(() => { const s = S(); polar(10, i => i % 2 ? .165 : .35).forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; })()] },
  gibi: { corpo: rr(.92, 1.20, .13), leite: [rr(.70, .40, .05, S(), -.35, .10), rr(.29, .44, .05, S(), -.35, -.48), (() => { const s = S(); s.moveTo(.0, -.43); s.lineTo(.30, -.48); s.lineTo(.35, -.43); s.lineTo(.35, .0); s.lineTo(-.0, -.0); return s; })()] },
  controle: { corpo: cruz(.21, .58), leite: [0, 1, 2, 3].map(i => { const a = i * Math.PI / 2, s = S(), p = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; s.moveTo(...p(.47, 0)); s.lineTo(...p(.35, .085)); s.lineTo(...p(.35, -.085)); s.closePath(); return s; }) },
};
const V = `varying vec3 vN,vV,vP;uniform float bojo;void main(){vP=position;vec3 n=normalize(normal+vec3(position.xy*bojo*abs(normal.z),0.));vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*n;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const F = `uniform sampler2D pinta,lemb;uniform vec2 res;uniform float luz,leite,temL,un,noite,fundo;varying vec3 vN,vV,vP;
float caixa(vec3 R,vec3 d,vec2 t,float cruz){vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float k=dot(R,d);if(k<=0.)return 0.;vec2 q=vec2(dot(R,x),dot(R,y))/k;vec2 a=smoothstep(t+.05,t-.05,abs(q));return a.x*a.y*(1.-cruz*(1.-smoothstep(.02,.06,min(abs(q.x),abs(q.y)))));}
void main(){vec3 N=normalize(vN),V=normalize(vV);if(fundo>.5)N=-N;float nv=clamp(dot(N,V),0.,1.),e=1.-nv;vec3 Nv=(viewMatrix*vec4(N,0.)).xyz;vec2 s=gl_FragCoord.xy/res;
float g=smoothstep(-.62,.62,vP.x*.62-vP.y*.72);vec3 cor=mix(vec3(.60,.86,.36),vec3(.20,.76,.77),g);
if(fundo>.5){float a=pow(e,1.2)*.9;gl_FragColor=vec4(cor*.62*a*(1.-noite*.4*(1.-luz)),a);return;}
// vidro grosso: desvia bastante a pintura atrás, e mais perto da borda
vec2 o=-Nv.xy*(16.+62.*e*e)*un/res;vec3 b=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*1.05;vec2 q=vec2(cos(a),sin(a))*2.2*un/res;b+=vec3(texture2D(pinta,s+o*1.05+q).r,texture2D(pinta,s+o+q).g,texture2D(pinta,s+o*.95+q).b);}b/=6.;
float esp=mix(.80,2.1,pow(e,1.25));vec3 c=b*pow(mix(vec3(1.),cor,.86),vec3(esp));c=mix(c,cor*(1.-noite*.45),.24+.10*e);
if(temL>.5){vec2 q=vP.xy/.94+.5-Nv.xy*.10;vec3 l=texture2D(lemb,q).rgb;float m=smoothstep(.60,.40,max(abs(vP.x),abs(vP.y)))*smoothstep(.62,.95,nv);c=mix(c,l*(1.02+.12*luz),m*.97*temL);}
c=mix(c,mix(vec3(.98,.99,.93),cor,.12)*(1.-noite*.30*(1.-luz)),leite*.80);
// luz entra por cima à esquerda e se junta embaixo à direita, como em vidro de verdade
float canto=smoothstep(.1,1.,dot(Nv.xy,normalize(vec2(.62,-.72)))*1.25)*smoothstep(.12,.55,e);c+=mix(vec3(.95,1.,.70),vec3(.70,1.,.96),g)*canto*(.42+.4*luz)*(1.-noite*.5*(1.-luz));
c=mix(c,cor*1.12+vec3(.10,.10,.04),luz*(.35+.25*nv)*(1.-temL)*(1.-leite));c+=vec3(.95,1.,.72)*luz*.42*exp(-dot(vP.xy,vP.xy)*7.)*(1.-temL)*(1.-leite);
float risco=smoothstep(.46,.70,e)*(1.-smoothstep(.70,.98,e));c*=1.-risco*.36*(1.-luz*.5);
vec3 R=reflect(-V,N);float f=.04+.96*pow(e,4.5);c=mix(c,mix(vec3(.45,.78,.80),vec3(1.,.97,.90),smoothstep(-.4,.7,R.y))*(1.-noite*.55),f*.62);
float w=caixa(R,normalize(vec3(-.55,.62,.75)),vec2(.26,.30),1.)*.95+caixa(R,normalize(vec3(.85,.10,.55)),vec2(.07,.40),0.)*.5+caixa(R,normalize(vec3(-.2,.95,.2)),vec2(.7,.10),0.)*.6;c+=vec3(1.,.99,.94)*w*(1.-noite*.45)*(1.-temL*.75)*mix(1.,.55,smoothstep(.75,.95,nv));
gl_FragColor=vec4(min(c,vec3(1.)),1.)*mix(.90,1.,max(e,max(leite,temL)));}`;
const feitas = {};
export function peca(tipo, U) {
  const T = TIPOS[tipo], G = feitas[tipo] ??= { corpo: extr(T.corpo, D, B), leite: (T.leite || []).map(s => extr(s, .10, .035, 4)) }, g = new THREE.Group(), u = { luz: { value: 0 }, temL: { value: 0 }, lemb: { value: null } };
  const mat = (leite, bojo, fundo) => new THREE.ShaderMaterial({ uniforms: { ...U, ...u, leite: { value: leite }, bojo: { value: bojo }, fundo: { value: +fundo } }, vertexShader: V, fragmentShader: F, side: fundo ? THREE.BackSide : THREE.FrontSide, transparent: true, depthWrite: !fundo, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const poe = (geo, m, ordem, z = 0) => { const q = new THREE.Mesh(geo, m); q.layers.set(1); q.renderOrder = ordem; q.position.z = z; q.frustumCulled = false; g.add(q); return q; };
  poe(G.corpo, mat(0, .55, true), 1); poe(G.corpo, mat(0, .55, false), 2); G.leite.forEach(q => { const m = poe(q, mat(1, .1, false), 3, D / 2 - .01); m.rotation.z = T.giro || 0; }); g.userData = { u, tipo }; return g;
}
