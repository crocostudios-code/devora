// Gera os .glb da etapa 1:  node assar.mjs [resolução] [versões]
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { VERSOES, esculpir, malhar } from './forma.mjs';
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); }); } };
const h = +process.argv[2] || .0135, quais = (process.argv[3] || '1,2,3').split(',').map(Number);
const mat = (nome, cor, vc) => new THREE.MeshStandardMaterial({ name: nome, color: cor, roughness: 1, vertexColors: !!vc });
const calota = (r, ang, oval = 1) => { // disco colado na esfera, olhando para +z
  const p = [0, 0, r], ix = [], A = 48, R = 10;
  for (let j = 1; j <= R; j++) for (let i = 0; i < A; i++) { const f = i / A * 2 * Math.PI, t = ang * j / R / Math.hypot(Math.cos(f) * oval, Math.sin(f)) * 1; p.push(r * Math.sin(t) * Math.cos(f), r * Math.sin(t) * Math.sin(f), r * Math.cos(t)); }
  for (let i = 0; i < A; i++) { const n = (i + 1) % A; ix.push(0, 1 + i, 1 + n); for (let j = 0; j < R - 1; j++) { const a = 1 + j * A; ix.push(a + i, a + A + i, a + A + n, a + i, a + A + n, a + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(e => e / r), 3)); return g; };
for (const v of VERSOES.filter(v => quais.includes(v.id))) {
  const e = esculpir(v), { pos, idx } = malhar(e.sdf, h, [v.boca.y - .06, v.boca.y + .34]), n = pos.length / 3, nor = new Float32Array(pos.length), cor = new Uint8Array(n * 4).fill(255);
  for (let i = 0; i < n; i++) {
    let p = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
    for (let q = 0; q < 3; q++) { const d = e.sdf(...p), g = e.grad(p, .002), m = Math.max(-h * .3, Math.min(h * .3, d)); p = p.map((a, k) => a - g[k] * m * .8); }
    const g = e.grad(p, p[2] < -.5 ? .014 : .005); let o = 0;
    for (const [t, w] of [[.03, .9], [.08, .9], [.16, .8], [.3, .6]]) o += w * Math.max(0, t - e.sdf(p[0] + g[0] * t, p[1] + g[1] * t, p[2] + g[2] * t)) / t;
    const a = Math.min(1, Math.max(0, 1 - o * .42)); // oclusão vira sombra colorida
    p.forEach((q, k) => { pos[3 * i + k] = q; nor[3 * i + k] = g[k]; cor[4 * i + k] = 255 * ([.12, .34, .42][k] + (1 - [.12, .34, .42][k]) * a); });
  }
  const pele = '#65CD92', raiz = new THREE.Group(); raiz.name = 'croc_' + v.id;
  const add = (pai, geo, m, nome) => { const o = new THREE.Mesh(geo, m); o.name = nome; pai.add(o); return o; };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cor, 4, true)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mp = mat('pele', pele, 1), mPal = mat('palpebra', pele), mB = mat('branco', '#FFFDF6'), mE = mat('escuro', '#17333A'), mF = mat('fone', '#F2EFE6');
  add(raiz, geo, mp, 'corpo');
  const O = v.olho;
  for (const s of [1, -1]) {
    const L = s > 0 ? 'E' : 'D', g = new THREE.Group(); g.name = 'olho_' + L; g.position.set(s * e.olhoC[0], e.olhoC[1], e.olhoC[2]); raiz.add(g);
    const gl = new THREE.Group(); gl.name = 'globo_' + L; gl.rotation.set(.02, s * O.giro, 0); g.add(gl);
    add(gl, new THREE.SphereGeometry(O.r, 48, 32), mB, 'esclera_' + L);
    add(gl, calota(O.r * 1.006, O.iris, O.oval), mE, 'pupila_' + L);
    const b = add(gl, calota(O.r * 1.012, .17), mB, 'brilho_' + L); b.rotation.set(-.30, .26, 0);
    const b2 = add(gl, calota(O.r * 1.012, .075), mB, 'brilho2_' + L); b2.rotation.set(.27, -.24, 0);
    // pálpebra: casca de meia esfera; girar em x fecha o olho
    const pal = add(g, new THREE.SphereGeometry(O.r * 1.04, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mPal, 'palpebra_' + L);
    pal.rotation.set(-O.palp, 0, s * .06);
  }
  const d = e.dente, T = add(raiz, new THREE.LatheGeometry([[0, .098], [.008, .096], [.018, .082], [.030, .05], [.040, .015], [.041, -.015], [.034, -.038], [.018, -.052], [0, -.056]].reverse().map(a => new THREE.Vector2(...a)), 28), mB, 'dente');
  T.position.set(d.p[0] - d.n[0] * .012, d.p[1] - .006, d.p[2] - d.n[2] * .012); T.rotation.set(d.n[2] * .18, 0, -d.n[0] * .18);
  // fone no pescoço: arco por trás, conchas na frente
  const F = v.fone, fo = new THREE.Group(); fo.name = 'fone'; raiz.add(fo);
  // cada concha encosta no peito: procura a superfície e se alinha a ela
  const A = 2.42, pd = [Math.sin(A) * 1, 0, -Math.cos(A) * 1]; let hit = [pd[0] * 1.2, F.y - .06, pd[2] * 1.2]; for (let i = 0; i < 80; i++) { const q = e.corpo(...hit) * .7; hit = [hit[0] - pd[0] * q, hit[1], hit[2] - pd[2] * q]; }
  const nn = e.G(e.corpo, hit, .03), cc = hit.map((q, k) => q + nn[k] * .075), sobe = [-nn[1] * nn[0], 1 - nn[1] * nn[1], -nn[1] * nn[2]], ls = Math.hypot(...sobe), enc = k => cc.map((q, i) => q + sobe[i] / ls * F.copo * k - nn[i] * .008), topo = enc(1.12).map((q, i) => q + [.02, 0, -.03][i]);
  const pts = []; pts.push(new THREE.Vector3(...enc(.82))); pts.push(new THREE.Vector3(...topo));
  for (let i = 0; i <= 12; i++) { const a = 1.75 - 3.5 * i / 12; pts.push(new THREE.Vector3(Math.sin(a) * F.r * 1.1, F.y + .07 + .05 * Math.cos(a), -Math.cos(a) * F.r - .02)); }
  pts.push(new THREE.Vector3(-topo[0], topo[1], topo[2])); pts.push(new THREE.Vector3(-pts[0].x, pts[0].y, pts[0].z));
  add(fo, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 140, .04, 20), mF, 'arco');
  for (const s of [1, -1]) {
    const c = new THREE.Group(); c.name = 'concha_' + (s > 0 ? 'E' : 'D'); c.position.set(s * cc[0], cc[1], cc[2]); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s * nn[0], nn[1], nn[2])); fo.add(c);
    const R = F.copo, perfil = (l) => new THREE.LatheGeometry(l.map(a => new THREE.Vector2(...a)), 56).rotateX(Math.PI / 2);
    const arr = (r, a, b, q) => { const l = [[0, a]]; for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + i / 8 * Math.PI / 2; l.push([r - q + q * Math.cos(t), a + q + q * Math.sin(t)]); } for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2; l.push([r - q + q * Math.cos(t), b - q + q * Math.sin(t)]); } l.push([0, b]); return l; };
    add(c, perfil(arr(R * .88, -.085, .0, .04)), mat('almofada', '#D9D3C4'), 'almofada_' + c.name.slice(-1));
    add(c, perfil(arr(R, -.015, .075, .042)), mF, 'capa_' + c.name.slice(-1));
  }
  // sombra de contato no chão, calculada da própria forma
  const q = new THREE.PlaneGeometry(4.4, 4.4, 88, 88).rotateX(-Math.PI / 2), qp = q.attributes.position, qc = new Uint8Array(qp.count * 4);
  for (let i = 0; i < qp.count; i++) { let o = 0; for (const [t, w] of [[.05, .6], [.12, .6], [.25, .6]]) o += w * Math.min(1, Math.max(0, t - e.sdf(qp.getX(i), t, qp.getZ(i))) / t); qc.set([255, 255, 255, 255 * Math.min(.6, o * .5)], i * 4); }
  q.setAttribute('color', new THREE.BufferAttribute(qc, 4, true));
  const ms = new THREE.MeshBasicMaterial({ name: 'sombra', color: '#A8503F', vertexColors: true, transparent: true, depthWrite: false }); add(raiz, q, ms, 'sombra').position.y = .001;
  const buf = await new GLTFExporter().parseAsync(raiz, { binary: true });
  fs.writeFileSync(new URL(`./etapa-1/forma-${v.id}.glb`, import.meta.url), Buffer.from(buf));
  const cx = new THREE.Box3().setFromObject(raiz); let qx = 9; for (let y = 1.2; y < 2; y += .005) if (e.cabeca0(0, y, v.foc.z0 + .1) < 0) { qx = y; break; }
  const alt = v.olho.y + v.olho.R; console.log(v.nome, 'vértices', n, 'placas', e.placas.length, 'altura', alt.toFixed(2), 'cabeças', (alt / (alt - qx)).toFixed(2), 'KB', buf.byteLength >> 10, 'larg', (cx.max.x - cx.min.x).toFixed(2));
}
