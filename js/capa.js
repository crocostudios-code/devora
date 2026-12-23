// Acha a capa de verdade dentro do arquivo: tira a moldura branca, separa a frente quando a capa vem aberta (frente, lombada e verso) e pula folha em branco.
const LM = 120;
function ler(el, w, h) {
  const c = document.createElement('canvas'); c.width = LM; c.height = Math.max(1, Math.round(h * LM / w)); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(el, 0, 0, c.width, c.height);
  return { px: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}
// Quanto da página é uma cor só. Folha de rosto e folha em branco passam de 85%.
export function vazio({ px, w, h }) {
  const n = new Map(); for (let i = 0; i < w * h; i++) { const k = (px[i * 4] >> 4) << 8 | (px[i * 4 + 1] >> 4) << 4 | px[i * 4 + 2] >> 4; n.set(k, (n.get(k) || 0) + 1); }
  const [k] = [...n].sort((a, b) => b[1] - a[1])[0], r = (k >> 8) * 16 + 8, g = (k >> 4 & 15) * 16 + 8, b = (k & 15) * 16 + 8; let f = 0, cor = 0;
  for (let i = 0; i < w * h; i++) { const R = px[i * 4], G = px[i * 4 + 1], B = px[i * 4 + 2]; if (Math.abs(R - r) + Math.abs(G - g) + Math.abs(B - b) < 66) f++; if (Math.max(R, G, B) - Math.min(R, G, B) > 50) cor++; }
  return { parte: f / (w * h), cor: cor / (w * h), claro: r + g + b > 660 };
}
export const semGraca = v => v.parte > .97 || v.claro && v.parte > .8 && v.cor < .1; // folha em branco, ou só letras num fundo claro
// A moldura só sai quando o que sobra é mesmo uma figura encostada nela, e não um título solto no meio da folha.
export function semMoldura({ px, w, h }) {
  const p = (x, y) => (y * w + x) * 4, cantos = [p(1, 1), p(w - 2, 1), p(1, h - 2), p(w - 2, h - 2)], c = [0, 1, 2].map(q => cantos.reduce((s, k) => s + px[k + q], 0) / 4), longe = k => Math.abs(px[k] - c[0]) + Math.abs(px[k + 1] - c[1]) + Math.abs(px[k + 2] - c[2]);
  if (cantos.some(k => longe(k) > 40)) return null; const col = x => { let n = 0; for (let y = 0; y < h; y++) if (longe(p(x, y)) > 54) n++; return n / h; }, lin = y => { let n = 0; for (let x = 0; x < w; x++) if (longe(p(x, y)) > 54) n++; return n / w; };
  let x1 = 0, x2 = w - 1, y1 = 0, y2 = h - 1; while (x1 < w / 3 && col(x1) < .3) x1++; while (x2 > w * 2 / 3 && col(x2) < .3) x2--; while (y1 < h / 3 && lin(y1) < .3) y1++; while (y2 > h * 2 / 3 && lin(y2) < .3) y2--;
  if (x1 >= Math.floor(w / 3) || x2 <= w * 2 / 3 || y1 >= Math.floor(h / 3) || y2 <= h * 2 / 3) return null; if (x1 + w - 1 - x2 + y1 + h - 1 - y2 < 3) return null;
  const cheia = f => { let n = 0; for (const v of f) n += v; return n / f.length; }, lado = (x, a, b) => Array.from({ length: b - a + 1 }, (_, i) => longe(p(x, a + i)) > 40), beira = (y, a, b) => Array.from({ length: b - a + 1 }, (_, i) => longe(p(a + i, y)) > 40);
  if ([lado(x1 + 1, y1, y2), lado(x2 - 1, y1, y2), beira(y1 + 1, x1, x2), beira(y2 - 1, x1, x2)].some(l => cheia(l) < .72)) return null;
  const f = .3; return { x: (x1 + f) / w, y: (y1 + f) / h, w: (x2 - x1 + 1 - 2 * f) / w, h: (y2 - y1 + 1 - 2 * f) / h };
}
function pronta(el, w, h, r) {
  const sw = r.w * w, sh = r.h * h, lw = Math.max(1, Math.round(Math.min(1000, sw))), c = document.createElement('canvas'); c.width = lw; c.height = Math.max(1, Math.round(sh * lw / sw));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(el, r.x * w, r.y * h, sw, sh, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
}
// `pagina(i)` devolve { el, w, h, fechar }. Resultado: { capa, fraca }, com `fraca` quando vale procurar uma melhor.
export async function acharCapa(total, pagina) {
  let p = await pagina(0), m = ler(p.el, p.w, p.h), v = vazio(m), fraca = semGraca(v);
  if (fraca) for (let i = 1; i < Math.min(5, total); i++) { const q = await pagina(i).catch(() => null); if (!q) continue; const n = ler(q.el, q.w, q.h), u = vazio(n); if (u.parte < .6 && (u.cor > .15 || !u.claro)) { p.fechar(); p = q; m = n; fraca = false; break; } q.fechar(); }
  let r = semMoldura(m) || { x: 0, y: 0, w: 1, h: 1 }; const forma = () => r.w * p.w / (r.h * p.h);
  if (forma() > 1.2 && total > 1) { const q = await pagina(1).catch(() => null); if (q) { const f = q.w / q.h; q.fechar(); if (f < .95) { const parte = Math.min(.5, f / forma()); r = { ...r, x: r.x + r.w * (1 - parte), w: r.w * parte }; } } } // capa aberta: a frente fica à direita
  const capa = await pronta(p.el, p.w, p.h, r); if (r.w * p.w < 320) fraca = true; p.fechar(); return { capa, fraca };
}
// Versão pequena para as listas: a tela do celular não aguenta dezenas de capas grandes ao mesmo tempo.
export async function pequena(b) {
  const u = URL.createObjectURL(b), i = new Image(); try { i.src = u; await i.decode(); const w = Math.min(560, i.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.naturalHeight * w / i.naturalWidth); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86)); } catch { return null; } finally { URL.revokeObjectURL(u); }
}
