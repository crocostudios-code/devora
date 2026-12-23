// Estrelas e top 10. Ficam no aparelho e, com conta, no servidor: a média de todos volta sem dizer quem votou.
import { api, contaAtual } from './conta.js';
import { diario, guardar } from './leitura.js';
import { social } from './social.js';
const liso = t => (t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[([](?:[^)\]]*)[)\]]/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/\b0+(?=\d)/g, '').replace(/^-+|-+$/g, '').slice(0, 120);
// A mesma obra tem a mesma chave para todo mundo: o id do catálogo ou o título sem acento, ano e zeros.
export const chave = x => { const c = x.catalogo || (x.bytes && x.capa && !x.formato ? x.id : ''); if (c) return 'c:' + c; const i = x.info || {}, t = liso(i.serie && i.numero ? i.serie + ' ' + i.numero : x.titulo); return t ? 't:' + t : ''; };
export const notas = () => (diario.notas ||= {});
export const minhaNota = x => notas()[chave(x)]?.n || 0;
export async function darNota(x, n) { const k = chave(x); if (!k) return; notas()[k] = { n, t: x.titulo.slice(0, 200), em: Date.now(), vai: true }; guardar(); await enviar(); }
export async function media(x) { const k = chave(x); if (!social.ligada() || !k) return null; const [r] = await api('rpc/devora_media', { metodo: 'POST', corpo: { qual: k } }); return r?.votos ? { media: +r.media, votos: +r.votos } : null; }
const mescla = { prefer: 'resolution=merge-duplicates' };
let fila = Promise.resolve(); const enviar = () => (fila = fila.catch(() => {}).then(mandar));
async function mandar() {
  if (!social.ligada()) return; const eu = contaAtual().id; if (diario.dono !== eu) return;
  const vao = Object.entries(notas()).filter(([, o]) => o.vai), poe = vao.filter(([, o]) => o.n), tira = vao.filter(([, o]) => !o.n);
  if (poe.length) { const em = poe.map(([, o]) => o.em); await api('devora_notas', { metodo: 'POST', mais: mescla, corpo: poe.map(([obra, o]) => ({ pessoa: eu, obra, titulo: o.t, nota: o.n })) }); poe.forEach(([, o], i) => { if (o.em === em[i]) delete o.vai; }); }
  for (const [obra, o] of tira) { await api(`devora_notas?pessoa=eq.${eu}&obra=eq.${obra}`, { metodo: 'DELETE' }); if (!o.n && notas()[obra] === o) delete notas()[obra]; }
  if (diario.topVai) { const em = diario.topVai; await api('devora_top', { metodo: 'POST', mais: mescla, corpo: { pessoa: eu, itens: diario.top || [], mudou: new Date().toISOString() } }); if (diario.topVai === em) delete diario.topVai; }
  guardar();
}
export async function trazer() {
  if (!social.ligada()) return; await enviar(); const eu = contaAtual().id, [ns, tops] = await Promise.all([api('devora_notas?select=obra,titulo,nota&limit=3000'), api('devora_top?select=pessoa,itens')]); if (contaAtual()?.id !== eu) return;
  const antes = notas(); diario.notas = Object.fromEntries([...ns.map(r => [r.obra, { ...antes[r.obra], n: r.nota, t: r.titulo }]), ...Object.entries(antes).filter(([, o]) => o.vai)]);
  if (!diario.topVai) diario.top = limpar(tops.find(t => t.pessoa === eu)?.itens); social.tops = new Map(tops.filter(t => t.pessoa !== eu).map(t => [t.pessoa, limpar(t.itens)])); guardar();
}
const limpar = v => (Array.isArray(v) ? v : []).filter(i => i && typeof i.k === 'string' && typeof i.t === 'string').slice(0, 10).map(i => ({ k: i.k.slice(0, 130), t: i.t.slice(0, 200) }));
export const top = () => (diario.top ||= []);
export function mudarTop(itens) { diario.top = limpar(itens); diario.topVai = Date.now(); guardar(); return enviar(); }
