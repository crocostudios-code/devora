// A cara da coleção tirada das capas: as cores e o letreiro (o nome como está escrito na capa).
const L = 240, A = 360, tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
async function lerCapa(fonte) {
  const b = typeof fonte === 'string' ? await (await fetch(fonte)).blob() : fonte, i = await createImageBitmap(b), c = tela(L, A), x = c.getContext('2d', { willReadFrequently: true });
  const alto = Math.round(i.height * L / i.width); x.drawImage(i, 0, 0, L, alto); return { i, px: x.getImageData(0, 0, L, A).data, alto: Math.min(A, alto) };
}
const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; return [60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), d / (1 - Math.abs(2 * l - 1)), l]; };
// Fundo escuro na cor que mais aparece; destaque na cor mais viva que ocupa um pedaço de verdade da capa.
export function coresDe(capas) {
  const viva = Array.from({ length: 24 }, () => [0, 0, 0, 0]), fundo = Array.from({ length: 24 }, () => 0); let n = 0, cinza = 0, somaS = 0;
  for (const { px } of capas) for (let k = 0; k < px.length; k += 28) { const [h, s, l] = hsl(px[k], px[k + 1], px[k + 2]), q = Math.floor(h / 15) % 24, croma = s * (1 - Math.abs(2 * l - 1)); n++; somaS += croma; if (croma < .12) cinza++; else fundo[q] += croma; if (croma > .3) { const v = viva[q]; v[0] += croma * croma; v[1] += h * croma; v[2] += croma; v[3]++; } }
  const melhor = viva.map((v, i) => [v[0] + .5 * (viva[(i + 1) % 24][0] + viva[(i + 23) % 24][0]), v]).sort((a, b) => b[0] - a[0])[0], tem = melhor[1][3] > n * .008;
  const hd = tem ? melhor[1][1] / melhor[1][2] : 0, qf = fundo.indexOf(Math.max(...fundo)), neutro = cinza > n * .62, hf = neutro ? hd : qf * 15 + 7;
  const claro = h => h > 40 && h < 200 ? 56 : h > 220 && h < 290 ? 70 : 60; // azul e roxo precisam de mais luz para ler no escuro
  return { fundo: `hsl(${hf | 0} ${neutro ? (tem ? 14 : 0) : 42}% 6%)`, alto: `hsl(${hf | 0} ${neutro ? (tem ? 16 : 0) : 34}% 13%)`, luz: `hsl(${hd | 0} ${tem ? 82 : 0}% ${tem ? 34 : 30}%)`, destaque: `hsl(${hd | 0} ${tem ? 84 : 0}% ${tem ? claro(hd) : 86}%)`, matiz: hd | 0, vivo: tem };
}
// O letreiro é o que se repete no mesmo lugar em várias capas da série: compara os contornos de cima da capa e para que lado cada um aponta.
export function acharLetreiro(capas) {
  if (capas.length < 2) return null; const H = Math.floor(Math.min(...capas.map(c => c.alto)) * .62);
  const bordas = capas.map(({ px }) => { const g = new Float32Array(L * H), m = new Uint8Array(L * H); for (let i = 0; i < L * H; i++) g[i] = .3 * px[i * 4] + .59 * px[i * 4 + 1] + .11 * px[i * 4 + 2]; for (let y = 1; y < H - 1; y++) for (let x = 1; x < L - 1; x++) { const i = y * L + x; const dx = g[i + 1] - g[i - 1], dy = g[i + L] - g[i - L]; if (Math.abs(dx) + Math.abs(dy) > 52) m[i] = 1 << Math.round((Math.atan2(dy, dx) / Math.PI + 1) * 4) % 8; } return m; });
  const gorda = m => { const s = new Uint8Array(m.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < L - 1; x++) { const i = y * L + x; s[i] = m[i] | m[i - 1] | m[i + 1] | m[i - L] | m[i + L]; } return s; }, gordas = bordas.map(gorda);
  const precisa = Math.max(2, Math.ceil(capas.length * .7));
  // `anda` desencontra as capas de propósito: o que sobra assim é coincidência, e serve de régua.
  const comum = anda => { const f = new Uint8Array(L * H); for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let tem = 0; for (let k = 0; k < gordas.length; k++) tem |= bordas[k][y * L + (x + k * anda) % L]; for (let d = 1; d <= tem; d <<= 1) { if (!(tem & d)) continue; let n = 0; for (let k = 0; k < gordas.length; k++) if (gordas[k][y * L + (x + k * anda) % L] & d) n++; if (n >= precisa) { f[y * L + x] = 1; break; } } } return f; }, fica = comum(0), acaso = [comum(31), comum(53)];
  const linha = Array.from({ length: H }, (_, y) => { let n = 0; for (let x = 0; x < L; x++) n += fica[y * L + x]; return n; }), blocos = []; let b = null;
  linha.forEach((n, y) => { if (n > L * .06) { if (!b || y - b.y2 > A * .035) blocos.push(b = { y1: y, y2: y, n: 0 }); b.y2 = y; b.n += n; } });
  let melhor = null; for (const k of blocos) { const col = Array.from({ length: L }, (_, x) => { let n = 0; for (let y = k.y1; y <= k.y2; y++) n += fica[y * L + x]; return n; }), corte = 1, x1 = col.findIndex(n => n > corte), x2 = L - 1 - [...col].reverse().findIndex(n => n > corte), w = x2 - x1, h = k.y2 - k.y1 + 1, cheio = k.n / (w * h || 1); const sorte = acaso.reduce((s, f) => { for (let y = k.y1; y <= k.y2; y++) for (let x = 0; x < L; x++) s += f[y * L + x]; return s; }, 0) / 2; if (k.n > 1.8 * sorte && w > L * .28 && h > A * .035 && h < A * .45 && cheio > .12 && (!melhor || k.n > melhor.n)) melhor = { n: k.n, x: x1 / L, y: k.y1 / L, w: w / L, h: h / L }; }
  if (!melhor) return null; const f = .025, x = Math.max(0, melhor.x - f), y = Math.max(0, melhor.y - f); return { x, y, w: Math.min(1 - x, melhor.w + 2 * f), h: melhor.h + 2 * f }; // tudo em fração da largura
}
// Recorta o letreiro. Fundo liso some; fundo com desenho fica, e a borda se desfaz.
async function recortar({ i }, r) {
  const e = i.width, w = Math.round(r.w * e), h = Math.round(Math.min(r.h * e, i.height - r.y * e)), c = tela(w, h), x = c.getContext('2d'); x.drawImage(i, r.x * e, r.y * e, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, beira = []; for (let k = 0; k < w; k += 3) beira.push(k * 4, ((h - 1) * w + k) * 4); for (let k = 0; k < h; k += 3) beira.push(k * w * 4, (k * w + w - 1) * 4);
  const med = [0, 1, 2].map(q => { const v = beira.map(k => p[k + q]).sort((a, b) => a - b); return v[v.length >> 1]; }), longe = k => Math.hypot(p[k] - med[0], p[k + 1] - med[1], p[k + 2] - med[2]), liso = beira.filter(k => longe(k) < 42).length / beira.length > .82;
  if (liso) { for (let k = 0; k < p.length; k += 4) { const z = longe(k); p[k + 3] = z < 26 ? 0 : z < 70 ? (z - 26) / 44 * 255 : 255; } x.putImageData(d, 0, 0); }
  let luz = 0, q = 0; for (let k = 0; k < p.length; k += 16) if (p[k + 3] > 128) { luz += .3 * p[k] + .59 * p[k + 1] + .11 * p[k + 2]; q++; }
  return { url: URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/png'))), w, h, liso, escuro: liso && luz / (q || 1) < 70 };
}
const guardado = new Map();
// `fontes`: capas em ordem. `ajuste`: { n, corte } quando a pessoa marcou o letreiro com o dedo, ou { texto: true } para só o nome escrito.
export function caraDaColecao(chave, fontes, ajuste) {
  if (!guardado.has(chave)) { if (guardado.size > 30) { const [k, v] = guardado.entries().next().value; v.then(x => x?.letreiro && URL.revokeObjectURL(x.letreiro.url)); guardado.delete(k); } guardado.set(chave, (async () => {
    const capas = (await Promise.all(fontes.slice(0, 5).map(f => lerCapa(f).catch(() => null)))).filter(Boolean); if (!capas.length) return null;
    const r = ajuste?.texto ? null : ajuste?.corte || acharLetreiro(capas); return { cores: coresDe(capas), letreiro: r && await recortar(capas[Math.min(ajuste?.n || 0, capas.length - 1)], r).catch(() => null) }; })().catch(e => { console.warn('Coleção:', e.message); return null; })); }
  return guardado.get(chave);
}
