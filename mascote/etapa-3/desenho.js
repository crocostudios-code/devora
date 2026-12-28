// Desenha o Croc com esqueleto: 0) sombra no chão  1) corpo fosco em cor lisa  2) contorno fino  3) vidro do fone por cima
import * as THREE from 'three';
const RUIDO = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2;}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.1+5.)*.3+n3(p*4.2+9.)*.2;}`;
const OSSO = `#include <common>
#include <skinning_pars_vertex>
`, POSE = `vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed=position;
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);`;
const VERT = OSSO + `attribute vec4 color;attribute float _ao;uniform float temAo;varying vec4 vC;varying float vA;varying vec3 vN,vV;
void main(){${POSE}vC=vec4(mix(color.rgb*12.92,1.055*pow(max(color.rgb,vec3(1e-5)),vec3(.41667))-.055,step(.0031308,color.rgb)),1.);vA=temAo>.5?_ao:1.;vN=mat3(modelMatrix)*objectNormal;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
// luz tirada do cenário: sol quente à esquerda, céu claro em cima, verde do brejo rebatendo de baixo
const fosco = (olho) => new THREE.ShaderMaterial({ uniforms: { temAo: { value: 0 }, olho: { value: olho }}, vertexShader: VERT, fragmentShader: `
uniform float olho;varying vec4 vC;varying float vA;varying vec3 vN,vV;
void main(){vec3 N=normalize(vN),V=normalize(vV),L=normalize(vec3(-.55,.95,.75));vec3 c=vC.rgb;
float d=smoothstep(-.45,.95,dot(N,L)),ao=mix(1.,vA,.75),q=smoothstep(.12,.30,c.r-c.b);
vec3 luz=mix(mix(mix(vec3(.60,.72,.70),vec3(.72,.82,.90),N.y*.5+.5),mix(vec3(.86,.76,.66),vec3(.90,.83,.80),N.y*.5+.5),q),mix(vec3(1.08,1.05,.99),vec3(1.01,1.01,1.02),q),d);
luz=mix(vec3(1.),luz,1.-olho*.55);
vec3 r=c*luz;r*=mix(mix(vec3(.46,.62,.68),vec3(.84,.66,.56),q),vec3(1.),ao);
float f=pow(1.-max(dot(N,V),0.),3.);r+=vec3(1.,.93,.78)*f*.20*smoothstep(-.1,.7,dot(N,normalize(vec3(-.8,.5,-.3))))*(1.-olho);
gl_FragColor=vec4(min(r,vec3(1.)),1.);}` });
// sombra: o próprio corpo achatado no chão, visto de cima, com borda de aguada
const LADO = 2.7, projeta = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: OSSO + `varying float vY;void main(){${POSE}vY=w.y;vec2 q=w.xz+vec2(.34,-.20)*max(w.y,0.);gl_Position=vec4(q.x/${LADO.toFixed(1)},q.y/${LADO.toFixed(1)},0.,1.);}`, fragmentShader: `varying float vY;void main(){gl_FragColor=vec4(1.-smoothstep(.5,1.7,vY)*.75,1.-smoothstep(.02,.42,vY),0.,1.);}` });
const chao = tex => new THREE.ShaderMaterial({ uniforms: { t: { value: tex } }, transparent: true, depthWrite: false, vertexShader: `varying vec2 q;void main(){vec4 w=modelMatrix*vec4(position,1.);q=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: RUIDO + `
uniform sampler2D t;varying vec2 q;void main(){vec2 u=q/${(LADO * 2).toFixed(1)}+.5;vec2 a=vec2(0.);float n=0.;for(int i=0;i<40;i++){float k=float(i)+.5,r=sqrt(k/40.)*.036,g=k*2.399;a+=texture2D(t,u+vec2(cos(g),sin(g))*r).rg;n+=1.;}a/=n;
a+=(f2(q*6.)-.5)*.10*smoothstep(0.,.3,a);float m=smoothstep(.10,.30,a.r)*.30+smoothstep(.22,.55,a.g)*.30;m+=.07*exp(-pow((a.r-.24)/.06,2.));vec3 c=mix(vec3(.24,.44,.50),vec3(.30,.36,.56),f2(q*2.));gl_FragColor=vec4(c,m*(.85+.3*f2(q*3.+4.)));}` });
const TELA = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Pintor {
  constructor(r) {
    this.r = r; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.autoClear = false; r.setClearColor(0, 0);
    this.a = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }); this.b = new THREE.WebGLRenderTarget(4, 4); this.s = new THREE.WebGLRenderTarget(640, 640);
    this.chao = new THREE.Mesh(new THREE.PlaneGeometry(LADO * 2, LADO * 2).rotateX(-Math.PI / 2), chao(this.s.texture)); this.chao.position.y = -.004; this.chao.renderOrder = -1; this.camS = new THREE.Camera();
    this.cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const U = this.U = { cor: { value: this.a.texture }, prof: { value: this.a.depthTexture }, pinta: { value: this.b.texture }, res: { value: new THREE.Vector2() }, un: { value: 1 } };
    this.papel = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: TELA, fragmentShader: `uniform sampler2D cor,prof;uniform vec2 res;uniform float un;varying vec2 u;
float cheio(vec2 q){return step(texture2D(prof,q).r,.9999);}
void main(){vec4 c=texture2D(cor,u);float m=0.;for(int i=0;i<16;i++){float t=float(i)*.3927;m+=cheio(u+vec2(cos(t),sin(t))*2.3*un/res);}m/=16.;
float traco=cheio(u)*smoothstep(.02,.55,1.-m);                 // contorno fino e limpo, no tom escuro da própria cor
vec3 k=c.a>.001?c.rgb/c.a:vec3(1.);k=mix(k,k*k*vec3(.50,.66,.72),traco*.75);gl_FragColor=vec4(k*c.a,c.a);}` });
    this.copia = new THREE.ShaderMaterial({ uniforms: U, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, vertexShader: TELA, fragmentShader: `uniform sampler2D pinta,prof;varying vec2 u;void main(){gl_FragColor=texture2D(pinta,u);gl_FragDepth=texture2D(prof,u).r;}` });
    this.vidro = new THREE.ShaderMaterial(this.receita = { uniforms: { ...U, papel: { value: new THREE.Color(.99, .96, .90) } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: OSSO + `varying vec3 vN,vV,vW;void main(){${POSE}vW=w.xyz;vN=mat3(modelMatrix)*objectNormal;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `
uniform sampler2D pinta;uniform vec2 res;uniform float un;varying vec3 vN,vV,vW;
float caixa(vec3 R,vec3 d,vec2 t,float cruz){vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float k=dot(R,d);if(k<=0.)return 0.;vec2 q=vec2(dot(R,x),dot(R,y))/k;vec2 a=smoothstep(t+.04,t-.04,abs(q));float m=a.x*a.y;return m*(1.-cruz*(1.-smoothstep(.02,.06,min(abs(q.x),abs(q.y)))));}
void main(){vec3 N=normalize(vN),V=normalize(vV);float nv=max(dot(N,V),0.);vec3 Nv=(viewMatrix*vec4(N,0.)).xyz;
vec2 s=gl_FragCoord.xy/res;vec2 o=-Nv.xy*(.55+.9*(1.-nv))*7.*un/res;vec4 b=vec4(texture2D(pinta,s+o*1.06).r,texture2D(pinta,s+o).g,texture2D(pinta,s+o*.94).ba);
float f=.05+.95*pow(1.-nv,4.);float esp=mix(1.,2.3,pow(1.-nv,1.5));
vec3 tinta=pow(vec3(.80,.97,.99),vec3(esp));vec3 c=(b.rgb*.96+.03*b.a)*tinta;float a=max(b.a,mix(.42,.92,pow(1.-nv,2.)));c+=tinta*vec3(.72,.95,.95)*(a-b.a);
c=mix(c,vec3(.64,.92,.93)*a,.24);vec3 R=reflect(-V,N);vec3 amb=mix(vec3(.55,.80,.84),vec3(1.,.985,.95),smoothstep(-.35,.7,R.y));c=mix(c,amb*max(a,f),f*.80);
float w=caixa(R,normalize(vec3(-.55,.62,.75)),vec2(.30,.36),1.)+caixa(R,normalize(vec3(.8,.15,.55)),vec2(.10,.42),0.)*.55+caixa(R,normalize(vec3(-.2,.8,-.7)),vec2(.5,.16),0.)*.7;
c+=vec3(1.,.99,.95)*w*.92;c*=1.-.30*smoothstep(.55,.88,1.-nv)*(1.-smoothstep(.88,1.,1.-nv));a=clamp(max(a,w),0.,1.);gl_FragColor=vec4(min(c,vec3(a)),a);}` });
  }
  preparar(m) { m.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n === 'vidro') { o.material = o.isSkinnedMesh ? this.vidroOsso ??= new THREE.ShaderMaterial(this.receita) : this.vidro; o.layers.set(1); } else { o.material = fosco(n === 'olho' ? 1 : 0); if (o.geometry.attributes._ao) o.material.uniforms.temAo.value = 1; } if (/^(corpo|arco|capa_)/.test(o.name)) o.layers.enable(2); o.frustumCulled = false; }); return m; }
  desenhar(cena, cam, w, h) { // w,h em pixels reais
    const { r, U, a, b, quad, cam2 } = this; if (U.res.value.x !== w || U.res.value.y !== h) { a.setSize(w, h); b.setSize(w, h); r.setSize(w, h, false); U.res.value.set(w, h); } U.un.value = h / 760;
    if (this.chao.visible) { cena.overrideMaterial = projeta; this.camS.layers.set(2); r.setRenderTarget(this.s); r.clear(); r.render(cena, this.camS); cena.overrideMaterial = null; }
    cam.layers.set(0); r.setRenderTarget(a); r.clear(); r.render(cena, cam);
    quad.material = this.papel; r.setRenderTarget(b); r.clear(); r.render(quad, cam2);
    quad.material = this.copia; r.setRenderTarget(null); r.clear(); r.render(quad, cam2); cam.layers.set(1); r.render(cena, cam);
  }
}
