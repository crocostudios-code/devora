// Etapa 2: malha da Canoa com pigmento de aquarela por vértice.  node pintar.mjs [resolução]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { VERSOES, esculpir, malhar } from './forma.mjs';
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); }); } };
export const CORES = { limao: '#8BD45E', turquesa: '#3EC6C6', fundo: '#1F7F8C', barriga: '#FCE6B0', pessego: '#F5BE86', bochecha: '#FFA08C', ambar: '#FFC443', ambarFundo: '#C4661F', pupila: '#20343C', olho: '#FFFAEC', almofada: '#FFF3E2' };
const h = +process.argv[2] || .016, v = VERSOES[1], e = esculpir(v), O = v.olho, F = v.fone;
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), C = Object.fromEntries(Object.entries(CORES).map(([k, s]) => [k, hex(s)]));
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
const hs = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), w = f(y - j), t = f(z - k); let r = 0; for (let c = 0; c < 8; c++) r += hs(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)) * (c & 1 ? u : 1 - u) * (c & 2 ? w : 1 - w) * (c & 4 ? t : 1 - t); return r; };
const fbm = (p, s, o = 0) => { let r = 0, a = .5, m = 0; for (let i = 0; i < 4; i++) { r += a * noise(p[0] * s + o, p[1] * s + 7.3 + o, p[2] * s + 3.1); m += a; a *= .5; s *= 2.03; } return r / m; };

// concha do fone encostada no peito (igual à etapa 1)
const A = 2.42, pd = [Math.sin(A), 0, -Math.cos(A)]; let hit = [pd[0] * 1.2, F.y - .06, pd[2] * 1.2]; for (let i = 0; i < 80; i++) { const q = e.corpo(...hit) * .7; hit = [hit[0] - pd[0] * q, hit[1], hit[2] - pd[2] * q]; }
const nn = e.G(e.corpo, hit, .03), cc = hit.map((q, k) => q + nn[k] * .08);
const comFone = (x, y, z) => { const q = [Math.abs(x) - cc[0], y - cc[1], z - cc[2]], a = q[0] * nn[0] + q[1] * nn[1] + q[2] * nn[2], r = Math.hypot(...q.map((b, k) => b - a * nn[k])); return Math.min(e.sdf(x, y, z), Math.hypot(Math.max(r - F.copo + .04, 0), Math.max(Math.abs(a) - .03, 0)) - .04); };

// a forma demora; fica guardada para repintar rápido
const fonte = fs.readFileSync(new URL('./forma.mjs', import.meta.url)).length, cache = path.join(os.tmpdir(), `croc-${h}-${fonte}.json`); let G;
if (fs.existsSync(cache)) G = JSON.parse(fs.readFileSync(cache)); else {
  const { pos, idx } = malhar(e.sdf, h, [v.boca.y - .06, v.boca.y + .34]), n = pos.length / 3, nor = [], ao = [];
  for (let i = 0; i < n; i++) {
    let p = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
    for (let q = 0; q < 3; q++) { const d = e.sdf(...p), g = e.grad(p, .002), m = Math.max(-h * .3, Math.min(h * .3, d)); p = p.map((a, k) => a - g[k] * m * .8); }
    const g = e.grad(p, p[2] < -.5 ? .016 : .005); let o = 0; for (const [t, w] of [[.03, .9], [.08, .9], [.16, .8], [.3, .6]]) o += w * Math.max(0, t - comFone(p[0] + g[0] * t, p[1] + g[1] * t, p[2] + g[2] * t)) / t;
    p.forEach((q, k) => { pos[3 * i + k] = q; }); nor.push(...g); ao.push(cl(1 - o * .42));
  }
  G = { pos: [...pos], idx: [...idx], nor, ao }; fs.writeFileSync(cache, JSON.stringify(G));
}

// PIGMENTO: cada cor é uma aguada; densidade maior = mais tinta (cor elevada à densidade)
const dens = (c, d) => c.map(q => Math.pow(q, d));
function pele(p, n, ao, solto) {
  const [x, y, z] = p, ax = Math.abs(x), onda = [x + (fbm(p, 2.2, 11) - .5) * .5, y + (fbm(p, 2.2, 23) - .5) * .5, z + (fbm(p, 2.2, 37) - .5) * .5];
  const t = cl(.36 - (y - 1.25) * .62 + Math.max(0, -z - .2) * .28 + (fbm(p, 1.5, 5) - .5) * .9);
  let c = mix(C.limao, C.turquesa, t), d = .80 + (fbm(onda, 2.1, 51) - .5) * 1.4;
  const b = fbm(onda, 2.4, 71); d -= .20 * sst(.53, .56, b); d += .34 * Math.exp(-(((b - .53) / .010) ** 2));      // flor de água com borda marcada
  const b2 = fbm(onda, 4.3, 91); d += .22 * sst(.60, .615, b2);                                                     // segunda demão
  d += (1 - ao) * .55;
  if (!solto) {
    const pl = e.placa(x, y, z); const mp = 1 - sst(.012, .045, pl); if (mp > 0) { c = mix(c, mix(C.turquesa, C.fundo, .38), mp * .85); }
    d += .30 * Math.exp(-(((pl - .035) / .012) ** 2)) * (z < 0 ? 1 : 0);
    // barriga, garganta e queixo em tom quente
    const w = (fbm(p, 5, 13) - .5) * .30;
    let m = -9; if (z > 0 && y < 1.55) m = 1 - Math.hypot(x / .385, (y - .79) / .60) + w * .6; 
    const by = e.bocaY(x, z), queixo = z > -.2 && y > 1.30 && y < by - .035 ? Math.min((by - .035 - y) * 5, -n[1] * 1.1 + .16, (z + .02 - (y - 1.5) * .9) * 1.6) + w * .5 : -9; m = Math.max(m, queixo);
    const mb = sst(-.015, .05, m); if (mb > 0) { const q = dens(mix(C.barriga, C.pessego, cl((fbm(onda, 2.6, 33) - .42) * 2.2 + (1 - ao) * .5)), .9 + (d - 1) * .5); c = mix(dens(c, d), q, mb); d = 1 + .0; }
    if (mb <= 0) c = dens(c, d); c = dens(c, 1 + .45 * Math.exp(-(((m + .02) / .022) ** 2)));
    const bo = Math.exp(-(((ax - .43) / .10) ** 2) - ((y - 1.80) / .075) ** 2) * sst(-.05, .12, z) * (y > 1.5 ? 1 : 0); c = mix(c, C.bochecha, sst(.18, .75, bo + (fbm(p, 6, 3) - .5) * .35) * .80);
    if (z > v.boca.fim && y > 1.5) { const f = 1 - sst(.010, .024, Math.abs(y - by)); c = mix(c, C.fundo, f * .8); }
    const nz = Math.hypot(ax - v.nar.x - .012, y - v.foc.y1 - v.nar.y - .028, z - v.foc.z1 - v.foc.r1 * .42 - v.nar.r * .92); c = mix(c, C.fundo, (1 - sst(.022, .046, nz)) * .85);
  } else c = dens(c, d);
  const quente = cl((c[0] - c[1] + .02) * 8 + .4) * cl((c[0] - .7) * 6); return mix(c, mix(c, mix(C.fundo, hex('#EDB083'), quente), .5), cl((1 - ao) * .55));
}

const raiz = new THREE.Group(); raiz.name = 'croc';
const mat = {}, M = (nome) => mat[nome] ??= new THREE.MeshStandardMaterial({ name: nome, vertexColors: nome !== 'vidro', roughness: nome === 'vidro' ? .04 : 1 });
const add = (pai, geo, m, nome, pinta) => { const o = new THREE.Mesh(geo, M(m)); o.name = nome; pai.add(o); if (pinta) { raiz.updateMatrixWorld(true); const P = geo.attributes.position, N = geo.attributes.normal, c = new Uint8Array(P.count * 4).fill(255), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld); for (let i = 0; i < P.count; i++) { const l = [P.getX(i), P.getY(i), P.getZ(i)], w = new THREE.Vector3(...l).applyMatrix4(o.matrixWorld).toArray(), g = new THREE.Vector3().fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(); pinta(w, g, l, i).forEach((q, k) => c[4 * i + k] = 255 * cl(q) + .5); } geo.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); } return o; };
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3)); geo.setIndex(new THREE.Uint32BufferAttribute(G.idx, 1)); geo.setAttribute('_ao', new THREE.Float32BufferAttribute(G.ao, 1));
add(raiz, geo, 'pele', 'corpo', (w, g, l, i) => pele(w, g, G.ao[i]));

const calota = (r, ang, oval = 1) => { const p = [0, 0, r], ix = [], S = 64, R = 14; for (let j = 1; j <= R; j++) for (let i = 0; i < S; i++) { const f = i / S * 2 * Math.PI, t = ang * j / R / Math.hypot(Math.cos(f) * oval, Math.sin(f)); p.push(r * Math.sin(t) * Math.cos(f), r * Math.sin(t) * Math.sin(f), r * Math.cos(t)); } for (let i = 0; i < S; i++) { const n = (i + 1) % S; ix.push(0, 1 + i, 1 + n); for (let j = 0; j < R - 1; j++) { const a = 1 + j * S; ix.push(a + i, a + S + i, a + S + n, a + i, a + S + n, a + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(q => q / r), 3)); return g; };
for (const s of [1, -1]) {
  const L = s > 0 ? 'E' : 'D', g = new THREE.Group(); g.name = 'olho_' + L; g.position.set(s * e.olhoC[0], e.olhoC[1], e.olhoC[2]); raiz.add(g);
  const gl = new THREE.Group(); gl.name = 'globo_' + L; gl.rotation.set(.02, s * O.giro, 0); g.add(gl);
  const sob = l => sst(.02, .62, l[1] / O.r); // sombra da pálpebra no globo
  add(gl, new THREE.SphereGeometry(O.r, 64, 40), 'olho', 'esclera_' + L, (w, n, l) => dens(mix(C.olho, [.66, .78, .86], sob(l) * .62 + (fbm(w, 9) - .5) * .25), 1));
  const ia = .66; add(gl, calota(O.r * 1.005, ia), 'olho', 'iris_' + L, (w, n, l) => { const r = Math.acos(cl(l[2] / O.r / 1.005, -1, 1)) / ia; return mix(dens(mix(C.ambar, C.ambarFundo, cl(sst(.55, 1, r) + (fbm(w, 16) - .5) * .7)), 1 + .5 * sst(.9, 1, r)), C.ambarFundo, sob(l) * .55); });
  add(gl, calota(O.r * 1.010, .43, 1.38), 'olho', 'pupila_' + L, (w) => mix(C.pupila, C.fundo, (fbm(w, 12) - .3) * .5));
  add(gl, calota(O.r * 1.016, .165), 'olho', 'brilho_' + L, () => [1, 1, .97]).rotation.set(-.24, .27, 0);
  add(gl, calota(O.r * 1.016, .07), 'olho', 'brilho2_' + L, () => [1, .97, .88]).rotation.set(.27, -.24, 0);
  const pal = add(g, new THREE.SphereGeometry(O.r * 1.04, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), 'pele', 'palpebra_' + L); pal.rotation.set(-O.palp, 0, s * .06);
  g.remove(pal); const cor = pal.geometry; add(g, cor, 'pele', 'palpebra_' + L, null).rotation.copy(pal.rotation);
  const o = g.children.at(-1); raiz.updateMatrixWorld(true); const P = cor.attributes.position, c = new Uint8Array(P.count * 4).fill(255);
  for (let i = 0; i < P.count; i++) { const w = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(), borda = 1 - sst(.0, .10, P.getY(i) / O.r); mix(pele(w, [0, 1, 0], 1, true), C.fundo, borda * .45).forEach((q, k) => c[4 * i + k] = 255 * cl(q)); } cor.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
}
const d = e.dente, T = new THREE.LatheGeometry([[0, .098], [.008, .096], [.018, .082], [.030, .05], [.040, .015], [.041, -.015], [.034, -.038], [.018, -.052], [0, -.056]].reverse().map(a => new THREE.Vector2(...a)), 32);
const dt = add(raiz, T, 'olho', 'dente', (w, n, l) => mix(C.olho, C.pessego, 1 - sst(-.05, .03, l[1])));
dt.position.set(d.p[0] - d.n[0] * .012, d.p[1] - .006, d.p[2] - d.n[2] * .012); dt.rotation.set(d.n[2] * .18, 0, -d.n[0] * .18);

// FONE
const fo = new THREE.Group(); fo.name = 'fone'; raiz.add(fo);
const sobe = [-nn[1] * nn[0], 1 - nn[1] * nn[1], -nn[1] * nn[2]], ls = Math.hypot(...sobe), enc = k => cc.map((q, i) => q + sobe[i] / ls * F.copo * k - nn[i] * .008), topo = enc(1.12).map((q, i) => q + [.02, 0, -.03][i]);
const pts = [new THREE.Vector3(...enc(.86)), new THREE.Vector3(...topo)]; for (let i = 0; i <= 12; i++) { const a = 1.75 - 3.5 * i / 12; pts.push(new THREE.Vector3(Math.sin(a) * F.r * 1.1, F.y + .07 + .05 * Math.cos(a), -Math.cos(a) * F.r - .02)); } pts.push(new THREE.Vector3(-topo[0], topo[1], topo[2]), new THREE.Vector3(-pts[0].x, pts[0].y, pts[0].z));
add(fo, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 180, .043, 24), 'vidro', 'arco');
const perfil = l => new THREE.LatheGeometry(l.map(a => new THREE.Vector2(...a)), 64).rotateX(Math.PI / 2);
const arr = (r, a, b, q) => { const l = [[0, a]]; for (let i = 0; i <= 10; i++) { const t = -Math.PI / 2 + i / 10 * Math.PI / 2; l.push([r - q + q * Math.cos(t), a + q + q * Math.sin(t)]); } for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2; l.push([r - q + q * Math.cos(t), b - q + q * Math.sin(t)]); } l.push([0, b]); return l; };
for (const s of [1, -1]) {
  const L = s > 0 ? 'E' : 'D', c = new THREE.Group(); c.name = 'concha_' + L; c.position.set(s * cc[0], cc[1], cc[2]); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s * nn[0], nn[1], nn[2])); fo.add(c);
  const R = F.copo; add(c, perfil(arr(R * .90, -.085, -.012, .035)), 'olho', 'almofada_' + L, w => dens(C.almofada, .8 + fbm(w, 9) * .8));
  const cu = [[0, -.018], [R * .94, -.018]]; for (let i = 0; i <= 26; i++) { const a = -.25 + (Math.PI / 2 + .25) * i / 26; cu.push([R * Math.cos(a) ** .55 * (i === 26 ? 0 : 1), .012 + .088 * Math.sin(a)]); } add(c, perfil(cu.map(q => [Math.max(0, q[0] || 0), q[1]])), 'vidro', 'capa_' + L);
  add(c, new THREE.TorusGeometry(R * .50, .014, 14, 48).translate(0, 0, .012), 'olho', 'anel_' + L, w => dens(C.turquesa, .7 + fbm(w, 14) * .9));
}
// aguada de sombra no papel
const q = new THREE.PlaneGeometry(4, 4, 100, 100).rotateX(-Math.PI / 2).translate(.1, 0, -.2); add(raiz, q, 'sombra', 'sombra'); const qp = q.attributes.position, qc = new Uint8Array(qp.count * 4);
for (let i = 0; i < qp.count; i++) { let o = 0; const X = qp.getX(i), Z = qp.getZ(i); for (const [t, w] of [[.05, .6], [.12, .6], [.28, .7]]) o += w * cl((t - e.sdf(X - t * .5, t, Z + t * .1)) / t); qc.set([255, 255, 255, 255 * cl(o * .55)], i * 4); } q.setAttribute('color', new THREE.BufferAttribute(qc, 4, true));
const buf = await new GLTFExporter().parseAsync(raiz, { binary: true }); fs.writeFileSync(new URL('./etapa-2/croc.glb', import.meta.url), Buffer.from(buf)); console.log('vértices', G.ao.length, 'KB', buf.byteLength >> 10);
