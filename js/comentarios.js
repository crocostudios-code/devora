// O que a galera achou: comentários na ficha, com aviso de história contada, denúncia e bloqueio.
import { api } from './conta.js';
import { el, icone } from './dom.js';
import { chave } from './notas.js';
import { social } from './social.js';
const rpc = (n, corpo = {}) => api('rpc/devora_' + n, { metodo: 'POST', corpo }), POR = 20;
const quando = t => { const m = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 60000)), f = (n, a, b) => `há ${n} ${n === 1 ? a : b}`; return m < 1 ? 'agora' : m < 60 ? f(m, 'minuto', 'minutos') : m < 1440 ? f(Math.floor(m / 60), 'hora', 'horas') : m < 43200 ? f(Math.floor(m / 1440), 'dia', 'dias') : new Date(t).toLocaleDateString('pt-BR'); };
const MOTIVOS = [['ofensa', 'É ofensivo'], ['spoiler', 'Conta a história sem avisar'], ['propaganda', 'É propaganda'], ['outro', 'Outra coisa']];
const vazio = t => el('p', { class: 'nota' }, t);

export function blocoComentarios(x, { cara, avisar }) {
  const obra = chave(x); if (!obra || !social.ligada()) return null;
  const lista = el('ul', { class: 'comentarios' }), estado = el('div', {}), mais = el('button', { class: 'mais', hidden: true, onclick: () => busca(ultimo) }, 'Ver mais'); let ultimo = null;
  const mostraVazio = () => estado.replaceChildren(...(lista.children.length ? [] : [vazio('Ninguém comentou ainda. Comece você.')]));
  function linha(c) {
    const acoes = el('div', { class: 'co-acoes', hidden: true }), texto = el('p', { class: 'co-texto' }, c.texto), li = el('li', {}), sai = t => { li.remove(); mostraVazio(); avisar(t); };
    const abre = el('button', { class: 'redondo', 'aria-label': 'Opções do comentário de ' + c.nome, 'aria-expanded': 'false', onclick: () => { acoes.hidden = !acoes.hidden; abre.setAttribute('aria-expanded', String(!acoes.hidden)); if (!acoes.hidden) comeco(); } }, icone('pontos'));
    const faz = fn => async e => { e.currentTarget.disabled = true; try { await fn(); } catch (x) { avisar(x.message); comeco(); } };
    const certeza = (frase, sim, fn) => () => { acoes.replaceChildren(vazio(frase), el('button', { class: 'perigo', onclick: faz(fn) }, sim), el('button', { onclick: comeco }, 'Deixa')); };
    const comeco = () => acoes.replaceChildren(...(c.meu ? [el('button', { class: 'perigo', onclick: certeza('Apagar este comentário?', 'Apagar', async () => { await rpc('tirar_comentario', { qual: c.id }); sai('Comentário apagado.'); }) }, 'Apagar')]
      : [el('button', { onclick: () => acoes.replaceChildren(vazio('O que tem de errado?'), ...MOTIVOS.map(([k, t]) => el('button', { onclick: faz(async () => { await rpc('denunciar', { qual: c.id, por: k }); sai('Obrigado. Você não vê mais esse comentário.'); }) }, t)), el('button', { onclick: comeco }, 'Deixa')) }, 'Denunciar'),
        el('button', { onclick: certeza(`Bloquear ${c.nome}? Vocês não veem mais os comentários um do outro e deixam de ser amigos.`, 'Bloquear', async () => { await rpc('bloquear', { quem: c.pessoa }); lista.querySelectorAll('li').forEach(l => l.dataset.de === c.pessoa && l.remove()); sai(`Pronto, você bloqueou ${c.nome}. Dá para desfazer em Sua conta.`); }) }, 'Bloquear pessoa')]));
    li.dataset.de = c.pessoa; if (c.spoiler && !c.meu) texto.hidden = true;
    li.append(cara(c.nome, c.cor), el('div', { class: 'co-corpo' }, el('p', { class: 'co-quem' }, el('strong', {}, c.meu ? 'Você' : c.nome), el('small', {}, quando(c.criado))), texto.hidden ? el('button', { class: 'co-ver', onclick: e => { texto.hidden = false; e.currentTarget.remove(); } }, 'Conta parte da história. Toque para ler') : '', texto, acoes), abre); return li;
  }
  const poe = c => ({ ...c, nome: c.nome || 'Sem nome' });
  async function busca(antes = null) {
    mais.disabled = true; try { const cs = await rpc('ver_comentarios', { qual: obra, antes }); if (!antes) lista.replaceChildren(); lista.append(...cs.slice(0, POR).map(c => linha(poe(c)))); ultimo = cs[POR - 1]?.criado; mais.hidden = cs.length <= POR; mostraVazio(); }
    catch { if (!lista.children.length) estado.replaceChildren(vazio('Não consegui trazer os comentários agora.'), el('button', { onclick: () => busca() }, 'Tentar de novo')); } mais.disabled = false;
  }
  const campo = el('textarea', { class: 'campo', rows: 3, maxlength: 500, placeholder: 'O que você achou?', 'aria-label': 'Seu comentário' }), conta = el('small', {}), spoiler = el('button', { type: 'button', class: 'co-spoiler', 'aria-pressed': 'false', onclick: () => spoiler.setAttribute('aria-pressed', String(spoiler.getAttribute('aria-pressed') !== 'true')) }, 'Conta a história'), erro = el('p', { class: 'erro', role: 'alert' }), manda = el('button', { class: 'forte' }, 'Comentar'), pe = el('div', { class: 'co-pe', hidden: true }, spoiler, conta, manda);
  campo.onfocus = () => { pe.hidden = false; }; campo.oninput = () => { const n = 500 - campo.value.length; conta.textContent = n < 100 ? `Faltam ${n}` : ''; erro.textContent = ''; };
  const form = el('form', { onsubmit: async e => { e.preventDefault(); if (!campo.value.trim()) { erro.textContent = 'Escreva alguma coisa primeiro.'; return campo.focus(); } manda.disabled = true; erro.textContent = '';
    try { await rpc('comentar', { qual: obra, nome_obra: x.titulo.slice(0, 200), escrito: campo.value.trim(), conta_historia: spoiler.getAttribute('aria-pressed') === 'true' }); campo.value = ''; conta.textContent = ''; spoiler.setAttribute('aria-pressed', 'false'); pe.hidden = true; campo.blur(); await busca(); } catch (x) { erro.textContent = x.message; } manda.disabled = false; } }, campo, pe, erro);
  busca(); return el('section', { class: 'bloco-co' }, el('h3', {}, 'O que a galera achou'), form, estado, lista, mais);
}

// Em Sua conta: quem a pessoa bloqueou, para poder voltar atrás.
export async function verBloqueados({ abrirPainel, cara, avisar }) {
  const lista = el('ul', { class: 'comentarios' }), nota = vazio('Procurando…'); abrirPainel('Pessoas bloqueadas', nota, lista);
  try { const ps = await rpc('meus_bloqueios'), diz = () => { nota.textContent = lista.children.length ? 'Vocês não veem os comentários um do outro, e pedidos de amizade não chegam.' : 'Você não bloqueou ninguém.'; };
    lista.replaceChildren(...ps.map(p => { const li = el('li', { class: 'co-linha' }, cara(p.nome, p.cor), el('strong', {}, p.nome || 'Sem nome'), el('button', { 'aria-label': 'Desbloquear ' + p.nome, onclick: async e => { e.currentTarget.disabled = true; try { await rpc('desbloquear', { quem: p.id }); li.remove(); diz(); } catch (x) { avisar(x.message); } } }, 'Desbloquear')); return li; })); diz();
  } catch (e) { nota.textContent = e.message; }
}
// Só o dono: o que foi denunciado, para apagar ou manter.
export async function verDenuncias({ abrirPainel, avisar }) {
  const lista = el('ul', { class: 'comentarios' }), nota = vazio('Procurando…'); abrirPainel('Comentários denunciados', nota, lista);
  try { const cs = await rpc('denunciados'), diz = () => { nota.textContent = lista.children.length ? 'Com três denúncias o comentário some sozinho até você decidir.' : 'Nada para olhar.'; };
    lista.replaceChildren(...cs.map(c => { const li = el('li', {}), faz = (fn, t) => async e => { e.currentTarget.disabled = true; try { await rpc(fn, { qual: c.id }); li.remove(); diz(); avisar(t); } catch (x) { avisar(x.message); } };
      li.append(el('div', { class: 'co-corpo' }, el('p', { class: 'co-quem' }, el('strong', {}, c.nome || 'Sem nome'), el('small', {}, c.titulo)), el('p', { class: 'co-texto' }, c.texto), vazio(`${c.quantas === 1 ? '1 denúncia' : c.quantas + ' denúncias'}: ${c.motivos.map(m => (MOTIVOS.find(x => x[0] === m)?.[1] || m).toLowerCase()).join(', ')}.`), el('div', { class: 'co-acoes' }, el('button', { class: 'perigo', onclick: faz('tirar_comentario', 'Comentário apagado.') }, 'Apagar'), el('button', { onclick: faz('manter_comentario', 'O comentário fica.') }, 'Manter')))); return li; })); diz();
  } catch (e) { nota.textContent = e.message; }
}
