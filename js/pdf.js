// PDF em dois jeitos: a página como ela é, ou só o texto, que se ajusta à tela.
import { emFrases } from './voz.js';
import { acharIsbn } from './isbn.js';
let lib;
const base = new URL('../vendor/pdf/', import.meta.url).href;
async function carregar() {
  if (!lib) { lib = await import('../vendor/pdf/pdf.js'); lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.js'; }
  return lib;
}

export async function abrirPdf(blob) {
  const { getDocument } = await carregar();
  let doc;
  try {
    doc = await getDocument({
      data: new Uint8Array(await blob.arrayBuffer()), cMapUrl: base + 'cmaps/', cMapPacked: true,
      standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', iccUrl: base + 'iccs/', isEvalSupported: false,
    }).promise;
  } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'Este PDF está protegido por senha.' : 'Não consegui abrir este PDF. Ele pode estar corrompido.');
  }
  const meta = await doc.getMetadata().catch(() => null);
  async function pagina(i, largura) {
    const p = await doc.getPage(i + 1), v0 = p.getViewport({ scale: 1 });
    // Limite de pixels: iPhones recusam canvas muito grandes.
    const escala = Math.min(largura / v0.width, Math.sqrt(12e6 / (v0.width * v0.height)));
    const v = p.getViewport({ scale: escala });
    const c = document.createElement('canvas');
    c.width = Math.round(v.width); c.height = Math.round(v.height);
    await p.render({ canvas: c, viewport: v }).promise;
    p.cleanup();
    return { el: c, w: c.width, h: c.height, fechar: () => { c.width = c.height = 0; } };
  }
  async function temTexto() {
    const passos = [...new Set([1, 2, 3, Math.ceil(doc.numPages / 2)])].filter(n => n <= doc.numPages);
    let n = 0;
    for (const i of passos) n += (await (await doc.getPage(i)).getTextContent()).items.reduce((s, t) => s + (t.str?.length || 0), 0);
    return n / passos.length; // letras por página
  }
  return {
    // O número do livro costuma estar na folha de créditos, no começo ou no fim.
    isbn: async () => { const ns = [...new Set([...Array(Math.min(8, doc.numPages)).keys(), doc.numPages - 2, doc.numPages - 1])].filter(n => n >= 0); for (const n of ns) try { const t = (await (await doc.getPage(n + 1)).getTextContent()).items.map(i => i.str).join(' '), x = acharIsbn(t); if (x) return x; } catch {} return undefined; },
    frases: (i, fx, fy) => frasesDe(doc, i, fx, fy),
    titulo: meta?.info?.Title || '', autor: meta?.info?.Author || '', total: doc.numPages, pagina, temTexto,
    capa: async () => { const p = await pagina(0, 1000); return p.el; },
    sumario: () => sumarioDe(doc), texto: () => modoTexto(doc),
    fechar: () => doc.loadingTask.destroy(),
  };
}

async function sumarioDe(doc) {
  const saida = [];
  const andar = async (itens, nivel) => {
    for (const i of itens || []) {
      try {
        const d = typeof i.dest === 'string' ? await doc.getDestination(i.dest) : i.dest;
        if (d) saida.push({ titulo: i.title, nivel, pag: typeof d[0] === 'number' ? d[0] : await doc.getPageIndex(d[0]) });
      } catch {}
      if (nivel < 2) await andar(i.items, nivel + 1);
    }
  };
  await andar(await doc.getOutline().catch(() => null), 0);
  return saida;
}

// As frases de uma página e qual delas está em (fx, fy), de 0 a 1.
async function frasesDe(doc, i, fx, fy) {
  const p = await doc.getPage(i + 1), v = p.getViewport({ scale: 1 }), ps = paragrafos((await p.getTextContent()).items, v.height), lista = []; let alvo = -1, perto = 1e9;
  const px = fx * v.width + (v.viewBox?.[0] || 0), py = (1 - fy) * v.height + (v.viewBox?.[1] || 0);
  for (const b of ps) {
    const ini = lista.length, fs = emFrases(b.s).filter(([s]) => /[\p{L}\d]/u.test(s)); fs.forEach(([s]) => lista.push(s.trim())); if (fy == null) continue;
    for (const l of b.linhas) { const d = Math.abs(l.y + l.h * .35 - py) + Math.max(0, l.x - px, px - l.fim) * .5; if (d < perto && d < l.h * 2.5) { perto = d; const letra = l.a + Math.min(1, Math.max(0, (px - l.x) / (l.fim - l.x || 1))) * l.n; let k = fs.findIndex(([s, a]) => letra < a + s.length); if (k < 0) k = fs.length - 1; if (k >= 0) alvo = ini + k; } }
  }
  p.cleanup(); return { lista, alvo };
}

const POR_CAP = 10;
// Junta pedacinhos de texto do PDF em linhas, e linhas em parágrafos.
export function paragrafos(itens, altura = Infinity) {
  const linhas = [];
  for (const t of itens) {
    if (!t.str) continue;
    const [, , , , x, y] = t.transform, h = t.height || Math.abs(t.transform[3]) || 10;
    const l = linhas.at(-1);
    if (l && Math.abs(l.y - y) < Math.max(l.h, h) * 0.5) {
      if (x - l.fim > h * 0.18 && !/\s$/.test(l.s) && !/^\s/.test(t.str)) l.s += ' ';
      l.s += t.str; l.fim = x + t.width; if (t.str.trim()) l.h = Math.max(l.h, h);
    } else if (t.str.trim()) linhas.push({ s: t.str, x, y, h, fim: x + t.width });
  }
  const uteis = linhas.filter(l => !(/^\s*[–—-]?\s*\d{1,4}\s*[–—-]?\s*$/.test(l.s) && (l.y < altura * 0.1 || l.y > altura * 0.9)));
  if (!uteis.length) return [];
  const alturas = uteis.map(l => l.h).sort((a, b) => a - b), media = alturas[alturas.length >> 1];
  const saltos = uteis.slice(1).map((l, i) => uteis[i].y - l.y).filter(s => s > 0).sort((a, b) => a - b);
  const salto = saltos[saltos.length >> 1] || media * 1.3;
  const larg = Math.max(...uteis.map(l => l.fim));
  const saida = [];
  uteis.forEach((l, i) => {
    const a = uteis[i - 1], titulo = l.h > media * 1.25 && l.s.length < 120;
    const novo = !a || a.y - l.y > salto * 1.45 || l.y > a.y + media || titulo !== saida.at(-1).titulo
      || (l.x - a.x > media * 0.7 && /[.!?:”"»]\s*$/.test(a.s)) || (a.fim < larg * 0.8 && /[.!?:”"»]\s*$/.test(a.s));
    const s = l.s.trim().replace(/\s+/g, ' ');
    const onde = a => ({ a, n: s.length, x: l.x, y: l.y, h: l.h, fim: l.fim });
    if (novo) saida.push({ s, titulo, linhas: [onde(0)] });
    else { const p = saida.at(-1); p.linhas.push(onde(p.s.length)); p.s = /[a-zà-ú]-$/i.test(p.s) && /^[a-zà-ú]/.test(s) ? p.s.slice(0, -1) + s : p.s + ' ' + s; }
  });
  return saida;
}

function modoTexto(doc) {
  const n = Math.ceil(doc.numPages / POR_CAP);
  return {
    porPagina: POR_CAP, idioma: 'pt-BR', pesos: Array.from({ length: n }, () => 1),
    sumario: Array.from({ length: n }, (_, i) => ({ titulo: `Páginas ${i * POR_CAP + 1} a ${Math.min(doc.numPages, (i + 1) * POR_CAP)}`, nivel: 0, cap: i, id: '' })),
    capitulo: async c => {
      const f = document.createDocumentFragment();
      let ultimo = null;
      for (let i = c * POR_CAP; i < Math.min(doc.numPages, (c + 1) * POR_CAP); i++) {
        const p = await doc.getPage(i + 1), t = await p.getTextContent();
        const lista = paragrafos(t.items, p.getViewport({ scale: 1 }).height);
        for (const [k, b] of lista.entries()) {
          // Frase que atravessa a virada de página continua no mesmo parágrafo.
          if (!k && ultimo && !b.titulo && /[a-zà-ú,;-]$/i.test(ultimo.textContent) && /^[a-zà-ú]/.test(b.s)) {
            ultimo.textContent = ultimo.textContent.replace(/-$/, '') + (/-$/.test(ultimo.textContent) ? '' : ' ') + b.s; continue;
          }
          const e = document.createElement(b.titulo ? 'h2' : 'p');
          e.textContent = b.s; e.dataset.pag = i; f.append(e); ultimo = b.titulo ? null : e;
        }
      }
      if (!f.childNodes.length) { const e = document.createElement('p'); e.dataset.pag = c * POR_CAP; e.textContent = 'Estas páginas só têm imagens. Use “Ver páginas” para enxergá-las.'; f.append(e); }
      return f;
    },
    fechar() {},
  };
}
