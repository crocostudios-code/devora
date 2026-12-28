// O palco: junta papel, tinta que se espalha, Croc (mesmo modelo e mesmo material aprovados), peças de vidro e luz.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Pintor } from '../etapa-3/desenho.js';
import { Vida } from '../etapa-3/vida.js';
import { peca } from './pecas.js';
export const W = 1080, H = 1920, PX = 285, NL = 7; const TELA = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`, v3 = (...a) => new THREE.Vector3(...a);
const RU = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float f2(vec2 p){return n2(p)*.5+n2(p*2.03+7.)*.25+n2(p*4.1+3.)*.15+n2(p*8.3+1.)*.10;}`;
export async function monta(base = '', RS = 1) { // RS: escala de saída (rascunho = .5)
  const LW = Math.round(W * RS), LH = Math.round(H * RS);
  const r = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true }), P = new Pintor(r), cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, W / H, 8, 40), giro = new THREE.Group(); cena.add(giro, P.chao);
  const d = H / PX / (2 * Math.tan(Math.PI / 18)), inc = 12 * Math.PI / 180, alvo = v3(0, 440 / PX / Math.cos(inc), 0); cam.position.copy(alvo).add(v3(0, Math.sin(inc) * d, Math.cos(inc) * d)); cam.lookAt(alvo);
  const T = n => new THREE.TextureLoader().loadAsync(base + n).then(t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }), [papel, quarto] = await Promise.all([T('papel.jpg'), T('quarto.jpg')]);
  const vec = n => Array.from({ length: NL }, () => n === 4 ? new THREE.Vector4() : v3());
  const luz = { noite: { value: 0 }, lp: { value: vec(4) }, lc: { value: vec(3) } }; // lp em pixels do quadro (x, y, raio, 0); lc cor*força
  const U = P.U; Object.assign(U, { noite: luz.noite });
  // luz ambiente e das peças também sobre o Croc: só multiplica o material aprovado, a cor dele não muda
  const LC = { lw: { value: vec(4) }, lc: luz.lc, noite: luz.noite };
  const m = P.preparar((await new GLTFLoader().loadAsync(base + '../etapa-3/croc.glb')).scene); giro.add(m);
  m.traverse(o => { if (o.isMesh && o.layers.mask & 1 && o.material.fragmentShader) { const q = o.material; Object.assign(q.uniforms, LC); q.fragmentShader = q.fragmentShader.replace('void main(){', `uniform vec4 lw[${NL}];uniform vec3 lc[${NL}];uniform float noite;void main(){`).replace('gl_FragColor=vec4(min(r,vec3(1.)),1.);', `vec3 W=cameraPosition-vV,am=mix(vec3(1.),vec3(.66,.58,.70),noite),ls=vec3(0.);for(int i=0;i<${NL};i++){vec3 d=lw[i].xyz-W;float k=length(d);ls+=lc[i]*exp(-k*k/(lw[i].w*lw[i].w+1e-4))*(.30+.70*max(dot(N,d/max(k,1e-3))*.7+.3,0.));}
r=r*am+vC.rgb*ls*.8;gl_FragColor=vec4(min(r,vec3(1.)),1.);`); } });
  const vida = new Vida(m.getObjectByName('croc'));
  // fundo: papel, e o quarto aparece por manchas que crescem de cada peça encaixada
  const fundo = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: TELA, uniforms: { papel: { value: papel }, quarto: { value: quarto }, tinta: { value: vec(3) }, vis: { value: new THREE.Vector4(0, 0, 1, 1) }, ...luz }, fragmentShader: RU + `
uniform sampler2D papel,quarto;uniform vec3 tinta[${NL}];uniform vec4 vis,lp[${NL}];uniform vec3 lc[${NL}];uniform float noite;varying vec2 u;
void main(){vec2 t=vis.xy+vec2(u.x,1.-u.y)*vis.zw,p=t*vec2(${W}.,${H}.);vec2 q=vec2(t.x,1.-t.y);vec3 a=texture2D(papel,q).rgb,b=texture2D(quarto,q).rgb;
float n=f2(p*.0085)*320.+f2(p*.04+20.)*30.-175.,m=-1e4;for(int i=0;i<${NL};i++)if(tinta[i].z>0.)m=max(m,tinta[i].z-length((p-tinta[i].xy)*vec2(1.,.86))+n);
float k=smoothstep(-6.,34.,m),borda=exp(-pow((m-12.)/9.,2.)),agua=smoothstep(-90.,0.,m)*(1.-k);
vec3 c=mix(a,b,k);vec3 pig=mix(b,b*b,.4);c=mix(c,c*mix(vec3(1.),pig,.7),borda*.7);c*=mix(vec3(1.),mix(b,vec3(1.),.35),agua*.55);
// textura do papel de algodão, em tudo que é pintado
float g=f2(p*.55)-f2(p*.55+vec2(.55,-.55));c*=1.+g*.20+(n2(p*1.1)-.5)*.045;
vec3 am=mix(vec3(1.),vec3(.40,.37,.60),noite),ls=vec3(0.);for(int i=0;i<${NL};i++){float d=length((p-lp[i].xy)*vec2(1.,1.12))/max(lp[i].z,1.);ls+=lc[i]*exp(-d*d*2.2);}
c=c*(am+ls*mix(.10,1.,noite))+ls*mix(.0,.05,noite);gl_FragColor=vec4(min(c,vec3(1.)),1.);}` });
  P.papel.blending = THREE.CustomBlending; P.papel.blendSrc = THREE.OneFactor; P.papel.blendDst = THREE.OneMinusSrcAlphaFactor; P.papel.transparent = true;
  const chaoNoite = P.chao.material;
  // sombra colorida de cada peça no chão + halo quando acende
  const geoP = new THREE.PlaneGeometry(2, 2), sombra = () => { const q = new THREE.Mesh(geoP, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { f: { value: 1 }, luz: { value: 0 } }, vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: RU + `uniform float f,luz;varying vec2 q;void main(){float r=length(q)+(f2(q*3.)-.5)*.3;float a=smoothstep(1.,.25,r);vec3 c=mix(vec3(.16,.40,.44),vec3(.55,.95,.72),clamp(luz+smoothstep(.5,.1,r)*.35,0.,1.));gl_FragColor=vec4(c,a*f*mix(.42,.55,luz));}` })); q.rotation.x = -Math.PI / 2; q.renderOrder = -2; q.frustumCulled = false; return q; };
  const halo = () => { const q = new THREE.Mesh(geoP, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: { luz: { value: 0 }, cor: { value: v3(.62, .95, .62) } }, vertexShader: `varying vec2 q;void main(){q=position.xy;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}`, fragmentShader: `uniform float luz;uniform vec3 cor;varying vec2 q;void main(){float r=length(q);float a=exp(-r*r*5.)-.0067;gl_FragColor=vec4(cor*max(a,0.)*luz,1.);}` })); q.layers.set(1); q.renderOrder = 0; q.frustumCulled = false; return q; };
  const pecas = {}; for (const n of ['ladrilho', 'balao', 'ligar', 'insignia', 'gibi', 'controle']) { const g = peca(n, U), s = sombra(), h = halo(); g.visible = s.visible = h.visible = false; cena.add(g, s, h); pecas[n] = { g, s, h }; }
  const tela = p => { const q = p.clone().project(cam2D); return [(q.x * .5 + .5) * W, (.5 - q.y * .5) * H]; }, cam2D = cam.clone(); cam2D.updateMatrixWorld(); cam2D.updateProjectionMatrix();
  const raio = new THREE.Raycaster(), em = (x, y, z) => { raio.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam2D); const { origin: o, direction: q } = raio.ray, k = (z - o.z) / q.z; return [o.x + q.x * k, o.y + q.y * k, z]; }; // ponto do palco que cai no pixel (x, y), na profundidade z
  // coloca uma peça: p posição, r rotação, e escala, luz 0..1
  const poe = (n, { p, r = [0, 0, 0], e = .8, luz: l = 0, sombra: s = true, halo: hh = 1 }) => { const q = pecas[n]; q.g.visible = true; q.g.position.set(...p); q.g.rotation.set(...r, 'YXZ'); q.g.scale.setScalar(e); q.g.userData.u.luz.value = l; q.s.visible = s; q.s.position.set(p[0] + p[1] * .10, .002, p[2] - .05); const k = 1 / (1 + p[1] * .9); q.s.scale.set(e * .85, e * .5, 1); q.s.material.uniforms.f.value = Math.max(0, 1.35 * k - .25); q.s.material.uniforms.luz.value = l; q.h.visible = l > .01; q.h.position.set(...p); q.h.scale.setScalar(e * 2.1); q.h.material.uniforms.luz.value = l * .75 * hh; return q; };
  const quadro = (o = {}) => { // desenha: z = zoom, cx/cy = centro em pixels, noite, tinta [[x,y,raio]...]
    const z = o.z || 1, w = W / z, h = H / z, x = Math.min(W * 1 - w, Math.max(0, (o.cx ?? W / 2) - w / 2)), y = Math.min(H - h, Math.max(0, (o.cy ?? H / 2) - h / 2)); cam.setViewOffset(W, H, x, y, w, h); fundo.uniforms.vis.value.set(x / W, y / H, w / W, h / H);
    luz.noite.value = o.noite || 0; for (let i = 0; i < NL; i++) { fundo.uniforms.tinta.value[i].set(...(o.tinta?.[i] || [0, 0, 0])); luz.lc.value[i].set(0, 0, 0); luz.lp.value[i].set(0, 0, 1, 0); }
    let i = 0; for (const n in pecas) { const q = pecas[n], l = q.g.visible ? q.g.userData.u.luz.value : 0; if (l > .01 && i < NL) { const p = q.g.position, [a, b] = tela(p), k = o.forca?.[n] ?? 1; luz.lp.value[i].set(a, b, (o.raio?.[n] ?? 330) * q.g.scale.x, 0); LC.lw.value[i].set(p.x, p.y, p.z + .15, 1.25 * q.g.scale.x + .15); luz.lc.value[i].set(...(o.corLuz?.[n] || [.62, .85, .55])).multiplyScalar(l * k); i++; } }
    if (o.abajur && i < NL) { const [a, b, raio, cor] = o.abajur; luz.lp.value[i].set(a, b, raio, 0); luz.lc.value[i].set(...cor); LC.lw.value[i].set(0, 0, -99, 1); }
    cena.updateMatrixWorld(true); const { a, b, quad, cam2, s } = P; if (U.res.value.x !== LW) { a.setSize(LW, LH); b.setSize(LW, LH); r.setSize(LW, LH, false); U.res.value.set(LW, LH); } U.un.value = LH / 1500 * z ** .5; const cr = giro.visible;
    P.chao.visible = cr; r.setRenderTarget(s); r.clear(); if (cr) { const mats = cena.overrideMaterial; cena.overrideMaterial = P._proj; r.render(cena, P.camS); cena.overrideMaterial = mats; }
    cam.layers.set(0); r.setRenderTarget(a); r.clear(); r.render(cena, cam);
    quad.material = fundo; r.setRenderTarget(b); r.clear(); r.render(quad, cam2); quad.material = P.papel; r.render(quad, cam2);
    quad.material = P.copia; r.setRenderTarget(null); r.clear(); r.render(quad, cam2); cam.layers.set(1); r.render(cena, cam);
  };
  // o material da sombra mora dentro do desenho.js; pega emprestado numa passada de teste
  const capturaProj = () => { let q; const f = r.render; r.render = (c, k) => { if (k === P.camS) q = cena.overrideMaterial; else return; }; P.desenhar(cena, cam, W, H); r.render = f; r.setSize(W, H, false); return q; };
  P.camS.layers.set(2); P._proj = capturaProj(); U.res.value.set(0, 0);
  const limpa = () => { for (const n in pecas) { const q = pecas[n]; q.g.visible = q.s.visible = q.h.visible = false; q.g.userData.u.temL.value = 0; } giro.position.set(0, 0, 0); giro.rotation.set(0, 0, 0); giro.visible = true; };
  const corpo = m.getObjectByName('corpo'), nv = corpo.geometry.attributes.position.count, vt = v3(), baixo = () => { let y = 9; for (let i = 0; i < nv; i += 7) { corpo.getVertexPosition(i, vt).applyMatrix4(corpo.matrixWorld); if (vt.y < y) y = vt.y; } return y - .01; }; // ponto mais baixo do corpo, para nada afundar no chão
  const croc = ({ x = 0, z = 0, ang = 0, exp = 'neutro', c = {}, extra, fone = 0, desce = 0 }) => { vida.reinicia(exp); Object.assign(vida.c, { fone }, c); vida.aplica(); extra?.(vida.o, vida.pos); giro.position.set(x, 0, z); giro.rotation.y = ang * Math.PI / 180; giro.updateMatrixWorld(true); giro.position.y = -Math.min(0, baixo()) - desce; giro.updateMatrixWorld(true); };
  // sentado: quadril no chão, pernas para a frente, cauda dando a volta
  const senta = (o, pos, k = 1) => { const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); o.quadril.position.y -= .42 * k; for (const [L, s] of [['E', 1], ['D', -1]]) { o['coxa_' + L].quaternion.slerp(E(-1.40, s * .34, s * .10), k); o['pe_' + L].quaternion.slerp(E(-.10, 0, 0), k); } };
  const soCroc = (lado, alt, y0) => { const c = new THREE.PerspectiveCamera(20, 1, 4, 30), D = alt / (2 * Math.tan(Math.PI / 18)); c.position.set(0, y0 + .2, D); c.lookAt(0, y0, 0); P.chao.visible = false; P.papel.blending = THREE.NoBlending; P.desenhar(cena, c, lado, lado); P.papel.blending = THREE.CustomBlending; const k = document.createElement('canvas'); k.width = k.height = lado; const g = new Uint8Array(lado * lado * 4); r.setRenderTarget(null); const gl = r.getContext(); gl.readPixels(0, 0, lado, lado, gl.RGBA, gl.UNSIGNED_BYTE, g); const x = k.getContext('2d'), im = x.createImageData(lado, lado); for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) { const a = ((lado - 1 - j) * lado + i) * 4, b = (j * lado + i) * 4, al = g[a + 3]; for (let q = 0; q < 3; q++) im.data[b + q] = al ? g[a + q] * 255 / al : 0; im.data[b + 3] = al; } x.putImageData(im, 0, 0); return k; };
  const apoia = (x, z, ang, y, desce) => { giro.position.set(x, 0, z); giro.rotation.y = ang * Math.PI / 180; giro.updateMatrixWorld(true); giro.position.y = y - baixo() - desce; giro.updateMatrixWorld(true); }; // na animação: pé sempre no chão, mais o pulo (y)
  const mao = L => vida.o['mao_' + L].getWorldPosition(v3());
  return { THREE, r, P, cena, cam, vida, giro, pecas, poe, croc, mao, em, apoia, get perna() { const a = vida.o.coxa_E.getWorldPosition(v3()); return a.y - giro.position.y; }, senta, soCroc, quadro, limpa, tela, luz, fundo, W, H };
}
