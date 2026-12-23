// Acha os quadrinhos de uma página procurando as "calhas": faixas lisas,
// da cor do fundo, que separam um quadro do outro (cortes recursivos).
export function acharQuadros(px, w, h, mangá = false) {
  const lum = new Uint8Array(w * h);
  for (let i = 0; i < lum.length; i++) lum[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;
  const borda = [];
  for (let x = 0; x < w; x += 2) borda.push(lum[x + w * 2], lum[x + w * (h - 3)]);
  for (let y = 0; y < h; y += 2) borda.push(lum[y * w + 2], lum[y * w + w - 3]);
  borda.sort((a, b) => a - b);
  const fundo = borda[borda.length >> 1];
  const iguais = borda.filter(v => Math.abs(v - fundo) < 30).length / borda.length;
  if (iguais < 0.6) return [];
  const tinta = (x, y) => Math.abs(lum[y * w + x] - fundo) > 38;
  const minCalha = Math.max(3, Math.round(w * 0.006));
  const minLado = w * 0.12;

  function faixas(x0, y0, x1, y1, horizontal) {
    const [a, b, c, d] = horizontal ? [y0, y1, x0, x1] : [x0, x1, y0, y1];
    const out = []; let ini = -1, vazio = 0;
    for (let i = a; i < b; i++) {
      let n = 0;
      for (let j = c; j < d && n < 2; j++) if (horizontal ? tinta(j, i) : tinta(i, j)) n++;
      if (n >= 2) { if (ini < 0) ini = i; vazio = 0; }
      else if (ini >= 0 && ++vazio >= minCalha) { out.push([ini, i - vazio + 1]); ini = -1; vazio = 0; }
    }
    if (ini >= 0) out.push([ini, b - vazio]);
    return out;
  }
  const res = [];
  (function cortar(x0, y0, x1, y1, prof) {
    const lin = faixas(x0, y0, x1, y1, true), col = faixas(x0, y0, x1, y1, false);
    if (!lin.length || !col.length) return;
    // Linhas finas demais (número de página, legenda solta) não viram quadro.
    const L = lin.filter(f => f[1] - f[0] > minLado * 0.6), C = col.filter(f => f[1] - f[0] > minLado * 0.6);
    if (prof < 6 && L.length > 1) return L.forEach(f => cortar(x0, f[0], x1, f[1], prof + 1));
    if (prof < 6 && C.length > 1) return (mangá ? C.reverse() : C).forEach(f => cortar(f[0], y0, f[1], y1, prof + 1));
    const q = { x: (C[0] || col[0])[0], y: (L[0] || lin[0])[0] };
    q.w = (C.at(-1) || col.at(-1))[1] - q.x; q.h = (L.at(-1) || lin.at(-1))[1] - q.y;
    if (q.w * q.h > w * h * 0.02 && q.w > minLado && q.h > minLado) res.push(q);
  })(0, 0, w, h, 0);
  const area = res.reduce((s, q) => s + q.w * q.h, 0) / (w * h);
  return res.length < 2 || res.length > 16 || area < 0.4 ? [] : res.map(q => ({ x: q.x / w, y: q.y / h, w: q.w / w, h: q.h / h }));
}

export function quadrosDe(pag, mangá) {
  const w = Math.min(640, pag.w), h = Math.round(pag.h * w / pag.w);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(pag.el, 0, 0, w, h);
  return acharQuadros(x.getImageData(0, 0, w, h).data, w, h, mangá);
}
