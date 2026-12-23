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
export async function baixar(item, andamento = () => {}) {
  let veio = 0; const andou = n => { veio += n; andamento(Math.min(1, veio / (item.bytes || veio))); };
  const hq = item.tipo === 'hq';
  const [capa, ...arqs] = await Promise.all([pegar(item.capa, 'image/jpeg', andou), ...(hq ? item.paginas.map(p => pegar(p, 'image/jpeg', andou)) : [pegar(item.arquivo, 'text/markdown', andou)])]);
  const r = await importar(arqs);
  Object.assign(r.livro, { titulo: item.titulo, autor: item.autor, tipo: item.tipo, catalogo: item.id, capa });
  if (item.serie) r.livro.serie = item.serie;
  return r;
}
