// Leitor de ZIP preguiçoso: lê só o índice e descompacta cada arquivo quando
// é preciso. Assim um quadrinho de 500 MB abre sem encher a memória do celular.
import { inflateSync } from '../vendor/fflate.js';

const bytes = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());
const utf8 = new TextDecoder();

export async function abrirZip(blob) {
  const inicioFim = Math.max(0, blob.size - 65557);
  const fim = await bytes(blob, inicioFim, blob.size);
  let p = fim.length - 22;
  while (p >= 0 && !(fim[p] === 0x50 && fim[p + 1] === 0x4b && fim[p + 2] === 5 && fim[p + 3] === 6)) p--;
  if (p < 0) throw new Error('O arquivo está incompleto ou corrompido.');
  const v = new DataView(fim.buffer, fim.byteOffset + p);
  const tamanho = v.getUint32(12, true), inicio = v.getUint32(16, true);
  if (inicio === 0xffffffff) throw new Error('Este arquivo é grande demais (mais de 4 GB).');
  const idx = await bytes(blob, inicio, inicio + tamanho);
  const d = new DataView(idx.buffer);
  const itens = new Map();
  for (let i = 0; i + 46 <= idx.length && d.getUint32(i, true) === 0x02014b50;) {
    const nLen = d.getUint16(i + 28, true), xLen = d.getUint16(i + 30, true), cLen = d.getUint16(i + 32, true);
    const nome = utf8.decode(idx.subarray(i + 46, i + 46 + nLen)).replace(/\\/g, '/');
    if (!nome.endsWith('/')) itens.set(nome, {
      cripto: d.getUint16(i + 8, true) & 1, metodo: d.getUint16(i + 10, true),
      comp: d.getUint32(i + 20, true), tam: d.getUint32(i + 24, true), pos: d.getUint32(i + 42, true),
    });
    i += 46 + nLen + xLen + cLen;
  }
  const minusculas = new Map([...itens.keys()].map(n => [n.toLowerCase(), n]));

  async function ler(nome, solto) {
    const e = itens.get(nome) || itens.get(minusculas.get(nome.toLowerCase()));
    if (!e) return null;
    if (e.cripto) throw new Error('Este arquivo está protegido por senha.');
    const h = new DataView(await blob.slice(e.pos, e.pos + 30).arrayBuffer());
    const ini = e.pos + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    if (solto && e.metodo === 0) return blob.slice(ini, ini + e.comp); // sem copiar para a memória
    const dados = await bytes(blob, ini, ini + e.comp);
    if (e.metodo === 0) return dados;
    if (e.metodo === 8) return inflateSync(dados, { out: new Uint8Array(e.tam) });
    throw new Error('Compactação não reconhecida neste arquivo.');
  }
  return {
    nomes: [...itens.keys()],
    tamanho: nome => (itens.get(nome) || itens.get(minusculas.get(nome.toLowerCase())))?.tam || 0,
    ler,
    texto: async nome => { const b = await ler(nome); return b && decodificar(b); },
  };
}

// UTF-8 quando der; senão, o acento "antigo" do Windows (comum em TXT em português).
export function decodificar(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch { return new TextDecoder('windows-1252').decode(b); }
}

const tipos = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml' };
export const tipoImagem = nome => tipos[nome.split('.').pop().toLowerCase()];
export const ordenar = nomes => nomes.sort(new Intl.Collator('pt', { numeric: true, sensitivity: 'base' }).compare);
export const paginasDe = nomes => ordenar(nomes.filter(n =>
  tipoImagem(n) && !/(^|\/)(__MACOSX|\.)/.test(n)));
