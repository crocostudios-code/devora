// Desenha o Croc em aquarela: 1) corpo fosco  2) papel, borda e pigmento  3) vidro do fone por cima
import * as THREE from 'three';
const RUIDO = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2;}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.1+5.)*.3+n3(p*4.2+9.)*.2;}`;
const VERT = `attribute vec4 color;attribute float _ao;uniform float temAo;varying vec4 vC;varying float vA;varying vec3 vN,vP,vV;
void main(){vC=color;vA=temAo>.5?_ao:1.;vP=position;vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const fosco = (olho) => new THREE.ShaderMaterial({ uniforms: { temAo: { value: 0 }, olho: { value: olho } }, vertexShader: VERT, fragmentShader: RUIDO + `
uniform float olho;varying vec4 vC;varying float vA;varying vec3 vN,vP,vV;
void main(){vec3 N=normalize(vN),V=normalize(vV);vec3 L=normalize(vec3(-.55,.95,.75));
float l=(dot(N,L)*.5+.5)*mix(.52,1.,vA)+(f3(vP*4.5)-.5)*.20;
vec3 c=vC.rgb;
float s1=1.-smoothstep(.50,.66,l),s2=1.-smoothstep(.27,.40,l),luz=smoothstep(.80,1.,l);
float k=1.-olho*.55;
c=mix(c,1.-(1.-c)*.74,luz*.75*k);                                  // papel aparecendo na luz
float qt=clamp((c.r-c.b)*3.6-.2,0.,1.)*smoothstep(.55,.75,c.r);c*=mix(vec3(1.),mix(vec3(.72,.87,.95),vec3(.99,.91,.86),qt),s1*k);c*=mix(vec3(1.),mix(vec3(.68,.76,.92),vec3(.95,.87,.87),qt),s2*k); // sombras azul-violeta
c*=1.-.09*exp(-pow((l-.60)/.022,2.))*k;                            // tinta parada na beira da aguada
float f=1.-max(dot(N,V),0.);c=mix(c,pow(c,vec3(1.55)),smoothstep(.62,1.,f)*.75*k);
c=pow(c,vec3(1.+(f3(vP*38.)-.5)*.45*k));
gl_FragColor=vec4(c,1.);}` });
const sombra = () => new THREE.ShaderMaterial({ uniforms: { temAo: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: RUIDO + `
varying vec4 vC;varying vec3 vP;void main(){float a=vC.a+(f3(vP*5.)-.5)*.22*smoothstep(0.,.25,vC.a);float m=smoothstep(.10,.17,a)*.30+smoothstep(.40,.52,a)*.26;m+=.10*exp(-pow((a-.17)/.03,2.));vec3 c=mix(vec3(.45,.68,.80),vec3(.50,.52,.76),f3(vP*2.));gl_FragColor=vec4(c,m*(.85+.3*f3(vP*3.+4.)));}` });
const TELA = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const DESVIO = `uniform sampler2D cor,prof;uniform vec2 res;uniform float un;varying vec2 u;
vec2 desvio(){vec2 p=u*res/un;return (vec2(f2(p*.035),f2(p*.035+31.))-.5)*7.*un/res+(vec2(f2(p*.22+9.),f2(p*.22+51.))-.5)*1.5*un/res;}`;
export class Pintor {
  constructor(r) {
    this.r = r; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.autoClear = false; r.setClearColor(0, 0);
    this.a = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }); this.b = new THREE.WebGLRenderTarget(4, 4);
    this.cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const U = this.U = { cor: { value: this.a.texture }, prof: { value: this.a.depthTexture }, pinta: { value: this.b.texture }, res: { value: new THREE.Vector2() }, un: { value: 1 } };
    this.papel = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: TELA, fragmentShader: RUIDO + DESVIO + `
void main(){vec2 d=desvio(),q=u+d,p=u*res/un;vec4 c=texture2D(cor,q);float m=0.;for(int i=0;i<12;i++){float t=float(i)*.5236;m+=texture2D(cor,q+vec2(cos(t),sin(t))*(i%2==0?3.:7.)*un/res).a;}m/=12.;
float borda=clamp((c.a-m)*2.1,0.,1.);float g=f2(p*.55)*.6+f2(p*.23+17.)*.4;
vec3 k=c.a>.001?c.rgb/c.a:vec3(1.);
k=pow(max(k,vec3(.001)),vec3(1.+borda*.95));                 // pigmento acumulado na borda
k=pow(k,vec3(1.+(g-.5)*.62));                                 // grão do papel
float a=c.a*(1.-smoothstep(.62,.80,g)*borda*.45);             // pincel seco
gl_FragColor=vec4(k*a,a);}` });
    this.copia = new THREE.ShaderMaterial({ uniforms: U, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, vertexShader: TELA, fragmentShader: RUIDO + DESVIO + `uniform sampler2D pinta;void main(){gl_FragColor=texture2D(pinta,u);gl_FragDepth=texture2D(prof,u+desvio()).r;}` });
    this.vidro = new THREE.ShaderMaterial({ uniforms: { ...U, papel: { value: new THREE.Color(.99, .96, .90) } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `varying vec3 vN,vV,vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `
uniform sampler2D pinta;uniform vec2 res;uniform float un;varying vec3 vN,vV,vW;
float caixa(vec3 R,vec3 d,vec2 t,float cruz){vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float k=dot(R,d);if(k<=0.)return 0.;vec2 q=vec2(dot(R,x),dot(R,y))/k;vec2 a=smoothstep(t+.04,t-.04,abs(q));float m=a.x*a.y;return m*(1.-cruz*(1.-smoothstep(.02,.06,min(abs(q.x),abs(q.y)))));}
void main(){vec3 N=normalize(vN),V=normalize(vV);float nv=max(dot(N,V),0.);vec3 Nv=(viewMatrix*vec4(N,0.)).xyz;
vec2 s=gl_FragCoord.xy/res;vec2 o=-Nv.xy*(.55+.9*(1.-nv))*11.*un/res;vec4 b=vec4(texture2D(pinta,s+o*1.06).r,texture2D(pinta,s+o).g,texture2D(pinta,s+o*.94).ba);
float f=.05+.95*pow(1.-nv,4.);float esp=mix(1.,2.3,pow(1.-nv,1.5));
vec3 tinta=pow(vec3(.80,.97,.99),vec3(esp));vec3 c=(b.rgb*.96+.03*b.a)*tinta;float a=max(b.a,mix(.30,.85,pow(1.-nv,2.)));c+=tinta*vec3(.72,.95,.95)*(a-b.a);
vec3 R=reflect(-V,N);vec3 amb=mix(vec3(.55,.80,.84),vec3(1.,.985,.95),smoothstep(-.35,.7,R.y));c=mix(c,amb*max(a,f),f*.80);
float w=caixa(R,normalize(vec3(-.55,.62,.75)),vec2(.30,.36),1.)+caixa(R,normalize(vec3(.8,.15,.55)),vec2(.10,.42),0.)*.55+caixa(R,normalize(vec3(-.2,.8,-.7)),vec2(.5,.16),0.)*.7;
c+=vec3(1.,.99,.95)*w*.92;c*=1.-.30*smoothstep(.55,.88,1.-nv)*(1.-smoothstep(.88,1.,1.-nv));a=clamp(max(a,w),0.,1.);gl_FragColor=vec4(min(c,vec3(a)),a);}` });
  }
  preparar(m) { const mats = { pele: fosco(0), olho: fosco(1), sombra: sombra(), vidro: this.vidro }; m.traverse(o => { if (!o.isMesh) return; const n = o.material.name; o.material = n === 'vidro' ? this.vidro : mats[n].clone(); if (n === 'vidro') o.layers.set(1); if (o.geometry.attributes._ao) o.material.uniforms.temAo.value = 1; o.frustumCulled = false; }); return m; }
  desenhar(cena, cam, w, h) { // w,h em pixels reais
    const { r, U, a, b, quad, cam2 } = this; if (U.res.value.x !== w || U.res.value.y !== h) { a.setSize(w, h); b.setSize(w, h); r.setSize(w, h, false); U.res.value.set(w, h); } U.un.value = h / 760;
    cam.layers.set(0); r.setRenderTarget(a); r.clear(); r.render(cena, cam);
    quad.material = this.papel; r.setRenderTarget(b); r.clear(); r.render(quad, cam2);
    quad.material = this.copia; r.setRenderTarget(null); r.clear(); r.render(quad, cam2); cam.layers.set(1); r.render(cena, cam);
  }
}
