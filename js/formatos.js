// Descobre o que é cada arquivo pelo conteúdo (não pela extensão) e prepara para ler.
import { abrirZip, paginasDe, tipoImagem, decodificar, ordenar } from './zip.js';
import { abrirEpub } from './epub.js';
import { abrirPdf } from './pdf.js';
import { abrirTexto } from './texto.js';
import { acharCapa } from './capa.js';
import { decidir } from './tipo.js';
import { doComicInfo, doNome } from './info.js';

const semExt = n => n.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_]+/g, ' ').trim();
// Muitos arquivos vêm com "cover", "Layout 1" ou "Microsoft Word - ..." no lugar do nome.
export const nomeRuim = t => !t?.trim() || /^((front|book)? ?cover( ?page)? ?\d*|capa ?\d*|title( ?page)?|t[íi]tulo|untitled.*|sem t[íi]tulo.*|unknown|desconhecido|microsoft word.*|layout ?\d*|book ?\d*|document[o]? ?\d*|documento sem.*|scan[\s_\d-]*|print|index|livro|ebook|.*\.(indd|docx?|pdf|qxp|qxd|pmd|cdr|ai|epub|html?|rtf|odt|p65))$/i.test(t.trim());
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function carregarImagem(blob) {
  const url = URL.createObjectURL(blob), el = new Image();
  el.src = url; el.alt = ''; el.draggable = false;
  try { await el.decode(); } catch { URL.revokeObjectURL(url); throw new Error('Página com imagem corrompida.'); }
  return { el, w: el.naturalWidth || 1000, h: el.naturalHeight || 1500, fechar: () => { el.removeAttribute('src'); URL.revokeObjectURL(url); } };
}
function miniatura(el, w, h) {
  const lw = Math.min(1000, w), c = document.createElement('canvas');
  c.width = lw; c.height = Math.round(h * lw / w);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(el, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
}
export const VERSAO_CAPA = 3; // sobe quando a capa passa a ser feita melhor; as antigas se refazem sozinhas
export async function capaDe(blob) {
  if (!blob) return null;
  try { const i = await carregarImagem(blob); const m = await miniatura(i.el, i.w, i.h); i.fechar(); return m; } catch { return null; }
}

const vestir = (livro, { capa, fraca }) => { livro.capa = capa; if (fraca) livro.capaFraca = true; else delete livro.capaFraca; };
const doBlob = b => async i => { if (i) throw new Error('só a capa'); return carregarImagem(b); };
// A capa do EPUB: a marcada no arquivo ou a primeira figura grande do começo.
async function capaEpub(e) { for (const b of [await e.capa(), await e.primeiraFigura()]) if (b) try { return await acharCapa(1, doBlob(b)); } catch {} return { capa: null, fraca: true }; }
// Vários arquivos de imagem soltos viram um quadrinho só.
export function agrupar(arquivos) {
  const imgs = arquivos.filter(f => f.type.startsWith('image/') || tipoImagem(f.name));
  const grupos = arquivos.filter(f => !imgs.includes(f)).map(f => [f]);
  if (imgs.length) { const m = new Map(imgs.map(f => [f.name, f])); grupos.push(m.size === imgs.length ? ordenar([...m.keys()]).map(n => m.get(n)) : imgs); }
  return grupos;
}

export async function importar(grupo) {
  const f = grupo[0], livro = {
    id: novoId(), titulo: semExt(f.name), autor: '', capa: null, criado: Date.now(), lidoEm: 0,
    progresso: 0, pos: null, marcas: [], capaV: VERSAO_CAPA, favorito: false, tamanho: grupo.reduce((s, a) => s + a.size, 0),
  };
  const hq = async (paginas, extra, tipo = 'hq', total = paginas.length, pagina = i => carregarImagem(paginas[i])) => {
    livro.total = total;
    if (!paginas.length) throw new Error('Não encontrei páginas dentro deste arquivo.');
    livro.tipo = tipo; try { vestir(livro, await acharCapa(total, pagina)); } catch { livro.capa = null; livro.capaFraca = true; } return { livro, arquivo: extra };
  };
  if (grupo.length > 1 || f.type.startsWith('image/')) return hq(grupo, { paginas: grupo.map(g => new Blob([g], { type: g.type || tipoImagem(g.name) })) });

  const b = new Uint8Array(await f.slice(0, 80).arrayBuffer());
  if (!b.length) throw new Error('Este arquivo está vazio.');
  const sig = String.fromCharCode(...b), arq = new Blob([f]);
  const comInfo = xml => { const i = doComicInfo(xml); if (i.serie) { livro.serie = i.serie; livro.titulo = [i.serie, i.numero && '#' + i.numero, i.nome && '- ' + i.nome].filter(Boolean).join(' '); } livro.autor = i.escritor || ''; if (i.manga) livro.manga = true; livro.info = { ...doNome(semExt(f.name)), ...i }; livro.infoV = 1; };
  const de = (doc, formato) => { livro.formato = formato; livro.titulo = nomeRuim(doc.titulo) ? livro.titulo : doc.titulo; livro.autor = doc.autor || ''; };

  if (sig.startsWith('PK')) {
    const zip = await abrirZip(f);
    if (zip.nomes.some(n => /container\.xml$|\.opf$/i.test(n))) {
      const e = await abrirEpub(f); de(e, 'epub'); livro.tipo = 'livro'; vestir(livro, await capaEpub(e));
      const imgs = await e.soImagens(); if (imgs) { livro.tipo = 'hq'; livro.imagens = imgs; livro.total = imgs.length; }
      e.fechar();
      return { livro, arquivo: { arq } };
    }
    const ns = paginasDe(zip.nomes);
    if (!ns.length && zip.nomes.some(n => /^word\//.test(n))) throw new Error('Arquivos do Word ainda não abrem aqui. Salve como PDF e tente de novo.');
    livro.formato = 'cbz';
    const info = zip.nomes.find(n => /(^|\/)ComicInfo\.xml$/i.test(n));
    if (info) try {
      comInfo(await zip.texto(info));
    } catch {}
    const pag = async i => carregarImagem(new Blob([await zip.ler(ns[i])], { type: tipoImagem(ns[i]) }));
    return hq(ns.length ? [new Blob([await zip.ler(ns[0])], { type: tipoImagem(ns[0]) })] : [], { arq }, ns.length ? await decidir(ns.length, pag, 'hq') : 'hq', ns.length, pag);
  }
  if (sig.slice(0, 80).includes('%PDF')) {
    const p = await abrirPdf(f); de(p, 'pdf'); livro.tipo = 'livro';
    vestir(livro, await acharCapa(p.total, i => p.pagina(i, 1200))); livro.isbn = await p.isbn(); const letras = await p.temTexto();
    livro.temTexto = letras > 40; livro.total = p.total;
    livro.tipo = letras > 900 ? 'livro' : await decidir(p.total, i => p.pagina(i, 1000), 'livro'); p.fechar();
    return { livro, arquivo: { arq } };
  }
  if (sig.startsWith('Rar!') || sig.startsWith('7z\xBC\xAF')) {
    const { Archive } = await import('../vendor/arquivo/libarchive.js');
    const wUrl = new URL('../vendor/arquivo/worker-bundle.js', import.meta.url).href;
    // Numa página isolada (como a prévia) o navegador só aceita um worker clássico, vindo de um blob.
    const viaBlob = self.origin === 'null' && URL.createObjectURL(new Blob([(await (await fetch(wUrl)).text()).replaceAll('import.meta.url', JSON.stringify(wUrl))], { type: 'text/javascript' }));
    let falhou; const falha = new Promise((_, nao) => { falhou = () => nao(new Error('Não consegui abrir este arquivo aqui. Tente a versão CBZ dele.')); });
    Archive.init({ getWorker: () => { const w = new Worker(viaBlob || wUrl, viaBlob ? {} : { type: 'module' }); w.onerror = falhou; return w; } });
    const relogio = setTimeout(falhou, 45000);
    const a = await Promise.race([Archive.open(f), falha]); clearTimeout(relogio);
    try {
      if (await a.hasEncryptedData()) throw new Error('Este arquivo está protegido por senha.');
      const mapa = new Map((await a.getFilesArray()).map(i => [i.path + i.file.name, i.file]));
      const pags = [];
      for (const n of paginasDe([...mapa.keys()])) pags.push(new Blob([await mapa.get(n).extract()], { type: tipoImagem(n) }));
      livro.formato = 'cbr'; const ci = [...mapa.keys()].find(n => /(^|\/)ComicInfo\.xml$/i.test(n)); if (ci) try { comInfo(decodificar(new Uint8Array(await (await mapa.get(ci).extract()).arrayBuffer()))); } catch {}
      return await hq(pags, { paginas: pags }, await decidir(pags.length, i => carregarImagem(pags[i]), 'hq'));
    } finally { a.close(); }
  }
  if (/BOOKMOBI|TPZ/.test(sig) || /\.(mobi|azw3?|kfx)$/i.test(f.name)) throw new Error('Formato do Kindle (MOBI/AZW) ainda não abre aqui. Procure a versão EPUB ou PDF.');
  const bruto = new Uint8Array(await f.arrayBuffer());
  if (!/\.(txt|md|text|markdown)$/i.test(f.name) && (f.type && !f.type.startsWith('text/') || bruto.subarray(0, 4000).includes(0))) throw new Error('este tipo não abre aqui. Livros: EPUB, PDF, TXT ou MD. HQs: CBZ, CBR, CB7, PDF ou imagens.');
  de(abrirTexto(decodificar(bruto), livro.titulo), 'txt'); livro.tipo = 'livro';
  return { livro, arquivo: { arq } };
}

// Refaz as páginas de uma HQ em até 1600 px de largura: cabem mais obras no servidor e baixa mais rápido. Só fica se valer a pena.
export async function aliviar(livro, arquivo, andou = () => {}) {
  const antes = arquivo.paginas ? arquivo.paginas.reduce((s, p) => s + p.size, 0) : arquivo.arq.size, f = await abrir({ ...livro, temTexto: false }, arquivo); if (!f.paginas) return arquivo; const sai = [], c = document.createElement('canvas'), x = c.getContext('2d');
  try { for (let i = 0; i < f.paginas.total; i++) {
    const p = await f.paginas.pagina(i, 1600), w = Math.min(p.w > p.h * 1.15 ? 2800 : 1600, p.w); c.width = w; c.height = Math.round(p.h * w / p.w); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(p.el, 0, 0, c.width, c.height); p.fechar?.();
    const b = q => new Promise(r => c.toBlob(r, q, q === 'image/webp' ? .8 : .82)); let y = await b('image/webp'); if (y?.type !== 'image/webp') y = await b('image/jpeg'); if (!y) return arquivo; sai.push(y); andou((i + 1) / f.paginas.total);
  } } finally { f.paginas.fechar?.(); c.width = 0; }
  return sai.length && sai.reduce((s, p) => s + p.size, 0) < antes * .85 ? { paginas: sai } : arquivo;
}
// Refaz a capa a partir do arquivo guardado.
export async function capaDoArquivo(livro, arquivo) {
  if (livro.formato === 'epub') { const e = await abrirEpub(arquivo.arq); try { const c = await capaEpub(e); if (c.capa || !livro.imagens) return c; } finally { e.fechar(); } }
  const f = await abrir(livro, arquivo); if (!f.paginas) return { capa: null, fraca: true };
  try { return await acharCapa(f.paginas.total, i => f.paginas.pagina(i, 1200)); } finally { f.paginas.fechar?.(); }
}
export { vestir };
// Devolve { paginas } para ler página a página, ou { doc } para texto que se ajusta.
export async function abrir(livro, arquivo) {
  if (arquivo.paginas) return { paginas: { total: arquivo.paginas.length, pagina: i => carregarImagem(arquivo.paginas[i]), sumario: async () => [], fechar() {} } };
  if (livro.formato === 'cbz') {
    const zip = await abrirZip(arquivo.arq), ns = paginasDe(zip.nomes);
    return { paginas: { total: ns.length, pagina: async i => carregarImagem(new Blob([await zip.ler(ns[i])], { type: tipoImagem(ns[i]) })), sumario: async () => [], fechar() {} } };
  }
  if (livro.formato === 'pdf') { const p = await abrirPdf(arquivo.arq); return { paginas: p, doc: livro.temTexto && livro.tipo !== 'hq' ? p.texto() : null }; }
  if (livro.imagens) {
    const zip = await abrirZip(arquivo.arq), ns = livro.imagens;
    return { paginas: { total: ns.length, pagina: async i => carregarImagem(new Blob([await zip.ler(ns[i])], { type: tipoImagem(ns[i]) })), sumario: async () => [], fechar() {} } };
  }
  if (livro.formato === 'epub') return { doc: await abrirEpub(arquivo.arq) };
  return { doc: abrirTexto(decodificar(new Uint8Array(await arquivo.arq.arrayBuffer())), livro.titulo) };
}
