// Amigos, momentos e mais lidos: a parte do app que conversa com o servidor.
import { api, contaAberta, contaAtual } from './conta.js';
import { diario, guardar } from './leitura.js';
import { fotoBoa, levarFoto } from './foto.js';
const DIA = 864e5, vazio = () => ({ amigos: [], pedidos: [], momentos: [], lendo: [] });
export const social = { ...vazio(), top: [], ligada: () => contaAberta() && !!contaAtual() };
const rpc = (nome, corpo = {}) => api('rpc/devora_' + nome, { metodo: 'POST', corpo });
export const vivo = m => Date.now() - m.criado < DIA;
// Os momentos da própria pessoa ficam também no aparelho, por um dia.
export const meusMomentos = () => (diario.momentos ||= []).filter(vivo);

export async function carregarTop() { if (contaAberta()) social.top = (await rpc('top_hoje')).map(x => x.obra); }
// Primeira entrada cria o perfil; em outro aparelho, traz o nome, a cor e o código que a pessoa já tinha.
export async function iniciar(meuCodigo) {
  if (!social.ligada()) return; const id = contaAtual().id; if (diario.dono && diario.dono !== id) { if (diario.nomeado !== contaAtual().email) diario.nome = diario.nomeado = ''; Object.assign(diario, { codigo: '', amigos: [], foto: '', estantes: [], curtidos: [], depois: [], gosta: null, jaLeu: {}, naoQuero: [], viu: {}, cansa: {}, notas: {}, top: [], topVai: 0 }); delete diario.nuvem; } // outra pessoa entrou neste aparelho
  const [p] = await api('devora_perfis?select=nome,cor,codigo,mostra_leitura,na_busca&id=eq.' + id);
  if (p) { diario.codigo = p.codigo; if (p.nome && !(diario.nomeado === contaAtual().email && diario.dono !== id && diario.nome)) { diario.nome = p.nome; diario.cor = p.cor; } diario.mostraLeitura = p.mostra_leitura; diario.naBusca = p.na_busca; }
  else { if (!diario.nome) { const [c] = await api('profiles?select=display_name,username&id=eq.' + id).catch(() => []); diario.nome = (c?.display_name || c?.username || '').slice(0, 24); } // o nome do Crocord já vem pronto
    await api('devora_perfis', { metodo: 'POST', corpo: { id, nome: diario.nome, cor: diario.cor, codigo: meuCodigo().replace('-', ''), mostra_leitura: !!diario.mostraLeitura } }); }
  if (diario.dono !== id) { diario.dono = id; diario.momentos = []; } guardar();
  for (const a of diario.amigos || []) if (!a.pedido) { try { await rpc('pedir_amizade', { cod: a.codigo }); a.pedido = true; } catch {} } guardar();
  await atualizar(); const f = await levarFoto(diario.foto).catch(() => diario.foto); if (f !== diario.foto) { diario.foto = f; guardar(); }
}
export async function atualizar() {
  if (!social.ligada()) { diario.foto = ''; guardar(); return void Object.assign(social, vazio()); }
  const eu = contaAtual().id, desde = encodeURIComponent(new Date(Date.now() - DIA).toISOString());
  const [fs, am, ps, ms, ls] = await Promise.all([rpc('fotos').catch(() => null), api('devora_amizades?select=de,para,aceita'), api('devora_perfis?select=id,nome,cor,codigo&id=neq.' + eu), api(`devora_momentos?select=id,pessoa,obra,titulo,autor,trecho,legenda,estilo,criado,tem_cena&criado=gt.${desde}&order=criado`), api('devora_lendo?select=*&pessoa=neq.' + eu)]);
  if (!social.ligada()) return;
  const fotos = new Map((fs || []).map(f => [f.id, fotoBoa(f.foto)])); if (fs) diario.foto = fotos.get(eu) || '';
  const quem = new Map(ps.map(p => [p.id, { ...p, foto: fotos.get(p.id) || '', nome: p.nome || 'Sem nome' }]));
  social.amigos = am.filter(a => a.aceita).map(a => quem.get(a.de === eu ? a.para : a.de)).filter(Boolean);
  social.pedidos = am.filter(a => !a.aceita && a.para === eu).map(a => quem.get(a.de)).filter(Boolean);
  const todos = ms.map(m => ({ ...m, criado: Date.parse(m.criado) }));
  social.momentos = todos.filter(m => m.pessoa !== eu); social.lendo = ls;
  diario.momentos = todos.filter(m => m.pessoa === eu); guardar();
}
export const pedirAmizade = cod => rpc('pedir_amizade', { cod });
export const pedirPara = id => rpc('pedir_para', { quem: id });
// Pessoas: a busca traz nome, top e o laço; as fotos vêm depois e ficam guardadas até fechar o app.
const caras = new Map();
export async function comFotos(ps) {
  const faltam = ps.map(p => p.id).filter(i => !caras.has(i)); if (faltam.length) { const fs = await rpc('fotos_de', { ids: faltam }).catch(() => null); if (fs) { faltam.forEach(i => caras.set(i, '')); fs.forEach(f => caras.set(f.id, fotoBoa(f.foto))); } }
  return ps.map(p => ({ ...p, nome: p.nome || 'Sem nome', foto: caras.get(p.id) || '', top: limpo(p.itens) }));
}
const limpo = t => (Array.isArray(t) ? t : []).filter(i => typeof i?.k === 'string' && typeof i?.t === 'string' && i.t).slice(0, 10).map(i => ({ k: i.k, t: i.t.slice(0, 200) }));
export const acharPessoas = async busca => comFotos(await rpc('achar_pessoas', { busca }));
export const doLink = async cod => (await comFotos(await rpc('do_link', { cod })))[0] || null;
export const aceitar = async id => { await rpc('aceitar_amizade', { quem: id }); await atualizar(); };
export const desfazer = async id => { const eu = contaAtual().id; await api(`devora_amizades?or=(and(de.eq.${eu},para.eq.${id}),and(de.eq.${id},para.eq.${eu}))`, { metodo: 'DELETE' }); await atualizar(); };
let espera; export function salvarPerfil() { if (!social.ligada()) return; clearTimeout(espera); espera = setTimeout(() => social.ligada() && api('devora_perfis?id=eq.' + contaAtual().id, { metodo: 'PATCH', corpo: { nome: diario.nome, cor: diario.cor, mostra_leitura: !!diario.mostraLeitura, na_busca: diario.naBusca !== false } }).catch(() => {}), 800); }
export async function postar(m) {
  if (social.ligada()) { await api('devora_momentos', { metodo: 'POST', corpo: m }); return atualizar(); }
  // Sem conta fica tudo no aparelho, que tem pouco espaço: guarda as seis cenas mais novas.
  diario.momentos = [...meusMomentos().filter((x, i, t) => !x.cena || t.slice(i).filter(y => y.cena).length < 6), { ...m, id: String(Date.now()), criado: Date.now() }]; guardar();
}
// A imagem de um momento só é buscada quando alguém abre.
const cenas = new Map();
export async function cenaDe(m) {
  if (m.cena || !m.tem_cena) return m.cena || null; if (!cenas.has(m.id)) { const [l] = await api('devora_momentos?select=cena&id=eq.' + m.id).catch(() => []); if (!/^data:image\/jpeg;base64,/.test(l?.cena || '')) return null; cenas.set(m.id, l.cena); if (cenas.size > 30) cenas.delete(cenas.keys().next().value); }
  return cenas.get(m.id);
}
export async function tirarMomento(id) { if (social.ligada()) await api('devora_momentos?id=eq.' + id, { metodo: 'DELETE' }); diario.momentos = (diario.momentos || []).filter(m => m.id !== id); guardar(); }
// Ao fechar uma história: conta para os mais lidos (só obras do catálogo) e, se a pessoa deixou, mostra aos amigos.
export async function contarLeitura(l) {
  if (!social.ligada()) return;
  if (l.catalogo) await rpc('registrar_leitura', { qual: l.catalogo }).catch(() => {});
  if (diario.mostraLeitura) await api('devora_lendo', { metodo: 'POST', mais: { prefer: 'resolution=merge-duplicates' }, corpo: { pessoa: contaAtual().id, obra: l.catalogo || null, titulo: l.titulo.slice(0, 200), autor: (l.autor || '').slice(0, 120), progresso: Math.min(1, l.progresso), quando: new Date().toISOString() } }).catch(() => {});
}
export const pararDeMostrar = () => social.ligada() && api('devora_lendo?pessoa=eq.' + contaAtual().id, { metodo: 'DELETE' }).catch(() => {});
export const apagarConta = () => rpc('apagar_conta');
