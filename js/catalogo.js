// Livros e quadrinhos livres que vêm com o app. Cada um só é baixado quando a pessoa quer ler.
import { importar } from './formatos.js';
import { chamarArquivo } from './conta.js';
import { desembrulhar } from './pacote.js';
// "guardado" = saiu da vitrine, mas quem já tem continua lendo. Só aparece para quem baixou, curtiu ou deu nota.
export let catalogo = [], todas = [];
// As obras que o dono publica chegam do servidor e entram junto com as nossas.
export function porMais(itens) { const fora = c => !c.enviada; todas = [...todas.filter(fora), ...itens]; catalogo = [...catalogo.filter(fora), ...itens]; }
export const capaUrl = c => c.enviada ? c.capa : 'catalogo/' + c.capa;
export const obra = id => todas.find(c => c.id === id);
export async function carregarCatalogo() { try { const r = await fetch('catalogo/catalogo.json'); if (r.ok) { todas = await r.json(); catalogo = todas.filter(c => !c.guardado); } } catch (e) { console.warn('Catálogo não carregou', e); } }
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
  const item = obra(l.catalogo); if (!item?.texto || (l.textoV || 1) >= item.texto) return;
  try {
    const r = await importar([await pegar(item.arquivo, 'text/markdown', () => {})]), k = r.livro.tamanho / l.tamanho || 1;
    for (const p of [l.posTexto, ...(l.marcas || []).map(m => m.pos)]) if (p?.car) p.car = Math.round(p.car * k);
    l.tamanho = r.livro.tamanho; l.textoV = item.texto; await guardar(l, r.arquivo);
  } catch (e) { console.warn('Texto novo fica para depois', e); }
}
async function baixarMais(item, andou) {
  const partes = [];
  for (let i = 1; i <= item.partes; i++) {
    const r = await chamarArquivo('GET', `authenticated/devora-mais/${item.id}/${i}`); if (!r.ok) throw new Error((item.plus ? 'Essa obra é do Devora+ e a sua conta não tem acesso agora.' : 'Entre na sua conta para baixar essa obra.'));
    try { for (const c = r.body.getReader();;) { const { done, value } = await c.read(); if (done) break; partes.push(value); andou(value.length); } } catch { throw new Error('A internet caiu no meio do caminho. Tente de novo.'); }
  }
  const b = new Blob(partes), ps = await desembrulhar(b), r = await importar(ps?.map((p, i) => new File([p], String(i + 1).padStart(4, '0') + '.' + (p.type.split('/')[1] || 'jpg'), { type: p.type })) || [new File([b], 'livro.' + item.formato)]); let capa = null; try { const c = await fetch(item.capa); if (c.ok && !/svg/.test(item.capa)) capa = await c.blob(); } catch {}
  Object.assign(r.livro, { titulo: item.titulo, autor: item.autor, tipo: item.tipo, catalogo: item.id, textoV: 1 }); if (capa) r.livro.capa = capa; if (item.serie) r.livro.serie = item.serie; return r;
}
export async function baixar(item, andamento = () => {}) {
  let veio = 0; const andou = n => { veio += n; andamento(Math.min(1, veio / (item.bytes || veio))); };
  if (item.enviada) return baixarMais(item, andou);
  const hq = item.tipo === 'hq';
  const [capa, ...arqs] = await Promise.all([pegar(item.capa, 'image/jpeg', andou), ...(hq ? item.paginas.map(p => pegar(p, 'image/jpeg', andou)) : [pegar(item.arquivo, 'text/markdown', andou)])]);
  const r = await importar(arqs);
  Object.assign(r.livro, { titulo: item.titulo, autor: item.autor, tipo: item.tipo, catalogo: item.id, capa, textoV: item.texto || 1 });
  if (item.serie) r.livro.serie = item.serie;
  return r;
}
