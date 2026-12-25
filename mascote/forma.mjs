// Escultura do Croc: um campo de distância contínuo (uniões suaves) vira uma malha só.
// Medidas: y para cima, z para a frente. 1 cabeça = altura do queixo ao topo dos olhos.
export const VERSOES = [
  { id: 1, nome: 'Bolota',
    crn: { c: [0, 1.73, -.02], r: [.66, .43, .52] }, boch: { x: .38, y: 1.58, z: .16, r: .30 },
    foc: { y0: 1.60, y1: 1.62, z0: .22, z1: .58, r0: .32, r1: .285, sx: 1.55, sy: .88 }, nar: { x: .15, y: .19, r: .08 },
    olho: { x: .335, y: 2.085, z: .13, R: .235, r: .213, av: .075, iris: .60, oval: 1.10, palp: .66, giro: .10 },
    boca: { y: 1.535, sobe: .15, fim: .20, onda: .010 }, dente: .85,
    bar: { c: [0, .74, .05], r: [.64, .55, .55] }, pei: { c: [0, 1.10, .0], r: [.47, .32, .40] },
    bra: { o: [.42, 1.08, .02], c: [.67, .92, .07], m: [.80, .76, .18], r: .128 },
    per: { x: .32, y: .38, r: .23, pe: [.18, .115, .27] },
    rabo: [[0, .62, -.28, .38], [.02, .41, -.62, .31], [.16, .30, -.92, .25], [.46, .26, -1.08, .195], [.80, .32, -1.02, .145], [1.02, .52, -.88, .095]],
    fone: { y: 1.17, r: .47, copo: .175 } },
  { id: 2, nome: 'Canoa',
    crn: { c: [0, 1.88, -.07], r: [.51, .40, .46] }, boch: { x: .28, y: 1.75, z: .09, r: .265 },
    foc: { y0: 1.76, y1: 1.71, z0: .15, z1: .80, r0: .30, r1: .215, sx: 1.30, sy: .92 }, nar: { x: .112, y: .17, r: .084 },
    olho: { x: .212, y: 2.24, z: .06, R: .225, r: .204, av: .072, iris: .62, oval: 1.30, palp: .59, giro: .05 },
    boca: { y: 1.665, sobe: .18, fim: .11, onda: .024 }, dente: .95,
    bar: { c: [0, .78, .06], r: [.515, .52, .48] }, pei: { c: [0, 1.22, .0], r: [.35, .34, .315] },
    bra: { o: [.315, 1.24, .02], c: [.55, 1.03, .07], m: [.68, .84, .18], r: .112 },
    per: { x: .27, y: .42, r: .205, pe: [.16, .11, .28] },
    rabo: [[0, .66, -.25, .33], [.02, .43, -.60, .27], [.16, .29, -.96, .215], [.48, .24, -1.17, .168], [.86, .30, -1.12, .12], [1.10, .54, -.97, .075]],
    fone: { y: 1.345, r: .40, copo: .19 } },
  { id: 3, nome: 'Colher',
    crn: { c: [0, 1.86, -.04], r: [.54, .38, .45] }, boch: { x: .33, y: 1.69, z: .10, r: .28 },
    foc: { y0: 1.71, y1: 1.86, z0: .16, z1: .74, r0: .28, r1: .225, sx: 1.40, sy: .86 }, nar: { x: .13, y: .165, r: .084 },
    olho: { x: .255, y: 2.26, z: .09, R: .262, r: .242, av: .072, iris: .66, oval: 1.0, palp: .72, giro: .07 },
    boca: { y: 1.655, sobe: .17, fim: .13, onda: .016 }, dente: .85,
    bar: { c: [0, .68, .07], r: [.61, .49, .54] }, pei: { c: [0, 1.16, .0], r: [.35, .37, .32] },
    bra: { o: [.31, 1.22, .02], c: [.57, 1.06, .07], m: [.73, .93, .18], r: .108 },
    per: { x: .33, y: .35, r: .22, pe: [.18, .11, .29] },
    rabo: [[0, .58, -.26, .37], [.02, .39, -.62, .30], [.14, .30, -.94, .235], [.42, .30, -1.12, .175], [.74, .50, -1.10, .125], [.84, .82, -1.02, .08]],
    fone: { y: 1.31, r: .39, copo: .17 } },
];

const { min, max, abs, sqrt, hypot, sin, cos } = Math;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; };
const smax = (a, b, k) => -smin(-a, -b, k);
const elip = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = hypot(a, b, d), k1 = hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1; };
const caps = (x, y, z, a, b, r1, r2) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; const h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * h, py - by * h, pz - bz * h) - mix(r1, r2, h); };
const cat = (P, t) => { const n = P.length - 1, i = min(n - 1, t * n | 0), u = t * n - i, g = j => P[cl(j, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
const nrm = v => { const l = hypot(...v) || 1; return v.map(a => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function esculpir(v, op = {}) {
  const fundoBoca = op.boca || .060;
  const rabo = Array.from({ length: 57 }, (_, i) => cat(v.rabo, i / 56));
  const bocaY = (x, z) => { const t = cl((v.foc.z1 + .15 - z) / (v.foc.z1 + .15 - v.boca.fim)); return v.boca.y + v.boca.sobe * t * t * t + (v.foc.y1 - v.foc.y0) * sst(v.foc.z0, v.foc.z1, z) + v.boca.onda * sin(t * 9) * (1 - t) + .10 * x * x; };
  const cabeca0 = (x, y, z) => {
    const ax = abs(x), f = v.foc;
    let d = elip(x, y, z, v.crn.c, v.crn.r);
    d = smin(d, hypot(ax - v.boch.x, y - v.boch.y, z - v.boch.z) - v.boch.r, .22);
    const s = min(f.sx, f.sy), ym = mix(f.y0, f.y1, cl((z - f.z0) / (f.z1 - f.z0)));
    d = smin(d, caps(x / f.sx, (y - ym) / f.sy, z, [0, 0, f.z0], [0, 0, f.z1], f.r0, f.r1) * s, .20);
    return d;
  };
  const naz = [v.nar.x, v.foc.y1 + v.nar.y, v.foc.z1 + v.foc.r1 * .42];
  const O = v.olho, oc = [O.x, O.y - O.av * .42, O.z + O.av];
  const cabeca = (x, y, z) => {
    const ax = abs(x);
    let d = cabeca0(x, y, z);
    d = smin(d, hypot(ax - naz[0], y - naz[1], z - naz[2]) - v.nar.r, .10);
    d = smin(d, hypot(ax - O.x, y - O.y, z - O.z) - O.R, .13);
    return d;
  };
  const corpo = (x, y, z) => {
    const ax = abs(x);
    let d = smin(elip(x, y, z, v.bar.c, v.bar.r), elip(x, y, z, v.pei.c, v.pei.r), .30);
    let t = 9; for (let i = 0; i < 56; i++) { const a = rabo[i], b = rabo[i + 1]; t = min(t, caps(x, y, z, a, b, a[3], b[3])); }
    d = smin(d, t, .26);
    const p = v.per, pe = [p.x + .05, p.pe[1], .13];
    let l = caps(ax, y, z, [p.x, p.y, .03], [p.x + .03, .14, .03], p.r, p.r * .82);
    l = smin(l, elip(ax, y, z, pe, p.pe), .14);
    for (let i = -1; i < 2; i++) l = smin(l, hypot(ax - pe[0] - i * p.pe[0] * .62, (y - .078) , z - pe[2] - p.pe[2] * (.86 - .13 * abs(i))) - .078, .055);
    l = smax(l, -y + .002, .03);
    d = smin(d, l, .14);
    return d;
  };
  const partes = (x, y, z) => {
    const ax = abs(x), p = v.per, pe = [p.x + .05, p.pe[1], .13]; let t = 9, q = 0; for (let i = 0; i < 56; i++) { const a = rabo[i], b = rabo[i + 1], d = caps(x, y, z, a, b, a[3], b[3]); if (d < t) { t = d; const v2 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; q = i + cl(((x - a[0]) * v2[0] + (y - a[1]) * v2[1] + (z - a[2]) * v2[2]) / (v2[0] ** 2 + v2[1] ** 2 + v2[2] ** 2)); } }
    return { tronco: min(elip(x, y, z, v.bar.c, v.bar.r), elip(x, y, z, v.pei.c, v.pei.r)), rabo: t, q, perna: min(caps(ax, y, z, [p.x, p.y, .03], [p.x + .03, .14, .03], p.r, p.r * .82), elip(ax, y, z, pe, p.pe)), braco: braco(x, y, z), cabeca: cabeca(x, y, z) };
  };
  const B = v.bra, dir = nrm([B.m[0] - B.c[0], B.m[1] - B.c[1], B.m[2] - B.c[2]]);
  const braco = (x, y, z) => {
    const ax = abs(x), r = B.r, m = B.m;
    let d = smin(caps(ax, y, z, B.o, B.c, r * 1.12, r), caps(ax, y, z, B.c, m, r, r * .86), .08);
    d = smin(d, elip(ax, y, z, [m[0] + dir[0] * .05, m[1] + dir[1] * .05, m[2] + dir[2] * .05], [r * .92, r * 1.02, r * 1.02]), .06);
    for (let i = -1; i < 2; i++) { const e = [m[0] + dir[0] * .155 + .01, m[1] + dir[1] * .165 + abs(i) * .012, m[2] + dir[2] * .15 + i * .078]; d = smin(d, caps(ax, y, z, m, e, .05, .047), .035); }
    d = smin(d, caps(ax, y, z, m, [m[0] - .085, m[1] - .03, m[2] + .125], .045, .042), .035);
    return d;
  };
  const base = (x, y, z) => {
    let d = corpo(x, y, z);
    const h = cabeca(x, y, z); d = smin(d, h, .10);
    const s = hypot(abs(x) - B.o[0], y - B.o[1], z - B.o[2]);
    return smin(d, braco(x, y, z), mix(.15, .012, sst(.10, .30, s)));
  };
  // caminho da fileira de placas: costas e depois o topo da cauda
  const cam = [];
  for (let y = v.pei.c[1] + .02; y > .80; y -= .02) { let z = -1.4; for (let i = 0; i < 60; i++) z += corpo(0, y, z) * .8; cam.push([0, y, z]); }
  const cima = [];
  for (let i = 6; i < 57; i++) { const a = rabo[i], b = rabo[min(56, i + 1)], c = rabo[i - 1], T = nrm([b[0] - c[0], b[1] - c[1], b[2] - c[2]]); let up = nrm([-T[1] * T[0], 1 - T[1] * T[1], -T[1] * T[2]]); const q = a.slice(0, 3).map((e, k) => e + up[k] * a[3]); if (q[1] < cam.at(-1)[1] || cima.length) { if (corpo(...q) > -.05) cima.push(q); } }
  cam.push(...cima);
  const S = [0]; for (let i = 1; i < cam.length; i++) S.push(S[i - 1] + hypot(...cam[i].map((e, k) => e - cam[i - 1][k])));
  const em = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = cl((s - S[i - 1]) / (S[i] - S[i - 1] || 1)); return cam[i].map((e, k) => mix(cam[i - 1][k], e, t)); };
  const G = (f, p, e = .004) => nrm([0, 1, 2].map(k => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return f(...a) - f(...b); }));
  const L = S.at(-1), placas = []; let s = .06, n = 0;
  while (s < L - .13) { const u = s / L, w = mix(.158, .07, u ** 1.1) * (n === 0 ? .8 : 1); const c = em(s), T = nrm(em(min(L, s + .04)).map((e, k) => e - em(max(0, s - .04))[k])); let N = G(corpo, c); const dt = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = nrm(N.map((e, k) => e - T[k] * dt)); placas.push({ c, T, N, B: cross(T, N), w, h: w * 1.15, e: mix(.066, .036, u) }); s += w * 1.80; n++; }
  const placa = (x, y, z) => { let d = 9; for (const p of placas) { const q = [x - p.c[0], y - p.c[1], z - p.c[2]]; if (abs(q[0]) + abs(q[1]) + abs(q[2]) > .8) continue; const a = q[0] * p.T[0] + q[1] * p.T[1] + q[2] * p.T[2], b = q[0] * p.N[0] + q[1] * p.N[1] + q[2] * p.N[2], c = q[0] * p.B[0] + q[1] * p.B[1] + q[2] * p.B[2]; d = min(d, elip(a, b, c, [0, 0, 0], [p.w, p.h, p.e])); } return d; };
  const sdf = (x, y, z) => {
    let d = smin(base(x, y, z), placa(x, y, z), .05);
    const ax = abs(x);
    // narina e boca são esculpidas
    d = smax(d, -elip(ax, y, z, [naz[0] + .012, naz[1] + .028, naz[2] + v.nar.r * .92], [.026, .034, .04]), .03);
    if (z > v.boca.fim - .1 && y > 1.4 && y < 2.2) {
      const m = abs(y - bocaY(x, z)), h = cabeca0(x, y, z), abre = sst(v.boca.fim - .02, v.boca.fim + .05, z);
      if (abre > 0) d = smax(d, -max(m - .0195 * abre, -h - fundoBoca * abre), .026);
    }
    return d;
  };
  const raio = (o, d) => { let t = 0; for (let i = 0; i < 90; i++) t += (smin(base(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t), 9, .01)) * .7; return o.map((e, k) => e + d[k] * t); };
  // dentinho de baixo, do lado esquerdo dele, colado por fora do lábio
  const an = v.dente, zc = v.foc.z1; let P = [0, 0, 0], yy = v.boca.y;
  for (let i = 0; i < 4; i++) { P = raio([sin(an) * 1.2, yy, zc + cos(an) * 1.2 - .08], [-sin(an), 0, -cos(an)]); yy = bocaY(P[0], P[2]); }
  P[1] = yy;
  return { sdf, corpo, grad: (p, e) => G(sdf, p, e), olhoC: oc, dente: { p: P, n: G(base, P) }, placas, bocaY, cabeca0, corpo, cabeca, G, placa, partes, rabo };
}

// Surface nets esparso + projeção na superfície (malha lisa, sem degraus)
export function malhar(sdf, h, boca, lo = [-1.15, -.05, -1.6], hi = [1.4, 2.7, 1.3]) {
  const eixo = (a, b, fino) => { const r = []; for (let q = a; q < b; q += fino && q > fino[0] && q < fino[1] ? h * .36 : h) r.push(q); return r; };
  const C = [eixo(lo[0], hi[0]), eixo(lo[1], hi[1], boca), eixo(lo[2], hi[2])], [X, Y, Z] = C, nx = X.length, ny = Y.length, nz = Z.length, F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), W = 6;
  for (let k = 0; k < nz; k += W) for (let j = 0; j < ny; j += W) for (let i = 0; i < nx; i += W) {
    const c = sdf(X[min(nx - 1, i + 3)], Y[min(ny - 1, j + 3)], Z[min(nz - 1, k + 3)]), longe = abs(c) > W * h * 1.5;
    for (let c2 = k; c2 < min(nz, k + W); c2++) for (let b = j; b < min(ny, j + W); b++) for (let a = i; a < min(nx, i + W); a++) F[id(a, b, c2)] = longe ? c : sdf(X[a], Y[b], Z[c2]);
  }
  const V = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = []; let m = 0; for (let c = 0; c < 8; c++) { g[c] = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let s = [0, 0, 0], n = 0;
    for (const [a, b] of E) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); s[0] += mix(a & 1, b & 1, t); s[1] += mix(a >> 1 & 1, b >> 1 & 1, t); s[2] += mix(a >> 2, b >> 2, t); n++; }
    V[id(i, j, k)] = pos.length / 3; pos.push(mix(X[i], X[i + 1], s[0] / n), mix(Y[j], Y[j + 1], s[1] / n), mix(Z[k], Z[k + 1], s[2] / n));
  }
  const quad = (a, b, c, d, f) => f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[id(i, j, k)] < 0;
    if (f !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], f);
    if (f !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], f);
    if (f !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], f);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
