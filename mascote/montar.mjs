// Etapa 3: Croc com esqueleto, cor final e animações.  node montar.mjs [resolução]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Vida, OSSOS_FONE, CLIPES, EXPRESSOES, NEUTRO } from './etapa-3/vida.js';
import { VERSOES, esculpir, malhar } from './forma.mjs';
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); }); } };
export const CORES = { corpo: '#65CD92', turquesa: '#3EC6C6', bocaDentro: '#B4465A', bocaFundo: '#6B2440', lingua: '#F58A8E', fundo: '#1F7F8C', barriga: '#FCE6B0', pessego: '#F5BE86', bochecha: '#FFA08C', ambar: '#FFC443', ambarFundo: '#C4661F', pupila: '#20343C', olho: '#FFFAEC', almofada: '#FFF3E2' };
const h = +process.argv[2] || .016, v = VERSOES[1], e = esculpir(v, { boca: .24 }), O = v.olho, F = v.fone;
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), C = Object.fromEntries(Object.entries(CORES).map(([k, s]) => [k, hex(s)]));
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
const hs = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), w = f(y - j), t = f(z - k); let r = 0; for (let c = 0; c < 8; c++) r += hs(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)) * (c & 1 ? u : 1 - u) * (c & 2 ? w : 1 - w) * (c & 4 ? t : 1 - t); return r; };
const fbm = (p, s, o = 0) => { let r = 0, a = .5, m = 0; for (let i = 0; i < 4; i++) { r += a * noise(p[0] * s + o, p[1] * s + 7.3 + o, p[2] * s + 3.1); m += a; a *= .5; s *= 2.03; } return r / m; };

// concha do fone encostada no peito (igual à etapa 1)
const A = 2.42, pd = [Math.sin(A), 0, -Math.cos(A)]; let hit = [pd[0] * 1.2, F.y - .06, pd[2] * 1.2]; for (let i = 0; i < 80; i++) { const q = e.corpo(...hit) * .7; hit = [hit[0] - pd[0] * q, hit[1], hit[2] - pd[2] * q]; }
const nn = e.G(e.corpo, hit, .03), cc = hit.map((q, k) => q + nn[k] * .084);
// a sombra das dobras não inclui o fone, porque ele sai do lugar; e é leve, porque as juntas dobram

// a forma demora; fica guardada para repintar rápido
const fonte = fs.readFileSync(new URL('./forma.mjs', import.meta.url)).length, cache = path.join(os.tmpdir(), `croc3b-${h}-${fonte}.json`); let G;
if (fs.existsSync(cache)) G = JSON.parse(fs.readFileSync(cache)); else {
  const { pos, idx } = malhar(e.sdf, h, [v.boca.y - .06, v.boca.y + .34]), n = pos.length / 3, nor = [], ao = [];
  for (let i = 0; i < n; i++) {
    let p = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
    for (let q = 0; q < 3; q++) { const d = e.sdf(...p), g = e.grad(p, .002), m = Math.max(-h * .3, Math.min(h * .3, d)); p = p.map((a, k) => a - g[k] * m * .8); }
    const g = e.grad(p, p[2] < -.5 ? .016 : .005); let o = 0; for (const [t, w] of [[.03, .9], [.08, .9], [.16, .8], [.3, .6]]) o += w * Math.max(0, t - e.sdf(p[0] + g[0] * t, p[1] + g[1] * t, p[2] + g[2] * t)) / t;
    p.forEach((q, k) => { pos[3 * i + k] = q; }); nor.push(...g); ao.push(cl(1 - o * .30));
  }
  G = { pos: [...pos], idx: [...idx], nor, ao }; fs.writeFileSync(cache, JSON.stringify(G));
}

// COR LISA: o corpo é um tom só. tom = 1 onde a página aplica a cor do corpo (a cor do vértice só clareia ou escurece);
// tom = 0 onde a cor é fixa (barriga, boca, narinas).
const dens = (c, d) => c.map(q => Math.pow(q, d)), B1 = [1, 1, 1];
function pele(p, n, ao, solto) {
  const [x, y, z] = p, ax = Math.abs(x); let c = B1, tom = 1; const poe = (cor, k) => { c = mix(c, cor, k); tom *= 1 - k; };
  if (solto) return C.corpo;
  c = mix(c, [.70, .84, .86], 1 - sst(.010, .030, e.placa(x, y, z)));
  let m = -9; if (z > 0 && y < 1.55) m = 1 - Math.hypot(x / .385, (y - .79) / .60);
  const by = e.bocaY(x, z), queixo = z > -.2 && y > 1.30 && y < by - .040 ? Math.min((by - .066 - y) * 2.2, -n[1] * 1.1 + .16, (z + .02 - (y - 1.5) * .9) * 1.6) : -9;
  poe(C.barriga, sst(-.012, .030, Math.max(m, queixo)));
  const bo = Math.exp(-(((ax - .43) / .10) ** 2) - ((y - 1.80) / .075) ** 2) * sst(-.05, .12, z) * (y > 1.5 ? 1 : 0); poe(C.bochecha, sst(.08, .8, bo) * .85);
  if (z > v.boca.fim && y > 1.5) poe(C.fundo, (1 - sst(.012, .030, Math.abs(y - by))) * .85);
  poe(C.fundo, (1 - sst(.022, .044, Math.hypot(ax - v.nar.x - .012, y - v.foc.y1 - v.nar.y - .028, z - v.foc.z1 - v.foc.r1 * .42 - v.nar.r * .92))) * .8);
  c = c.map((q, i) => q * (1 + (C.corpo[i] - 1) * tom));
  const den = z > v.boca.fim - .06 && Math.abs(y - by) < .07 ? sst(-.022, -.055, e.cabeca0(x, y, z)) : 0; if (den) c = mix(c, mix(C.bocaDentro, C.bocaFundo, sst(-.06, -.20, e.cabeca0(x, y, z))), den);
  return c;
}

// alisa as normais entre vizinhos parecidos: some com as marcas da malha sem apagar boca, dedos e placas
{ const n = G.ao.length, N = Float32Array.from(G.nor), I = G.idx; for (let k = 0; k < 14; k++) { const S = Float32Array.from(N); for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) { const a = I[t + q] * 3, b = I[t + (q + 1) % 3] * 3, d = N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2], w = sst(.92, .97, d) * sst(-.22, -.40, G.pos[a + 2]); for (let c = 0; c < 3; c++) { S[a + c] += N[b + c] * w; S[b + c] += N[a + c] * w; } } for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(S[i], S[i + 1], S[i + 2]); N[i] = S[i] / l; N[i + 1] = S[i + 1] / l; N[i + 2] = S[i + 2] / l; } } G.nor = N; }
const lin = q => q <= .04045 ? q / 12.92 : ((q + .055) / 1.055) ** 2.4;
const raiz = new THREE.Group(); raiz.name = 'croc';
const MAT = { pele: { roughness: 1 }, olho: { roughness: .85 }, vidro: { color: '#C9F1F2', roughness: .04, transmission: .92, thickness: .12, ior: 1.4, clearcoat: 1 } }, mat = {};
const M = n => mat[n] ??= Object.assign(new (n === 'vidro' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ ...MAT[n], vertexColors: n !== 'vidro' }), { name: n });
const pinta = (geo, f, base = new THREE.Vector3()) => { const P = geo.attributes.position, c = new Uint16Array(P.count * 4).fill(65535); for (let i = 0; i < P.count; i++) { const l = [P.getX(i), P.getY(i), P.getZ(i)]; f(l, i).forEach((q, k) => c[4 * i + k] = 65535 * lin(cl(q))); } geo.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); return geo; };
const add = (pai, geo, m, nome, f) => { if (f) pinta(geo, f); const o = new THREE.Mesh(geo, M(m)); o.name = nome; pai.add(o); return o; };

// ESQUELETO: todos os ossos nascem sem rotação; as posições abaixo são do modelo parado
const O3 = {}, osso = (n, pai, p) => { const b = new THREE.Bone(); b.name = n; b.userData.p = p; const q = pai ? O3[pai].userData.p : [0, 0, 0]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); (pai ? O3[pai] : raiz).add(b); O3[n] = b; return b; };
const eixoB = [0, e.bocaY(.3, v.boca.fim), v.boca.fim - .02], Bz = v.bra, TC = [6, 15, 24, 33, 42, 50];
osso('base', null, [0, 0, 0]); osso('quadril', 'base', [0, .62, -.02]); osso('barriga', 'quadril', [0, .76, .08]); osso('tronco', 'quadril', [0, .95, 0]); osso('cabeca', 'tronco', [0, 1.50, -.06]); osso('mandibula', 'cabeca', eixoB);
for (const s of [1, -1]) { const L = s > 0 ? '_E' : '_D', m = q => [q[0] * s, q[1], q[2]]; osso('ombro' + L, 'tronco', m(Bz.o)); osso('cotovelo' + L, 'ombro' + L, m(Bz.c)); osso('mao' + L, 'cotovelo' + L, m(Bz.m)); osso('coxa' + L, 'quadril', m([v.per.x, v.per.y, .03])); osso('pe' + L, 'coxa' + L, m([.30, .16, .04])); }
TC.forEach((i, k) => osso('cauda_' + (k + 1), k ? 'cauda_' + k : 'quadril', e.rabo[i].slice(0, 3)));
const nomes = Object.keys(O3), ID = Object.fromEntries(nomes.map((n, i) => [n, i]));
const dirA = [0, 1, 2].map(k => Bz.m[k] - Bz.c[k]), lA = Math.hypot(...dirA);
function pesos(p, n) {
  const [x, y, z] = p, ax = Math.abs(x), L = x > 0 ? '_E' : '_D', w = {}, d = e.partes(x, y, z), poe = (n, k) => { if (k > .002) w[n] = (w[n] || 0) + k; };
  const cab = sst(-.05, .07, Math.min(d.tronco, d.braco) - d.cabeca) * sst(1.36, 1.46, y), bra = (1 - cab) * sst(-.03, .07, Math.min(d.tronco, d.perna, d.rabo) - d.braco) * sst(.60, .70, y + (ax > .55 ? 1 : 0)); let r = 1 - cab - bra;
  if (cab) { const s = .10 + (.0015 - .10) * sst(v.boca.fim - .04, v.boca.fim + .09, z), by = e.bocaY(x, z), j = (1 - sst(-s, s, y - by)) * sst(v.boca.fim - .16, v.boca.fim + .10, z); poe('mandibula', cab * j); poe('cabeca', cab * (1 - j)); }
  if (bra) { const f = (c) => ((ax - c[0]) * dirA[0] + (y - c[1]) * dirA[1] + (z - c[2]) * dirA[2]) / lA, c1 = sst(-.07, .07, f(Bz.c)), c2 = sst(-.04, .05, f(Bz.m)); poe('ombro' + L, bra * (1 - c1)); poe('cotovelo' + L, bra * c1 * (1 - c2)); poe('mao' + L, bra * c1 * c2); }
  if (r > 0) {
    const per = r * sst(-.07, .09, Math.min(d.tronco, d.rabo) - d.perna) * (1 - sst(.40, .60, y)), pe = 1 - sst(.12, .22, y); poe('coxa' + L, per * (1 - pe)); poe('pe' + L, per * pe); r -= per;
    const ra = r * sst(-.05, .12, Math.min(d.tronco, d.perna) - d.rabo) * sst(-.22, -.42, z); r -= ra; if (ra > 0) { let k = 0; while (k < TC.length - 1 && d.q > TC[k + 1]) k++; const u = k < TC.length - 1 ? cl((d.q - TC[k]) / (TC[k + 1] - TC[k])) : 0, t = sst(0, 1, u); if (d.q < TC[0]) { const a = sst(0, TC[0], d.q); poe('quadril', ra * (1 - a) * .6); poe('cauda_1', ra * (1 - (1 - a) * .6)); } else { poe('cauda_' + (k + 1), ra * (1 - t)); if (t > 0) poe('cauda_' + (k + 2), ra * t); } }
    const ba = r * .85 * Math.exp(-((x / .42) ** 2) - ((y - .76) / .36) ** 2) * sst(-.02, .22, z); poe('barriga', ba); r -= ba; const tr = sst(.60, 1.08, y); poe('quadril', r * (1 - tr)); poe('tronco', r * tr);
  }
  const o = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = o.reduce((a, q) => a + q[1], 0); return o.map(([n, k]) => [ID[n], k / t]);
}
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3)); geo.setIndex(new THREE.Uint32BufferAttribute(G.idx, 1)); geo.setAttribute('ao', new THREE.Float32BufferAttribute(G.ao, 1));
pinta(geo, (l, i) => pele(l, [G.nor[3 * i], G.nor[3 * i + 1], G.nor[3 * i + 2]], G.ao[i]));
// espalha os pesos entre vizinhos (menos na boca): a pele dobra macia na axila, no quadril e no pescoço
{ const n = G.ao.length, B = nomes.length, I = G.idx; let W = new Float32Array(n * B); const livre = new Uint8Array(n), gr = new Uint16Array(n); for (const i of I) gr[i]++;
  for (let i = 0; i < n; i++) { const p = [G.pos[3 * i], G.pos[3 * i + 1], G.pos[3 * i + 2]]; for (const [b, k] of pesos(p)) W[i * B + b] = k; livre[i] = p[1] < 1.44 && (p[1] < 1.34 || p[2] < v.boca.fim + .05) ? 1 : 0; }
  const espalha = (A, B, onde, vezes) => { for (let q = 0; q < vezes; q++) { const S = new Float32Array(n * B); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3]; if (onde[a]) for (let k = 0; k < B; k++) S[a * B + k] += A[b * B + k]; } for (let i = 0; i < n; i++) if (onde[i]) for (let k = 0; k < B; k++) A[i * B + k] = A[i * B + k] * .4 + S[i * B + k] / gr[i] * .6; } };
  espalha(W, B, livre, 90);
  // relaxa a malha e a luz no fundo das dobras: elas esticam quando o braço sobe ou a cabeça levanta
  const dobra = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = Math.abs(G.pos[3 * i]), y = G.pos[3 * i + 1], z = G.pos[3 * i + 2]; dobra[i] = G.ao[i] < .86 && ((x > .24 && y > .78 && y < 1.36 && z > -.35) || (y > 1.24 && y < 1.50 && y < e.bocaY(x, z) - .09)) ? 1 : 0; }
  const po = Float32Array.from(G.pos), no = Float32Array.from(G.nor); espalha(po, 3, dobra, 14); espalha(no, 3, dobra, 40); for (let i = 0; i < n; i++) { const l = Math.hypot(no[3 * i], no[3 * i + 1], no[3 * i + 2]) || 1; for (let k = 0; k < 3; k++) no[3 * i + k] /= l; } geo.attributes.position.array.set(po); geo.attributes.normal.array.set(no);
  const so = Float32Array.from(G.ao); for (let i = 0; i < n; i++) { const x = Math.abs(G.pos[3 * i]), y = G.pos[3 * i + 1]; if (y < 1.42) so[i] += (1 - so[i]) * .7 * sst(.24, .34, x) * sst(.60, .75, y); if (y > 1.25 && y < 1.5) so[i] += (1 - so[i]) * .5; } espalha(so, 1, livre, 14); geo.attributes.ao.array.set(so);
  const J4 = new Uint8Array(n * 4), W4 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = []; for (let b = 0; b < B; b++) if (W[i * B + b] > .001) o.push([b, W[i * B + b]]); o.sort((a, b) => b[1] - a[1]); o.length = Math.min(4, o.length); const t = o.reduce((a, q) => a + q[1], 0); o.forEach(([b, k], q) => { J4[4 * i + q] = b; W4[4 * i + q] = k / t; }); } geo.setAttribute('skinIndex', new THREE.BufferAttribute(J4, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W4, 4));
  const c = geo.attributes.color, C4 = Float32Array.from(c.array), pes = new Uint8Array(n); for (let i = 0; i < n; i++) { const y = G.pos[3 * i + 1]; pes[i] = y > 1.24 && y < 1.50 && y < e.bocaY(G.pos[3 * i], G.pos[3 * i + 2]) - .09 ? 1 : 0; } espalha(C4, 4, pes, 16); c.array.set(C4); }
raiz.updateMatrixWorld(true);
const corpo = new THREE.SkinnedMesh(geo, M('pele')); corpo.name = 'corpo'; raiz.add(corpo); corpo.bind(new THREE.Skeleton(nomes.map(n => O3[n])));

const calota = (r, ang, oval = 1) => { const p = [0, 0, r], ix = [], S = 56, R = 12; for (let j = 1; j <= R; j++) for (let i = 0; i < S; i++) { const f = i / S * 2 * Math.PI, t = ang * j / R / Math.hypot(Math.cos(f) * oval, Math.sin(f)); p.push(r * Math.sin(t) * Math.cos(f), r * Math.sin(t) * Math.sin(f), r * Math.cos(t)); } for (let i = 0; i < S; i++) { const n = (i + 1) % S; ix.push(0, 1 + i, 1 + n); for (let j = 0; j < R - 1; j++) { const a = 1 + j * S; ix.push(a + i, a + S + i, a + S + n, a + i, a + S + n, a + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(q => q / r), 3)); return g; };
const nb = O3.cabeca.userData.p, jb = O3.mandibula.userData.p;
for (const s of [1, -1]) {
  const L = s > 0 ? 'E' : 'D', g = new THREE.Group(); g.name = 'olho_' + L; g.position.set(s * e.olhoC[0], e.olhoC[1] - nb[1], e.olhoC[2] - nb[2]); O3.cabeca.add(g);
  const gl = new THREE.Group(); gl.name = 'globo_' + L; g.add(gl); const sob = l => sst(.10, .75, l[1] / O.r);
  add(gl, new THREE.SphereGeometry(O.r, 56, 36), 'olho', 'esclera_' + L, l => mix(C.olho, [.72, .82, .88], sob(l) * .5));
  const ia = .66; add(gl, calota(O.r * 1.005, ia), 'olho', 'iris_' + L, l => { const r = Math.acos(cl(l[2] / O.r / 1.005, -1, 1)) / ia; return mix(dens(mix(C.ambar, C.ambarFundo, sst(.55, 1, r)), 1 + .5 * sst(.9, 1, r)), C.ambarFundo, sob(l) * .4); });
  add(gl, calota(O.r * 1.010, .43, 1.38), 'olho', 'pupila_' + L, () => C.pupila);
  add(gl, calota(O.r * 1.030, .165), 'olho', 'brilho_' + L, () => [1, 1, .97]).rotation.set(-.24, .27, 0);
  add(gl, calota(O.r * 1.030, .07), 'olho', 'brilho2_' + L, () => [1, .97, .88]).rotation.set(.27, -.24, 0);
  const lid = l => mix(C.corpo, dens(C.corpo, 1.6), 1 - sst(0, .09, Math.abs(l[1]) / O.r));
  add(g, new THREE.SphereGeometry(O.r * 1.045, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), 'pele', 'palpebra_' + L, lid); add(g, new THREE.SphereGeometry(O.r * 1.038, 64, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'pele', 'palpebra_baixo_' + L, lid);
}
const d = e.dente, T = new THREE.LatheGeometry([[0, .098], [.008, .096], [.018, .082], [.030, .05], [.040, .015], [.041, -.015], [.034, -.038], [.018, -.052], [0, -.056]].reverse().map(a => new THREE.Vector2(...a)), 32);
const dt = add(O3.mandibula, T, 'olho', 'dente', l => mix(C.olho, C.pessego, 1 - sst(-.05, .03, l[1]))); dt.position.set(d.p[0] - d.n[0] * .012 - jb[0], d.p[1] - .006 - jb[1], d.p[2] - d.n[2] * .012 - jb[2]); dt.rotation.set(d.n[2] * .18, 0, -d.n[0] * .18);
const li = add(O3.mandibula, new THREE.SphereGeometry(1, 40, 24), 'olho', 'lingua', l => mix(C.lingua, C.bocaDentro, sst(.9, .2, l[1] + .3) * .4 + Math.exp(-((l[0] / .12) ** 2)) * .3)); { const zl = .56, a = e.bocaY(0, zl - .15), b = e.bocaY(0, zl + .15); li.scale.set(.175, .040, .30); li.position.set(0, (a + b) / 2 - .012 - jb[1], zl - jb[2]); li.rotation.x = Math.atan2(a - b, .30); }

// FONE: arco com 15 ossos próprios e duas conchas, para ir do pescoço à cabeça
const sobe = [-nn[1] * nn[0], 1 - nn[1] * nn[1], -nn[1] * nn[2]], ls = Math.hypot(...sobe), enc = k => cc.map((q, i) => q + sobe[i] / ls * F.copo * k - nn[i] * .008), topo = enc(1.12).map((q, i) => q + [.02, 0, -.03][i]), V3 = (...a) => new THREE.Vector3(...a);
const pts = [V3(...enc(.86)), V3(...topo)]; for (let i = 0; i <= 12; i++) { const a = 1.75 - 3.5 * i / 12; pts.push(V3(Math.sin(a) * F.r * 1.1, F.y + .07 + .05 * Math.cos(a), -Math.cos(a) * F.r - .02)); } pts.push(V3(-topo[0], topo[1], topo[2]), V3(-pts[0].x, pts[0].y, pts[0].z));
let ear = [1.2, 1.86, -.07]; for (let i = 0; i < 60; i++) ear[0] -= e.cabeca(...ear) * .8; const xo = ear[0] + .068;
const meio = [], cima = []; for (let i = 0; i <= 14; i++) { const a = 2.0 - 4 * i / 14; meio.push(V3(Math.sin(a) * .72, 1.72 + .10 * Math.cos(a), -Math.cos(a) * .68 - .05)); const b = Math.PI * i / 14, sn = Math.sin(b); cima.push(V3(Math.cos(b) * (xo + .015), 1.86 + F.copo * .55 + (2.395 - 1.86 - F.copo * .55) * sn ** .8, -.07 - .11 * sn)); }
const curvas = [pts, meio, cima].map(p => new THREE.CatmullRomCurve3(p, false, 'centripetal')), NB = OSSOS_FONE, quadro = (c, k, st) => { const u = k / (NB - 1), p = c.getPointAt(u), t = c.getTangentAt(u), ce = [V3(0, F.y + .07, 0), V3(0, 1.72, 0), V3(0, 1.7, -.1)][st], r = p.clone().sub(ce); r.addScaledVector(t, -r.dot(t)).normalize(); const b = t.clone().cross(r).normalize(); return { p: p.toArray(), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, r, b)).toArray() }; };
const estados = curvas.map((c, s) => Array.from({ length: NB }, (_, k) => quadro(c, k, s)));
const eixoC = (n) => new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), V3(...n).normalize()).toArray(), concha = [{ p: cc, n: nn }, { p: [.71, 1.60, .20], n: [1, -.1, .25] }, { p: [xo, 1.86, -.07], n: [1, 0, 0] }];
const tb = O3.tronco.userData.p, fo = new THREE.Bone(); fo.name = 'fone'; O3.tronco.add(fo); fo.position.set(-tb[0], -tb[1], -tb[2]);
const ab = estados[0].map((q, k) => { const b = new THREE.Bone(); b.name = 'arco_' + k; b.position.fromArray(q.p); b.quaternion.fromArray(q.q); fo.add(b); return b; });
const tg = new THREE.TubeGeometry(curvas[0], 168, .050, 24); { const P = tg.attributes.position, n = P.count, J = new Uint8Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const u = Math.floor(i / 25) / 168 * (NB - 1), k = Math.min(NB - 2, Math.floor(u)), t = sst(0, 1, u - k); J[4 * i] = k; J[4 * i + 1] = k + 1; W[4 * i] = 1 - t; W[4 * i + 1] = t; } tg.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); tg.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); tg.deleteAttribute('uv'); }
raiz.updateMatrixWorld(true); const arco = new THREE.SkinnedMesh(tg, M('vidro')); arco.name = 'arco'; raiz.add(arco); arco.bind(new THREE.Skeleton(ab));
const perfil = l => new THREE.LatheGeometry(l.map(a => new THREE.Vector2(...a)), 64).rotateX(Math.PI / 2);
const arr = (r, a, b, q) => { const l = [[0, a]]; for (let i = 0; i <= 10; i++) { const t = -Math.PI / 2 + i / 10 * Math.PI / 2; l.push([r - q + q * Math.cos(t), a + q + q * Math.sin(t)]); } for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2; l.push([r - q + q * Math.cos(t), b - q + q * Math.sin(t)]); } l.push([0, b]); return l; };
for (const s of [1, -1]) { const L = s > 0 ? 'E' : 'D', c = new THREE.Group(); c.name = 'concha_' + L; fo.add(c); const R = F.copo; add(c, perfil(arr(R * .90, -.085, -.012, .035)), 'olho', 'almofada_' + L, () => C.almofada);
  const cu = [[0, -.018], [R * .94, -.018]]; for (let i = 0; i <= 26; i++) { const a = -.25 + (Math.PI / 2 + .25) * i / 26; cu.push([R * Math.cos(a) ** .55 * (i === 26 ? 0 : 1), .012 + .088 * Math.sin(a)]); } add(c, perfil(cu.map(q => [Math.max(0, q[0] || 0), q[1]])), 'vidro', 'capa_' + L); add(c, new THREE.TorusGeometry(R * .52, .011, 16, 72).translate(0, 0, .012), 'olho', 'anel_' + L, () => C.turquesa); }
raiz.userData = { rig: { palp: O.palp, giro: O.giro, r: O.r, bra: { o: Bz.o, c: Bz.c, m: Bz.m }, ossos: Object.fromEntries(nomes.map(n => [n, O3[n].userData.p])), arco: estados, concha: concha.map(c => ({ p: c.p, n: c.n })) } };
for (const b of Object.values(O3)) b.userData = {}; raiz.traverse(o => { if (o.geometry) o.geometry.deleteAttribute('uv'); });

// ANIMAÇÕES: as mesmas funções da página, gravadas quadro a quadro
const vida = new Vida(raiz), clips = [], anim = []; raiz.traverse(o => { if (o !== raiz && (o.isBone || /^(globo|palpebra|pupila|concha)/.test(o.name))) anim.push(o); });
const grava = (nome, dur, prepara, laço) => { const fps = 24, n = Math.round(dur * fps), T = [], K = anim.map(() => ({ p: [], q: [], s: [] })); prepara(); for (let i = 0; i <= n; i++) { T.push(i / fps); anim.forEach((o, k) => { K[k].p.push(...o.position); K[k].q.push(...o.quaternion); K[k].s.push(...o.scale); }); for (let q = 0; q < 5; q++) vida.passo(1 / fps / 5); }
  const tr = []; const muda = (a, d) => { for (let i = d; i < a.length; i++) if (Math.abs(a[i] - a[i % d]) > 1e-4) return true; return false; }; const reduz = (a, d) => muda(a, d) ? [T, a] : [[0], a.slice(0, d)];
  anim.forEach((o, k) => { tr.push(new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', ...reduz(K[k].q, 4)), new THREE.VectorKeyframeTrack(o.name + '.position', ...reduz(K[k].p, 3))); if (muda(K[k].s, 3) || Math.abs(K[k].s[0] - 1) + Math.abs(K[k].s[1] - 1) > 1e-4) tr.push(new THREE.VectorKeyframeTrack(o.name + '.scale', ...reduz(K[k].s, 3))); }); clips.push(new THREE.AnimationClip(nome, dur, tr)); };
grava('respirar_e_piscar', CLIPES.respirar, () => vida.reinicia('neutro'));
for (const n of ['acenar', 'tropecar', 'colocar_fone']) grava(n, CLIPES[n], () => { vida.reinicia('neutro'); vida.toca(n); });
for (const n of Object.keys(EXPRESSOES)) grava('expressao_' + n, 4, () => vida.reinicia(n));
vida.reinicia('neutro');
const buf = await new GLTFExporter().parseAsync(raiz, { binary: true, animations: clips, onlyVisible: false }); fs.writeFileSync(new URL('./entrega/croc.glb', import.meta.url), Buffer.from(buf)); fs.copyFileSync(new URL('./entrega/croc.glb', import.meta.url), new URL('./etapa-3/croc.glb', import.meta.url)); console.log('vértices', G.ao.length, 'KB', buf.byteLength >> 10, 'orelha', xo.toFixed(3), clips.map(c => c.name).join());
