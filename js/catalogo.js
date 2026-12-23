// Livros e quadrinhos livres que vêm com o app. Cada um só é baixado quando a pessoa quer ler.
import { importar } from './formatos.js';
export let catalogo = [];
export async function carregarCatalogo() { try { const r = await fetch('catalogo/catalogo.json'); if (r.ok) catalogo = await r.json(); } catch (e) { console.warn('Catálogo não carregou', e); } }
async function pegar(nome, tipo, andou) {
  let r; try { r = await fetch('catalogo/' + nome); } catch {}
  if (!r?.ok) throw new Error('Não consegui baixar agora. Confira a internet e tente de novo.');
  const partes = [];
  try { for (const l = r.body.getReader();;) { const { done, value } = await l.read(); if (done) break; partes.push(value); andou(value.length); } }
  catch { throw new Error('A internet caiu no meio do caminho. Tente de novo.'); }
  return new File(partes, nome.split('/').pop(), { type: tipo });
}
// Texto revisto (ortografia de hoje): troca o arquivo guardado e acerta o lugar da leitura. Sem internet, fica o que já estava.
export async function renovar(l, guardar) {
  const item = catalogo.find(c => c.id === l.catalogo); if (!item?.texto || (l.textoV || 1) >= item.texto) return;
  try {
    const r = await importar([await pegar(item.arquivo, 'text/markdown', () => {})]), k = r.livro.tamanho / l.tamanho || 1;
    for (const p of [l.posTexto, ...(l.marcas || []).map(m => m.pos)]) if (p?.car) p.car = Math.round(p.car * k);
    l.tamanho = r.livro.tamanho; l.textoV = item.texto; await guardar(l, r.arquivo);
  } catch (e) { console.warn('Texto novo fica para depois', e); }
}
export async function baixar(item, andamento = () => {}) {
  let veio = 0; const andou = n => { veio += n; andamento(Math.min(1, veio / (item.bytes || veio))); };
  const hq = item.tipo === 'hq';
  const [capa, ...arqs] = await Promise.all([pegar(item.capa, 'image/jpeg', andou), ...(hq ? item.paginas.map(p => pegar(p, 'image/jpeg', andou)) : [pegar(item.arquivo, 'text/markdown', andou)])]);
  const r = await importar(arqs);
  Object.assign(r.livro, { titulo: item.titulo, autor: item.autor, tipo: item.tipo, catalogo: item.id, capa, textoV: item.texto || 1 });
  if (item.serie) r.livro.serie = item.serie;
  return r;
}
