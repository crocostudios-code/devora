// Acha os balões de fala. As letras só servem de pista: o que vale é a forma clara e fechada
// em volta delas. Texto solto na arte, título e onomatopeia não têm balão e ficam de fora.
import { quadrosDe } from './quadros.js';

export function* acharBaloes(px, w, h, quadros = [], ja) {
  const n = w * h, lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) lum[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;
  yield; const claros = yield* falas(lum, w, h, 2, px, quadros);
  // Letra clara em caixa escura: mesma busca com a página invertida, só que mais exigente.
  for (let i = 0; i < n; i++) lum[i] = 255 - lum[i];
  yield; const todos = [...claros, ...(yield* falas(lum, w, h, 7, px, quadros)).filter(b => !claros.some(a => sobra(a, b) > 0.2))];
  ja?.([...todos]); yield; // as falas fáceis já podem ser tocadas; as difíceis chegam depois
  // Contorno fechado de verdade vale mais que recorte em volta das letras.
  // Balão de pouca letra só entra se a letra tiver o tamanho das outras falas da página.
  const letras = todos.map(b => b.letra), padrao = letras.length ? meio(letras) : 0;
  for (const f of yield* formas(px, w, h)) { if (f.n < 9 && (!padrao || (f.pontos ? f.maior > padrao * 0.7 : f.maior < padrao * 0.65 || f.maior > padrao * 1.9)) || padrao && f.maior > padrao * 2.6) continue; const i = todos.findIndex(a => sobra(a, f) > 0.3); if (i < 0) todos.push(f); else if (todos[i].solto && f.w * f.h > todos[i].w * todos[i].h * 0.7) todos[i] = f; }
  return todos;
}
function sobra(a, b) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return x > 0 && y > 0 ? x * y / Math.min(a.w * a.h, b.w * b.h) : 0;
}
const juntar = (n, liga) => { // agrupa índices ligados entre si
  const pai = Array.from({ length: n }, (_, i) => i), raiz = i => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
  liga((a, b) => { pai[raiz(a)] = raiz(b); }); const g = new Map();
  for (let i = 0; i < n; i++) { const r = raiz(i); g.has(r) ? g.get(r).push(i) : g.set(r, [i]); } return [...g.values()];
};
const caixa = cs => { const x = Math.min(...cs.map(c => c.x)), y = Math.min(...cs.map(c => c.y)); return { x, y, w: Math.max(...cs.map(c => c.x + c.w)) - x, h: Math.max(...cs.map(c => c.y + c.h)) - y }; };
const meio = v => v.sort((a, b) => a - b)[v.length >> 1];

function* falas(lum, w, h, minimo, px, quadros) {
  // Escuro em relação à vizinhança, com a média tirada de uma tabela de somas.
  const n = w * h, soma = new Float64Array((w + 1) * (h + 1)), R = Math.round(w * 0.014), escuro = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0, l = 0; x < w; x++) { l += lum[y * w + x]; soma[(y + 1) * (w + 1) + x + 1] = soma[y * (w + 1) + x + 1] + l; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), c = Math.max(0, y - R), d = Math.min(h, y + R + 1);
    const m = (soma[d * (w + 1) + b] - soma[c * (w + 1) + b] - soma[d * (w + 1) + a] + soma[c * (w + 1) + a]) / ((b - a) * (d - c));
    if (m > 95 && lum[y * w + x] < Math.min(165, m * 0.74)) escuro[y * w + x] = 1;
  }
  yield;
  // Letras: borrões pequenos com claro em cima e embaixo.
  const letras = [], pilha = new Int32Array(n), minH = Math.max(4, h * 0.0042), maxH = h * 0.05;
  const limpo = (y, x0, x1) => { if (y < 0 || y >= h) return 0; let k = 0; for (let x = x0; x <= x1; x++) if (lum[y * w + x] >= 182) k++; return k / (x1 - x0 + 1); };
  for (let s = 0; s < n; s++) {
    if (escuro[s] !== 1) continue;
    let t = 0, a = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; pilha[t++] = s; escuro[s] = 2;
    while (t) {
      const p = pilha[--t], x = p % w, y = (p - x) / w; a++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v, q = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && escuro[q] === 1) { escuro[q] = 2; pilha[t++] = q; } }
    }
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
    if (lh < minH || lh > maxH || lw > lh * 9 || lw < 2 || a < lw * lh * 0.1) continue;
    if (limpo(y0 - 2, x0, x1) + limpo(y1 + 2, x0, x1) < 1.5 || (limpo(y0 - 3, x0, x1) < 0.5 && limpo(y1 + 3, x0, x1) < 0.5)) continue;
    letras.push({ x: x0, y: y0, w: lw, h: lh, a });
  }
  if (letras.length < 3 || letras.length > 1400) return []; // letra demais é página de créditos ou de livro
  // Existe um traço escuro separando a de b? Então são de balões diferentes.
  const traco = (a, b, deitado) => {
    let [i0, i1, j0, j1] = deitado ? [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h), Math.min(a.x + a.w, b.x + b.w), Math.max(a.x, b.x)] : [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w), Math.min(a.y + a.h, b.y + b.h), Math.max(a.y, b.y)];
    if (j1 - j0 < 3 || i1 <= i0) return false; let n = 0, t = 0;
    for (let i = i0; i < i1; i++, t++) for (let j = j0 + 1; j < j1 - 1; j++) if (lum[deitado ? i * w + j : j * w + i] < 150) { n++; break; }
    return n > t * 0.8;
  };
  letras.sort((a, b) => a.x - b.x);
  const linhas = juntar(letras.length, une => {
    for (let i = 0; i < letras.length; i++) for (let j = i + 1; j < letras.length; j++) {
      const a = letras[i], b = letras[j], g = Math.max(a.h, b.h), p = Math.min(a.h, b.h); if (b.x - a.x > maxH * 11) break;
      if (b.x - a.x - a.w <= g * 1.05 && g < p * 2.3 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) >= p * 0.45 && !traco(a, b, true)) une(i, j);
    }
  }).map(g => g.map(i => letras[i])).filter(g => g.length > 1 || g[0].w > g[0].h * 1.6).map(g => ({ ...caixa(g), g, l: meio(g.map(c => c.h)) }));
  yield;
  // Linha comprida é parágrafo de livro ou lista de créditos, não fala.
  const longas = linhas.filter(l => l.g.length > 40).length; if (longas > 7) return [];
  const blocos = juntar(linhas.length, une => {
    for (let i = 0; i < linhas.length; i++) for (let j = i + 1; j < linhas.length; j++) {
      const a = linhas[i], b = linhas[j], g = Math.max(a.l, b.l), p = Math.min(a.l, b.l);
      const dy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h), dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      if (dy < g * 1.7 && dx > Math.min(a.w, b.w) * 0.3 && g < p * 2.1 && !traco(a, b, false)) une(i, j);
      // Mesma linha, com um espaço maior entre as palavras.
      else if (dy < -p * 0.6 && dx <= 0 && -dx < p * 2.3 && g < p * 1.7 && !traco(a, b, true)) une(i, j);
    }
  }).map(g => g.map(i => linhas[i]));
  const achados = [];
  for (const ls of blocos) {
    const g = ls.flatMap(l => l.g), c = caixa(ls), l = meio(g.map(k => k.h));
    if (g.length < minimo || !ls.some(k => k.g.length >= Math.min(3, minimo)) || c.w < l * 1.6 || c.h > l * 26 || ls.length > 45 || c.w * c.h > n * 0.2) continue;
    // Texto senta numa linha e tem miolo vazado; rabisco e textura, não.
    const cheio = meio(g.map(k => k.a / (k.w * k.h))); if (cheio < 0.16 || cheio > 0.82) continue;
    const torto = ls.filter(k => k.g.length >= 3).map(k => { const b = meio(k.g.map(q => q.y + q.h)); return k.g.filter(q => Math.abs(q.y + q.h - b) <= Math.max(2, k.l * 0.3)).length / k.g.length; }); if (meio(torto) < 0.6) continue;
    // Entre as letras é quase tudo da mesma cor clara.
    const m = Math.round(l * 0.45), ax = Math.max(0, c.x - m), ay = Math.max(0, c.y - m), bx = Math.min(w, c.x + c.w + m), by = Math.min(h, c.y + c.h + m), area = (bx - ax) * (by - ay);
    let claro = 0, tudo = 0; for (let y = ay; y < by; y++) for (let x = ax; x < bx; x++) { const v = lum[y * w + x]; if (v >= 188) claro++; if (v >= 120 && v < 188) tudo++; }
    if (claro < area * 0.48 || tudo > area * 0.36) continue;
    achados.push({ c, l, ls, n: g.length });
  }
  achados.sort((a, b) => b.n - a.n); // a fala maior escolhe primeiro
  return yield* contornos(px, w, h, achados, quadros);
}

// Distância de cada ponto até o mais perto onde m vale `zero` (em terços de pixel).
function distancias(m, W, H, zero) {
  const d = new Uint16Array(W * H).fill(60000);
  for (let q = 0; q < d.length; q++) if (m[q] === zero) d[q] = 0;
  for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q++) { let v = d[q]; if (!v) continue; if (x) v = Math.min(v, d[q - 1] + 3); if (y) { v = Math.min(v, d[q - W] + 3); if (x) v = Math.min(v, d[q - W - 1] + 4); if (x < W - 1) v = Math.min(v, d[q - W + 1] + 4); } d[q] = v; }
  for (let y = H - 1, q = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, q--) { let v = d[q]; if (!v) continue; if (x < W - 1) v = Math.min(v, d[q + 1] + 3); if (y < H - 1) { v = Math.min(v, d[q + W] + 3); if (x < W - 1) v = Math.min(v, d[q + W + 1] + 4); if (x) v = Math.min(v, d[q + W - 1] + 4); } d[q] = v; }
  return d;
}
// Espalha a partir das sementes pelos pontos onde a[q] > mais que `min`.
let fila = new Int32Array(1 << 16);
function espalhar(W, H, sementes, a, min) {
  const t = W * H, v = new Uint8Array(t); if (fila.length < t) fila = new Int32Array(t); let n = 0;
  for (const q of sementes) if (!v[q] && a[q] > min) { v[q] = 1; fila[n++] = q; }
  for (let k = 0; k < n; k++) {
    const q = fila[k], x = q % W; let z;
    if (x && !v[z = q - 1] && a[z] > min) { v[z] = 1; fila[n++] = z; } if (x < W - 1 && !v[z = q + 1] && a[z] > min) { v[z] = 1; fila[n++] = z; }
    if (q >= W && !v[z = q - W] && a[z] > min) { v[z] = 1; fila[n++] = z; } if ((z = q + W) < t && !v[z] && a[z] > min) { v[z] = 1; fila[n++] = z; }
  }
  return { v, n };
}

// Do texto para fora: a área da mesma cor do papel do balão, até o contorno. Onde o contorno falha
// ou dois balões se encostam, a passagem é estreita, e um "pincel" de raio r não passa por ela.
function* contornos(px, w, h, achados, quadros) {
  const saida = [], feito = new Set(), comum = achados.length ? meio(achados.map(f => f.l)) : 0;
  for (const [i, f] of achados.entries()) {
    if (feito.has(i)) continue; yield;
    const { c, l } = f, folga = Math.round(Math.max(l * 7, 110) + Math.max(c.h, c.w) * 0.45);
    // Balão encostado na margem branca termina onde o quadro termina.
    const qd = quadros.map(q => ({ x: Math.ceil(q.x * w) + 3, y: Math.ceil(q.y * h) + 3, a: Math.floor((q.x + q.w) * w) - 3, b: Math.floor((q.y + q.h) * h) - 3 })).find(q => c.x > q.x - 6 && c.y > q.y - 6 && c.x + c.w < q.a + 6 && c.y + c.h < q.b + 6);
    for (const lim of qd ? [null, qd] : [null]) {
    const L = lim || { x: 0, y: 0, a: w, b: h };
    const X0 = Math.max(L.x, c.x - folga), Y0 = Math.max(L.y, c.y - folga), X1 = Math.min(L.a, c.x + c.w + folga), Y1 = Math.min(L.b, c.y + c.h + folga);
    const W = X1 - X0 + 2, H = Y1 - Y0 + 2, em = (x, y) => (y - Y0 + 1) * W + x - X0 + 1; // uma beirada vazia em volta
    const cor = [0, 1, 2].map(k => { const v = []; for (const r of f.ls) for (const y of [r.y - 2, r.y + r.h + 1]) if (y >= 0 && y < h) for (let x = r.x; x < r.x + r.w; x += 2) v.push(px[(y * w + x) * 4 + k]); return meio(v); });
    if (!papel(px, w, h, f, cor)) break;
    const m = new Uint8Array(W * H);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const q = (y * w + x) * 4; if (Math.max(Math.abs(px[q] - cor[0]), Math.abs(px[q + 1] - cor[1]), Math.abs(px[q + 2] - cor[2])) < 34) m[em(x, y)] = 1; }
    const sementes = []; const pintar = ls => { for (const r of ls) for (let y = Math.max(Y0, r.y - 1); y < Math.min(Y1, r.y + r.h + 1); y++) for (let x = Math.max(X0, r.x - 1); x < Math.min(X1, r.x + r.w + 1); x++) { m[em(x, y)] = 1; if (ls === f.ls) sementes.push(em(x, y)); } };
    const perto = achados.map((o, j) => ({ o, j })).filter(({ o, j }) => j !== i && o.c.x < X1 && o.c.y < Y1 && o.c.x + o.c.w > X0 && o.c.y + o.c.h > Y0);
    pintar(f.ls); perto.forEach(({ o }) => pintar(o.ls));
    const d = distancias(m, W, H, 0); let achou = false;
    for (const r of [0, 1.5, 2.5, 4, 6, 9, 13]) {
      if (r > Math.max(3, l * 1.1)) break;
      const nucleo = espalhar(W, H, sementes, d, r * 3); if (nucleo.n < c.w * c.h * 0.3) break; yield;
      let v = nucleo.v; if (r) { const e = distancias(v, W, H, 1); for (let q = 0; q < v.length; q++) v[q] = m[q] && e[q] <= r * 3 + 1 ? 1 : 0; }
      const b = avaliar(v, m, d, W, H, X0, Y0, L, w * h, f, perto, r); if (b === false) { achou = true; break; } if (!b) continue;
      if (!liso(b, px, w, h, cor, f.n, [f, ...perto.map(p => p.o)].flatMap(o => o.ls))) continue; achou = true;
      b.dentro.forEach(j => feito.add(j)); delete b.dentro;
      if (b.w < w * 0.9 && !saida.some(a => sobra(a, b) > (f.n < 4 ? 0.35 : 0.75))) saida.push({ ...b, letra: l }); break;
    }
    if (achou) break;
    if (lim || !qd) { // última tentativa
      const claro = Math.min(...cor), dentroQd = !quadros.length || qd || quadros.some(q => c.x + c.w / 2 > q.x * w && c.x + c.w / 2 < (q.x + q.w) * w && c.y + c.h / 2 > q.y * h && c.y + c.h / 2 < (q.y + q.h) * h);
      const b = dentroQd && (claro > 205 || (f.n >= 14 && claro > 60)) && l < comum * (c.y + c.h < h * 0.07 ? 1.3 : 1.6) && c.y < h * 0.965 && aoRedor(m, W, H, X0, Y0, f.ls, perto.flatMap(p => p.o.ls), l, f.n < 6 ? 0.92 : 0.72);
      if (b && !saida.some(a => sobra(a, b) > 0.4)) saida.push({ ...b, letra: l, solto: true });
    }
    yield; }
  }
  return saida;
}
// Em volta das letras já dá para ver se é papel liso; se não for, nem procura o contorno.
function papel(px, w, h, f, cor) {
  const forte = Math.max(...cor); if ((forte > 90 && forte < 200) || (f.n < 6 && forte > 90 && Math.min(...cor) < (f.n < 3 ? 235 : 215))) return false; let t = 0, k = 0;
  for (const r of f.ls) for (const y of [r.y - 3, r.y - 2, r.y + r.h + 1, r.y + r.h + 2]) if (y >= 0 && y < h) for (let x = r.x; x < r.x + r.w; x += 2) { const q = (y * w + x) * 4; t++; if (Math.max(Math.abs(px[q] - cor[0]), Math.abs(px[q + 1] - cor[1]), Math.abs(px[q + 2] - cor[2])) < 20) k++; }
  return k > t * (f.n > 8 ? 0.45 : 0.62);
}
// O papel do balão é de uma cor só, clara e quase sem cor, ou bem escura. Rosto, nuvem e roupa não são.
function liso(b, px, w, h, cor, n, linhas) {
  let t = 0, k = 0, j = 0;
  for (let y = 2; y < b.H - 2; y += 2) for (let x = 2; x < b.W - 2; x += 2) {
    if (b.fora[y * b.W + x] || b.fora[(y + 2) * b.W + x] || b.fora[(y - 2) * b.W + x] || b.fora[y * b.W + x + 2] || b.fora[y * b.W + x - 2]) continue;
    const X = b.x + x, Y = b.y + y; if (Y >= h || X >= w || linhas.some(r => X >= r.x - 3 && X <= r.x + r.w + 3 && Y >= r.y - 3 && Y <= r.y + r.h + 3)) continue;
    const q = (Y * w + X) * 4, e = Math.max(Math.abs(px[q] - cor[0]), Math.abs(px[q + 1] - cor[1]), Math.abs(px[q + 2] - cor[2])); t++; if (e < 9) k++; if (e < 20) j++;
  }
  return t > 40 && k > t * 0.7 || n > 8 && j > t * 0.5 && k > t * 0.2;
}
// A forma encontrada parece mesmo um balão?
function avaliar(v, m, d, W, H, X0, Y0, L, folha, f, perto, r) {
  const { c, l } = f, X1 = X0 + W - 2, Y1 = Y0 + H - 2; let dentro = [];
  const meia = o => { let k = 0, t = 0; for (const s of o.ls) for (let x = s.x; x < s.x + s.w; x += 2) { const y = s.y + (s.h >> 1); if (x < X0 || y < Y0 || x >= X1 || y >= Y1) continue; t++; k += v[(y - Y0 + 1) * W + x - X0 + 1]; } return t && k > t * 0.5; };
  let area = 0, vaza = 0; for (let q = 0; q < v.length; q++) area += v[q];
  for (let x = 1; x < W - 1; x++) { if (Y0 > L.y) vaza += v[W + x]; if (Y1 < L.b) vaza += v[(H - 2) * W + x]; } for (let y = 1; y < H - 1; y++) { if (X0 > L.x) vaza += v[y * W + 1]; if (X1 < L.a) vaza += v[y * W + W - 2]; }
  const outros = perto.filter(({ o }) => meia(o)); if (vaza > l * (outros.length ? 28 : 0.5) || outros.length > 5) return null;
  if (outros.length) { // dois textos na mesma forma: com cintura no meio são balões emendados; sem cintura, é um só
    const ate = (k, x, y) => { let m = 1e9; for (const s of k.ls) { const a = Math.max(s.x - x, 0, x - s.x - s.w), b = Math.max(s.y - y, 0, y - s.y - s.h), d = a * a + b * b; if (d < m) m = d; } return m; };
    for (const { o, j } of outros) {
      const lado = new Uint8Array(W * H); let corte = 0;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (v[q]) lado[q] = ate(f, x + X0 - 1, y + Y0 - 1) <= ate(o, x + X0 - 1, y + Y0 - 1) ? 1 : 2; }
      const deitado = Math.min(c.y + c.h, o.c.y + o.c.h) - Math.max(c.y, o.c.y) > Math.min(c.h, o.c.h) * 0.4;
      for (let q = W; q < W * H - W; q++) if (lado[q] === 1 && (deitado ? lado[q - 1] === 2 || lado[q + 1] === 2 : lado[q - W] === 2 || lado[q + W] === 2)) corte++;
      const vao = k => { let a = 1e9, b = 0; for (let q = 0; q < W * H; q++) if (lado[q] === k) { const z = deitado ? (q - q % W) / W : q % W; if (z < a) a = z; if (z > b) b = z; } return b - a + 1; };
      if (corte < Math.min(vao(1), vao(2)) * 0.8) { for (let q = 0; q < W * H; q++) if (lado[q] === 2) v[q] = 0; } else dentro.push(j);
    }
    const s = []; for (const k of f.ls) for (let x = k.x; x < k.x + k.w; x += 3) s.push((k.y + (k.h >> 1) - Y0 + 1) * W + x - X0 + 1);
    v = espalhar(W, H, s, v, 0).v;
  }
  // Devolve a pontinha do balão, que o pincel deixou de fora.
  area = 0; for (let q = 0; q < v.length; q++) area += v[q];
  if (r) {
    const resto = new Uint8Array(W * H); for (let q = 0; q < resto.length; q++) resto[q] = m[q] && !v[q] ? 1 : 0;
    for (let q = W; q < W * H - W; q++) if (resto[q] && (v[q - 1] || v[q + 1] || v[q - W] || v[q + W])) {
      const p = espalhar(W, H, [q], resto, 0), pedaco = fila.slice(0, p.n); for (const z of pedaco) resto[z] = 0;
      if (p.n < area * 0.1 && !perto.some(({ o }) => p.v[(o.ls[0].y + (o.ls[0].h >> 1) - Y0 + 1) * W + o.ls[0].x - X0 + 2])) for (const z of pedaco) v[z] = 2;
    }
  }
  // Beirada: quanto dela encosta num contorno de verdade.
  let borda = 0, firme = 0, corte = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, lados = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const q = y * W + x; if (!v[q]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (v[q - 1] && v[q + 1] && v[q - W] && v[q + W]) continue; borda++;
    if ((x === 1 && X0 > L.x) || (y === 1 && Y0 > L.y) || (x === W - 2 && X1 < L.a) || (y === H - 2 && Y1 < L.b)) lados++;
    if (x === 1 || y === 1 || x === W - 2 || y === H - 2) { firme++; corte++; continue; }
    if (!m[q - 1] || !m[q + 1] || !m[q - W] || !m[q + W]) firme++;
  }
  if (!borda || lados > l * 0.5 || corte > borda * (L.x || L.y ? 0.55 : 0.36) || firme < borda * 0.72) return null;
  const forma = fechar(v, W, H, X0, Y0); if (!forma) return null;
  const { w: bw, h: bh, cheio } = forma, todos = dentro.length ? caixa([c, ...dentro.map(j => perto.find(p => p.j === j).o.c)]) : c;
  if (cheio < bw * bh * 0.42 || bw * bh > folha * 0.25 || cheio > (todos.w + 6 * l) * (todos.h + 6 * l) * (f.n < 3 ? 0.6 : 3) || (f.n < 4 && cheio < bw * bh * 0.52) || cheio < todos.w * todos.h * 0.85) return null;
  if (f.n < 6 && borda * borda > cheio * 40) return false; // pouca letra numa forma toda recortada é pedaço de desenho
  const outrasLs = perto.filter(p => !dentro.includes(p.j)).flatMap(p => p.o.ls);
  const boa = fechar(ajeitar(v, m, W, H, X0, Y0, [...f.ls, ...dentro.flatMap(j => perto.find(p => p.j === j).o.ls)], outrasLs, l), W, H, X0, Y0);
  return boa && { ...boa, dentro };
}
// Distância de cada ponto até as linhas de texto (em terços de pixel).
function doTexto(ls, W, H, X0, Y0) {
  const t = new Uint8Array(W * H);
  for (const r of ls) for (let y = Math.max(1, r.y - Y0 + 1); y < Math.min(H - 1, r.y - Y0 + 1 + r.h); y++) for (let x = Math.max(1, r.x - X0 + 1); x < Math.min(W - 1, r.x - X0 + 1 + r.w); x++) t[y * W + x] = 1;
  return distancias(t, W, H, 1);
}
// Fica só com o que está ligado ao texto.
function ligado(v, W, H, dt) { const s = []; for (let q = 0; q < v.length; q++) if (v[q] && dt[q] === 0) s.push(q); return espalhar(W, H, s, v, 0).v; }
// Acerta a forma: tira o pedaço de arte que vazou para dentro e devolve a letra que ficou cortada.
function ajeitar(v, m, W, H, X0, Y0, ls, outras, l) {
  const t = v.length, dt = doTexto(ls, W, H, X0, Y0), dv = distancias(v, W, H, 0), grosso = new Uint8Array(t), R = Math.max(5, l * 1.2) * 3;
  for (let q = 0; q < t; q++) if (dv[q] > R) grosso[q] = 1;
  const dg = distancias(grosso, W, H, 1); let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, tx0 = W, tx1 = 0, ty0 = H, ty1 = 0, letra = 0, dentro = 0;
  for (let q = 0; q < t; q++) {
    const x = q % W, y = (q - x) / W; if (dt[q] === 0) { letra++; if (v[q]) dentro++; if (x < tx0) tx0 = x; if (x > tx1) tx1 = x; if (y < ty0) ty0 = y; if (y > ty1) ty1 = y; }
    if (v[q] && dg[q] <= R + 3) { grosso[q] = 1; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  // Balão é cheio e tem o texto no meio. Se não é assim, tem pedaço sobrando longe das letras (a pontinha, que é fina, fica).
  const w = x1 - x0 + 1, h = y1 - y0 + 1, torto = n && (n < w * h * 0.66 || Math.abs(x0 + x1 - tx0 - tx1) > w * 0.36 || Math.abs(y0 + y1 - ty0 - ty1) > h * 0.36);
  if (torto) for (let q = 0; q < t; q++) if (v[q] && grosso[q] && dt[q] > l * 2.4 * 3) v[q] = 0;
  const cortou = dentro < letra * 0.97, dn = cortou && outras.length ? doTexto(outras, W, H, X0, Y0) : null;
  for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 1; y++) { const q = y * W + x; if (dt[q] <= l * 0.9 || (cortou && m[q] && dt[q] <= l * 1.5 * 3 && (!dn || dn[q] > dt[q]))) v[q] ||= 1; }
  return ligado(v, W, H, dt);
}
// O contorno não fechou, mas é fala em papel liso: recorte arredondado em volta das letras.
function aoRedor(m, W, H, X0, Y0, ls, outras, l, minimo) {
  const t = W * H, dt = doTexto(ls, W, H, X0, Y0), dn = outras.length ? doTexto(outras, W, H, X0, Y0) : null, v = new Uint8Array(t); let papel = 0, volta = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (dt[q] > l * 2.2 * 3 || (dn && dn[q] <= dt[q])) continue; if (dt[q] > l * 1.5 && dt[q] < l * 4.5) { volta++; papel += m[q]; } if (m[q] || dt[q] <= l * 1.5) v[q] = 1; }
  if (papel < volta * minimo) return null;
  const d = distancias(v, W, H, 0), miolo = new Uint8Array(t), R = Math.max(3, l * 0.8) * 3; for (let q = 0; q < t; q++) miolo[q] = d[q] > R ? 1 : 0;
  const e = distancias(miolo, W, H, 1); for (let q = 0; q < t; q++) v[q] = v[q] && (e[q] <= R + 1 || dt[q] <= l * 1.2) ? 1 : 0;
  return fechar(ligado(v, W, H, dt), W, H, X0, Y0);
}
function fechar(m, W, H, X0, Y0) {
  const livre = new Uint8Array(W * H); for (let q = 0; q < livre.length; q++) livre[q] = m[q] ? 0 : 1; const fora = espalhar(W, H, [0], livre, 0).v;
  let x0 = W, x1 = 0, y0 = H, y1 = 0, cheio = 0; for (let q = 0; q < W * H; q++) if (!fora[q]) { const x = q % W, y = (q - x) / W; cheio++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!cheio) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, f = new Uint8Array((w + 2) * (h + 2)).fill(1); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(y + 1) * (w + 2) + x + 1] = fora[(y + y0) * W + x + x0];
  return { x: x0 + X0 - 1, y: y0 + Y0 - 1, w, h, W: w + 2, H: h + 2, fora: f, cheio };
}
// Segunda procura, pela forma: área lisa e fechada, com alguma coisa escrita dentro. É ela que
// pega o que tem pouca letra ("...", "SIM.", "?") e balão preto ou colorido.
function* formas(px, w, h) {
  const n = w * h, visto = new Uint8Array(n), saida = [], P = Math.max(5, Math.round(w / 170)); if (fila.length < n) fila = new Int32Array(n); let conta = 0;
  for (let sy = P; sy < h - P; sy += P) for (let sx = P; sx < w - P; sx += P) {
    const s = sy * w + sx; if (visto[s] || !plano(px, w, s)) continue;
    if (++conta % 60 === 0) yield;
    for (const tol of [36, 18]) {
      const r = manchar(px, w, h, s, tol, n * 0.05); if (tol === 36) for (let k = 0; k < r.n; k++) visto[fila[k]] = 1;
      if (r.n < n * 0.00016) break; const b = r.grande ? null : temEscrita(px, w, h, r, false); if (b) { saida.push(b); break; }
      if (r.n < n * 0.0012) break;
    }
  }
  return saida;
}
const plano = (px, w, s) => { for (const d of [-2, 2, -2 * w, 2 * w]) for (let c = 0; c < 3; c++) if (Math.abs(px[(s + d) * 4 + c] - px[s * 4 + c]) > 12) return false; return true; };
// Espalha pela mesma cor a partir de um ponto. Os pontos ficam em `fila`.
let marca = new Uint32Array(0), rodada = 0;
function manchar(px, w, h, s, tol, teto) {
  const n = w * h; if (marca.length < n) { marca = new Uint32Array(n); rodada = 0; } if (fila.length < n) fila = new Int32Array(n); rodada++;
  const R = px[s * 4], G = px[s * 4 + 1], B = px[s * 4 + 2], ok = q => { const i = q * 4, a = px[i] - R, b = px[i + 1] - G, c = px[i + 2] - B; return a < tol && a > -tol && b < tol && b > -tol && c < tol && c > -tol; };
  let k = 1, x0 = w, x1 = 0, y0 = h, y1 = 0; fila[0] = s; marca[s] = rodada;
  for (let i = 0; i < k && k <= teto; i++) {
    const q = fila[i], x = q % w, y = (q - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (x && marca[q - 1] !== rodada && ok(q - 1)) { marca[q - 1] = rodada; fila[k++] = q - 1; } if (x < w - 1 && marca[q + 1] !== rodada && ok(q + 1)) { marca[q + 1] = rodada; fila[k++] = q + 1; }
    if (y && marca[q - w] !== rodada && ok(q - w)) { marca[q - w] = rodada; fila[k++] = q - w; } if (y < h - 1 && marca[q + w] !== rodada && ok(q + w)) { marca[q + w] = rodada; fila[k++] = q + w; }
  }
  return { n: k, x0, x1, y0, y1, cor: [R, G, B], grande: k > teto };
}
function temEscrita(px, w, h, r, toque) {
  const bw = r.x1 - r.x0 + 1, bh = r.y1 - r.y0 + 1, folha = w * h; if (bw < w * 0.018 || bh < w * 0.012 || (bw > w * 0.9 && !toque)) return null;
  const W = bw + 2, H = bh + 2, t = W * H, m = new Uint8Array(t); for (let k = 0; k < r.n; k++) { const q = fila[k], x = q % w; m[((q - x) / w - r.y0 + 1) * W + x - r.x0 + 1] = 1; }
  if (toque && !chapado(px, w, r)) return null; // antes de fechar(), que reusa a fila
  const forma = fechar(m, W, H, r.x0, r.y0); if (!forma || forma.cheio < folha * 0.00026 || forma.cheio > folha * 0.17) return null;
  const solido = forma.cheio / (bw * bh); if (solido < (toque ? 0.3 : 0.42)) return null;
  // O que não é papel, dentro da forma: letras ou desenho?
  const fora = forma.fora, c = r.cor, tinta = [], pilha = []; let area = 0;
  for (let q = 0; q < t; q++) { if (fora[q] || m[q]) continue; let a = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, forte = 0; pilha.push(q); m[q] = 2;
    while (pilha.length) { const p = pilha.pop(), x = p % W, y = (p - x) / W; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const i = ((y + r.y0 - 1) * w + x + r.x0 - 1) * 4; forte = Math.max(forte, Math.abs(px[i] - c[0]), Math.abs(px[i + 1] - c[1]), Math.abs(px[i + 2] - c[2]));
      for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (!m[p + d] && !fora[p + d]) { m[p + d] = 2; pilha.push(p + d); } }
    if (a > 2 && forte > 75) { tinta.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, a }); area += a; } }
  if (!tinta.length || area < forma.cheio * 0.003 || area > forma.cheio * 0.5) return null;
  const maior = Math.max(...tinta.map(k => k.h)), ls = tinta.filter(k => k.h > maior * 0.35 || k.a > 8), k = caixa(ls), l = meio(ls.map(z => z.h)), claro = Math.min(...c), escuro = Math.max(...c), neutro = claro > 205 || escuro < 62;
  if (maior > bh * 0.86 || maior > h * 0.06 || ls.some(z => z.w > bw * 0.7 && z.h > bh * 0.5)) return null;
  if (Math.abs(k.x + k.w / 2 - W / 2) > bw * 0.33 || Math.abs(k.y + k.h / 2 - H / 2) > bh * 0.36) return null;
  const risco = contornado(px, w, h, r, fora, W, H);
  if (toque) {
    if (maior > h * 0.02 || solido < 0.5 || ls.some(z => z.w > z.h * 2.4 && z.w > bw * 0.15) || !neutro && escuro - claro > 70 && c[0] > c[2] + 50 && c[1] < 190 && escuro > 135) return null; // letra de título, risco comprido, pele
    if (risco < 0.25 && !neutro && solido < 0.9) return null;
    if (forma.cheio > (k.w + 9 * Math.max(maior, h * 0.008)) * (k.h + 9 * Math.max(maior, h * 0.008))) return null;
  } else {
    if (forma.cheio > (k.w + 7 * Math.max(l, h * 0.008)) * (k.h + 7 * Math.max(l, h * 0.008))) return null; // forma grande demais para tão pouca letra
    if (ls.length < 4) {
      if (solido < (risco > 0.8 && claro > 185 ? (ls.length < 2 ? 0.505 : 0.42) : claro > 185 ? 0.55 : ls.length < 2 ? 0.62 : risco > 0.8 ? 0.45 : 0.55) || (!neutro && claro < 100) || (risco < 0.62 && (!neutro || risco < 0.35)) || (!neutro && claro < 120 && escuro > 150)) return null;
      if (claro < 186 && ls.length === 1 && ls[0].w < ls[0].h * 1.3) return null; // letra solta de título
      const altas = ls.filter(z => z.h > maior * 0.6), base = altas.map(z => z.y + z.h), pontos = ls.length === 3 && ls.every(z => z.h < h * 0.006 && Math.abs(z.w - z.h) < 4), sobre = ls.length === 2 && Math.min(ls[0].x + ls[0].w, ls[1].x + ls[1].w) > Math.max(ls[0].x, ls[1].x);
      if (Math.max(...base) - Math.min(...base) > maior * 0.45 && !sobre) return null;
      if (!pontos && ls.some(z => z.h > h * 0.006 && z.w > z.h * 0.45 && z.a > z.w * z.h * 0.68)) return null; // pupila, botão, mancha
      if (forma.cheio > folha * 0.02 || (!pontos && maior < h * 0.0045)) return null;
      if (area < forma.cheio * 0.006 && !pontos && risco < 0.62) return null;
      if (!neutro && (maior > bh * 0.5 || ls.some(z => z.w > z.h * 1.5 && z.w > bw * 0.2) || escuro - claro > 90 && c[0] > c[2] + 60 && c[1] < 190)) return null; // boca, olho, pele
    } else {
      const noite = escuro < 135 && risco < 0.55; if (!noite && risco < (neutro ? 0.3 : 0.55)) return null; // pedaço de cenário
      const iguais = ls.filter(z => z.h > maior * 0.4).length, vizinho = ls.filter(a => ls.some(b => b !== a && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > -maior * 0.2 && Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w) < maior * 1.3)).length;
      if (iguais < ls.length * 0.45 || vizinho < ls.length * 0.75 || area > forma.cheio * 0.42) return null;
      const b0 = ls.filter(z => z.h > maior * 0.6).map(z => z.y + z.h), linha = b0.filter(a => b0.filter(b => Math.abs(a - b) <= Math.max(2, maior * 0.16)).length > (ls.length < 7 ? 1 : 2)).length; if (linha < b0.length * (noite ? 0.8 : neutro || risco > 0.8 ? 0.5 : 0.7)) return null;
      if (!neutro && ls.length < 5 && risco < 0.7) return null;
    }
  }
  return { ...forma, letra: Math.max(l, maior * 0.7), n: ls.length, maior, pontos: ls.length === 3 && maior < h * 0.006 };
}
// Papel de balão tem uma cor só; desenho quase sempre varia.
function chapado(px, w, r) {
  const passo = Math.max(1, Math.floor(r.n / 700)), v = [[], [], []]; for (let k = 0; k < r.n; k += passo) for (let c = 0; c < 3; c++) v[c].push(px[fila[k] * 4 + c]);
  const m = v.map(l => [...l].sort((a, b) => a - b)[l.length >> 1]); const perto = Math.max(...m) < 140 ? 4 : 7; let igual = 0; for (let k = 0; k < v[0].length; k++) if (v.every((l, c) => Math.abs(l[k] - m[c]) < perto)) igual++;
  return igual > v[0].length * 0.62;
}
// Quanto da volta da forma tem um risco bem diferente do papel: 1 é contorno inteiro.
function contornado(px, w, h, r, fora, W, H) {
  let volta = 0, risco = 0; const [a, b, c] = r.cor, dif = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return 255; const i = (y * w + x) * 4; return Math.max(Math.abs(px[i] - a), Math.abs(px[i + 1] - b), Math.abs(px[i + 2] - c)); };
  const claro = a + b + c > 380, escuro = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return true; const i = (y * w + x) * 4, s = px[i] + px[i + 1] + px[i + 2]; return claro ? s < 260 : s > 330 || dif(x, y) > 110; };
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (fora[q]) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (fora[q + dx + dy * W]) { volta++; for (let k = 1; k < 5; k++) if (escuro(x + r.x0 - 1 + dx * k, y + r.y0 - 1 + dy * k)) { risco++; break; } } }
  return volta ? risco / volta : 0;
}
// Balão que a procura não viu, mas a pessoa tocou: procura só ali.
export function noToque(px, w, h, x, y) {
  x = Math.round(x); y = Math.round(y); const R = Math.round(w * 0.018), visto = [];
  for (const r of [0, R / 3, R * 0.65, R]) for (let k = 0; k < (r ? 8 : 1); k++) {
    const X = x + Math.round(Math.cos(k * 0.785) * r), Y = y + Math.round(Math.sin(k * 0.785) * r); if (X < 3 || Y < 3 || X >= w - 3 || Y >= h - 3) continue; const s = Y * w + X, i = s * 4; if (!plano(px, w, s)) continue;
    if (visto.some(c => Math.abs(c[0] - px[i]) + Math.abs(c[1] - px[i + 1]) + Math.abs(c[2] - px[i + 2]) < 24)) continue; visto.push([px[i], px[i + 1], px[i + 2]]); if (visto.length > 5) return null;
    for (const tol of [36, 18]) {
      const m = manchar(px, w, h, s, tol, w * h * 0.06); if (m.n < w * h * 0.00016) break; if (m.grande) continue;
      const b = temEscrita(px, w, h, m, true); if (b && x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) return b;
    }
  }
  return null;
}
function ordenar(bs, quadros, manga) {
  const q = b => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, longe = r => Math.hypot(Math.max(r.x - cx, 0, cx - r.x - r.w), Math.max(r.y - cy, 0, cy - r.y - r.h)); return quadros.reduce((m, r, i) => longe(r) < longe(quadros[m]) ? i : m, 0); };
  const grupos = new Map(); for (const b of bs) { const k = q(b); grupos.set(k, [...(grupos.get(k) || []), b]); }
  const saida = [];
  for (const k of [...grupos.keys()].sort((a, b) => a - b)) {
    const linhas = [];
    for (const b of grupos.get(k).sort((a, c) => a.y + a.h / 2 - c.y - c.h / 2)) {
      const l = linhas.at(-1), a = l?.[0];
      if (a && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * 0.5) l.push(b); else linhas.push([b]);
    }
    for (const l of linhas) saida.push(...l.sort((a, b) => manga ? b.x - a.x : a.x - b.x));
  }
  return saida;
}

// Página dupla (deitada) tem letra menor na largura: pede mais pontos.
export const larguraBoa = pag => pag.w > pag.h * 1.1 ? 1500 : 1000;
export function pixelsDe(pag, larg) {
  const w = Math.min(larg, pag.w), h = Math.round(pag.h * w / pag.w), c = document.createElement('canvas');
  c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(pag.el, 0, 0, w, h);
  return { px: x.getImageData(0, 0, w, h).data, w, h };
}
// Em fatias, para a tela não travar enquanto procura. Quem chama puxa com next() até acabar.
export function* acharNaImagem(px, w, h, quadros, manga, ja) {
  const pronto = l => { const bs = l.filter(b => b.y < h * 0.965 || b.h > h * 0.06).map(b => ({ ...b, x: b.x / w, y: b.y / h, w: b.w / w, h: b.h / h, letra: b.letra / h, mx: 1 / w, my: 1 / h })); return bs.length ? ordenar(bs, quadros, manga) : []; };
  return pronto(yield* acharBaloes(px, w, h, quadros, ja && (l => ja(pronto(l)))));
}
export function* procurar(pag, manga = false, ja) {
  const { px, w, h } = pixelsDe(pag, larguraBoa(pag)); yield; const quadros = quadrosDe(pag, manga); yield;
  return yield* acharNaImagem(px, w, h, quadros, manga, ja);
}
// O mesmo, numa segunda "mão" do navegador. Onde isso não existe, procura aos poucos aqui mesmo.
// Uma página por vez, e a pedida por último passa na frente: é a que está na tela.
let mao, vez = 0, ocupada = false; const esperando = new Map(), antes = new Map(), filaMao = [];
function proxima() {
  const x = !ocupada && mao && filaMao.pop(); if (!x) return;
  try { const d = x.monta(); mao.postMessage(d, [d.px]); ocupada = true; } // a página pode ter sido solta enquanto esperava
  catch { const f = esperando.get(x.id); esperando.delete(x.id); f?.(null); proxima(); }
}
function pegarMao() {
  if (mao !== undefined) return mao;
  try {
    mao = new Worker(new URL('./baloes-mao.js', import.meta.url), { type: 'module' });
    mao.onmessage = ({ data }) => { if (data.ja) return antes.get(data.id)?.(data.ja); antes.delete(data.id); const f = esperando.get(data.id); esperando.delete(data.id); ocupada = false; proxima(); f?.(data.erro ? null : data.bs); };
    mao.onerror = () => { mao = null; filaMao.length = 0; for (const f of esperando.values()) f(null); esperando.clear(); };
  } catch { mao = null; }
  return mao;
}
// `ja` recebe as falas fáceis assim que aparecem; a promessa traz todas.
export async function buscarBaloes(pag, manga = false, ja) {
  if (pegarMao()) {
    const id = ++vez, bs = await new Promise(ok => {
      esperando.set(id, ok); if (ja) antes.set(id, ja);
      filaMao.push({ id, monta() { const { px, w, h } = pixelsDe(pag, larguraBoa(pag)), quadros = quadrosDe(pag, manga); return { id, px: px.buffer, w, h, quadros, manga }; } }); proxima();
    });
    if (bs) return bs;
  }
  const g = procurar(pag, manga, ja);
  for (;;) { const ate = performance.now() + 8; let r; do r = g.next(); while (!r.done && performance.now() < ate); if (r.done) return r.value; await new Promise(ok => setTimeout(ok, 12)); }
}
// Última chance: a procura não achou nada ali, então olha só em volta do dedo. Guarda os pontos da última página tocada.
let olhada = null;
export function balaoNoDedo(pag, x, y, outros = []) {
  if (olhada?.el !== pag.el) olhada = { el: pag.el, ...pixelsDe(pag, larguraBoa(pag)) };
  const { px, w, h } = olhada, b = noToque(px, w, h, x * w, y * h);
  const padrao = outros.length ? meio(outros.map(o => o.letra)) * h : 0; if (b && padrao && (b.maior > padrao * 2 || !b.pontos && b.maior < padrao * 0.6)) return null;
  return b && { ...b, x: b.x / w, y: b.y / h, w: b.w / w, h: b.h / h, letra: b.letra / h, mx: 1 / w, my: 1 / h };
}
// O balão que está debaixo do dedo, com uma folga em volta. x, y e a folga em partes da página.
export function balaoEm(bs, x, y, fx, fy) {
  let melhor = null, menor = 1;
  for (const b of bs) {
    const i = Math.floor((x - b.x) / b.mx) + 1, j = Math.floor((y - b.y) / b.my) + 1; if (i > 0 && j > 0 && i < b.W && j < b.H && !b.fora[j * b.W + i]) return b;
    const d = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w) / fx, Math.max(b.y - y, 0, y - b.y - b.h) / fy); if (d < menor) { menor = d; melhor = b; }
  }
  return melhor;
}
export function baloesDe(pag, manga) { const g = procurar(pag, manga); let r; do r = g.next(); while (!r.done); return r.value; }
// Recorte do balão, com o contorno dele, pronto para aparecer grande.
export function recortar(pag, b, larg) {
  const x = b.x - 2 * b.mx, y = b.y - 2 * b.my, w = b.w + 4 * b.mx, h = b.h + 4 * b.my;
  const c = document.createElement('canvas'); c.width = Math.round(larg); c.height = Math.round(larg * (h * pag.h) / (w * pag.w));
  const m = document.createElement('canvas'), W = b.W + 2, H = b.H + 2; m.width = W; m.height = H;
  const mx = m.getContext('2d'), d = mx.createImageData(W, H);
  for (let j = 0; j < b.H; j++) for (let i = 0; i < b.W; i++) if (!b.fora[j * b.W + i])
    for (let v = -1; v <= 3; v++) for (let u = -1; u <= 3; u++) { const X = i + u, Y = j + v; if (X >= 0 && Y >= 0 && X < W && Y < H) d.data[(Y * W + X) * 4 + 3] = 255; }
  // Alisa os degraus da máscara: borra em pequeno e endurece a beirada depois de ampliar.
  for (let k = 0; k < 3; k++) { const a = d.data.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) v += a[(Y * W + X) * 4 + 3]; } d.data[(y * W + x) * 4 + 3] = v / 9; } }
  mx.putImageData(d, 0, 0);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(m, 0, 0, c.width, c.height);
  const e = g.getImageData(0, 0, c.width, c.height); for (let q = 3; q < e.data.length; q += 4) e.data[q] = Math.max(0, Math.min(255, (e.data[q] - 105) * 5)); g.putImageData(e, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.drawImage(pag.el, x * pag.w, y * pag.h, w * pag.w, h * pag.h, 0, 0, c.width, c.height);
  return { c, x, y, w, h };
}
