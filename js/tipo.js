// Livro ou quadrinho? Olha algumas páginas do meio: linhas de texto corrido, ou arte, quadros e balões.
import { acharQuadros } from './quadros.js';
import { acharBaloes, pixelsDe } from './baloes.js';

export function tipoDaPagina(pag) {
  const { px, w, h } = pixelsDe(pag, 500), n = w * h, lum = new Uint8Array(n), hist = new Uint32Array(32); let cor = 0;
  for (let i = 0; i < n; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; lum[i] = (r * 77 + g * 150 + b * 29) >> 8; hist[lum[i] >> 3]++;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 60) cor++;
  }
  const fundo = hist.indexOf(Math.max(...hist)) * 8 + 4; let liso = 0; for (const l of lum) if (Math.abs(l - fundo) < 26) liso++;
  liso /= n; cor /= n;
  if (liso > 0.985) return null; // página em branco
  let linhas = 0, ini = -1;
  for (let y = 0; y <= h; y++) {
    let t = 0; if (y < h) for (let x = 0; x < w; x++) if (Math.abs(lum[y * w + x] - fundo) > 60) t++;
    if (t > w * 0.02) { if (ini < 0) ini = y; } else if (ini >= 0) { const a = y - ini; if (a >= 2 && a < h * 0.035) linhas++; ini = -1; }
  }
  if ((linhas >= 10 && liso > 0.62 && cor < 0.12) || (linhas >= 14 && liso > 0.45 && cor < 0.35)) return 'livro';
  if (acharQuadros(px, w, h).length >= 2) return 'hq';
  const g = pixelsDe(pag, 1000); if (acharBaloes(g.px, g.w, g.h).length) return 'hq';
  return pag.w < pag.h * 1.15 && (liso < 0.5 || cor > 0.3) ? 'hq' : null;
}
// Páginas espalhadas pelo arquivo, pulando a capa.
export const amostra = total => total < 3 ? [...Array(total).keys()] : [...new Set([0.15, 0.35, 0.55, 0.75].map(f => Math.max(1, Math.floor(total * f))))];
export async function decidir(total, pagina, padrao) {
  let hq = 0, livro = 0;
  for (const i of amostra(total)) try { const p = await pagina(i), t = tipoDaPagina(p); p.fechar(); if (t === 'hq') hq++; else if (t) livro++; } catch {}
  return hq === livro ? padrao : hq > livro ? 'hq' : 'livro';
}
