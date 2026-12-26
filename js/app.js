import * as db from './db.js';
import { luzAutomatica } from './luz.js';
import { prefs, mudarPref } from './db.js';
import { som } from './sons.js';
import { viradas } from './virada.js';
import { contaAberta, contaAtual, sair as sairDaConta, entrar, novaSenha } from './conta.js';
import { el, icone } from './dom.js';
import { entrada, ligarApp, passou, soComConta } from './porta.js';
import { importar, agrupar, abrir, nomeRuim, capaDe, capaDoArquivo, vestir, VERSAO_CAPA } from './formatos.js';
import { LeitorTexto } from './leitor-texto.js';
import { LeitorPaginas } from './leitor-paginas.js';
import { Voz } from './voz.js';
import { catalogo, todas, obra, capaUrl, carregarCatalogo, baixar, renovar } from './catalogo.js';
import { fazerCartao, figura as abreImagem } from './cartao.js';
import { ambiente } from './ambiente.js';
import { abrirTutorial } from './tutorial.js';
import { social, iniciar as iniciarSocial, atualizar as atualizarSocial, carregarTop, pedirAmizade, aceitar, desfazer as desfazerAmizade, salvarPerfil, postar, tirarMomento, cenaDe, meusMomentos, contarLeitura, pararDeMostrar, apagarConta, pedirPara, acharPessoas, doLink } from './social.js';
import { cortador, quadroEm, leve } from './cena.js';
import { desenharMomento, emArquivo, estilos, verMomentos } from './momento.js';
import { diario, guardar, registrar, resumo, tempo } from './leitura.js';
import { gostoDe, escolher, parecidos, motivo, vistoNoDestaque } from './gosto.js';
import { acharCapa } from './capa.js';
import { procurar, escolherAchado, baixarCapa, limparTitulo } from './procura.js';
import { achar, eDeSaga } from './saga.js';
import { lerInfo } from './info.js';
import { chave as chaveObra, minhaNota, darNota, media, trazer as trazerNotas, top, mudarTop, notas } from './notas.js';
import { blocoComentarios, verBloqueados, verDenuncias } from './comentarios.js';
import { caraDaColecao } from './letreiro.js';
import { abrirPersonalizar } from './personalizar.js';
import { fraseDoCroc, primeiroNome } from './frases.js';
import { convitePara, conviteVolta } from './convites.js';
import { iniciarNuvem, sincronizar, retomar, espaco, trazerArquivo, apagarDaConta, podeTirarDaqui, tirarDaqui, apagarTudo, copias, soltarCopias, voltarCopias } from './nuvem.js';
import { trocarFoto } from './foto.js';
import { mais, lembrar as lembrarMais, atualizarMais, temMais, trancada, ehMais, PLUS } from './mais.js';
import { painelMais } from './painel-mais.js';

const $ = id => document.getElementById(id);
const rolo = $('rolo');
// Monta elementos sem HTML em texto: títulos de livros nunca viram código.
let tAviso;
function avisar(texto, acao, fn, tempo = 5000) {
  const [s, b] = $('aviso').children; s.textContent = texto; b.hidden = !acao; b.textContent = acao || '';
  b.onclick = () => { $('aviso').hidden = true; fn(); };
  ($('painel').open ? $('painel') : document.body).append($('aviso'));
  $('aviso').hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { $('aviso').hidden = true; }, tempo);
}

/* ---------- Estante ---------- */
let livros = [], filtro = 'tudo', aba = 'inicio', colecaoAberta = null, antesDaBusca = 'inicio', antesDaConfig = 'inicio';
const capas = new Map(), escondidos = new Set();
const cores = ['#1f5a50', '#24525c', '#7a4630', '#5a3b52', '#6b5226', '#35506e'];
const plano = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const natural = new Intl.Collator('pt', { numeric: true, sensitivity: 'base' }).compare;
// Capa com cara de capa preenche o quadro todo. Só a muito larga ou muito estreita aparece inteira, com ela mesma desfocada atrás.
function caber(e) {
  const i = e.currentTarget, r = i.naturalWidth / i.naturalHeight, c = i.closest('.capa'); if (!c || (r > .56 && r < .8) || c.querySelector('.borrao')) return;
  const b = i.cloneNode(); b.className = 'borrao'; i.classList.add('inteira'); i.before(b);
}
function enderecoCapa(l, grande) { // um endereço por capa e tamanho; quando ela troca, o antigo só sai depois que a tela já foi refeita
  const k = l.id + (grande ? '+' : ''), b = !grande && l.mini || l.capa; let c = capas.get(k); if (c?.de !== b) { if (c) setTimeout(URL.revokeObjectURL, 120000, c.url); capas.set(k, c = { de: b, url: URL.createObjectURL(b) }); } return c.url;
}
// Se a imagem não abrir, tenta de novo com a grande; se nem ela, mostra a capa escrita e manda refazer.
function capaFalhou(e, l) {
  const i = e.currentTarget; if (!i.dataset.vez) { i.dataset.vez = 1; for (const k of [l.id, l.id + '+']) capas.delete(k); if (l.capa) return void (i.src = enderecoCapa(l, true)); }
  l.capa = l.mini = null; if (!(l.capaPropria > 0)) l.capaV = 0; i.closest('.capa')?.querySelector('.borrao')?.remove(); if (i.isConnected) i.replaceWith(imagemCapa(l)); clearTimeout(refazer); refazer = setTimeout(melhorarCapas, 1500);
}
let refazer;
function imagemCapa(l, grande) {
  const nosso = l.catalogo && obra(l.catalogo); // os do catálogo usam sempre a capa mais nova do app; sem internet, a guardada
  if (nosso) { const i = imagemCatalogo(nosso); if (l.capa) i.onerror = () => { i.onerror = null; i.src = enderecoCapa(l); }; return i; }
  if (l.capa) return el('img', { onload: caber, onerror: e => capaFalhou(e, l), src: enderecoCapa(l, grande), alt: '', decoding: 'async' });
  const c = cores[[...l.titulo].reduce((s, x) => s + x.codePointAt(0), 0) % cores.length];
  return el('span', { class: 'sem', style: 'background:' + c }, l.titulo, el('img', { src: 'icones/devora-p.svg', alt: '' }));
}
const capa = (l, props) => el('button', { class: 'capa', 'aria-label': 'Abrir ' + l.titulo, ...props }, imagemCapa(l), l.longe && el('span', { class: 'tem' }, icone('baixar')) || '');
const andou = l => l.progresso >= 1 ? 'Lido' : l.lidoEm ? `${Math.max(1, Math.floor(l.progresso * 100))}% lido` : 'Novo';
const trilha = l => { const i = el('i'); i.style.width = l.progresso * 100 + '%'; return el('div', { class: 'trilha', 'aria-hidden': 'true' }, i); };
function faz(t) {
  const m = Math.round((Date.now() - t) / 60000), f = (n, um, varios) => `Aberto há ${n} ${n === 1 ? um : varios}`;
  return m < 1 ? 'Aberto agora' : m < 60 ? f(m, 'minuto', 'minutos') : m < 1440 ? f(Math.floor(m / 60), 'hora', 'horas') : f(Math.floor(m / 1440), 'dia', 'dias');
}
// Livro que veio da conta de outra pessoa não aparece para quem entrou agora.
const vivos = () => { const c = contaAtual()?.id; return livros.filter(l => !escondidos.has(l.id) && (!l.dono || !c || l.dono === c)); };
// "Guerras #03 (2015)" e "Guerras #04" caem sozinhas na coleção "Guerras". A pessoa pode trocar.
function serieDe(l) {
  if (l.colecao !== undefined) return l.colecao;
  if (l.serie) return l.serie;
  const m = l.titulo.match(l.tipo === 'hq' ? /^(.*?\p{L}.*?)[\s_.,:–-]*(?:#|\bn[º°o.]|\bvol(?:ume)?\b\.?|\bcap(?:[íi]tulo)?\b\.?|\bed(?:i[çc][ãa]o)?\b\.?|\bv(?=\d))?\s*\d{1,4}(?!\d)/iu : /^(.*?\p{L}.*?)[\s_.,:–-]*(?:#|\bvol(?:ume)?\b\.?|\blivro\b|\btomo\b)\s*\d{1,3}(?!\d)/iu);
  return m ? m[1].trim() : '';
}
function colecoes(tipo) {
  const g = new Map();
  for (const l of vivos()) { if (tipo && l.tipo !== tipo) continue; const s = serieDe(l), k = plano(s); if (!s) continue; if (!g.has(k)) g.set(k, { nome: s, itens: [] }); g.get(k).itens.push(l); }
  return [...g.values()].filter(c => c.itens.length > 1 || c.itens[0].colecao).map(c => ({ ...c, itens: c.itens.sort((a, b) => natural(a.titulo, b.titulo)) })).sort((a, b) => natural(a.nome, b.nome));
}
// A coleção inteira: as edições da pessoa e, se a série é do catálogo, as que ela ainda não baixou.
function colecaoDe(nome, tipo) {
  const k = plano(nome || ''), minha = colecoes(tipo).find(c => plano(c.nome) === k), livres = catalogo.filter(c => c.serie && c.tipo === tipo && plano(c.serie) === k), soltos = minha?.itens || vivos().filter(l => l.tipo === tipo && plano(serieDe(l)) === k); if (!k || !minha && livres.length < 2) return null;
  return { nome: minha?.nome || livres[0].serie, itens: [...soltos, ...livres.filter(c => !jaTem(c))].sort((a, b) => natural(a.titulo, b.titulo)) };
}
/* Curtir, ler depois e estante valem para tudo: o que é da pessoa e o que ainda está no catálogo, sem baixar. */
const noCatalogo = x => todas.includes(x), chaveDe = x => x.catalogo || x.id;
const marcas = { curtidos: ['coracao', 'Curtir', 'Curtido'], depois: ['relogio', 'Ler depois', 'Salvo para ler depois'] };
const marcado = (lista, x) => !!diario[lista]?.includes(chaveDe(x));
function botaoMarca(lista, x) {
  const [ic, liga, ligado] = marcas[lista], nome = () => marcado(lista, x) ? ligado : liga, k = chaveDe(x);
  return el('button', { 'data-marca': lista, 'data-chave': k, 'data-dica': nome(), 'aria-label': `${liga}: ${x.titulo}`, 'aria-pressed': String(marcado(lista, x)), onclick: () => {
    const era = marcado(lista, x); diario[lista] = era ? diario[lista].filter(c => c !== k) : [k, ...(diario[lista] || [])]; guardar();
    for (const b of document.querySelectorAll(`[data-marca=${lista}]`)) if (b.dataset.chave === k) { b.setAttribute('aria-pressed', String(!era)); b.dataset.dica = nome(); const r = b.querySelector('span'); if (r) r.textContent = era ? liga : ligado.split(' ')[0]; b.classList.toggle('bate', !era); } som(era ? 'aba' : 'curtir');
    if (aba === 'estante') desenhar();
  } }, icone(ic));
}
const icones = x => el('div', { class: 'icones' }, botaoMarca('curtidos', x), botaoMarca('depois', x), el('button', { 'data-dica': 'Pôr na estante', 'aria-label': 'Pôr na estante: ' + x.titulo, onclick: () => abrirPainel(x.titulo, blocoEstantes(x)) }, icone('estante')));
// No toque não existe passar o mouse: o nome vai escrito embaixo de cada ícone.
function iconesComNome(x) { const g = icones(x); g.classList.add('ficha-icones'); ['Curtir', 'Ler depois', 'Pôr na estante'].forEach((n, i) => { const b = g.children[i]; b.append(el('span', {}, b.getAttribute('aria-pressed') === 'true' ? b.dataset.dica.split(' ')[0] : n)); }); return g; }
const moldura = (x, c) => el('div', { class: 'moldura' }, c, icones(x));
const cartao = l => el('li', {}, moldura(l, capa(l, { onclick: () => lerLivro(l) })), trilha(l),
  el('div', { class: 'linha' }, el('div', {}, el('h3', {}, l.titulo), el('small', {}, andou(l))),
    el('button', { 'aria-label': 'Opções de ' + l.titulo, onclick: () => opcoes(l) }, icone('pontos'))));
const cartaoColecao = c => el('li', {}, el('button', { class: 'pilha', onclick: () => irPara(c.itens[0].tipo, c.nome) },
  el('span', { class: c.itens.length < 4 ? 'quatro uma' : 'quatro' }, ...c.itens.slice(0, c.itens.length < 4 ? 1 : 4).map(l => el('span', { class: 'capa' }, imagemCapa(l)))),
  el('strong', {}, c.nome), el('small', {}, `${c.itens.length} ${c.itens[0].tipo === 'hq' ? 'HQs' : 'livros'}`)));

let mordeu = false; // o nhac da aba HQs toca só na primeira visita
let falaCroc = '';
function irPara(nova, colecao = null) {
  const antes = aba;
  // Buscar dentro de HQs começa pelas HQs; dentro de Livros, pelos livros.
  if (nova === 'busca' && aba !== 'busca') { antesDaBusca = aba === 'estante' ? 'estantes' : aba; genero = barraBaixo.matches ? '' : { hq: 'HQs', livro: 'Livros' }[aba] || ''; }
  if (nova === 'config' && aba !== 'config') antesDaConfig = aba === 'busca' ? 'inicio' : aba === 'estante' ? 'estantes' : aba;
  if (nova !== 'busca') { $('busca').value = ''; genero = ''; }
  if (nova !== aba) falaCroc = '';
  aba = nova; colecaoAberta = colecao; filtro = 'tudo'; desenhar(); rolo.scrollTop = 0;
  // A tela nova só aparece, sem deslizar.
  if (nova !== antes) { som(nova === 'hq' && !mordeu ? 'nhac' : 'aba'); if (nova === 'hq') mordeu = true; const t = $(partes[aba]); t.classList.remove('entra'); void t.offsetWidth; t.classList.add('entra'); }
}
document.querySelectorAll('.aba').forEach(a => a.addEventListener('animationend', e => { if (e.target === a) a.classList.remove('entra'); }));
/* A pílula da barra estica até a aba nova e encolhe em cima dela. */
let lugarAba = null;
/* No computador, ao descer a página, a barra fica e a busca encolhe até virar uma lupa ao lado dela. */
// Quem rola é a #rolo, não a página: assim a barra de cima fica parada até quando se puxa a tela.
const rolou = () => document.body.classList.toggle('rolou', rolo.scrollTop > 32); rolo.addEventListener('scroll', rolou, { passive: true });
/* Fileiras com setas, para quem está no mouse. */
const temMouse = matchMedia('(hover:hover)');
function correr(ul) {
  const d = el('div', { class: 'corre' }), anda = s => ul.scrollBy({ left: s * ul.clientWidth * .8, behavior: calmo.matches ? 'auto' : 'smooth' });
  const seta = (s, ic, nome) => el('button', { class: 'seta ' + ic, tabindex: -1, 'aria-label': nome, onclick: () => anda(s) }, icone(ic)), v = seta(-1, 'esq', 'Voltar a fileira'), f = seta(1, 'dir', 'Mais da fileira');
  const ve = () => { if (!temMouse.matches) return; v.disabled = ul.scrollLeft < 8; f.disabled = ul.scrollLeft + ul.clientWidth > ul.scrollWidth - 8; };
  ul.addEventListener('scroll', ve, { passive: true }); d.addEventListener('pointerenter', ve); new ResizeObserver(ve).observe(ul); new MutationObserver(ve).observe(ul, { childList: true });
  ul.replaceWith(d); d.append(ul, v, f); return d;
}
const calmo = matchMedia('(prefers-reduced-motion: reduce)'), barraBaixo = matchMedia('(max-width:600px)');
function andarMarcador(semAndar) {
  const m = $('marcador'), b = $('abas').querySelector('[aria-current]'); if (!b?.offsetWidth) { m.style.width = '0px'; lugarAba = null; return; }
  const w = barraBaixo.matches ? 56 : b.offsetWidth, x = b.offsetLeft + (b.offsetWidth - w) / 2, de = lugarAba; lugarAba = { x, w };
  m.style.transform = `translateX(${x}px)`; m.style.width = w + 'px';
  if (semAndar || !de || calmo.matches || Math.abs(de.x - x) < 1) return;
  const q = (x, w) => ({ transform: `translateX(${x}px)`, width: w + 'px' }), e = Math.min(de.x, x), d = Math.max(de.x + de.w, x + w);
  m.getAnimations().forEach(a => a.cancel()); if (barraBaixo.matches) return void m.animate([{ transform: `translateX(${de.x}px)` }, { transform: `translateX(${x}px)` }], { duration: 240, easing: 'cubic-bezier(.3,.7,.2,1)' }); m.animate([q(de.x, de.w), { ...q(e, d - e), offset: .45, easing: 'cubic-bezier(.2,.7,.2,1)' }, q(x, w)], { duration: 250, easing: 'ease-in' });
  b.classList.remove('pula'); void b.offsetWidth; b.classList.add('pula');
}
new ResizeObserver(() => andarMarcador(true)).observe($('abas'));
document.querySelectorAll('ul.trilho, #livros').forEach(correr);
// No celular a pílula anda primeiro e a tela nova é montada no quadro seguinte: assim a animação não engasga.
let indo = 0;
$('abas').onclick = e => { const b = e.target.closest('[data-aba]'); if (!b) return; const vez = ++indo; if (b.dataset.aba === 'busca' && aba === 'busca') return $('busca').focus();
  if (!barraBaixo.matches || b.dataset.aba === aba) return irPara(b.dataset.aba);
  $('abas').querySelectorAll('[data-aba]').forEach(x => x === b ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); andarMarcador(); requestAnimationFrame(() => setTimeout(() => { if (vez === indo) irPara(b.dataset.aba); })); };
$('sair-colecao').onclick = () => irPara(aba === 'estante' ? 'estantes' : aba); $('b-estantes').onclick = () => irPara('estantes'); $('b-lerdepois').onclick = () => irPara('estante', 'depois'); $('ver-todos').onclick = () => irPara(aba, '*');
// O app não dá zoom: só a leitura, que tem o gesto dela. O iPhone ignora o pedido do index.html, então aqui se recusa o gesto.
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
// O teclado do iPhone às vezes deixa a página fora do lugar ao fechar.
document.addEventListener('focusout', () => setTimeout(() => { if (scrollY && !document.activeElement?.matches('input,textarea')) scrollTo(0, 0); }, 60));
$('b-perfil').onclick = () => irPara('perfil');

const partes = { inicio: 'a-inicio', estantes: 'a-estantes', livro: 'a-estante', hq: 'a-estante', estante: 'a-estante', busca: 'a-busca', gente: 'a-gente', perfil: 'a-perfil', config: 'a-config' };
function desenhar() {
  document.body.dataset.aba = aba; const marcada = aba; if (!['livro', 'hq'].includes(aba)) vestirColecao(null);
  document.querySelectorAll('[data-aba]').forEach(b => { if (b !== document.body) b.dataset.aba === marcada ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  for (const id of new Set(Object.values(partes))) $(id).hidden = partes[aba] !== id;
  aplicarVisual(); andarMarcador(); $('b-perfil').replaceChildren(cara(diario.nome, diario.cor, diario.foto)); for (const [b, sim] of [['b-perfil', aba === 'perfil'], ['b-lerdepois', aba === 'estante' && colecaoAberta === 'depois'], ['b-estantes', aba === 'estantes' || aba === 'estante' && colecaoAberta !== 'depois']]) sim ? $(b).setAttribute('aria-current', 'page') : $(b).removeAttribute('aria-current');
  for (const id of ['a-gente', 'a-perfil', 'a-busca', 'a-config']) if (partes[aba] !== id) $(id).replaceChildren();
  ({ inicio: desenharInicio, estantes: desenharEstantes, busca: desenharBusca, gente: desenharGente, perfil: desenharPerfil, config: desenharConfig }[aba] || desenharEstante)();
}

/* ---------- Catálogo e busca ---------- */
const jaTem = c => vivos().find(l => l.catalogo === c.id);
const quanto = c => c.enviada ? (c.total > 1 ? c.total + ' páginas' : c.tipo === 'hq' ? 'HQ' : 'Livro') : c.tipo === 'hq' ? `${c.paginas.length} páginas` : c.min < 60 ? `${c.min} min` : `${Math.round(c.min / 60)} h de leitura`;
const imagemCatalogo = c => el('img', { onload: caber, src: capaUrl(c), alt: '', loading: 'lazy' });
const baixando = new Map();
const peso = c => c.bytes < 1e6 ? Math.max(1, Math.round(c.bytes / 1000)) + ' KB' : (c.bytes / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB';
const botoesDe = c => [...document.querySelectorAll('[data-baixa]')].filter(b => b.dataset.baixa === c.id);
const mostraBaixa = c => { const f = baixando.get(c.id)?.f; for (const b of botoesDe(c)) { b.classList.toggle('indo', f != null); b.querySelector('span').textContent = f == null ? b.dataset.nome : `${b.dataset.curto ? '' : 'Baixando '}${Math.floor(f * 100)}%`; if (f != null) b.style.setProperty('--f', f); } };
// Nada do catálogo vem baixado: cada obra só ocupa espaço quando a pessoa pede.
function trazer(c) {
  if (trancada(c)) return Promise.reject(new Error('Essa obra é do Devora+.'));
  if (c.enviada && !contaAtual()) return Promise.reject(new Error('Entre na sua conta para baixar essa obra.'));
  if (jaTem(c)) return Promise.resolve(jaTem(c));
  if (!baixando.has(c.id)) { const vez = { f: 0 }; baixando.set(c.id, vez);
    vez.fim = (async () => { try {
      const r = await baixar(c, f => { if (Math.floor(f * 100) !== Math.floor(vez.f * 100)) { vez.f = f; mostraBaixa(c); } });
      const es = estantes().filter(e => e.itens?.includes(c.id)); if (es.length) r.livro.estantes = es.map(e => e.id);
      await db.adicionar(r.livro, r.arquivo); livros.push(r.livro); es.forEach(e => { e.itens = e.itens.filter(i => i !== c.id); }); if (es.length) guardar(); return r.livro;
    } finally { baixando.delete(c.id); mostraBaixa(c); desenhar(); } })(); mostraBaixa(c); }
  return baixando.get(c.id).fim;
}
const falhou = e => { console.error(e); avisar(e?.name === 'QuotaExceededError' ? 'Faltou espaço no aparelho.' : e.message || 'Algo deu errado. Tente de novo.'); };
// Se a pessoa saiu dali enquanto baixava, o livro não abre na cara dela: só avisa que está pronto.
const lerDoCatalogo = (c, aqui) => trazer(c).then(l => { if (livro || !aqui()) return avisar(`“${c.titulo}” está pronto.`, 'Ler agora', () => { if (!livro) lerLivro(l); }, 7000); painel.close(); return lerLivro(l); }, falhou);
const botaoLer = (c, aqui, curto) => { if (trancada(c)) return el('button', { class: !curto && 'forte', 'aria-label': 'Devora+: como ler ' + c.titulo, onclick: verMais }, icone('cadeado'), el('span', {}, 'Devora+')); const l = jaTem(c), nome = l ? (l.lidoEm && !curto ? 'Continuar' : curto ? 'Ler' : 'Ler agora') : curto ? 'Baixar' : 'Baixar e ler agora';
  const b = el('button', { class: !curto && 'forte', 'data-baixa': !l && c.id, 'data-nome': nome, 'data-curto': curto && '1', 'aria-label': curto && !l ? `Baixar e ler ${c.titulo}` : null, onclick: () => lerDoCatalogo(c, aqui) }, icone(l ? 'livro' : 'baixar'), el('span', {}, nome)); return b; };
const naoQuer = c => !!diario.naoQuero?.includes(c.id);
function naoQuerer(c) { const era = naoQuer(c); diario.naoQuero = era ? diario.naoQuero.filter(x => x !== c.id) : [...(diario.naoQuero || []), c.id]; guardar(); desenhar(); return !era; }
const meuGosto = () => gostoDe({ livros: vivos(), catalogo: todas, diario });
const porqueDe = { amou: 'você amou', leu: 'você leu', curtiu: 'você curtiu', guardou: 'você guardou' };
function porCausaDe(g, itens, quantas) { const series = new Set(); return g.fontes.filter(f => !f.c.serie || !series.has(f.c.serie) && series.add(f.c.serie)).map(f => [f, parecidos(f.c, itens, catalogo).slice(0, 10)]).filter(x => x[1].length > 2).slice(0, quantas).flatMap(([f, l]) => vitrineDe(`Porque ${porqueDe[f.porque]} ${f.c.serie || f.c.titulo}`, l)); }
function ficha(c) {
  (diario.viu ||= {})[c.id] = (diario.viu[c.id] || 0) + 1; delete diario.cansa?.[c.id]; guardar(); const porque = !jaTem(c) && motivo(meuGosto(), c);
  const alvo = el('div', { class: 'acoes' }), arte = fundoDe(c); alvo.append(botaoLer(c, () => painel.open && alvo.isConnected));
  const iguais = parecidos(c, catalogo.filter(x => !naoQuer(x))).slice(0, 10);
  abrirPainel(c.titulo, el('div', { class: 'arte' + (arte ? '' : ' turva'), 'aria-hidden': 'true' }, arte || imagemCatalogo(c)),
    el('div', { class: 'ficha' }, el('span', { class: 'capa' }, imagemCatalogo(c)), el('div', {}, el('p', { class: 'nome-obra' }, c.titulo), el('p', {}, el('b', {}, c.autor)), el('p', { class: 'nota' }, [c.plus && 'Devora+', c.ano, quanto(c), jaTem(c) ? 'já baixado' : peso(c)].filter(Boolean).join('  ·  ')), el('p', { class: 'marcas' }, ...c.generos.map(g => el('span', {}, g))))),
    alvo, iconesComNome(c), blocoNota(c), verColecao(c), porque && el('p', { class: 'nota porque' }, icone('coracao'), `Combina com ${porque.titulo}, que ${porqueDe[porque.porque]}.`), el('p', { class: 'sinopse-obra' }, c.sinopse || c.sobre || ''),
    c.trecho && bloco('Como começa', el('blockquote', { class: 'amostra' }, ...c.trecho.split('\n').map(p => el('p', {}, p)))),
    c.paginas && bloco('Uma espiada', el('div', { class: 'espiada' }, ...c.paginas.slice(1, 4).map((p, i) => el('img', { src: 'catalogo/' + p, alt: `Página ${i + 2}`, loading: 'lazy' })))),
    iguais.length > 1 && el('section', {}, el('h3', {}, 'Parecidos com este'), correr(el('ul', { class: 'trilho' }, ...iguais.map(x => el('li', {}, el('button', { class: 'capa', 'aria-label': 'Ver ' + x.titulo, onclick: () => ficha(x) }, imagemCatalogo(x))))))),
    el('p', { class: 'nota' }, c.credito || 'Obra em domínio público, livre para ler e compartilhar.' + (c.aviso ? ' ' + c.aviso : '') + (c.texto ? ' Texto na ortografia de hoje, sem trocar as palavras da história.' : '') + (c.capaFonte ? ` Capa: ${c.capaFonte[0].toLowerCase() + c.capaFonte.slice(1)}.` : '')),
    blocoComentarios(c, { cara, avisar }), jaTem(c) && ajustes(jaTem(c)),
    !jaTem(c) && el('button', { class: 'mais nao-quero', onclick: e => { e.currentTarget.textContent = naoQuerer(c) ? 'Voltar a sugerir este' : 'Não é para mim'; } }, naoQuer(c) ? 'Voltar a sugerir este' : 'Não é para mim')); painel.classList.add('obra'); mostraBaixa(c);
}
const seloMais = () => el('span', { class: 'selo-mais' }, 'Devora+');
const cartaoCatalogo = (c, n) => { const l = jaTem(c); return el('li', n > 0 ? { class: 'num', style: `--n:"${n}"` } : {}, moldura(c, el('button', { class: 'capa', 'aria-label': 'Ver ' + c.titulo, onclick: () => ficha(c) }, imagemCatalogo(c), el('span', { class: 'tem' }, icone(l ? 'certo' : trancada(c) ? 'cadeado' : 'baixar')), c.plus && seloMais())), el('h3', {}, c.serie && !c.enviada ? c.titulo.replace(c.serie + ' ', '') : c.titulo), el('small', {}, quanto(c))); };
const vitrineDe = (titulo, itens, numeros) => itens.length ? [el('section', { class: 'vitrine' }, el('div', { class: 'cab' }, el('h2', {}, titulo)), correr(el('ul', { class: 'trilho' + (numeros ? ' numerado' : '') }, ...itens.map((c, i) => cartaoCatalogo(c, numeros ? i + 1 : 0)))))] : [];
// Cada livro cai na primeira fileira que serve: nada repetido.
const deGenero = (...gs) => c => c.generos.some(g => gs.includes(g));
const fileiras = [['Para ler com as crianças', deGenero('Infantil')], ['Poesia para abrir em qualquer página', deGenero('Poesia')], ['Cabe em meia hora', c => c.min <= 30], ['Um conto por noite', deGenero('Conto')], ['Para rir de canto de boca', deGenero('Humor')], ['Aventura, mistério e ficção', deGenero('Aventura', 'Mistério', 'Ficção científica', 'Fantasia')], ['Palco e estrada', deGenero('Teatro', 'Viagem')], ['Amores complicados', () => true]];
// Com gosto conhecido, os itens já chegam na ordem dela e a fileira com os melhores colocados sobe.
function fileirasDe(itens, porGosto) { if (itens.length && itens.length < 12) return vitrineDe('Livros para começar', itens); const usados = new Set(), alto = g => g.slice(0, 3).reduce((s, c) => s + itens.indexOf(c), 0) / Math.min(3, g.length); return fileiras.map(([nome, serve]) => { const g = itens.filter(c => !usados.has(c) && serve(c)); g.forEach(c => usados.add(c)); return [nome, g]; }).filter(x => x[1].length).sort((a, b) => porGosto ? alto(a[1]) - alto(b[1]) : b[1].length - a[1].length).flatMap(([nome, g]) => vitrineDe(nome, g)); }

let genero = '';
/* Estrelas: a nota da pessoa e a média de todo mundo. */
const estrelas = n => el('span', { class: 'estrelas', style: `--n:${n}`, 'aria-hidden': 'true' }, ...[1, 2, 3, 4, 5].map(i => el('i', { class: n >= i - .25 ? 'cheia' : n >= i - .75 ? 'meia' : '' }, icone('estrelona'))));
const palavraNota = ['', 'Não gostei', 'Mais ou menos', 'Gostei', 'Muito bom', 'Amei'], virgula = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1 });
function blocoNota(x) {
  if (!chaveObra(x)) return null; const geral = el('div', { class: 'media' }), dica = el('p', { class: 'nota' }), bs = [1, 2, 3, 4, 5].map(i => el('button', { 'aria-label': i === 1 ? '1 estrela' : i + ' estrelas', onclick: () => da(i) }, icone('estrela'), icone('estrelona')));
  const pinta = () => { const n = minhaNota(x); bs.forEach((b, i) => { b.classList.toggle('cheia', i < n); b.setAttribute('aria-pressed', String(i + 1 === n)); }); dica.textContent = n ? palavraNota[n] : 'Toque para dar sua nota'; };
  const busca = () => media(x).then(m => { geral.replaceChildren(...(m ? [el('b', {}, virgula(m.media)), el('div', {}, estrelas(m.media), el('small', {}, m.votos === 1 ? '1 nota no Devora' : `${m.votos} notas no Devora`))] : [])); }, () => {});
  const da = i => { const n = minhaNota(x) === i ? 0 : i; darNota(x, n).then(busca, () => {}); pinta(); };
  pinta(); busca(); return el('section', { class: 'nota-obra' }, geral, el('div', { class: 'dar' }, el('div', { class: 'bs', role: 'group', 'aria-label': 'Sua nota' }, ...bs), dica));
}
/* Fim da leitura: a capa em festa, os números, a nota e o que ler depois. */
function telaFim(l, prox) {
  const sair = depois => { painel.close(); addEventListener('popstate', () => setTimeout(depois), { once: true }); history.back(); }, inicio = () => sair(() => irPara('inicio'));
  const nome = nomeLimpo(l), lidos = vivos().filter(x => x.progresso >= 1).length, conta = (n, t) => el('div', {}, el('b', {}, String(n)), el('span', {}, t));
  const outras = prox ? [] : escolher(meuGosto(), catalogo.filter(c => !jaTem(c) && c.tipo === l.tipo), { popular: social.top }).slice(0, 3);
  abrirPainel('Você terminou!', el('div', { class: 'arte turva', 'aria-hidden': 'true' }, imagemCapa(l)),
    el('div', { class: 'fim-topo' }, el('div', { class: 'festa', 'aria-hidden': 'true' }, ...Array.from({ length: 18 }, (_, i) => el('i', { style: `--a:${-205 + i * 13.5}deg;--d:${110 + (i * 37) % 80}px;--e:${(i % 6) * 40}ms` }))),
      el('span', { class: 'capa' }, imagemCapa(l, true), el('span', { class: 'selo' }, icone('certo'))), el('p', { class: 'grito', 'aria-hidden': 'true' }, 'Você terminou!'), el('p', { class: 'fim-nome' }, nome)),
    el('div', { class: 'fim-contas' }, l.total > 0 && conta(l.total, l.total === 1 ? 'página' : 'páginas'), l.segundos >= 60 && conta(tempo(l.segundos), 'de leitura'), conta(lidos + 'º', lidos === 1 ? 'título lido' : 'da sua lista')),
    blocoNota(l),
    prox && el('button', { class: 'fim-prox', onclick: () => sair(() => lerLivro(prox)) }, el('span', { class: 'capa' }, imagemCapa(prox)), el('span', {}, el('small', {}, 'Continua em'), el('strong', {}, nomeLimpo(prox))), icone('dir')),
    outras.length > 0 && el('section', { class: 'fim-outras' }, el('h3', {}, 'E agora, que tal?'), el('ul', {}, ...outras.map(c => el('li', {}, el('button', { class: 'capa', 'aria-label': 'Ver ' + c.titulo, onclick: () => sair(() => ficha(c)) }, imagemCatalogo(c)))))),
    el('div', { class: 'fim-mais' }, el('button', { onclick: () => mostrar(l) }, icone('envia'), 'Contar'), el('button', { onclick: () => { painel.close(); leitor.ir(null); } }, icone('volta'), 'Ler de novo')),
    el('div', { class: 'fim-pe' }, el('button', { class: 'forte fim-casa', onclick: inicio }, icone('casa'), 'Voltar ao início')));
  painel.classList.add('fim'); painel.tabIndex = -1; painel.focus({ preventScroll: true });
}
/* Top 10 da pessoa. Cada item guarda a chave da obra e o título, para um amigo ver mesmo sem ter o arquivo. */
const achaTop = i => i.k.startsWith('c:') ? obra(i.k.slice(2)) : vivos().find(l => chaveObra(l) === i.k);
const capaTop = i => { const x = achaTop(i); return x ? figura(x) : el('span', { class: 'sem', style: 'background:#24525c' }, i.t); };
const fileiraTop = itens => correr(el('ul', { class: 'trilho numerado' }, ...itens.map((i, n) => { const x = achaTop(i); return el('li', { class: 'num', style: `--n:"${n + 1}"` }, el('button', { class: 'capa', 'aria-label': `${n + 1}º lugar: ${i.t}`, onclick: () => x ? noCatalogo(x) ? ficha(x) : opcoes(x) : avisar(i.t) }, capaTop(i)), el('h3', {}, i.t)); })));
const secaoTop = () => el('section', { class: 'vitrine', id: 's-top' }, el('div', { class: 'cab' }, el('h2', {}, top().length ? `Seu top ${top().length}` : 'Seu top'), top().length > 0 && el('button', { class: 'mais', onclick: montarTop }, icone('lapis'), 'Mudar')),
  top().length ? fileiraTop(top()) : el('div', { class: 'top-vazio' }, el('p', { class: 'nota' }, 'Escolha seus preferidos: 3, 5 ou até 10, você que manda. Aparece para quem abrir seu perfil.'), el('button', { class: 'forte', onclick: montarTop }, icone('estrela'), 'Montar meu top')));
function montarTop() {
  const lista = el('ol', { class: 'top-lista' }), achados = el('ul', { class: 'achados' }), campo = el('input', { class: 'campo', id: 'busca-top', placeholder: 'Procurar título', 'aria-label': 'Procurar título', autocomplete: 'off' });
  const todos = () => { const vistos = new Set(), xs = [...vivos().filter(l => !l.catalogo), ...catalogo].map(x => ({ k: chaveObra(x), t: x.titulo.slice(0, 200), x })).filter(o => o.k && !vistos.has(o.k) && vistos.add(o.k)), peso = o => (notas()[o.k]?.n || 0) * 10 + (noCatalogo(o.x) ? jaTem(o.x) ? 3 : 0 : 4); return xs.sort((a, b) => peso(b) - peso(a)); };
  const muda = f => { const t = [...top()]; f(t); mudarTop(t).catch(() => {}); pinta(); }, troca = (i, d) => { muda(t => { [t[i], t[i + d]] = [t[i + d], t[i]]; }); lista.children[i + d]?.querySelector(d < 0 ? '.sobe:not(:disabled),.desce' : '.desce:not(:disabled),.sobe')?.focus(); };
  const pinta = () => { const t = top(), q = plano(campo.value.trim()), dentro = new Set(t.map(i => i.k));
    lista.replaceChildren(...t.map((i, n) => el('li', {}, el('b', {}, String(n + 1)), el('span', { class: 'capa' }, capaTop(i)), el('strong', {}, i.t), el('button', { class: 'sobe', 'aria-label': 'Subir ' + i.t, disabled: n === 0 || null, onclick: () => troca(n, -1) }, icone('dir')), el('button', { class: 'desce', 'aria-label': 'Descer ' + i.t, disabled: n === t.length - 1 || null, onclick: () => troca(n, 1) }, icone('dir')), el('button', { 'aria-label': 'Tirar ' + i.t, onclick: () => muda(t => t.splice(n, 1)) }, icone('fechar')))));
    achados.replaceChildren(...(t.length >= 10 ? [el('li', { class: 'cheio' }, 'Seu top 10 está completo. Tire um para pôr outro.')] : todos().filter(o => !dentro.has(o.k) && (!q || plano(o.t + ' ' + (o.x.autor || '')).includes(q))).slice(0, 12).map(o => linhaDe(figura(o.x), o.t, notas()[o.k]?.n ? `Sua nota: ${notas()[o.k].n}` : o.x.autor || '', () => muda(t => t.push({ k: o.k, t: o.t })), el('button', { class: 'redondo', 'aria-label': 'Pôr ' + o.t + ' no top', onclick: () => muda(t => t.push({ k: o.k, t: o.t })) }, icone('mais')))))); };
  campo.oninput = pinta; pinta(); abrirPainel('Seu top', el('p', { class: 'nota' }, 'Ponha quantos quiser, até 10. Aparece para quem abrir seu perfil.'), lista, campo, achados); painel.classList.add('alta');
}
const linhaDe = (img, titulo, texto, abrirFicha, ...botoes) => el('li', {}, el('button', { class: 'alvo', onclick: abrirFicha }, el('span', { class: 'capa' }, img), el('span', {}, el('strong', {}, titulo), el('small', {}, texto))), ...botoes);
// Explorar: sem nada escrito, sugestões pelo gosto da pessoa; escrevendo, resultados.
const mosaico = itens => el('ul', { class: 'mosaico' }, ...itens.map((c, i) => el('li', { class: i % 9 === 0 && itens.length - i > 4 ? 'grande' : i % 9 === 5 && itens.length - i > 4 ? 'grande dir' : '' }, el('button', { class: 'capa', 'aria-label': 'Ver ' + c.titulo, onclick: () => ficha(c) }, imagemCatalogo(c)))));
function explorar() {
  const g = meuGosto(), ordem = escolher(g, catalogo.filter(c => !jaTem(c)), { popular: social.top }), buscas = diario.buscas || [];
  return [buscas.length ? el('section', {}, el('div', { class: 'cab-ex' }, el('h3', {}, 'Suas buscas'), el('button', { class: 'mais', onclick: () => { diario.buscas = []; guardar(); desenhar(); } }, 'Limpar')), el('div', { class: 'buscas' }, ...buscas.map(b => el('button', { onclick: () => { $('busca').value = b; desenhar(); } }, icone('relogio'), b)))) : '',
    ordem.length ? el('section', {}, el('h3', {}, g.sinais ? 'Do seu gosto' : 'Para começar'), mosaico(ordem.slice(0, 18))) : '',
    ...porCausaDe(g, ordem, 3),
    ordem.length > 18 ? el('section', {}, el('h3', {}, 'Mais para fuçar'), mosaico(ordem.slice(18))) : ''];
}
// Guarda a busca quando ela deu em alguma coisa: ao abrir um resultado ou apertar Enter.
function lembrarBusca() { const b = $('busca').value.trim(); if (b.length < 2) return; diario.buscas = [b, ...(diario.buscas || []).filter(x => plano(x) !== plano(b))].slice(0, 8); guardar(); }
$('a-busca').addEventListener('click', e => { if (e.target.closest('.achados button')) lembrarBusca(); }, true);
// Pessoas pelo nome: espera a pessoa parar de digitar e mostra em cima dos livros.
const achadas = { q: '', lista: [], indo: '', vez: 0, velha: false }; let esperaGente;
function buscarGente(q) {
  if (!social.ligada() || q.length < 2) { clearTimeout(esperaGente); achadas.indo = ''; return []; } if (achadas.q === q) return achadas.lista;
  if (achadas.indo !== q) { achadas.indo = q; const vez = ++achadas.vez; clearTimeout(esperaGente); esperaGente = setTimeout(async () => { let l = []; try { l = await acharPessoas(q); } catch (e) { console.warn('Busca de pessoas:', e.message); } if (achadas.vez !== vez || achadas.indo !== q) return; Object.assign(achadas, { q, lista: l, indo: '' }); if (aba === 'busca' && !livro) { if (painel.open) achadas.velha = true; else desenhar(); } }, 280); }
  return achadas.lista.filter(p => plano(p.nome).includes(q));
}
const linhaPessoa = p => el('li', {}, el('button', { class: 'alvo', 'aria-label': 'Ver ' + p.nome, onclick: () => verPessoa(p) }, cara(p.nome, p.cor, p.foto), el('span', {}, el('strong', {}, p.nome), el('small', {}, { amigos: 'Amigo', pedi: 'Pedido enviado', pediu: 'Quer ser seu amigo' }[p.laco] || (p.top.length ? 'Favorito: ' + p.top[0].t : 'No Devora')))), p.top.length > 0 && el('span', { class: 'mini-top', 'aria-hidden': 'true' }, ...p.top.slice(0, 3).map(i => el('span', { class: 'capa' }, capaTop(i)))));
function desenharBusca() {
  const q = plano($('busca').value.trim()), acha = t => q.split(/\s+/).every(p => plano(t).includes(p));
  const tipoDe = { HQs: 'hq', Livros: 'livro' }[genero], meusTodos = q && genero !== 'Pessoas' ? vivos().filter(l => acha([l.titulo, l.autor, serieDe(l)].join(' '))) : [];
  const soGente = genero === 'Pessoas', pessoas = q && (!genero || soGente) ? buscarGente(q) : [];
  const procura = tipo => [meusTodos.filter(l => !tipo || l.tipo === tipo), catalogo.filter(c => (!genero || (tipoDe ? !tipo || c.tipo === tipo : c.generos.includes(genero))) && (!q || acha([c.titulo, c.autor, c.serie || '', ...c.generos].join(' '))) && !(q && meusTodos.some(l => l.catalogo === c.id)))];
  let [meus, livres] = procura(tipoDe), fora = ''; if (soGente) meus = livres = []; if (q && tipoDe && !meus.length && !livres.length) { [meus, livres] = procura(); if (meus.length || livres.length) fora = genero === 'HQs' ? 'Não achei em HQs, mas tem em Livros:' : 'Não achei em Livros, mas tem em HQs:'; }
  const gens = [...(social.ligada() ? ['Pessoas'] : []), ...(catalogo.length ? ['HQs', 'Livros'] : []), ...new Set(catalogo.flatMap(c => c.generos))];
  const puro = !q && !genero && catalogo.length; $('a-busca').classList.toggle('pura', !q);
  $('a-busca').replaceChildren(
    el('div', { class: 'cab' }, el('button', { 'aria-label': 'Sair da busca', onclick: () => irPara(antesDaBusca) }, icone('volta')), el('h2', {}, q ? 'Resultados' : 'Explorar')),
    el('div', { class: 'generos', role: 'group', 'aria-label': 'Gênero' }, ...gens.map(g => el('button', { 'aria-pressed': String(genero === g), onclick: () => { genero = genero === g ? '' : g; desenhar(); } }, g))),
    ...(puro ? explorar() : [fora && el('p', { class: 'nota' }, fora) || '',
    ...(pessoas.length ? [el('h3', {}, 'Pessoas'), el('ul', { class: 'achados gente' }, ...pessoas.map(linhaPessoa))] : []),
    ...(meus.length ? [el('h3', {}, 'No seu aparelho'), el('ul', { class: 'achados' }, ...meus.map(l => linhaDe(imagemCapa(l), l.titulo, [l.autor, andou(l)].filter(Boolean).join(', '), () => lerLivro(l), icones(l), el('button', { onclick: () => lerLivro(l) }, 'Ler'))))] : []),
    ...(livres.length ? [el('h3', {}, 'No Devora'), el('ul', { class: 'achados' }, ...livres.map(c => linhaDe(imagemCatalogo(c), c.titulo, `${c.autor}, ${quanto(c)}`, () => ficha(c),
      icones(c), botaoLer(c, () => aba === 'busca' && !painel.open, true))))] : []),
    ...(soGente && !pessoas.length ? [el('div', { class: 'nada' }, icone('gente'), el('p', {}, q.length < 2 ? 'Escreva o nome de alguém. Quem ainda não está aqui, você chama com seu link.' : achadas.q !== q ? 'Procurando…' : 'Não achei ninguém com esse nome. Que tal chamar com seu link?'), el('button', { onclick: convidar }, icone('envia'), 'Mandar meu link'))] : []),
    ...(!soGente && !pessoas.length && !meus.length && !livres.length ? [el('div', { class: 'nada' }, icone('lupa'), el('p', {}, q ? 'Não tenho esse por aqui. Se você tem o arquivo, eu abro.' : 'O catálogo não carregou. Confira a internet.'), el('button', { onclick: painelAdicionar }, 'Adicionar arquivo'))] : [])]));
}
$('limpa-busca').onclick = e => { e.preventDefault(); $('busca').value = ''; $('busca').focus(); if (aba === 'busca') desenhar(); };
$('busca').addEventListener('focus', () => { if (aba !== 'busca') irPara('busca'); });
$('busca').addEventListener('input', () => { if (aba !== 'busca') irPara('busca'); else desenhar(); });
$('busca').addEventListener('keydown', e => { if (e.key === 'Escape') { $('busca').blur(); irPara(antesDaBusca); } else if (e.key === 'Enter') { lembrarBusca(); $('busca').blur(); } });

/* ---------- Estantes da pessoa ---------- */
const estantes = () => (diario.estantes ||= []);
// "Ler depois" e "Curtidos" são estantes que se enchem sozinhas pelos ícones.
const prontas = () => [{ id: 'depois', nome: 'Ler depois', pronta: 'relogio' }, { id: 'curtidos', nome: 'Curtidos', pronta: 'coracao' }];
const achaEstante = id => prontas().find(e => e.id === id) || estantes().find(e => e.id === id);
const naEstante = e => e.pronta ? (diario[e.id] || []).map(k => vivos().find(l => chaveDe(l) === k) || obra(k)).filter(Boolean)
  : [...vivos().filter(l => l.estantes?.includes(e.id)), ...(e.itens || []).map(k => obra(k)).filter(c => c && !jaTem(c))];
const figura = x => noCatalogo(x) ? imagemCatalogo(x) : imagemCapa(x);
const donoDe = x => noCatalogo(x) ? jaTem(x) : x;
const estaEm = (x, e) => { const l = donoDe(x); return !!(l ? l.estantes : e.itens)?.includes(l ? e.id : x.id); };
function porEm(x, e) { const l = donoDe(x), tem = estaEm(x, e); if (l) { l.estantes = tem ? l.estantes.filter(i => i !== e.id) : [...(l.estantes || []), e.id]; db.salvarLivro(l); } else { e.itens = tem ? e.itens.filter(i => i !== x.id) : [...(e.itens || []), x.id]; guardar(); } desenhar(); return !tem; }
const cartaoEstante = e => { const ls = naEstante(e); return el('li', {}, el('button', { class: 'pilha minha', onclick: () => irPara('estante', e.id) },
  el('span', { class: 'leque' }, ...(ls.length ? ls.slice(0, 3).map(l => el('span', { class: 'capa' }, figura(l))) : [icone(e.pronta || 'estante')])), el('strong', {}, e.nome), el('small', {}, ls.length === 1 ? '1 título' : `${ls.length} títulos`))); };
function pedirNome(titulo, valor, ok, livro) {
  const n = el('input', { class: 'campo', id: 'nome-estante', maxlength: livro ? 160 : 30, placeholder: livro ? 'Ex.: O Pequeno Príncipe' : 'Ex.: Para ler na praia', 'aria-label': livro ? 'Nome do livro ou da HQ' : 'Nome da estante', autocomplete: 'off' }); n.value = valor;
  const f = el('form', { class: 'acoes', onsubmit: e => { e.preventDefault(); const v = n.value.trim(); if (v) { painel.close(); ok(v); } } }, n, el('button', { class: 'forte' }, 'Salvar')); abrirPainel(titulo, f); n.focus();
}
const novaEstante = l => pedirNome('Nova estante', '', nome => { const e = { id: crypto.randomUUID?.() || String(Date.now()), nome }; estantes().push(e); guardar(); if (l) { porEm(l, e); avisar(`“${l.titulo}” está em ${nome}.`); } else irPara('estante', e.id); });
function blocoEstantes(l) {
  const g = el('div', { class: 'grupo solto-g', role: 'group' }, ...estantes().map(e => { const b = el('button', { 'aria-pressed': String(estaEm(l, e)), onclick: () => b.setAttribute('aria-pressed', String(porEm(l, e))) }, e.nome); return b; }),
    el('button', { onclick: () => novaEstante(l) }, icone('mais'), 'Nova'));
  return bloco('Estantes', g);
}
function encher(e) {
  const ls = vivos().sort((a, b) => natural(a.titulo, b.titulo));
  abrirPainel('Pôr em ' + e.nome, el('ul', { class: 'grade marcar' }, ...ls.map(l => { const b = capa(l, { 'aria-label': l.titulo, 'aria-pressed': String(!!l.estantes?.includes(e.id)), onclick: () => b.setAttribute('aria-pressed', String(porEm(l, e))) }); b.append(el('span', { class: 'tem' }, icone('certo'))); return el('li', {}, b, el('h3', {}, l.titulo)); })));
}
$('b-estante').onclick = () => { const e = estantes().find(x => x.id === colecaoAberta); if (!e) return;
  abrirPainel(e.nome, el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: () => encher(e) }, 'Escolher títulos'), el('button', { onclick: () => pedirNome('Mudar o nome', e.nome, v => { e.nome = v; guardar(); desenhar(); }) }, 'Mudar o nome'),
    el('button', { class: 'perigo', onclick: () => { const i = estantes().indexOf(e); estantes().splice(i, 1); guardar(); painel.close(); irPara('estantes'); avisar(`A estante “${e.nome}” foi desfeita. Os títulos continuam aqui.`, 'Desfazer', () => { estantes().splice(i, 0, e); guardar(); desenhar(); }, 7000); } }, 'Desfazer estante'))); };

function desenharEstantes() { const cs = colecoes(); $('s-colecoes').hidden = !cs.length; $('colecoes').replaceChildren(...cs.map(cartaoColecao));
  $('estantes').replaceChildren(...prontas().map(cartaoEstante), ...estantes().map(cartaoEstante), el('li', {}, el('button', { class: 'pilha nova', onclick: () => novaEstante() }, icone('mais'), el('strong', {}, 'Nova estante')))); }
// A arte larga das HQs do catálogo vira fundo de cartaz.
const fundoDe = x => { const f = (noCatalogo(x) ? x : obra(x.catalogo))?.fundo; return f && el('img', { src: 'catalogo/' + f, alt: '' }); };
// Nome de arquivo vem com ano, grupo e outras sobras entre parênteses.
const nomeLimpo = l => (!l.catalogo && limparTitulo(l.titulo)) || l.titulo;
const cartaoLargo = l => { const f = fundoDe(l); return el('li', {}, el('button', { class: 'largo', 'aria-label': 'Continuar ' + l.titulo, onclick: () => lerLivro(l) }, el('span', { class: 'cena' + (f ? '' : ' turva') }, f || imagemCapa(l, true), !f && el('span', { class: 'capa' }, imagemCapa(l)), el('i', { class: 'play' }, icone('livro'))), trilha(l), el('strong', {}, nomeLimpo(l)), el('small', {}, andou(l)))); };
// Quatro sugestões, com pelo menos um livro e uma HQ. Ficam as mesmas enquanto o app estiver aberto; só sai a que foi baixada ou recusada.
let daVezNoCartaz = [];
function paraOCartaz(ordem) {
  const bonita = c => c.capaReal && !c.capaClara, melhores = ordem.slice(0, 12), fila = [...new Set([...melhores.filter(bonita), ...ordem])], v = daVezNoCartaz.map(id => ordem.find(c => c.id === id)).filter(Boolean);
  const falta = t => !v.some(c => c.tipo === t) && fila.some(c => c.tipo === t); for (const c of fila) { if (v.length > 3) break; if (v.includes(c) || c.serie && v.some(x => x.serie === c.serie)) continue; const outro = c.tipo === 'hq' ? 'livro' : 'hq'; if (v.length === 3 && falta(outro)) continue; v.push(c); }
  daVezNoCartaz = v.map(c => c.id); return v;
}
function desenharInicio() {
  const h = new Date().getHours(), oi = (h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde') + (primeiroNome(diario.nome) ? ', ' + primeiroNome(diario.nome) : '');
  const ordem = vivos().sort((a, b) => Math.max(b.lidoEm, b.criado) - Math.max(a.lidoEm, a.criado));
  const lendo = ordem.filter(l => l.lidoEm && l.progresso < 1), novos = catalogo.filter(c => !jaTem(c));
  // O cartaz mistura o que a pessoa está lendo com sugestões pelo gosto dela.
  const gosto = meuGosto(), ordemSua = escolher(gosto, novos, { popular: social.top }), sugeridos = paraOCartaz(ordemSua);
  const clara = x => (noCatalogo(x) ? x : obra(x.catalogo))?.capaClara ? ' clara' : '', cena = (convite, x, classe, figura, ...textos) => [el('article', { class: classe, 'data-convite': convite, 'data-obra': figura.dataset.obra || null }, figura, el('div', {}, ...textos)), x];
  const cartaz = [
    ...(!prefs.viuTutorial ? [cena('Que tal um passeio pelo app?', el('img', { src: 'exemplos/guia.jpg', alt: '' }), 'cheio com-capa', el('button', { class: 'capa', tabindex: -1, 'aria-label': 'Abrir o tutorial', onclick: tutorial }, el('img', { src: 'exemplos/guia.jpg', alt: '' })),
      el('h2', {}, 'Comece por aqui'), el('p', {}, 'Um passeio de um minuto. Você aprende mexendo.'), el('div', { class: 'botoes' }, el('button', { class: 'forte', onclick: tutorial }, 'Começar')))] : []),
    ...lendo.slice(0, 3).map(l => { const f = fundoDe(l); return cena(conviteVolta(l), f || imagemCapa(l, true), f ? 'cheio' : 'cheio com-capa' + (clara(l) || (l.tipo === 'hq' ? ' desenho' : '')), capa(l, { onclick: () => lerLivro(l), tabindex: -1 }), el('h2', {}, nomeLimpo(l)), el('p', {}, faz(l.lidoEm)),
      el('p', { class: 'quanto' }, el('span', {}, l.total && l.pos ? `${l.pos.pag + 1}/${l.total} páginas` : 'Já leu'), el('b', {}, Math.floor(l.progresso * 100) + '%')), trilha(l),
      el('div', { class: 'botoes' }, el('button', { class: 'forte', onclick: () => lerLivro(l) }, icone('livro'), 'Continuar'), el('button', { onclick: () => opcoes(l) }, icone('info'), 'Opções'))); }),
    ...sugeridos.map((c, i) => { const f = fundoDe(c); return cena(convitePara(c, motivo(gosto, c)), f || imagemCatalogo(c), f ? 'cheio' : 'cheio com-capa' + clara(c), el('button', { class: 'capa', 'data-obra': c.id, tabindex: -1, 'aria-label': 'Ver ' + c.titulo, onclick: () => ficha(c) }, imagemCatalogo(c)),
      el('h2', {}, !c.enviada && c.serie ? c.titulo.split(': ')[1] : c.titulo), el('p', { class: 'dados' }, [!c.enviada && c.serie ? c.titulo.split(': ')[0] : c.autor, quanto(c), c.plus ? 'Devora+' : c.generos[0]].filter(Boolean).join('  ·  ')), el('p', { class: 'sinopse' }, c.sobre),
      el('div', { class: 'botoes' }, botaoLer(c, () => aba === 'inicio' && !painel.open), el('button', { onclick: () => ficha(c) }, icone('info'), 'Detalhes'))); })];
  const d = $('destaque'); if (!cartaz.length) cartaz.push([el('article', { class: 'so', 'data-convite': 'Que história vamos abrir hoje?' }, el('div', {}, el('h2', {}, 'Sua estante está esperando'))), el('i')]);
  $('oi').textContent = oi;
  const estava = d.children.length === cartaz.length ? historiaAtual() : 0;
  $('fundos').replaceChildren(...cartaz.map(([a, f]) => el('span', { class: a.className }, f))); d.replaceChildren(...cartaz.map(c => c[0]));
  $('s-continuar').hidden = !lendo.length; $('continuar').replaceChildren(...lendo.slice(0, 12).map(cartaoLargo));
  d.scrollLeft = estava * d.clientWidth; const n = d.children.length; $('b-antes').hidden = $('b-depois').hidden = n < 2;
  $('pontos').replaceChildren(...(n > 1 ? [...d.children].map((a, i) => el('button', { 'aria-label': 'Ver ' + a.querySelector('h2').textContent, 'aria-current': String(i === estava), onclick: () => mostrarHistoria(i) })) : [])); naVez = -1; girarHistorias();
  const r = resumo();
  $('numeros').replaceChildren(...[['fogo', r.seguidos, r.seguidos === 1 ? 'dia seguido' : 'dias seguidos'], ['livro', r.p7, r.p7 === 1 ? 'página em 7 dias' : 'páginas em 7 dias'], ['relogio', tempo(r.s7), 'lendo em 7 dias']]
    .map(([i, n, t]) => el('button', { class: 'n-' + i, onclick: painelLeitura }, el('b', {}, String(n)), icone(i), el('span', {}, t))));
  const top = social.top.map(obra).filter(c => c && !c.guardado); // vem do servidor: o que as pessoas leram hoje
  $('vitrines').replaceChildren(...fileiraPerfil(prontas()[0], 'Ler depois'), ...vitrineDe('Devora+', catalogo.filter(c => c.plus)), ...(gosto.sinais ? [...vitrineDe('Escolhidos para você', ordemSua.filter(c => !marcado('curtidos', c) && !marcado('depois', c)).slice(0, 12)), ...porCausaDe(gosto, ordemSua, 2)] : []), ...vitrineDe(top.length >= 3 && `Top ${top.length} de hoje`, top.length >= 3 ? top : [], true), ...vitrineDe('HQs para ler agora', novos.filter(c => c.tipo === 'hq' && !c.plus)), ...fileirasDe(ordemSua.filter(c => c.tipo === 'livro' && !c.plus), gosto.sinais > 0));
  $('s-recentes').hidden = !ordem.length;  $('recentes').replaceChildren(...ordem.slice(0, 24).map(cartao));
  for (const [id] of secoesInicio) if (prefs.esconde.includes(id)) $(id).hidden = true; else if (!['s-recentes', 's-continuar'].includes(id)) $(id).hidden = false;
}
/* As capas giram em roda quando a pessoa troca de história: cada uma sabe a que distância está do centro. */
const mostrarHistoria = i => { const d = $('destaque'); if (d.children[i]) d.scrollTo({ left: i * d.clientWidth, behavior: calmo.matches ? 'auto' : 'smooth' }); };
const historiaAtual = () => Math.round($('destaque').scrollLeft / ($('destaque').clientWidth || 1));
let naVez = -1;
// O "Bom dia" fica parado; só o convite troca junto com a história.
function dizer(t) { const c = $('convite'); if (c.textContent === t) return; c.textContent = t; if (!calmo.matches) c.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' }); }
function girarHistorias() {
  const d = $('destaque'), onde = d.scrollLeft / (d.clientWidth || 1), i = Math.round(onde);
  [...d.children].forEach((a, k) => { const p = Math.max(-1, Math.min(1, k - onde)); a.style.setProperty('--p', p.toFixed(3)); a.style.setProperty('--q', Math.abs(p).toFixed(3)); $('fundos').children[k]?.style.setProperty('--q', Math.abs(p).toFixed(3)); });
  [...$('pontos').children].forEach((p, k) => p.setAttribute('aria-current', String(k === i))); if (i !== naVez) { naVez = i; recomecar(); dizer(d.children[i]?.dataset.convite || ''); const id = d.children[i]?.dataset.obra; if (id && aba === 'inicio' && !document.hidden && vistoNoDestaque(diario, id)) guardar(); } $('b-antes').disabled = i <= 0; $('b-depois').disabled = i >= d.children.length - 1;
}
// Passa sozinho, em roda. Para enquanto a pessoa mexe, aponta ou está em outro lugar.
const VEZ = 8000; let resta = VEZ, segura = 0;
const passaSozinho = () => prefs.passaDestaque !== false && !calmo.matches && $('destaque').children.length > 1, podePassar = () => passaSozinho() && !segura && aba === 'inicio' && !livro && !document.hidden && !document.querySelector('dialog[open]') && !$('sala').matches(':focus-within:has(:focus-visible)') && rolo.scrollTop < $('sala').offsetHeight * .5;
function recomecar() { resta = VEZ; const p = $('pontos'); p.classList.remove('anda'); void p.offsetWidth; p.style.setProperty('--vez', VEZ + 'ms'); p.classList.toggle('anda', passaSozinho()); }
setInterval(() => { const pode = podePassar(); $('pontos').classList.toggle('parado', !pode); if (!pode || (resta -= 250) > 0) return; resta = VEZ; mostrarHistoria((historiaAtual() + 1) % $('destaque').children.length); }, 250);
$('sala').addEventListener('pointerover', e => { if (e.pointerType === 'mouse') segura = +!!e.target.closest('button'); }); $('sala').addEventListener('pointerleave', () => { segura = 0; }); $('sala').addEventListener('touchstart', () => { segura = 1; }, { passive: true }); for (const t of ['touchend', 'touchcancel']) $('sala').addEventListener(t, () => { segura = 0; recomecar(); }, { passive: true });
let girando; $('destaque').addEventListener('scroll', () => { girando ??= requestAnimationFrame(() => { girando = null; girarHistorias(); }); }, { passive: true }); new ResizeObserver(girarHistorias).observe($('destaque'));
$('b-antes').onclick = () => mostrarHistoria(historiaAtual() - 1); $('b-depois').onclick = () => mostrarHistoria(historiaAtual() + 1);
function tutorial() { abrirTutorial({ el, icone, adicionar: painelAdicionar, aoFim: desenhar }); }

// O que está sendo lido vem primeiro; depois, o que mexeu por último.
const emLeitura = l => !!l.lidoEm && l.progresso < 1;
const todosDe = tipo => vivos().filter(l => l.tipo === tipo).sort((a, b) => emLeitura(b) - emLeitura(a) || Math.max(b.lidoEm, b.criado) - Math.max(a.lidoEm, a.criado));
function desenharEstante() {
  const hq = aba === 'hq', minha = aba === 'estante' && achaEstante(colecaoAberta); if (aba === 'estante' && !minha) return irPara('estantes');
  const cs = minha ? [] : colecoes(aba), col = minha ? { nome: minha.nome, itens: naEstante(minha) } : colecaoAberta === '*' ? { nome: hq ? 'Suas HQs' : 'Seus livros', itens: todosDe(aba) } : colecaoAberta && colecaoDe(colecaoAberta, aba);
  if (colecaoAberta && !col) colecaoAberta = null;
  const serie = !minha && col && colecaoAberta !== '*'; vestirColecao(serie ? col : null);
  $('sair-colecao').hidden = !col; $('titulo-aba').textContent = col ? col.nome : hq ? 'HQs' : 'Livros';
  $('b-estante').hidden = !minha || !!minha.pronta; $('titulo-aba').hidden = hq && !col; $('gibi').hidden = !hq || !!col;
  $('vitrine-aba').replaceChildren(...(col ? [] : [...vitrineDe('Devora+', catalogo.filter(c => c.plus && c.tipo === aba)), ...(hq ? vitrineDe('Leia agora!', catalogo.filter(c => c.tipo === aba && !c.plus && !jaTem(c))) : fileirasDe(escolher(meuGosto(), catalogo.filter(c => c.tipo === aba && !c.plus && !jaTem(c)), { todos: true }), true))]));
  if (hq && !col) {
    $('gibi').replaceChildren(el('div', { class: 'capa-gibi' }, el('h2', {}, 'HQs!'), el('p', { class: 'balaozinho', 'aria-live': 'polite' }, falaCroc ||= fraseDoCroc(diario, guardar)), el('button', { class: 'nhac', 'aria-label': 'Crocodilo: nhac! Toque para ele falar outra coisa', onclick: e => { const b = e.currentTarget; b.parentElement.querySelector('.balaozinho').textContent = falaCroc = fraseDoCroc(diario, guardar); som('nhac'); b.classList.remove('morde'); void b.offsetWidth; b.classList.add('morde'); } }, el('img', { src: 'icones/croc-gibi.svg', alt: '' }), el('b', {}, el('span', {}, 'NHAC!'))))); }
  $('cab-colecoes').hidden = $('colecoes-aba').hidden = !!col || !cs.length; $('colecoes-aba').replaceChildren(...(col ? [] : cs.map(cartaoColecao)));
  document.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === filtro)));
  const todos = col ? col.itens : todosDe(aba);
  const passa = { tudo: () => true, lendo: l => l.lidoEm && l.progresso < 1, novo: l => !l.lidoEm && !(l.progresso >= 1), lido: l => l.progresso >= 1 }[filtro];
  const lista = todos.filter(passa);
  // Na aba, uma fileira logo no topo; em "Ver todos", coleção ou estante, a grade inteira.
  const fila = !col, tem = todos.length > 0; $('livros').className = fila ? 'trilho' : 'grade'; $('livros').scrollLeft = 0; $('filtros').hidden = fila && !tem; $('livros').hidden = !lista.length;
  $('cab-minha').hidden = !fila || !tem; $('cab-minha').firstChild.textContent = hq ? 'Suas HQs' : 'Seus livros'; $('ver-todos').hidden = todos.length < 5;
  tem || col ? $('livros').parentElement.after($('vazio')) : $('a-estante').append($('vazio'));
  $('livros').replaceChildren(...(fila ? lista.slice(0, 30) : lista).map(x => noCatalogo(x) ? cartaoCatalogo(x) : cartao(x)));
  $('vazio').hidden = lista.length > 0;
  $('vazio').textContent = minha?.pronta && !todos.length ? `Nada por aqui. Toque em “${marcas[minha.id][1]}” num livro ou HQ e ele aparece aqui.` : minha && !todos.length ? 'Estante vazia. Toque nos três pontinhos e escolha o que vai aqui.' : todos.length ? 'Nada neste filtro ainda.' : hq ? 'Suas HQs aparecem aqui. Toque em Adicionar arquivo e escolha CBZ, CBR, CB7, PDF ou imagens.' : 'Seus livros aparecem aqui. Toque em Adicionar arquivo e escolha EPUB, PDF ou TXT.';
}
// A página da coleção se veste com as cores e o letreiro das capas dela.
let vestida = '';
const ajusteDe = nome => (diario.letreiros ||= {})[plano(nome)];
function vestirColecao(col) {
  const r = document.documentElement, topo = $('letreiro'); if (!col) { if (vestida) { vestida = ''; r.classList.remove('na-colecao'); for (const v of ['--fundo', '--alto', '--luz', '--claro', '--destaque', '--acento', '--no-destaque']) r.style.removeProperty(v); topo.replaceChildren(); aplicarVisual(); } topo.hidden = true; return; }
  document.body.dataset.aba = 'colecao'; r.classList.add('na-colecao'); r.dataset.modo = 'escuro'; topo.hidden = false;
  const fontes = col.itens.slice(0, 5).map(x => { const c = noCatalogo(x) ? x : obra(x.catalogo); return c && !c.enviada ? 'catalogo/' + c.capa : x.capa instanceof Blob ? x.capa : null; }).filter(Boolean), ajuste = ajusteDe(col.nome), chave = [plano(col.nome), JSON.stringify(ajuste || ''), ...col.itens.slice(0, 5).map(x => x.id + (x.capaPropria || '') + (x.capaV || ''))].join('|');
  const lidas = col.itens.filter(x => x.progresso >= 1).length, proxima = col.itens.find(x => emLeitura(x) && !noCatalogo(x)) || col.itens.find(x => !(x.progresso >= 1)) || col.itens[0], nome = el('span', { class: 'nome-letreiro' }, col.nome);
  const quadro = el('div', { class: 'letras' }, nome), hq = col.itens[0].tipo === 'hq';
  topo.replaceChildren(quadro, el('p', {}, [`${col.itens.length} ${col.itens.length === 1 ? 'edição' : 'edições'}`, lidas && `${lidas} ${lidas === 1 ? 'lida' : 'lidas'}`].filter(Boolean).join('  ·  ')), el('div', { class: 'acoes' }, noCatalogo(proxima) ? el('button', { class: 'forte', onclick: () => ficha(proxima) }, icone('livro'), 'Ver ' + tituloCurto(proxima, col.nome)) : el('button', { class: 'forte', onclick: () => lerLivro(proxima) }, icone('livro'), (emLeitura(proxima) ? 'Continuar ' : 'Ler ') + tituloCurto(proxima, col.nome)), el('button', { 'aria-label': 'Mudar o letreiro', onclick: () => mudarLetreiro(col) }, icone('lapis'))));
  if (vestida !== chave) { topo.classList.remove('pronto'); for (const v of ['--fundo', '--alto', '--luz', '--claro', '--destaque', '--acento', '--no-destaque']) r.style.removeProperty(v); } vestida = chave;
  caraDaColecao(chave, fontes, ajuste).then(cara => {
    if (vestida !== chave || !quadro.isConnected) return; topo.classList.add('pronto'); if (!cara) return; const c = cara.cores;
    for (const [v, x] of [['--fundo', c.fundo], ['--alto', c.alto], ['--luz', c.luz], ['--claro', c.destaque], ['--destaque', c.destaque], ['--acento', c.destaque], ['--no-destaque', c.vivo && (c.matiz < 35 || c.matiz > 205) ? '#fff' : '#0E1213']]) r.style.setProperty(v, x);
    if (cara.letreiro) { quadro.replaceChildren(el('img', { class: 'letreiro' + (cara.letreiro.liso ? '' : ' com-fundo') + (cara.letreiro.escuro ? ' escuro' : ''), src: cara.letreiro.url, alt: col.nome, style: `--prop:${(cara.letreiro.w / cara.letreiro.h).toFixed(3)}` })); }
  });
}
const tituloCurto = (x, serie) => { const t = x.titulo.replace(/[([](?:19|20)\d\d[)\]]/, '').trim(), n = t.slice(plano(t).startsWith(plano(serie)) ? serie.length : 0).match(/#?\s*(\d{1,4})/)?.[1]; return n ? '#' + +n : t.length > 22 ? 'agora' : t; };
// A pessoa pode marcar com o dedo onde está o nome na capa, ou ficar só com o nome escrito.
async function mudarLetreiro(col) {
  const capas = col.itens.slice(0, 5), poe = v => { const o = (diario.letreiros ||= {}); v ? o[plano(col.nome)] = v : delete o[plano(col.nome)]; guardar(); painel.close(); desenhar(); }; let c, n = 0;
  const caixa = el('div', { class: 'corte-letreiro' }), abre = async k => { n = k; const x = capas[k], f = noCatalogo(x) || x.catalogo ? await (await fetch(capaUrl(noCatalogo(x) ? x : obra(x.catalogo)))).blob() : x.capa; if (!f) return; const i = await createImageBitmap(f), foto = document.createElement('canvas'); foto.width = i.width; foto.height = i.height; foto.getContext('2d').drawImage(i, 0, 0); c = cortador({ el, foto, inicio: ajusteDe(col.nome)?.bruto || { x: .06, y: .04, w: .88, h: .28 } }); c.foto = foto; caixa.replaceChildren(c.no); };
  abrirPainel('Letreiro da coleção', el('p', { class: 'nota' }, 'Marque na capa onde está escrito o nome.'), capas.length > 1 && el('div', { class: 'generos' }, ...capas.map((x, k) => el('button', { onclick: () => abre(k) }, 'Capa ' + (k + 1)))), caixa,
    el('div', { class: 'acoes lado' }, el('button', { class: 'forte', onclick: () => { const b = c.onde(), k = c.foto.height / c.foto.width; poe({ n, bruto: b, corte: { x: b.x, y: b.y * k, w: b.w, h: b.h * k } }); } }, 'Usar este pedaço'), el('button', { onclick: () => poe({ texto: true }) }, 'Só o nome escrito'), el('button', { onclick: () => poe(null) }, 'Automático')));
  abre(0).catch(() => avisar('Não consegui abrir esta capa.'));
}
const modos = [['pagina', 'Página'], ['quadros', 'Quadro'], ['baloes', 'Balão'], ['rolagem', 'Rolagem']];
const explica = { pagina: 'A página inteira, uma de cada vez.', quadros: 'Aproxima um quadro de cada vez, na ordem da história.', baloes: 'Cada toque aumenta a próxima fala, na ordem da leitura.', rolagem: 'Desce sem parar, como um webtoon.' };
$('filtros').addEventListener('click', e => { const f = e.target.dataset.f; if (!f) return; filtro = f; desenhar(); });

function barras(semana) {
  const max = Math.max(60, ...semana.map(d => d.s));
  return el('div', { class: 'semana', role: 'img', 'aria-label': 'Tempo de leitura por dia: ' + semana.map(d => d.data.toLocaleDateString('pt-BR', { weekday: 'long' }) + ' ' + tempo(d.s)).join(', ') },
    ...semana.map((d, i) => { const b = el('i'); b.style.height = d.s ? Math.max(4, d.s / max * 100) + '%' : '0'; return el('div', { title: `${d.data.toLocaleDateString('pt-BR')}: ${tempo(d.s)}, ${d.p} páginas` }, el('small', {}, d.s >= 30 ? tempo(d.s) : ''), el('span', {}, b), el('small', {}, i === 6 ? 'hoje' : d.data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))); }));
}
function painelLeitura() {
  abrirPainel('Sua leitura', bloco('Tempo por dia', barras(resumo().semana)),
    bloco('Desde o começo', fatosLeitura()));
}
function fatosLeitura() {
  const r = resumo(), fim = t => vivos().filter(l => l.tipo === t && l.progresso >= 1).length;
  return el('dl', { class: 'fatos' }, ...[['Tempo lendo', tempo(r.s)], ['Páginas lidas', r.p], ['Dias com leitura', r.dias], ['Livros terminados', fim('livro')], ['HQs terminadas', fim('hq')]].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, String(b))]));
}
$('ver-leitura').onclick = painelLeitura;

const tons = ['#8FCFC6', '#E6B98A', '#9DB9E8', '#D9CC8B', '#D3A7C4'];
// A letra fica embaixo da foto: sem internet, é ela que aparece.
const cara = (nome, cor, foto) => el('span', { class: 'cara', style: '--c:' + tons[cor % tons.length], 'aria-hidden': 'true' }, nome ? [...nome][0].toUpperCase() : icone('pessoa'), foto && el('img', { src: foto, alt: '', draggable: 'false', onerror: e => e.target.remove() }) || '');
// O que aparece em "Lendo agora": o título que a pessoa escolheu ou o último que abriu.
const vitrine = () => { const lidos = vivos().filter(l => l.lidoEm || l.progresso >= 1).sort((a, b) => b.lidoEm - a.lidoEm); return lidos.find(l => l.id === diario.mostra?.id) || lidos.find(l => l.progresso < 1) || lidos[0]; };
const fraseDe = l => diario.frases?.[l.id] || '';
function secaoLendo() {
  const l = vitrine(), cab = el('div', { class: 'cab' }, el('h2', {}, 'Lendo agora'), l && el('button', { class: 'mais', onclick: trocarVitrine }, 'Trocar'));
  if (!l) return el('section', { class: 'lendo' }, cab, el('p', { class: 'nota' }, 'Abra um livro ou HQ e ele aparece aqui, pronto para mostrar aos amigos.'));
  const frase = fraseDe(l);
  return el('section', { class: 'lendo' }, cab, el('article', {}, capa(l, { onclick: () => lerLivro(l) }), el('div', {},
    el('h3', {}, l.titulo), l.autor && el('p', { class: 'nota' }, l.autor), frase && el('p', {}, `“${frase}”`), el('p', { class: 'nota' }, andou(l)), trilha(l),
    el('button', { class: 'forte', onclick: () => mostrar(l) }, 'Mostrar aos amigos'))),
    el('p', { class: 'nota' }, 'Só sai daqui o que você compartilhar.'));
}
function trocarVitrine() {
  const lista = vivos().filter(l => l.lidoEm || l.progresso >= 1).sort((a, b) => b.lidoEm - a.lidoEm);
  abrirPainel('O que você quer mostrar?', el('ul', { class: 'grade' }, ...lista.map(l => el('li', {}, capa(l, { 'aria-label': 'Mostrar ' + l.titulo, onclick: () => { diario.mostra = { id: l.id }; guardar(); painel.close(); desenhar(); } }), el('h3', {}, l.titulo)))));
}
// A imagem fica pronta antes do toque em "Enviar": os celulares só deixam compartilhar logo depois do toque.
function mostrar(l) {
  let arquivo = null, vez = 0, url = null, espera, comProgresso = l.progresso < 1;
  const img = el('img', { class: 'cartao', alt: 'Cartão de leitura de ' + l.titulo }), frase = el('input', { class: 'campo', id: 'frase', maxlength: 90, placeholder: 'O que está achando?', 'aria-label': 'Uma frase sobre a leitura', autocomplete: 'off' });
  const enviar = el('button', { class: 'forte', disabled: '' }, icone('insta'), 'Instagram e outros apps'), salvar = el('button', { disabled: '' }, 'Salvar imagem');
  frase.value = fraseDe(l);
  const refazer = async () => {
    const v = ++vez; enviar.disabled = salvar.disabled = true;
    try {
      const b = await fazerCartao({ titulo: l.titulo, autor: l.autor, capa: await capaBoa(l), nome: diario.nome, cor: tons[diario.cor % tons.length], frase: frase.value.trim(), progresso: comProgresso ? l.progresso : null, terminou: l.progresso >= 1 });
      if (v !== vez) return;
      arquivo = new File([b], 'lendo-agora.jpg', { type: 'image/jpeg' }); if (url) URL.revokeObjectURL(url); img.src = url = URL.createObjectURL(b);
      enviar.disabled = salvar.disabled = false; enviar.hidden = !navigator.canShare?.({ files: [arquivo] });
      salvar.classList.toggle('forte', enviar.hidden);
    } catch (e) { console.error(e); avisar('Não consegui fazer a imagem deste título.'); }
  };
  frase.oninput = () => { (diario.frases ||= {})[l.id] = frase.value.trim(); if (!frase.value.trim()) delete diario.frases[l.id]; guardar(); enviar.disabled = salvar.disabled = true; vez++; clearTimeout(espera); espera = setTimeout(refazer, 350); };
  enviar.onclick = async () => { try { await navigator.share({ files: [arquivo] }); } catch (e) { if (e.name !== 'AbortError') avisar('Este navegador não deixou enviar. Segure o dedo na imagem para copiar ou salvar.', null, null, 7000); } };
  salvar.onclick = () => el('a', { href: url, download: 'lendo-agora.jpg' }).click();
  painel.addEventListener('close', () => { vez++; clearTimeout(espera); if (url) URL.revokeObjectURL(url); if (!livro) desenhar(); }, { once: true });
  abrirPainel(l.progresso >= 1 ? 'Contar que terminei' : 'Mostrar aos amigos', img, bloco('Uma frase, se quiser', frase),
    l.progresso < 1 && bloco('Mostrar quanto já li', simNao(comProgresso, v => { comProgresso = v; refazer(); })),
    el('div', { class: 'acoes' }, enviar, salvar), el('p', { class: 'nota' }, 'No celular, também dá para segurar o dedo na imagem e salvar.'));
  refazer();
}
// Na conta de quem usa vulgo o e-mail é interno: mostra só o vulgo.
const quemEntrou = c => c.email.endsWith('@example.com') ? c.email.split('@')[0] : c.email;
const pintarFotos = (...outros) => [...outros, $('b-perfil')].forEach(o => o.replaceChildren(cara(diario.nome, diario.cor, diario.foto)));
function editarPerfil() {
  const arq = el('input', { type: 'file', accept: 'image/*', class: 'oculto', tabindex: -1, 'aria-label': 'Escolher foto' }), erro = el('p', { class: 'erro', role: 'alert' }), ver = el('div', { class: 'foto ver-foto' }), b = el('button', { onclick: () => arq.click() }, icone('camera'), 'Trocar foto');
  const pinta = () => pintarFotos(ver);
  arq.onchange = async () => { const f = arq.files[0]; arq.value = ''; if (!f) return; erro.textContent = ''; b.disabled = true; b.lastChild.data = 'Enviando…'; try { diario.foto = await trocarFoto(f); guardar(); pinta(); som('pronto'); avisar('Foto trocada.'); } catch (e) { erro.textContent = e.message; } b.disabled = false; b.lastChild.data = 'Trocar foto'; };
  const nome = el('input', { class: 'campo', id: 'meu-nome', maxlength: 24, placeholder: 'Seu nome ou apelido', 'aria-label': 'Seu nome ou apelido', autocomplete: 'off', enterkeyhint: 'done' }); nome.value = diario.nome; nome.oninput = () => { diario.nome = nome.value.trim(); guardar(); salvarPerfil(); pinta(); };
  const cor = el('button', { onclick: () => { diario.cor = (diario.cor + 1) % tons.length; guardar(); salvarPerfil(); pinta(); } }, icone('paleta'), 'Trocar a cor');
  abrirPainel('Editar perfil', ver, el('div', { class: 'acoes ed-foto' }, contaAtual() && b, !diario.foto && cor), contaAtual() && el('p', { class: 'nota' }, 'É a foto da sua Conta Crocô Studios: trocou aqui, trocou em todos os apps.'), arq, erro,
    el('form', { class: 'acoes', onsubmit: e => { e.preventDefault(); painel.close(); } }, nome, el('button', { class: 'forte' }, 'Pronto'))); pintarFotos(ver);
}
// O nome de verdade, para o app falar com a pessoa. Pergunta uma vez; quem fecha é lembrado dali a uma semana.
// Conta nova ou primeira vez no app: a pessoa diz do que gosta e o que já leu. Quem já tem isso na conta não é perguntado de novo.
const verGosto = () => abrirPersonalizar({ el, icone, diario, catalogo: todas, aoMudar: () => { daVezNoCartaz = []; guardar(); sincronizar(); desenhar(); } });
let perguntando; const personalizar = () => perguntando ||= (async () => { if (contaAtual()) await Promise.race([sincronizar(), new Promise(ok => setTimeout(ok, 4000))]); if (!diario.gosta && !livro && !painel.open && meuGosto().sinais < 4) await verGosto(); })().finally(() => { perguntando = null; });
async function comoSeChama() {
  if (!contaAtual() || diario.nomeado === contaAtual().email || Date.now() - (diario.pediuNome || 0) < 7 * 864e5) return; await sincronizar();
  if (!contaAtual() || diario.nomeado === contaAtual().email || livro || document.querySelector('dialog[open]')) return; diario.pediuNome = Date.now(); guardar();
  const n = el('input', { class: 'campo', id: 'nome-real', maxlength: 24, placeholder: 'Seu primeiro nome', 'aria-label': 'Seu primeiro nome', autocomplete: 'given-name', autocapitalize: 'words', enterkeyhint: 'done' }), erro = el('p', { class: 'erro', role: 'alert' });
  abrirPainel('Como você se chama?', el('p', { class: 'nota' }, 'É assim que o Devora fala com você e que as outras pessoas te acham.'), el('form', { class: 'pilha-form', onsubmit: e => { e.preventDefault(); const v = n.value.trim(); if (!v) { erro.textContent = 'Falta o nome.'; return n.focus(); } diario.nome = v; diario.nomeado = contaAtual().email; guardar(); salvarPerfil(); sincronizar(); painel.close(); desenhar(); } }, n, erro, el('button', { class: 'forte' }, 'Pronto'))); n.focus();
}
const abrirPainelMais = () => painelMais({ el, icone, abrirPainel, avisar, escolha, cara, limpar: limparTitulo, mudou: async () => { await atualizarMais(); desenhar(); } });
// O que é o Devora+ e como pedir acesso. Quem já tem vê até quando.
function verMais() {
  const c = contaAtual(), pedido = () => `Quero ler o Devora+! Meu código: ${meuCodigo()}`, n = catalogo.filter(x => x.plus);
  const manda = async () => { try { if (navigator.share) return await navigator.share({ text: pedido() }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(pedido()); avisar('Pedido copiado. É só colar na conversa.'); } catch { avisar('Seu código é ' + meuCodigo(), null, null, 9000); } };
  abrirPainel('Devora+', el('p', {}, 'Livros e quadrinhos exclusivos da Crocô Studios, só para quem tem acesso.'), n.length > 0 && el('div', { class: 'leque-mais', 'aria-hidden': 'true' }, ...n.slice(0, 5).map(x => el('span', { class: 'capa' }, imagemCatalogo(x)))),
    el('p', { class: 'nota' }, `E mais espaço para os seus arquivos: ${Math.round(mais.limites.mais / 1048576)} MB em vez de ${Math.round(mais.limites.normal / 1048576)}.`),
    ...(temMais() ? [el('p', { class: 'nota' }, mais.ate ? `Seu acesso vale até ${new Date(mais.ate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Você tem acesso. É só escolher e ler.')]
      : c ? [bloco('Seu código', el('p', { class: 'codigo' }, meuCodigo()), el('p', { class: 'nota' }, 'O acesso é liberado pela Crocô Studios. Mande este código para pedir o seu.')), el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: manda }, icone('envia'), 'Pedir acesso'), el('button', { onclick: () => atualizarMais().then(() => { if (temMais()) { painel.close(); desenhar(); avisar('Devora+ liberado. Boa leitura!'); } else avisar('Ainda não foi liberado.'); }, e => avisar(e.message)) }, 'Já fui liberado'))]
      : [el('p', { class: 'nota' }, 'Entre com a Conta Crocô Studios para pedir o acesso.'), el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: () => { painel.close(); entrada('entrar'); } }, 'Entrar'))]));
}
const irConfig = t => () => { painel.close(); if (aba !== 'config') { telaConfig = ''; rolagemConfig = 0; irPara('config'); } if (t) abrirConfig(t); };
const linhaPerfil = (i, texto, fn) => el('button', { onclick: fn }, icone(i), el('span', {}, texto), icone('dir'));
const verAjuda = () => abrirPainel('Ajuda', el('div', { class: 'linhas-perfil' }, linhaPerfil('toque', 'Ver o tutorial', () => { painel.close(); tutorial(); }), podeInstalar() && linhaPerfil('apps', 'Colocar o Devora na tela inicial', irConfig('instalar')) || '', linhaPerfil('manda', 'Enviar comentários', irConfig('comentarios')), linhaPerfil('info', 'Sobre o Devora', irConfig('sobre'))));
function trocarSenha() {
  const campo = (id, nome, ac) => el('input', { class: 'campo', id, type: 'password', placeholder: nome, 'aria-label': nome, autocomplete: ac }), a = campo('senha-atual', 'Senha de agora', 'current-password'), n = campo('senha-nova', 'Senha nova', 'new-password'), erro = el('p', { class: 'erro', role: 'alert' }), b = el('button', { class: 'forte' }, 'Guardar senha');
  abrirPainel('Trocar a senha', el('p', { class: 'nota' }, 'Ela vale em todos os apps da Crocô Studios.'), el('form', { class: 'pilha-form', onsubmit: async e => { e.preventDefault(); if (n.value.length < 8) { erro.textContent = 'A senha nova precisa de 8 letras ou números, no mínimo.'; return n.focus(); }
    erro.textContent = ''; b.disabled = true; try { await entrar(contaAtual().email, a.value); await novaSenha(n.value); painel.close(); avisar('Senha trocada.'); } catch (x) { erro.textContent = x.message; } b.disabled = false; } }, a, n, erro, b)); a.focus();
}
const perguntarApagar = () => abrirPainel('Apagar seu perfil do Devora?', el('p', {}, 'Seu perfil, amigos, momentos e os livros guardados na conta somem e não voltam. Os livros baixados neste aparelho e a sua conta Crocô Studios ficam como estão.'), el('div', { class: 'acoes' }, el('button', { class: 'perigo', onclick: async () => { try { await apagarTudo(); await apagarConta();  await sairDaConta(); await atualizarSocial(); painel.close(); desenhar(); if (soComConta) entrada('inicio'); else avisar('Perfil do Devora apagado.'); } catch (e) { retomar(); avisar(e.message); } } }, 'Apagar de vez'), el('button', { onclick: () => painel.close() }, 'Deixa como está')));
const emMb = b => (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: b < 10485760 ? 1 : 0 }), QUASE = .8;
const barraEspaco = e => el('div', { class: 'barra-espaco' + (e.usado >= e.limite * QUASE ? ' alta' : ''), 'aria-hidden': 'true' }, el('i', { style: `width:${Math.min(100, e.usado / e.limite * 100)}%` }));
function medida() {
  const n = el('p', { class: 'nota', id: 'espaco' }, 'Vendo o espaço usado…'), d = el('div', { class: 'medida' }, n);
  espaco().then(e => { d.prepend(barraEspaco(e)); n.textContent = `Seus arquivos usam ${emMb(e.usado)} de ${emMb(e.limite)} MB. O que já vem no Devora não conta, e o que passar disso continua abrindo neste aparelho.` + (temMais() || !catalogo.some(c => c.plus) ? '' : ` No Devora+ são ${emMb(mais.limites.mais)} MB.`) + (e.usado >= e.limite * QUASE ? ' Para liberar espaço, desligue “Guardar meus livros na conta” ou tire alguns livros.' : ''); }, () => { d.hidden = true; }); return d;
}
// Avisa uma vez quando está quase cheio e outra quando acabou. Espera a pessoa sair da leitura.
let esperaEspaco;
function avisarEspaco(e) {
  clearTimeout(esperaEspaco); const eu = contaAtual()?.id, nivel = e.cheio ? 2 : e.usado >= e.limite * QUASE ? 1 : 0, antes = diario.avisoEspaco?.dono === eu ? diario.avisoEspaco.nivel : 0;
  if (!eu) return; if (nivel <= antes) { if (!nivel && antes) { diario.avisoEspaco = null; guardar(); } return; }
  if (livro || document.querySelector('dialog[open]') || document.hidden) return void (esperaEspaco = setTimeout(avisarEspaco, 3000, e));
  diario.avisoEspaco = { dono: eu, nivel }; guardar(); const geral = e.cheio && !e.cabe && e.usado < e.limite;
  abrirPainel(geral ? 'Sem lugar para cópias agora' : e.cheio ? 'Não coube na sua conta' : 'Sua conta está quase cheia', barraEspaco(e), el('p', {}, `Você está usando ${emMb(e.usado)} de ${emMb(e.limite)} MB.`),
    el('p', {}, geral ? 'O servidor do Devora encheu por enquanto. Você consegue ler o que adicionou, mas só neste aparelho: ele não aparece nos outros.' : e.cheio ? 'Você consegue ler o que adicionou, mas só neste aparelho: ele não aparece nos outros.' : 'Quando encher, você ainda pode adicionar e ler, mas só no aparelho em que adicionou: o livro novo não aparece nos outros.'),
    el('p', {}, 'Para tirar as cópias do servidor, vá em Sua conta e desligue “Guardar meus livros na conta”. Você continua lendo tudo o que está neste aparelho, só que apenas nele.'),
    el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: verConta }, 'Abrir Sua conta'), el('button', { onclick: () => painel.close() }, 'Agora não')));
}
// Desligou a chave: pergunta se as cópias que já estão na conta também saem.
async function mudarNuvem(v) {
  mudarPref('nuvem', v); if (v) return void voltarCopias(); const ls = await copias(); if (!ls.length || prefs.nuvem !== false || !painel.open) return;
  const longe = livros.filter(l => l.longe && l.enviado && !l.catalogo).length, erro = el('p', { class: 'erro', role: 'alert' }), peso = ls.reduce((n, l) => n + (l.tamanho || 0), 0);
  abrirPainel('Tirar também as cópias do servidor?', el('p', {}, `${ls.length === 1 ? 'Uma cópia sai' : ls.length + ' cópias saem'} do servidor${peso ? ` e ${ls.length === 1 ? 'libera' : 'liberam'} uns ${emMb(peso)} MB` : ''}. Você continua lendo tudo, mas só neste aparelho.`),
    el('p', {}, 'Nos seus outros aparelhos, só abre o que já foi baixado lá. E, se você apagar o app ou trocar de aparelho, esses arquivos não voltam.'),
    longe > 0 && el('p', {}, longe === 1 ? '1 livro só existe na conta, então ele fica lá.' : `${longe} livros só existem na conta, então eles ficam lá.`), erro,
    el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Tirando…'; try { await soltarCopias(); diario.avisoEspaco = null; guardar(); verConta(); avisar('Pronto, as cópias saíram e o espaço voltou.'); } catch (x) { erro.textContent = x.message; b.disabled = false; b.textContent = 'Tirar as cópias'; } } }, 'Tirar as cópias'), el('button', { onclick: verConta }, 'Deixar na conta')));
}
// Tira vários de uma vez: daqui, da conta e dos outros aparelhos.
function limpeza() {
  const itens = [...vivos()].sort((a, b) => (b.tamanho || 0) - (a.tamanho || 0)), sai = new Set(), vai = el('button', { class: 'perigo', disabled: true }), conta = () => { vai.disabled = !sai.size; vai.textContent = sai.size ? `Tirar ${sai.size}` : 'Escolha o que sai'; todos.textContent = sai.size === itens.length ? 'Desmarcar todos' : 'Marcar todos'; };
  const bs = itens.map(l => { const b = el('button', { class: 'linha-cfg', 'aria-pressed': 'false', onclick: () => { sai.has(l) ? sai.delete(l) : sai.add(l); b.setAttribute('aria-pressed', String(sai.has(l))); conta(); } }, el('span', {}, l.titulo, el('small', {}, [l.tipo === 'hq' ? 'HQ' : 'Livro', l.tamanho && (l.tamanho / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB', l.progresso > 0 && l.progresso < 1 && `lido até ${Math.round(l.progresso * 100)}%`].filter(Boolean).join(', '))), icone('certo')); return b; });
  const todos = el('button', { onclick: () => { const v = sai.size !== itens.length; sai.clear(); if (v) itens.forEach(l => sai.add(l)); bs.forEach(b => b.setAttribute('aria-pressed', String(v))); conta(); } }); conta();
  vai.onclick = () => abrirPainel(sai.size === 1 ? 'Tirar 1 título?' : `Tirar ${sai.size} títulos?`, el('p', {}, 'Saem deste aparelho, da sua conta e dos seus outros aparelhos, com as marcas e o lugar da leitura. Não dá para desfazer.'), el('div', { class: 'acoes' }, el('button', { class: 'perigo', onclick: async e => {
    e.currentTarget.disabled = true; for (const l of sai) { apagarDaConta(l); await db.remover(l.id); } livros = livros.filter(l => !sai.has(l)); painel.close(); desenhar(); avisar('Pronto, saíram. O espaço da conta já vai liberando.'); } }, 'Tirar de vez'), el('button', { onclick: limpeza }, 'Voltar')));
  abrirPainel('Tirar vários livros', el('p', { class: 'nota' }, 'Os maiores aparecem primeiro.'), todos, el('div', { class: 'cartao-cfg' }, ...bs), vai);
}
const verConta = () => abrirPainel('Sua conta', el('div', { class: 'dado' }, el('small', {}, 'Conta Crocô Studios'), el('b', {}, quemEntrou(contaAtual()))),
  el('div', { class: 'linhas-perfil' }, linhaPerfil('cadeado', 'Trocar a senha', trocarSenha), linhaPerfil('gente', 'Pessoas bloqueadas', () => verBloqueados({ abrirPainel, cara, avisar }))),
  el('div', { class: 'cartao-cfg' }, chave('', '', 'Mostrar aos amigos o que estou lendo', 'Só amigos aceitos veem o título e quanto falta', diario.mostraLeitura, v => { diario.mostraLeitura = v; guardar(); salvarPerfil(); if (!v) pararDeMostrar(); }), chave('', '', 'Aparecer na busca', 'Quem tem conta te acha pelo nome e vê sua foto e seu top', diario.naBusca !== false, v => { diario.naBusca = v; guardar(); salvarPerfil(); })),
  el('div', { class: 'cartao-cfg' }, chave('', '', 'Guardar meus livros na conta', 'O que você adiciona, onde parou, marcas e estantes aparecem nos seus outros aparelhos', prefs.nuvem !== false, mudarNuvem)), medida(),
  el('p', { class: 'nota' }, 'Só você vê os seus arquivos. Do catálogo, contamos quais obras são lidas para montar o Top 10, sem mostrar quem leu.'),
  livros.length > 0 && el('button', { onclick: limpeza }, icone('estante'), 'Tirar vários livros'),
  el('button', { class: 'perigo', onclick: perguntarApagar }, 'Apagar perfil do Devora'));
const perguntarSair = () => abrirPainel('Sair da conta?', el('p', {}, 'Os livros baixados continuam neste aparelho. Para voltar, é só entrar de novo.'), el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: async () => { painel.close(); await sairDaConta(); await atualizarSocial(); await maisDaConta(); desenhar(); if (soComConta) entrada('entrar'); else avisar('Você saiu da conta. Seus livros continuam aqui.'); } }, 'Sair'), el('button', { onclick: () => painel.close() }, 'Ficar')));
function cartaoPerfil() {
  const c = contaAtual(), foto = el('button', { class: 'foto', 'aria-label': 'Editar perfil: foto e nome', onclick: editarPerfil }); pintarFotos(foto);
  return el('section', { id: 's-conta', class: 'cartao-perfil' }, el('button', { id: 'editar-perfil', 'aria-label': 'Editar perfil', onclick: editarPerfil }, icone('lapis')), foto, el('h2', {}, diario.nome || 'Seu perfil'),
    ...(c ? [el('p', { class: 'nota' }, icone('certo'), el('span', {}, quemEntrou(c)))]
      : !contaAberta() ? [el('p', { class: 'nota' }, 'Em breve, uma conta com o seu e-mail. Ler continua funcionando sem ela.')]
      : [el('p', { class: 'nota' }, 'Entre com a Conta Crocô Studios para encontrar amigos e postar momentos.'), el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: () => entrada('entrar') }, 'Entrar'), el('button', { onclick: () => entrada('criar') }, 'Criar conta'))]));
}
// Curtidos e Ler depois, em fileira, com "Ver tudo" quando não cabe.
function fileiraPerfil(e, nome) {
  const ls = naEstante(e); if (!ls.length) return [];
  return [el('section', { class: 'vitrine' }, el('div', { class: 'cab' }, el('h2', {}, nome), ls.length > 2 && el('button', { class: 'mais', onclick: () => irPara('estante', e.id) }, 'Ver tudo', icone('dir'))), correr(el('ul', { class: 'trilho' }, ...ls.slice(0, 12).map(x => el('li', {}, el('button', { class: 'capa', 'aria-label': (noCatalogo(x) ? 'Ver ' : 'Abrir ') + x.titulo, onclick: () => noCatalogo(x) ? ficha(x) : lerLivro(x) }, figura(x)), el('h3', {}, x.titulo)))))) ];
}
function desenharPerfil() {
  const r = resumo(), [depois, curtidos] = prontas();
  $('a-perfil').replaceChildren(cartaoPerfil(),
    el('section', { class: 'tracos' }, ...[[tempo(r.s), 'lendo'], [r.p, 'páginas'], [vivos().filter(l => l.progresso >= 1).length, 'terminados'], [r.seguidos, r.seguidos === 1 ? 'dia seguido' : 'dias seguidos']].map(([n, t]) => el('div', {}, el('b', {}, String(n)), t))),
    secaoTop(), secaoLendo(), ...fileiraPerfil(curtidos, 'Você curtiu'), ...fileiraPerfil(depois, 'Ler depois'),
    el('nav', { class: 'linhas-perfil', 'aria-label': 'Conta e ajustes' }, linhaPerfil('coracao', 'Do que você gosta', verGosto), linhaPerfil('engrenagem', 'Configurações', irConfig()), contaAtual() ? linhaPerfil('pessoa', 'Sua conta', verConta) : '', mais.dono ? linhaPerfil('balao', 'Comentários denunciados', () => verDenuncias({ abrirPainel, avisar })) : '', mais.dono ? linhaPerfil('foguete', 'Painel do Devora', abrirPainelMais) : catalogo.some(c => c.plus) ? linhaPerfil('estrela', 'Devora+', verMais) : '', linhaPerfil('ajuda', 'Ajuda', verAjuda), contaAtual() ? linhaPerfil('sair', 'Sair da conta', perguntarSair) : ''));
}
/* Conta por e-mail: código de 6 números, sem senha para esquecer. */

/* ---------- Amigos ---------- */
// O código é da pessoa para sempre: quando houver servidor, é por ele que os amigos se encontram.
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function meuCodigo() { if (!diario.codigo) { diario.codigo = [...crypto.getRandomValues(new Uint8Array(8))].map(n => LETRAS[n % 32]).join(''); guardar(); } return diario.codigo.replace(/(.{4})/, '$1-'); }
const amigos = () => (diario.amigos ||= []);
const convite = () => `${diario.nome ? 'Sou ' + diario.nome + '. ' : ''}Me adiciona no Devora! ${meuLink()}`;
const meuLink = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?amigo=${meuCodigo().replace('-', '')}`;
async function convidar() {
  try { if (navigator.share) return await navigator.share({ text: convite() }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(convite()); avisar('Link copiado. É só colar na conversa.'); } catch { avisar('Seu código é ' + meuCodigo(), null, null, 9000); }
}
function adicionarAmigo() {
  const cod = el('input', { class: 'campo', id: 'codigo-amigo', placeholder: 'Link ou código do amigo', 'aria-label': 'Código do amigo', autocomplete: 'off', autocapitalize: 'characters' }), nome = el('input', { class: 'campo', id: 'nome-amigo', maxlength: 24, placeholder: 'Nome do amigo', 'aria-label': 'Nome do amigo', autocomplete: 'off' }), erro = el('p', { class: 'nota', role: 'alert' });
  const ler = () => { const k = cod.value.match(/[?&]amigo=([A-HJ-NP-Z2-9]{8})/i); if (k) return k[1].toUpperCase(); const m = cod.value.toUpperCase().match(/(?:^|[^A-Z0-9])([A-HJ-NP-Z2-9]{4})[-\s]?([A-HJ-NP-Z2-9]{4})\s*$/); return m && m[1] + m[2]; };
  cod.oninput = () => { const m = cod.value.match(/Sou (.{1,24}?)\. Me adiciona/); if (m && !nome.value) nome.value = m[1]; };
  const f = el('form', { class: 'acoes', onsubmit: async e => { e.preventDefault(); const c = ler(), n = nome.value.trim(), ligada = social.ligada();
    const problema = !c ? 'Esse código não está completo. Ele tem 8 letras e números, como K7F2-9QXB.' : c === diario.codigo ? 'Esse é o seu próprio código.' : (ligada ? social.amigos : amigos()).some(a => a.codigo === c) ? 'Essa pessoa já está nos seus amigos.' : !n && !ligada ? 'Falta o nome do amigo.' : '';
    if (problema) return void (erro.textContent = problema);
    if (ligada) { try { const r = await pedirAmizade(c); if (r === 'nao_achei') return void (erro.textContent = 'Não achei ninguém com esse código. Confira com seu amigo.'); await atualizarSocial(); painel.close(); desenhar(); return avisar(r === 'amigos' ? 'Pronto, vocês são amigos!' : 'Pedido enviado. Quando a pessoa aceitar, ela aparece aqui.'); } catch (x) { return void (erro.textContent = x.message); } }
    amigos().push({ codigo: c, nome: n, cor: LETRAS.indexOf(c[0]) % tons.length }); guardar(); painel.close(); desenhar(); avisar(`${n} está nos seus amigos.`); } }, cod, !social.ligada() && nome, erro, el('button', { class: 'forte' }, 'Adicionar'));
  abrirPainel('Adicionar amigo', el('p', {}, 'Mande seu link. Quem abrir vê seu perfil e já pode te adicionar.'), el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: convidar }, icone('envia'), 'Mandar meu link')), social.ligada() && el('div', { class: 'linhas-perfil' }, el('button', { onclick: () => { painel.close(); genero = 'Pessoas'; irPara('busca'); $('busca').focus(); } }, icone('lupa'), el('span', {}, 'Procurar pelo nome'), icone('dir'))), bloco('Recebeu um link ou código?', f), el('p', { class: 'nota' }, 'Seu código é ' + meuCodigo() + '.'));
}
// O perfil de alguém, vindo da busca ou de um link.
function verPessoa(p) {
  const alvo = el('div', { class: 'acoes' }), faz = (fn, frase, laco) => async e => { e.currentTarget.disabled = true; try { const r = await fn(); if (r === 'nao_achei') throw new Error('Essa pessoa não está recebendo pedidos.'); p.laco = r === 'amigos' ? 'amigos' : laco; await atualizarSocial(); achadas.q = achadas.indo = ''; avisar(r === 'amigos' ? 'Pronto, vocês são amigos!' : frase); if (alvo.isConnected) pinta(); if (['gente', 'busca'].includes(aba)) desenhar(); } catch (x) { avisar(x.message); if (alvo.isConnected) pinta(); } };
  const pinta = () => alvo.replaceChildren(...(p.laco === 'amigos' ? [el('p', { class: 'nota' }, 'Vocês são amigos.'), el('button', { class: 'perigo', onclick: faz(() => desfazerAmizade(p.id), `${p.nome} saiu dos seus amigos.`, '') }, 'Tirar dos amigos')]
    : p.laco === 'pedi' ? [el('button', { onclick: faz(() => desfazerAmizade(p.id), 'Pedido cancelado.', '') }, 'Cancelar pedido')]
    : p.laco === 'pediu' ? [el('button', { class: 'forte', onclick: faz(() => aceitar(p.id), 'Pronto, vocês são amigos!', 'amigos') }, 'Aceitar pedido')]
    : [el('button', { class: 'forte', onclick: faz(() => p.cod ? pedirAmizade(p.cod) : pedirPara(p.id), 'Pedido enviado.', 'pedi') }, icone('mais'), 'Adicionar')]));
  pinta(); abrirPainel(p.nome, el('div', { class: 'pessoa' }, cara(p.nome, p.cor, p.foto), el('h3', {}, p.nome), alvo),
    p.top.length ? el('section', {}, el('h3', {}, p.top.length > 1 ? `Top ${p.top.length}` : 'Favorito'), fileiraTop(p.top)) : el('p', { class: 'nota' }, `${p.nome} ainda não montou o top.`));
}
// Chegou por um link de amigo: o código espera a pessoa entrar na conta, mesmo que ela saia para confirmar o e-mail.
{ const c = new URLSearchParams(location.search).get('amigo'); if (c) { if (/^[A-HJ-NP-Z2-9]{8}$/i.test(c)) try { localStorage.setItem('croco-link', c.toUpperCase()); } catch {} history.replaceState(history.state, '', location.pathname + location.hash); } }
async function abrirLink() {
  const c = localStorage.getItem('croco-link'); if (!c || !social.ligada() || livro || document.querySelector('dialog[open]')) return;
  try { const p = c === diario.codigo ? null : await doLink(c); localStorage.removeItem('croco-link'); if (c === diario.codigo) return avisar('Esse link é o seu. Mande para um amigo.'); if (!p) return avisar('Esse link não vale mais.'); if (!livro && !document.querySelector('dialog[open]')) verPessoa({ ...p, cod: c }); } catch (e) { console.warn('Link de amigo: tento depois.', e.message); }
}
let buscouGente = 0;
const amigoLocal = a => abrirPainel(a.nome, el('div', { class: 'ficha' }, cara(a.nome, a.cor, a.foto), el('div', {}, el('p', { class: 'codigo' }, a.codigo.replace(/(.{4})/, '$1-')), el('p', { class: 'nota' }, social.ligada() ? 'Quando ' + a.nome + ' postar um momento, ele aparece aqui.' : 'O que ' + a.nome + ' está lendo aparece aqui quando a comunidade ligar.'))),
  social.tops?.get(a.id)?.length ? el('section', {}, el('h3', {}, 'Top de ' + a.nome), fileiraTop(social.tops.get(a.id))) : null,
  el('div', { class: 'acoes' }, el('button', { class: 'perigo', onclick: async () => {
    if (a.id) { try { await desfazerAmizade(a.id); painel.close(); desenhar(); avisar(`${a.nome} saiu dos seus amigos.`); } catch (e) { avisar(e.message); } return; }
    const i = amigos().indexOf(a); amigos().splice(i, 1); guardar(); painel.close(); desenhar(); avisar(`${a.nome} saiu dos seus amigos.`, 'Desfazer', () => { amigos().splice(i, 0, a); guardar(); desenhar(); }); } }, 'Tirar dos amigos')));
function desenharGente() {
  if (social.ligada() && Date.now() - buscouGente > 20000) { buscouGente = Date.now(); atualizarSocial().then(trazerNotas).then(() => { if (aba === 'gente' && !painel.open) desenhar(); }, e => { if (aba === 'gente') avisar(e.message); }); }
  const meus = meusMomentos(), lista = social.ligada() ? social.amigos : amigos(), de = a => social.momentos.filter(m => m.pessoa === a.id), ordem = [...lista].sort((a, b) => (de(b).length > 0) - (de(a).length > 0));
  const roda = (classe, f, nome, fn, rotulo) => el('li', {}, el('button', { class: classe, 'aria-label': rotulo, onclick: fn }, f, nome));
  const lendo = social.lendo.map(l => ({ l, a: social.amigos.find(a => a.id === l.pessoa) })).filter(x => x.a);
  $('a-gente').replaceChildren(
    el('section', { id: 's-momentos' }, el('div', { class: 'cab' }, el('h2', {}, 'Momentos'), el('button', { class: 'mais', onclick: novoMomento }, icone('mais'), 'Novo momento')), el('ul', { class: 'trilho amigos' },
      roda('anel' + (meus.length ? ' tem' + (meus.every(visto) ? ' ja' : '') : ' vazio'), el('span', { class: 'aro' }, cara(diario.nome, diario.cor, diario.foto), !meus.length && el('i', {}, icone('mais'))), 'Você', () => meus.length ? abrirMomentos('eu') : novoMomento(), meus.length ? 'Ver seus momentos' : 'Postar um momento'),
      ...ordem.map(a => { const ms = de(a); return roda('anel' + (ms.length ? ' tem' + (ms.every(visto) ? ' ja' : '') : ''), el('span', { class: 'aro' }, cara(a.nome, a.cor, a.foto)), a.nome, () => ms.length ? abrirMomentos(a.id) : amigoLocal(a), ms.length ? 'Ver os momentos de ' + a.nome : null); }),
      roda('', el('span', { class: 'aro' }, el('span', { class: 'cara mais-um' }, icone('gente'))), 'Adicionar', adicionarAmigo)),
      !meus.length && el('p', { class: 'nota' }, 'Lendo algo bom? Toque no meio da página e em compartilhar para mostrar um trecho. O momento some em um dia.')),
    social.pedidos.length ? el('section', { id: 's-pedidos' }, el('h2', {}, 'Querem ser seus amigos'), el('ul', { class: 'achados' }, ...social.pedidos.map(p => el('li', {}, cara(p.nome, p.cor, p.foto), el('strong', {}, p.nome), el('button', { class: 'forte', onclick: () => aceitar(p.id).then(desenhar, e => avisar(e.message)) }, 'Aceitar'), el('button', { onclick: () => desfazerAmizade(p.id).then(desenhar, e => avisar(e.message)) }, 'Agora não'))))) : '',
    lendo.length ? el('section', { id: 's-amigos-lendo' }, el('h2', {}, 'Amigos lendo agora'), el('ul', { class: 'achados' }, ...lendo.map(({ l, a }) => { const c = obra(l.obra); return linhaDe(c ? imagemCatalogo(c) : el('span', { class: 'sem', style: 'background:#24525c' }, l.titulo), l.titulo, `${a.nome}, ${Math.floor(l.progresso * 100)}% lido`, () => c ? ficha(c) : avisar(`${a.nome} está lendo “${l.titulo}”.`)); }))) : '',
    secaoLendo(),
    el('section', {}, el('article', { class: 'clubes' }, el('h2', {}, 'Clubes de leitura'), el('p', {}, 'Um clube para cada história, com conversa ao vivo e quem está lendo aparecendo nas atividades do Crocord. Abre quando os dois apps se ligarem.'))));
}

/* ---------- Configurações ---------- */
// Endereço que recebe os comentários. Enquanto estiver vazio, a pessoa escolhe por onde mandar.
const CONTATO = '';
const nomesModo = { escuro: 'Escuro', claro: 'Claro', auto: 'Automático' };
const paletas = { croc: ['Croc', '#B6F23C', '#2EC4B6'], abajur: ['Abajur', '#FFD27A', '#F2A65A'], uva: ['Uva', '#F0A6D8', '#B79CF2'], mar: ['Mar', '#7FE3D4', '#7FB4F5'] };
const luzHq = { igual: 'Igual ao app', escuro: 'Sempre escura', claro: 'Sempre clara' };
const abasIniciais = { inicio: 'Início', livro: 'Livros', hq: 'HQs', gente: 'Comunidade' };
const secoesInicio = [['s-leitura', 'Sua leitura'], ['s-continuar', 'Continuar lendo'], ['s-recentes', 'No seu aparelho'], ['vitrines', 'Histórias livres']];
function aplicarVisual() {
  const r = document.documentElement, modo = aba === 'hq' && luzHq[prefs.temaHq] && prefs.temaHq !== 'igual' ? prefs.temaHq : prefs.modoApp, claro = modo === 'claro' || (modo === 'auto' && !matchMedia('(prefers-color-scheme: dark)').matches);
  r.dataset.modo = claro ? 'claro' : 'escuro'; r.dataset.paleta = paletas[prefs.paleta] ? prefs.paleta : 'croc';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', claro ? '#F3EBDD' : '#0E1213'); pintarFora();
}
// A faixa da hora e da bateria pega a cor de trás do app: lendo, fica da cor da página.
function pintarFora() {
  const l = $('leitor'), cor = !l.hidden ? getComputedStyle(l).getPropertyValue('--papel').trim() : ''; document.documentElement.style.background = document.body.style.background = cor;
  if (cor) document.querySelector('meta[name=theme-color]')?.setAttribute('content', cor);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarVisual);
const muda = (k, depois) => v => { mudarPref(k, v); depois?.(); desenhar(); };
const mudarModo = v => { mudarPref('modo', v); livros.forEach(l => { if (l.tipo === 'hq' && l.modoHq) { delete l.modoHq; db.salvarLivro(l); } }); };

// Vibração leve. No iPhone não existe navigator.vibrate: um interruptor escondido faz o toque onde o sistema deixa.
const toque = (() => { const i = el('input', { type: 'checkbox', switch: true, tabindex: -1 }); return el('label', { hidden: true, 'aria-hidden': 'true' }, i); })();
document.body.append(toque);
function vibrar(padrao = 8) { if (!prefs.tatil) return; if (navigator.vibrate) navigator.vibrate(padrao); else toque.click(); }
document.addEventListener('click', e => { if (e.isTrusted && e.target.closest?.('button')) vibrar(); });

let telaConfig = '', rolagemConfig = 0;
const abrirConfig = (t = '') => { if (!telaConfig) rolagemConfig = rolo.scrollTop; telaConfig = t; desenhar(); rolo.scrollTop = t ? 0 : rolagemConfig; $('a-config').querySelector('h2').focus({ preventScroll: true }); };
const quadradinho = (i, cor) => el('span', { class: 'quadradinho q-' + cor }, icone(i));
const linhaCfg = (i, cor, texto, fn, valor) => el('button', { class: 'linha-cfg', onclick: fn }, i && quadradinho(i, cor), el('span', {}, texto), valor && el('em', {}, valor), icone('dir'));
const chave = (i, cor, texto, ajuda, ligado, fn) => el('button', { class: 'linha-cfg', role: 'switch', 'aria-checked': String(!!ligado), onclick: e => { const v = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', v); fn(v); som('liga'); } },
  i && quadradinho(i, cor), el('span', {}, texto, ajuda && el('small', {}, ajuda)), el('i', { class: 'chave' }));
const marcar = (ops, valor, fn) => el('div', { class: 'cartao-cfg', role: 'group' }, ...ops.map(([v, texto, amostra]) => el('button', { class: 'linha-cfg', 'aria-pressed': String(v === valor), onclick: () => { fn(v); } }, amostra, el('span', {}, texto), icone('certo'))));
const grupoCfg = (titulo, ...linhas) => el('section', {}, titulo && el('h3', {}, titulo), el('div', { class: 'cartao-cfg' }, ...linhas));
const soltoCfg = (titulo, ...f) => el('section', {}, el('h3', {}, titulo), el('div', { class: 'cartao-cfg solto' }, ...f));

// Quatro jeitos de virar, cada um com um desenho que mostra o movimento.
const escolhaVirada = fn => { const g = escolha(viradas.map(([v, t]) => [v, t]), prefs.virada, v => { fn(v); som('pagina'); }, 'viradas'); [...g.children].forEach((b, k) => b.prepend(el('span', { class: 'mini m-' + viradas[k][0], 'aria-hidden': 'true' }, el('i'), el('i')))); return el('div', {}, g, calmo.matches && el('p', { class: 'nota' }, 'Seu aparelho está pedindo menos movimento, então as páginas trocam sem animação.')); };
let pedirInstalar = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedirInstalar = e; });
const podeInstalar = () => !!document.querySelector('link[rel=manifest]') && !matchMedia('(display-mode: standalone)').matches;
const telas = {
  '': () => ['Configurações',
    grupoCfg('Leitura', linhaCfg('livro', 'azul', 'Configurações de leitura', () => abrirConfig('leitura')), linhaCfg('grafico', 'lima', 'Estatísticas de leitura', () => abrirConfig('numeros'))),
    grupoCfg('Aparência', linhaCfg('lua', 'uva', 'Tema', () => abrirConfig('tema'), nomesModo[prefs.modoApp]), linhaCfg('sol', 'ambar', 'Luz das HQs', () => abrirConfig('luz'), luzHq[prefs.temaHq] || luzHq.igual), linhaCfg('paleta', 'rosa', 'Cor de destaque', () => abrirConfig('paleta'), (paletas[prefs.paleta] || paletas.croc)[0]), linhaCfg('tela', 'ambar', 'Tela inicial', () => abrirConfig('inicial'))),
    grupoCfg('Geral', linhaCfg('lingua', 'turq', 'Idioma', () => abrirConfig('idioma'), 'Português'), chave('vibra', 'coral', 'Resposta tátil', 'Vibrações leves ao tocar, virar a página ou terminar um livro', prefs.tatil, v => { mudarPref('tatil', v); vibrar(20); }), chave('tela', 'uva', 'Destaques passam sozinhos', 'As histórias do Início trocam a cada 8 segundos', prefs.passaDestaque !== false, v => { mudarPref('passaDestaque', v); recomecar(); }), chave('nota', 'lima', 'Efeitos sonoros', 'Sons curtos ao abrir um livro, curtir ou trocar de aba', prefs.sons, v => mudarPref('sons', v))),
    podeInstalar() && grupoCfg('No celular', linhaCfg('apps', 'turq', 'Colocar o Devora na tela inicial', () => abrirConfig('instalar'))),
    grupoCfg('Suporte', linhaCfg('toque', 'lima', 'Ver o tutorial', tutorial), linhaCfg('manda', 'azul', 'Enviar comentários', () => abrirConfig('comentarios')), linhaCfg('apps', 'uva', 'Nossos outros apps', () => abrirConfig('apps'))),
    grupoCfg('Sobre', linhaCfg('info', 'turq', 'Sobre o Devora', () => abrirConfig('sobre')), linhaCfg('estrela', 'ambar', 'Créditos das obras', () => abrirConfig('creditos')))],
  leitura: () => ['Configurações de leitura',
    soltoCfg('Livros', bloco('Cor da página', escolha(temas, prefs.tema, v => mudarPref('tema', v), 'cores')), bloco('Tamanho da letra', escolha([16, 20, 24, 30, 38].map(n => [n, 'A', `font-size:${n}px`]), prefs.tamanho, v => mudarPref('tamanho', v), 'grupo letras')),
      bloco('Tipo de letra', escolha(letras, prefs.fonte, v => mudarPref('fonte', v))), bloco('Espaço entre linhas', escolha(espacos, prefs.espaco, v => mudarPref('espaco', v)))),
    soltoCfg('Virar a página', escolhaVirada((v) => mudarPref('virada', v)), el('div', { class: 'cartao-cfg' }, chave(null, '', 'Som de papel', 'Um farfalhar ao virar cada página', prefs.somPagina, v => { mudarPref('somPagina', v); som('pagina'); }))),
    soltoCfg('Capa e sinopse', el('div', { class: 'cartao-cfg' }, chave(null, '', 'Procurar na internet', 'Quando o arquivo vem sem sinopse ou com capa ruim. Vai só o nome do livro, nada sobre você.', prefs.procurar, v => { mudarPref('procurar', v); if (v) procurarFaltas(); }))),
    el('section', {}, el('h3', {}, 'HQs'), marcar(modos.map(([v, t]) => [v, el('span', { class: 'dois' }, t, el('small', {}, explica[v]))]), prefs.modo, v => { mudarModo(v); desenhar(); })),
    grupoCfg('', chave(null, '', 'Tocar no balão para aumentar', 'A fala aparece grande na tela', prefs.tocarBalao, v => mudarPref('tocarBalao', v)), chave(null, '', 'Duas páginas lado a lado', 'Em telas largas, para livros e HQs', prefs.colunas && prefs.dupla, v => { mudarPref('colunas', v); mudarPref('dupla', v); })),
    soltoCfg('Clima', blocoSom())],
  numeros: () => ['Estatísticas de leitura', soltoCfg('Tempo por dia', barras(resumo().semana)), soltoCfg('Desde o começo', fatosLeitura())],
  tema: () => ['Tema', marcar(Object.entries(nomesModo), prefs.modoApp, muda('modoApp', aplicarVisual)), el('p', { class: 'nota' }, 'O automático acompanha o aparelho. A cor da página do livro fica em Configurações de leitura.')],
  luz: () => ['Luz das HQs', el('section', {}, el('h3', {}, 'A aba HQs'), marcar(Object.entries(luzHq), prefs.temaHq, muda('temaHq'))),
    el('section', {}, el('h3', {}, 'Durante a leitura'), el('div', { class: 'cartao-cfg' }, ...linhasBrilho(), ...linhasLuz(desenhar))), el('p', { class: 'nota' }, 'Dá para mudar no meio da leitura também: toque no meio da página e depois na engrenagem.')],
  paleta: () => ['Cor de destaque', marcar(Object.entries(paletas).map(([k, [n, a, b]]) => [k, n, el('span', { class: 'quadradinho', style: `background:linear-gradient(135deg,${a},${b})` })]), paletas[prefs.paleta] ? prefs.paleta : 'croc', muda('paleta', aplicarVisual))],
  inicial: () => ['Tela inicial', el('section', {}, el('h3', {}, 'Abrir o app em'), marcar(Object.entries(abasIniciais), prefs.abreEm, muda('abreEm'))),
    grupoCfg('Mostrar no Início', ...secoesInicio.map(([id, nome]) => chave(null, '', nome, '', !prefs.esconde.includes(id), v => mudarPref('esconde', v ? prefs.esconde.filter(x => x !== id) : [...prefs.esconde, id]))))],
  instalar: () => ['Colocar na tela inicial', el('div', { class: 'cartao-cfg solto' }, pedirInstalar ? el('button', { class: 'forte', onclick: async () => { await pedirInstalar.prompt(); pedirInstalar = null; abrirConfig(); } }, 'Instalar o Devora') : null,
    el('p', {}, el('b', {}, 'No iPhone ou iPad'), el('br'), 'Abra este site no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'), el('p', {}, el('b', {}, 'No Android'), el('br'), 'No Chrome, toque nos três pontinhos e em “Adicionar à tela inicial” ou “Instalar app”.')),
    el('p', { class: 'nota' }, 'Ele abre em tela cheia, como um app, e funciona sem internet. No iPhone, os livros que você adicionou no Safari não passam para o app: adicione de novo por lá.')],
  idioma: () => ['Idioma', marcar([['pt', 'Português (Brasil)']], 'pt', () => {}), el('p', { class: 'nota' }, 'Por enquanto o app só fala português. Seus livros podem estar em qualquer língua.')],
  comentarios: () => {
    const t = el('textarea', { class: 'campo', id: 'comentario', rows: 6, maxlength: 2000, placeholder: 'Conta o que achou, o que falta ou o que deu errado', 'aria-label': 'Seu comentário' });
    const manda = async () => { const v = t.value.trim(); if (!v) return void t.focus(); const texto = 'Sobre o Devora: ' + v;
      if (CONTATO) return void (location.href = `mailto:${CONTATO}?subject=${encodeURIComponent('Devora')}&body=${encodeURIComponent(v)}`);
      try { if (navigator.share) return await navigator.share({ text: texto }); } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(texto); avisar('Comentário copiado. É só colar na conversa com a Crocô Studios.'); } catch { t.select(); avisar('Copie o texto selecionado e mande para a Crocô Studios.'); } };
    return ['Enviar comentários', el('div', { class: 'cartao-cfg solto' }, t, el('button', { class: 'forte', onclick: manda }, 'Enviar'))];
  },
  apps: () => ['Nossos outros apps', el('div', { class: 'cartao-cfg solto app-irmao' }, el('img', { src: 'icones/croco-cor.svg', alt: '' }), el('div', {}, el('strong', {}, 'Crocord'), el('p', { class: 'nota' }, 'O lugar de conversar com a turma. Mais para a frente, o que você lê aqui vai poder aparecer lá.')))],
  sobre: () => ['Sobre', el('div', { class: 'cartao-cfg sobre-marca' }, el('img', { src: 'icones/devora.svg', alt: '' }), el('strong', {}, 'devora'), el('p', {}, 'Devora. Livros e HQs.'), el('p', { class: 'estudio' }, el('span', {}, el('img', { src: 'icones/croco-studios.svg', alt: '' })), 'Crocô Studios.'), el('button', { onclick: () => abertura.rodar() }, 'Rever a abertura')), el('p', { class: 'nota' }, $('onde').textContent)],
  creditos: () => ['Créditos das obras', el('div', { class: 'cartao-cfg solto' }, ...todas.filter(c => c.credito).map(c => el('p', {}, el('b', {}, c.titulo), el('br'), c.credito)), el('p', {}, el('b', {}, 'Machado de Assis'), el('br'), 'Textos em domínio público, da edição digital do Ministério da Educação.'), el('p', {}, el('b', {}, 'Aluísio Azevedo, José de Alencar, Lima Barreto, Rider Haggard e Eça de Queirós'), el('br'), 'Textos em domínio público.'), el('p', {}, el('b', {}, 'Capas dos livros'), el('br'), 'Edições antigas em domínio público, digitalizadas pelo Project Gutenberg, Internet Archive e Wikimedia Commons. As desenhadas são da Crocô Studios.'))],
};
function desenharConfig() {
  const [titulo, ...corpo] = telas[telaConfig]();
  $('a-config').replaceChildren(...[el('header', { class: 'topo-cfg' }, el('button', { id: 'sair-config', 'aria-label': 'Voltar', onclick: () => telaConfig ? abrirConfig() : irPara(antesDaConfig) }, icone('esq')), el('h2', { tabindex: -1 }, titulo)), ...corpo].filter(Boolean));
}
$('b-config').onclick = () => { telaConfig = ''; rolagemConfig = 0; irPara('config'); };

let fila = Promise.resolve();
const receber = arquivos => (fila = fila.then(() => receberJa([...arquivos])).catch(e => { console.error(e); avisar('Algo deu errado ao adicionar. Tente de novo.'); }));
const darNome = l => pedirNome('Qual é o nome?', '', v => { l.titulo = v; db.salvarLivro(l); if (livro === l) { $('nome-livro').textContent = document.title = v; } desenhar(); avisar(`Pronto: “${v}”.`); }, true);
async function receberJa(arquivos) {
  if (!arquivos.length) return;
  const grupos = agrupar(arquivos), novos = [], erros = [], pedido = quer; quer = '';
  for (const [i, g] of grupos.entries()) {
    avisar(grupos.length > 1 ? `Adicionando ${i + 1} de ${grupos.length}…` : 'Adicionando…', null, null, 600000);
    try { const r = await importar(g); if (pedido && r.livro.formato === 'pdf') r.livro.tipo = pedido;
      const igual = vivos().find(l => l.longe && !l.catalogo && l.tamanho === r.livro.tamanho && l.formato === r.livro.formato); // a conta já trouxe este: só faltava o arquivo
      if (igual) { if (r.livro.imagens) igual.imagens = r.livro.imagens; delete igual.longe; await db.adicionar(igual, r.arquivo, true); novos.push(igual); desenhar(); continue; }
      await db.adicionar(r.livro, r.arquivo); livros.push(r.livro); novos.push(r.livro); desenhar(); }
    catch (e) { console.error(e); erros.push(e?.name === 'QuotaExceededError' ? 'Faltou espaço no aparelho para guardar este arquivo.' : `${g[0].name}: ${e.message || 'não consegui abrir.'}`); }
  }
  navigator.storage?.persist?.().catch(() => {}); if (novos.length) som('pronto'); setTimeout(procurarFaltas, 1200);
  if (erros.length) avisar(erros.length > 1 ? `${erros.length} arquivos não abriram. ${erros[0]}` : erros[0], null, null, 9000);
  else if (novos.length === 1 && nomeRuim(novos[0].titulo)) { $('aviso').hidden = true; darNome(novos[0]); }
  else avisar(novos.length > 1 ? `${novos.length} itens na estante: ${novos.filter(l => l.tipo === 'livro').length} em Livros, ${novos.filter(l => l.tipo === 'hq').length} em HQs.` : `“${novos[0].titulo}” está na estante, em ${novos[0].tipo === 'hq' ? 'HQs' : 'Livros'}.`, novos.length === 1 && 'Ler agora', () => lerLivro(novos[0]), 7000);
}
// O PC mostra só os arquivos que o app lê. No celular a lista atrapalharia (o iPhone esconde CBZ), então a conferência é depois.
const aceita = { livro: ['.epub', '.pdf', '.txt', '.md'], hq: ['.cbz', '.cbr', '.cb7', '.zip', '.rar', '.7z', '.pdf', '.epub', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'] };
let quer = '';
function escolherArquivo(tipo) { quer = tipo; $('arquivos').accept = matchMedia('(pointer:coarse)').matches ? '' : aceita[tipo].join(); painel.close(); $('arquivos').click(); }
function painelAdicionar() {
  const op = (tipo, ic, nome, texto, formatos) => el('button', { class: 'tipo-arq', onclick: () => escolherArquivo(tipo) }, icone(ic), el('span', {}, el('strong', {}, nome), el('span', {}, texto), el('small', {}, formatos)), icone('dir'));
  const l = op('livro', 'livro', 'Livro', 'Para ler o texto', 'EPUB, PDF, TXT ou MD'), h = op('hq', 'balao', 'HQ, gibi ou mangá', 'Para ler os desenhos', 'CBZ, CBR, CB7, PDF ou imagens');
  abrirPainel('O que você quer adicionar?', ...(aba === 'hq' ? [h, l] : [l, h]), el('p', { class: 'nota' }, 'Arquivos do Kindle (MOBI, AZW) e do Word não abrem aqui. ' + (contaAtual() ? 'O que você adiciona fica na sua conta e aparece nos seus outros aparelhos. Só você vê.' : 'O que você adiciona fica só neste aparelho. Entrando na conta, aparece nos outros também.')));
}
$('adicionar').onclick = painelAdicionar;
$('arquivos').onchange = e => { receber([...e.target.files]); e.target.value = ''; };
let arrasto = 0;
const temArquivo = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (temArquivo(e)) { arrasto++; $('solta').hidden = false; } });
addEventListener('dragleave', e => { if (temArquivo(e) && --arrasto <= 0) { arrasto = 0; $('solta').hidden = true; } });
addEventListener('dragover', e => { if (temArquivo(e)) e.preventDefault(); });
addEventListener('drop', e => { if (!temArquivo(e)) return; e.preventDefault(); arrasto = 0; $('solta').hidden = true; receber([...e.dataTransfer.files]); });

/* ---------- Painéis ---------- */
const painel = $('painel');
function abrirPainel(titulo, ...corpo) {
  $('painel-corpo').replaceChildren(el('div', { class: 'cab' }, el('h2', {}, titulo), el('button', { onclick: () => painel.close() }, 'Fechar')), ...corpo.filter(Boolean));
  painel.classList.remove('folha-cfg', 'alta', 'obra', 'fim'); painel.removeAttribute('aria-label');
  if (!painel.open) painel.showModal(); painel.scrollTop = 0;
}
painel.addEventListener('click', e => { if (e.target === painel) painel.close(); });
painel.addEventListener('close', () => { document.body.append($('aviso')); if (aba === 'perfil') desenharPerfil(); });
const bloco = (t, ...f) => el('section', {}, el('h3', {}, t), ...f);
function escolha(opcoes, valor, fn, classe = 'grupo') {
  const g = el('div', { class: classe, role: 'group' });
  for (const [v, texto, estilo] of opcoes) g.append(el('button', { 'aria-pressed': String(v === valor), style: estilo, onclick: e => {
    [...g.children].forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); fn(v); } }, texto));
  return g;
}
const temas = [['auto', 'Auto'], ['claro', 'Clara', 'background:#fff;color:#0E1213'], ['papel', 'Papel', 'background:#F3EBDD;color:#0E1213'], ['lampada', 'Abajur', 'background:#1b1410;color:#ecd9bd'], ['noite', 'Noite', 'background:#0E1213;color:#F3EBDD']];
const letras = [['literata', 'De livro', 'font-family:Literata'], ['atkinson', 'Bem legível'], ['dislexia', 'Para dislexia', 'font-family:OpenDyslexic;font-size:14px']];
const espacos = [[1.4, 'Pouco'], [1.6, 'Médio'], [1.9, 'Muito']];
const simNao = (v, fn) => escolha([[true, 'Sim'], [false, 'Não']], v, fn);

const ficouAqui = { grande: 'Este arquivo passa de 50 MB, então fica só neste aparelho. O lugar da leitura dele também.', cheio: 'Não coube no espaço da conta. Você consegue ler, mas só neste aparelho.', solto: 'A cópia deste arquivo saiu da sua conta, então ele só abre nos aparelhos que já o têm.' };
// Só o que a pessoa trouxe muda de capa e de nome. O que é do catálogo fica como está.
function editarCapa(l) {
  const cx = el('div', { class: 'troca-capa' }), arq = el('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Imagem da capa' });
  const poe = async (c, quando) => { l.capa = c; l.capaPropria = quando; l.capaV = VERSAO_CAPA; await db.salvarLivro(l); desenha(); desenhar(); };
  arq.onchange = async () => { const f = arq.files[0]; arq.value = ''; if (!f) return; const c = await acharCapa(1, async () => { const b = await capaDe(f), i = new Image(), u = URL.createObjectURL(b); i.src = u; await i.decode(); return { el: i, w: i.naturalWidth, h: i.naturalHeight, fechar: () => URL.revokeObjectURL(u) }; }).then(x => x.capa, () => null); if (!c) return avisar('Não consegui abrir essa imagem. Tente JPG ou PNG.'); await poe(c, Date.now()); avisar('Capa trocada.'); };
  const volta = async () => { try { const a = await db.pegarArquivo(l.id); await poe(a ? (await capaDoArquivo(l, a)).capa : null, -Date.now()); } catch (e) { console.error(e); avisar('Não consegui refazer a capa deste arquivo.'); } };
  const desenha = () => cx.replaceChildren(el('span', { class: 'capa' }, imagemCapa(l)), el('div', { class: 'acoes' }, arq, el('button', { onclick: () => arq.click() }, icone('imagem'), 'Trocar a capa'), l.capaPropria > 0 && !l.longe && el('button', { onclick: volta }, 'Voltar para a original')));
  desenha(); return cx;
}
// Capas guardadas antes eram pequenas: refaz uma por vez, com calma, a partir do arquivo.
let melhorando = false;
async function melhorarCapas() {
  if (melhorando) return; melhorando = true; let mudou = false;
  for (const l of [...livros]) {
    if (l.capa && !l.mini) { await db.gravar(l); mudou = true; }
    if (l.catalogo || l.longe || l.capaPropria > 0 && l.capa || (l.capaV || 0) >= VERSAO_CAPA) continue;
    while (livro || abrindo || document.hidden) await new Promise(ok => setTimeout(ok, 4000));
    try { const a = await db.pegarArquivo(l.id), c = a && await capaDoArquivo(l, a); if (c?.capa) { vestir(l, c); mudou = true; } else if (c) l.capaFraca = true; } catch (e) { console.warn('Capa:', e.message); }
    if (livros.includes(l)) { l.capaV = VERSAO_CAPA; await db.gravar(l); } await new Promise(ok => setTimeout(ok, 150));
  }
  melhorando = false; procurarFaltas();
  if (mudou && !livro && !painel.open) { const t = rolo.scrollTop; desenhar(); rolo.scrollTop = t; }
}
/* O que falta no arquivo (sinopse, capa boa) o app procura sozinho na internet, um por vez. */
const falta = l => !l.catalogo && !l.longe && (!l.info?.sinopse || (l.capaFraca || !l.capa) && !(l.capaPropria > 0)) && !nomeRuim(limparTitulo(l.titulo));
const comoImagem = async b => { const u = URL.createObjectURL(b), i = new Image(); i.src = u; await i.decode(); return { el: i, w: i.naturalWidth, h: i.naturalHeight, fechar: () => URL.revokeObjectURL(u) }; };
async function porCapa(l, url) { const b = await baixarCapa(url), { capa } = await acharCapa(1, () => comoImagem(b)); if (!capa) throw new Error('capa'); l.capa = capa; l.capaPropria = Date.now(); l.capaV = VERSAO_CAPA; delete l.capaFraca; }
function porAchado(l, s, d) { const i = l.info ||= {}; if (s && !i.sinopse) { i.sinopse = s.sinopse; i.fonte = { nome: s.fonte, link: s.link }; } if (d) { i.escritor ||= l.autor || d.autor; l.autor ||= d.autor; i.ano ||= d.ano; if (!i.generos?.length && d.generos.length) i.generos = d.generos; } }
async function procurarPara(l) {
  if (l.infoV !== 1) { const a = await db.pegarArquivo(l.id); l.info = { ...await lerInfo(l, a), ...l.info }; l.infoV = 1; }
  const isbn = l.isbn || l.info?.isbn, autor = l.info?.escritor || l.autor, precisaCapa = (l.capaFraca || !l.capa) && !(l.capaPropria > 0), saga = eDeSaga(l) && !isbn; let e = { capas: [] };
  // Edição solta de HQ quase nunca tem página própria: vale a sinopse da saga. O resto procura pelo título e, se não achar, pela saga.
  if (!saga || precisaCapa) { e = escolherAchado(await procurar({ titulo: l.titulo, autor, isbn })); if (!saga) porAchado(l, e.sinopse, e.dados); }
  const d = !l.info?.sinopse && await achar({ titulo: l.titulo, autor, serie: serieDe(l), tipo: l.tipo }).catch(x => { if (saga) throw x; }); if (d) { porAchado(l, d.sinopse && { sinopse: d.sinopse, fonte: d.fonte, link: d.link }, d); if (d.sinopse && saga) l.info.fonte.saga = true; }
  if (precisaCapa) for (const c of e.capas) try { await porCapa(l, c.capa); break; } catch {}
  if (!d?.falhou) { l.procurou = Date.now(); l.procuraV = 2; } await db.salvarLivro(l); return !!(d || e.sinopse || e.capas.length || e.dados);
}
let procurando = false; const DIAS = 14 * 864e5, recente = l => l.procuraV === 2 && Date.now() - (l.procurou || 0) < DIAS; // o jeito de procurar melhorou: quem ficou sem nada ganha outra chance
async function procurarFaltas() {
  if (procurando || !prefs.procurar || !navigator.onLine) return; procurando = true; let mudou = false, erros = 0;
  for (const l of [...livros]) { if (!falta(l) || recente(l)) continue; while (livro || abrindo || document.hidden) await new Promise(ok => setTimeout(ok, 4000)); if (!livros.includes(l)) continue;
    try { if (await procurarPara(l)) { mudou = true; fichaAberta?.l === l && fichaAberta.pinta(); } } catch (e) { console.warn('Procura:', e.message); if (++erros > 1) break; } await new Promise(ok => setTimeout(ok, 3500)); }
  procurando = false; if (mudou && !livro && !painel.open) { const t = rolo.scrollTop; desenhar(); rolo.scrollTop = t; }
}
// A pessoa escolhe: nome para procurar em cima, achados embaixo.
function procurarNaMao(l) {
  const campo = el('input', { class: 'campo', id: 'procura-nome', 'aria-label': 'Nome para procurar', autocomplete: 'off' }), lista = el('ul', { class: 'achados' }), dica = el('p', { class: 'nota', role: 'status' }); campo.value = limparTitulo(l.titulo); let vez = 0;
  const usa = async (r, so) => { dica.textContent = 'Guardando…'; if (!so && r.sinopse) { (l.info ||= {}).sinopse = ''; } porAchado(l, !so && r.sinopse ? r : null, r); if (r.capa) try { await porCapa(l, r.capa); } catch { dica.textContent = 'Essa capa não abriu. Tente outra.'; if (so) return; } l.procurou = Date.now(); await db.salvarLivro(l); desenhar(); fichaMinha(l); avisar('Pronto, ficou guardado.'); };
  const busca = async () => { const v = ++vez; lista.replaceChildren(); dica.textContent = 'Procurando…'; try { const rs = (await procurar({ titulo: campo.value, autor: '', isbn: '' })).slice(0, 14); if (v !== vez) return; dica.textContent = rs.length ? 'Toque no certo para usar a capa e a sinopse dele.' : 'Não achei nada com esse nome. Tente o nome original ou o do autor.';
      lista.replaceChildren(...rs.map(r => linhaDe(r.capa ? el('img', { src: r.capa, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', { class: 'sem', style: 'background:#24525c' }, 'Só sinopse'), r.titulo, [r.autor, r.ano, r.fonte].filter(Boolean).join(', '), () => usa(r), r.capa && r.sinopse ? el('button', { onclick: () => usa(r, true) }, 'Só a capa') : ''))); } catch { if (v === vez) dica.textContent = 'Não consegui procurar agora. Veja a internet e tente de novo.'; } };
  abrirPainel('Procurar na internet', el('form', { class: 'pilha-form', onsubmit: e => { e.preventDefault(); busca(); } }, campo, el('button', { class: 'forte' }, icone('lupa'), 'Procurar')), dica, lista); painel.classList.add('alta'); busca();
}
// Tudo que mexe no arquivo fica guardado no fim da ficha: capa, nome, coleção, estantes, tirar.
function ajustes(l) {
  const nome = el('input', { class: 'campo', id: 'novo-nome', 'aria-label': 'Nome', autocomplete: 'off' }); nome.value = l.titulo;
  nome.onchange = () => { if (nome.value.trim()) { l.titulo = nome.value.trim(); db.salvarLivro(l); desenhar(); } };
  const col = el('input', { class: 'campo', id: 'nova-colecao', list: 'nomes-colecao', placeholder: 'Nenhuma', 'aria-label': 'Coleção', autocomplete: 'off' }); col.value = serieDe(l);
  col.onchange = () => { l.colecao = col.value.trim(); db.salvarLivro(l); desenhar(); };
  return el('details', { class: 'ajustes' }, el('summary', {}, icone('lapis'), el('span', {}, l.catalogo ? 'Estante, coleção e arquivo' : 'Mudar capa, nome e coleção'), icone('dir')), el('div', { class: 'dentro' }, ...[
    !l.catalogo && bloco('Capa', editarCapa(l)), !l.catalogo && bloco('Nome', nome), !l.catalogo && el('button', { class: 'largo-b', onclick: () => procurarNaMao(l) }, icone('lupa'), 'Procurar capa e sinopse na internet'), !l.catalogo && el('button', { class: 'largo-b', onclick: () => editarInfo(l) }, icone('info'), 'Escrever as informações'),
    bloco('Coleção', col, el('datalist', { id: 'nomes-colecao' }, ...colecoes().map(c => el('option', { value: c.nome })))), blocoEstantes(l),
    !l.catalogo && bloco('O que é?', escolha([['livro', 'Livro'], ['hq', 'HQ']], l.tipo, v => { l.tipo = v; db.salvarLivro(l); desenhar(); })),
    el('div', { class: 'acoes' },
      (l.lidoEm > 0 || l.progresso >= 1) && el('button', { onclick: () => mostrar(l) }, l.progresso >= 1 ? 'Contar que terminei' : 'Mostrar aos amigos'),
      el('button', { onclick: () => { const lido = l.progresso >= 1; l.progresso = lido ? 0 : 1; if (lido) { l.pos = null; l.posTexto = null; l.lidoEm = 0; } db.salvarLivro(l); painel.close(); desenhar(); } }, l.progresso >= 1 ? 'Ler de novo do começo' : 'Marcar como lido'),
      podeTirarDaqui(l) && el('button', { onclick: async () => { await tirarDaqui(l); painel.close(); desenhar(); avisar(`“${l.titulo}” continua na sua conta. Toque nele para baixar de novo.`); } }, 'Liberar espaço aqui'),
      el('button', { class: 'perigo', onclick: () => {
        painel.close(); escondidos.add(l.id); desenhar();
        const t = setTimeout(() => { apagarDaConta(l); db.remover(l.id); livros = livros.filter(x => x !== l); escondidos.delete(l.id); }, 7000);
        avisar(`“${l.titulo}” saiu da estante.`, 'Desfazer', () => { clearTimeout(t); escondidos.delete(l.id); desenhar(); }, 6800);
      } }, l.dono && contaAtual() ? 'Tirar de todos os aparelhos' : 'Tirar da estante')),
    el('p', { class: 'nota' }, [l.formato?.toUpperCase() || (l.catalogo ? '' : 'Imagens'), l.tamanho && (l.tamanho / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'].filter(Boolean).join(', ')),
    ficouAqui[l.ficou] && contaAtual() && el('p', { class: 'nota' }, ficouAqui[l.ficou])].filter(Boolean)));
}
const opcoes = l => { const c = l.catalogo && obra(l.catalogo); return c ? ficha(c) : fichaMinha(l); };
// Leva para a página da coleção, com as capinhas das primeiras edições.
function verColecao(x) {
  const serie = noCatalogo(x) ? x.serie : serieDe(x) || obra(x.catalogo)?.serie, c = serie && colecaoDe(serie, x.tipo); if (!c) return null;
  return el('button', { class: 'ver-colecao', onclick: () => { painel.close(); irPara(x.tipo, c.nome); } }, el('span', { class: 'leque' }, ...c.itens.slice(0, 3).map(i => el('span', { class: 'capa' }, figura(i)))), el('span', {}, el('small', {}, 'Ver coleção'), el('strong', {}, c.nome), el('small', {}, `${c.itens.length} ${c.itens.length === 1 ? 'edição' : 'edições'}`)), icone('dir'));
}
const dados = i => [['Escritor', i.escritor], ['Arte', i.arte], ['Cores', i.cores], ['Editora', i.editora], ['Lançamento', i.quando || i.ano], ['Gênero', i.generos?.join(', ')]].filter(x => x[1]);
const tabela = i => { const d = dados(i); return d.length ? bloco('Informações', el('dl', { class: 'dados-obra' }, ...d.flatMap(([n, v]) => [el('dt', {}, n), el('dd', {}, String(v))]))) : null; };
// As primeiras páginas, direto do arquivo da pessoa.
async function espiar(l, arquivo) {
  const f = await abrir(l, arquivo); try {
    if (f.paginas && (l.tipo === 'hq' || !f.doc)) { const fs = []; for (let i = 1; i < Math.min(4, f.paginas.total); i++) { const p = await f.paginas.pagina(i, 500), c = document.createElement('canvas'), k = 360 / p.w; c.width = 360; c.height = Math.round(p.h * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p.el, 0, 0, c.width, c.height); p.fechar(); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Página ' + (i + 1)); fs.push(c); } return fs.length ? bloco('Uma espiada', el('div', { class: 'espiada' }, ...fs)) : null; }
    for (let i = 0; i < Math.min(8, f.doc?.pesos?.length || 0); i++) { const ps = [...(await f.doc.capitulo(i)).querySelectorAll('p')].map(p => p.textContent.trim()).filter(t => t.length > 80); if (ps.length < 2) continue; const t = ps.slice(0, 2).map(x => x.length > 420 ? x.slice(0, 420).replace(/\s+\S*$/, '') + '…' : x); return bloco('Como começa', el('blockquote', { class: 'amostra' }, ...t.map(x => el('p', {}, x)))); }
    return null;
  } finally { f.paginas?.fechar?.(); f.doc?.fechar?.(); }
}
let fichaAberta = null;
function fichaMinha(l) {
  let buscando = false;
  const topo = el('p', { class: 'nota' }), autor = el('b'), sinopse = el('div', { class: 'vaga' }), espia = el('div', { class: 'vaga' }), info = el('div', { class: 'vaga' }), corpo = el('div', { class: 'ficha' }, el('span', { class: 'capa' }, imagemCapa(l, true)), el('div', {}, el('p', { class: 'nome-obra' }, l.titulo), el('p', {}, autor), topo));
  const quadroCapa = corpo.firstChild, pinta = () => { const i = l.info || {}; if (quadroCapa.de !== l.capa) { quadroCapa.de = l.capa; quadroCapa.replaceChildren(imagemCapa(l, true)); } autor.textContent = i.escritor || l.autor || ''; topo.textContent = [i.ano, l.total && `${l.total} páginas`, andou(l)].filter(Boolean).join('  ·  ');
    sinopse.replaceChildren(...(i.sinopse ? [el('p', { class: 'sinopse-obra' }, i.sinopse), i.fonte && /^https:/.test(i.fonte.link || '') ? el('p', { class: 'nota fonte' }, i.fonte.saga ? 'Sobre a saga: ' : 'Sinopse: ', el('a', { href: i.fonte.link, target: '_blank', rel: 'noopener noreferrer' }, i.fonte.nome)) : ''] : [buscando ? el('p', { class: 'nota' }, 'Procurando a sinopse…') : el('div', { class: 'acoes' }, el('button', { onclick: () => procurarNaMao(l) }, icone('lupa'), 'Procurar a sinopse'), el('button', { onclick: () => editarInfo(l) }, icone('lapis'), 'Escrever'))])); info.replaceChildren(...[tabela({ escritor: l.autor, ...i })].filter(Boolean)); };
  pinta(); const lendo = emLeitura(l);
  abrirPainel(l.titulo, el('div', { class: 'arte turva', 'aria-hidden': 'true' }, imagemCapa(l)), corpo, el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: () => { painel.close(); lerLivro(l); } }, icone('livro'), lendo ? 'Continuar' : 'Ler')), lendo && trilha(l), iconesComNome(l), blocoNota(l), verColecao(l), sinopse, espia, info, blocoComentarios(l, { cara, avisar }), ajustes(l)); painel.classList.add('obra'); fichaAberta = { l, pinta }; painel.addEventListener('close', () => { fichaAberta = null; }, { once: true });
  if (prefs.procurar && navigator.onLine && falta(l) && !recente(l)) { buscando = true; pinta(); procurarPara(l).catch(e => console.warn('Procura:', e.message)).then(() => { buscando = false; if (corpo.isConnected) pinta(); }); }
  if (!l.longe) (async () => { const a = await db.pegarArquivo(l.id); if (!a) return; if (l.infoV !== 1) { l.info = { ...await lerInfo(l, a), ...l.info }; l.infoV = 1; await db.salvarLivro(l); if (corpo.isConnected) pinta(); } const e = corpo.isConnected && await espiar(l, a); if (e && corpo.isConnected) espia.replaceChildren(e); })().catch(e => console.warn('Ficha:', e.message));
}
function editarInfo(l) {
  const i = l.info || {}, campo = (id, rotulo, v, o = {}) => { const c = el(o.alto ? 'textarea' : 'input', { class: 'campo', id: 'inf-' + id, maxlength: o.alto ? 2000 : 200, autocomplete: 'off', ...(o.alto ? { rows: 6 } : {}), ...(o.num ? { inputmode: 'numeric', maxlength: 4 } : {}) }); c.value = v || ''; return [c, el('label', { class: 'rotulo' }, el('span', {}, rotulo), c)]; };
  const cs = { escritor: campo('escritor', 'Escritor', i.escritor || l.autor), arte: campo('arte', 'Arte', i.arte), editora: campo('editora', 'Editora', i.editora), ano: campo('ano', 'Ano em que saiu', i.ano, { num: 1 }), sinopse: campo('sinopse', 'Sinopse', i.sinopse, { alto: 1 }) };
  abrirPainel('Informações', el('form', { class: 'pilha-form', onsubmit: e => { e.preventDefault(); const n = { ...i }; for (const [k, [c]] of Object.entries(cs)) { const v = c.value.trim(); if (v) n[k] = k === 'ano' ? +v.replace(/\D/g, '') || undefined : v; else delete n[k]; } if (n.ano !== i.ano) delete n.quando; if (n.sinopse !== i.sinopse) delete n.fonte; l.info = n; l.autor = n.escritor || ''; l.infoV = 1; db.salvarLivro(l); desenhar(); fichaMinha(l); } }, ...(l.tipo === 'hq' ? Object.values(cs) : [cs.escritor, cs.editora, cs.ano, cs.sinopse]).map(c => c[1]), el('button', { class: 'forte' }, 'Guardar')));
}

const blocoSom = () => bloco('Som ambiente', escolha([['', 'Silêncio'], ['chuva', 'Chuva'], ['lareira', 'Lareira']], ambiente.atual, v => { ambiente.tocar(v); $('b-som').classList.toggle('toca', !!v); }),
  el('label', { class: 'nota', style: 'display:block;margin-top:12px' }, 'Volume', deslizar('volume', 'Volume', prefs.volume * 100, 5, v => { mudarPref('volume', v / 100); ambiente.volume(prefs.volume); })));
$('b-som').onclick = () => abrirPainel('Clima de leitura', el('p', { class: 'nota' }, 'O som continua enquanto você lê.'), blocoSom());

/* ---------- Momentos: um trecho ou um comentário que some em um dia ---------- */
const capaDoMomento = m => { const c = m.obra && obra(m.obra), l = vivos().find(l => m.obra ? l.catalogo === m.obra : l.titulo === m.titulo); return l?.capa || (c ? 'catalogo/' + c.capa : null); };
const cabeNoTrecho = t => { t = t.replace(/\s+/g, ' ').trim(); return t.length <= 320 ? t : t.slice(0, 316).replace(/\s+\S*$/, '') + '…'; };
// No livro, a pessoa toca nas frases da página; se já tinha selecionado um pedaço, vai direto.
function compartilhar(pronto = '') {
  if (!livro) return; const l = livro; if (!ehTexto()) return compartilharPagina(l); if (pronto) return comporMomento(l, cabeNoTrecho(pronto));
  const ini = leitor.primeiroCar(leitor.pag), fim = leitor.pag + 1 < leitor.paginas ? leitor.primeiroCar(leitor.pag + 1) : Infinity;
  const fr = (voz || new Voz(leitor, () => {})).frases().filter(f => f.b > ini && f.a < fim && !leitor.local(f.a)?.no.parentElement.closest('h1,h2,h3,h4')); if (!fr.length) return comporMomento(l, '');
  escolherFrases(l, fr.map(f => f.s));
}
// Página desenhada (PDF ou HQ): se o PDF tem texto, escolhe a frase; senão, ou se a pessoa quiser, recorta um pedaço.
async function compartilharPagina(l, x, y) {
  const f = await leitor.folhas(x, y).catch(() => null); if (livro !== l || painel.open) return; if (!f) return comporMomento(l, '');
  if (l.tipo !== 'hq' && fonte.paginas.frases) {
    const juntas = []; let alvo = -1; for (const p of f.paginas) { const dentro = f.ponto && f.ponto.x >= p.x && f.ponto.x <= p.x + p.w, r = await fonte.paginas.frases(p.i, dentro ? (f.ponto.x - p.x) / p.w : null, dentro ? f.ponto.y : null).catch(() => ({ lista: [], alvo: -1 })); if (r.alvo >= 0) alvo = juntas.length + r.alvo; juntas.push(...r.lista); }
    if (livro !== l || painel.open) return; if (juntas.length) return escolherFrases(l, juntas, alvo, () => recortarPagina(l, f));
  }
  recortarPagina(l, f);
}
function recortarPagina(l, f) {
  const hq = l.tipo === 'hq', q = f.ponto && quadroEm(f.quadros, f.ponto.x, f.ponto.y), c = cortador({ el, foto: f.c, quadros: f.quadros, inicio: q || f.vista || f.quadros[0] });
  abrirPainel(hq ? 'Qual cena?' : 'Qual pedaço?', el('p', { class: 'nota' }, f.quadros.length ? 'Toque num quadrinho ou arraste para marcar o pedaço.' : 'Arraste para marcar o pedaço e puxe os cantos para ajustar.'), c.no,
    el('div', { class: 'acoes lado' }, el('button', { class: 'forte', onclick: () => comporMomento(l, '', c.cortar()) }, 'Continuar'), el('button', { onclick: () => c.tudo() }, 'Página inteira'), el('button', { onclick: () => comporMomento(l, '') }, 'Só a capa')));
}
function escolherFrases(l, fr, pre = -1, recortar) {
  let a = pre, b = pre; const texto = (i, j) => fr.slice(i, j + 1).join(' '), escolhido = () => texto(a, b);
  const segue = el('button', { class: 'forte', onclick: () => comporMomento(l, cabeNoTrecho(escolhido())) }, 'Continuar'), copia = el('button', { onclick: async () => { try { await navigator.clipboard.writeText(escolhido()); avisar('Texto copiado.'); } catch { avisar('Este navegador não deixou copiar.'); } } }, 'Copiar');
  const pinta = () => { bs.forEach((q, k) => q.setAttribute('aria-pressed', String(k >= a && k <= b && a >= 0))); segue.disabled = copia.disabled = a < 0; };
  const bs = fr.map((s, i) => el('button', { onclick: () => { if (a < 0) a = b = i; else if (i >= a && i <= b) { if (a === b) a = b = -1; else a = b = i; } else { const x = Math.min(a, i), y = Math.max(b, i); if (texto(x, y).length > 320) { a = b = i; avisar('Um momento leva até 320 letras. Recomecei por essa frase.'); } else { a = x; b = y; } } pinta(); } }, s)); pinta();
  abrirPainel('Qual trecho?', el('p', { class: 'nota' }, 'Toque nas frases que você quer mostrar.'), el('div', { class: 'frases' }, ...bs), el('div', { class: 'acoes gruda lado' }, segue, copia, recortar ? el('button', { onclick: recortar }, 'Recortar a página') : el('button', { onclick: () => comporMomento(l, '') }, 'Sem trecho')));
  if (pre >= 0) requestAnimationFrame(() => bs[pre].scrollIntoView({ block: 'center' }));
}
// A capa guardada, se ainda abre; senão refaz da primeira página do livro que está aberto e guarda de novo.
async function capaBoa(l) {
  for (const c of [l.catalogo && capaDoMomento({ obra: l.catalogo }), l.capa]) if (c && await abreImagem(c).catch(() => null)) return c;
  if (livro !== l || !fonte?.paginas?.pagina) return null; try { const p = await fonte.paginas.pagina(0, 1000), k = Math.min(1, 1000 / p.w), c = document.createElement('canvas'); c.width = Math.round(p.w * k); c.height = Math.round(p.h * k); c.getContext('2d').drawImage(p.el, 0, 0, c.width, c.height); p.fechar();
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); if (b) { l.capa = b; db.salvarLivro(l); } return b; } catch { return null; }
}
function comporMomento(l, trecho, cena = null) {
  const mini = cena && leve(cena); let capinha;
  let estilo = 'devora', arquivo = null, vez = 0, espera, url = null; const palco = el('div', { class: 'mo-previa' }), leg = el('input', { class: 'campo', id: 'legenda', maxlength: 140, placeholder: trecho || cena ? 'O que você achou?' : 'Conta alguma coisa dessa história', 'aria-label': 'Seu comentário', autocomplete: 'off' });
  const m = () => ({ obra: l.catalogo || null, titulo: l.titulo.slice(0, 200), autor: (l.autor || '').slice(0, 120) || null, trecho: trecho || null, legenda: leg.value.trim() || null, estilo });
  const refaz = async () => { const v = ++vez; arquivo = null; enviar.disabled = salvar.disabled = true; try { const c = await desenharMomento({ ...m(), cena, capa: capinha ||= await capaBoa(l), nome: diario.nome }), a = await emArquivo(c); if (v !== vez) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Prévia do momento'); palco.replaceChildren(c); arquivo = a; enviar.hidden = !navigator.canShare?.({ files: [a] }); enviar.disabled = salvar.disabled = false; } catch (e) { console.error(e); avisar('Não consegui fazer a imagem deste momento.'); } };
  const posta = el('button', { class: 'forte', onclick: async () => { posta.disabled = true; try { await postar(mini ? { ...m(), cena: mini } : m()); painel.close(); som('curtir'); if (!livro) desenhar(); avisar(social.ligada() ? 'Está nos seus momentos. Some em um dia.' : 'Está nos seus momentos, na Comunidade. Seus amigos vão ver quando a conta abrir.', null, null, 7000); } catch (e) { avisar(e.message); posta.disabled = false; } } }, 'Postar nos Momentos');
  const enviar = el('button', { disabled: true, onclick: async () => { try { await navigator.share({ files: [arquivo] }); } catch (e) { if (e.name !== 'AbortError') avisar('Este navegador não deixou enviar. Use “Salvar imagem”.'); } } }, icone('insta'), 'Instagram e outros apps');
  const salvar = el('button', { disabled: true, onclick: () => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(arquivo); el('a', { href: url, download: 'momento.jpg' }).click(); } }, 'Salvar imagem');
  leg.oninput = () => { clearTimeout(espera); vez++; enviar.disabled = salvar.disabled = true; espera = setTimeout(refaz, 300); };
  painel.addEventListener('close', () => { vez++; clearTimeout(espera); if (url) setTimeout(() => URL.revokeObjectURL(url), 5000); }, { once: true });
  abrirPainel('Novo momento', palco, bloco('Fundo', escolha(estilos, estilo, v => { estilo = v; refaz(); })), bloco('Seu comentário, se quiser', leg), el('div', { class: 'acoes' }, posta, enviar, salvar), el('p', { class: 'nota nota-insta' }, navigator.canShare ? 'Para os Stories: toque em “Instagram e outros apps”, escolha o Instagram e depois Stories.' : 'Para os Stories: salve a imagem e poste pelo Instagram do celular.'), livro && el('button', { onclick: () => { if (!ehTexto()) painel.close(); compartilhar(); } }, trecho ? 'Trocar o trecho' : 'Escolher outro pedaço')); refaz();
}
function novoMomento() {
  const ls = vivos().filter(l => l.lidoEm).sort((a, b) => b.lidoEm - a.lidoEm); if (!ls.length) return avisar('Abra um livro ou HQ primeiro. Depois é só contar o que achou.');
  abrirPainel('Sobre qual história?', el('ul', { class: 'grade' }, ...ls.map(l => el('li', {}, capa(l, { 'aria-label': 'Momento sobre ' + l.titulo, onclick: () => comporMomento(l, '') }), el('h3', {}, l.titulo)))));
}
// O arquivo fica pronto antes do toque: os celulares só deixam enviar logo depois dele.
function mandaMomento(m) {
  if (!navigator.canShare) return null; let f; const b = el('button', { disabled: true, onclick: async () => { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') b.replaceChildren('Não abriu aqui'); } } }, icone('insta'), 'Instagram');
  cenaDe(m).then(cena => desenharMomento({ ...m, cena, capa: capaDoMomento(m), nome: diario.nome })).then(emArquivo).then(a => { f = a; if (navigator.canShare({ files: [a] })) b.disabled = false; else b.remove(); }, () => b.remove()); return b;
}
const visto = m => (diario.vistos ||= []).includes(m.id);
function abrirMomentos(quem) {
  const meu = meusMomentos().length ? [{ id: 'eu', nome: 'Você', cara: () => cara(diario.nome, diario.cor, diario.foto), itens: meusMomentos() }] : [];
  const deles = social.amigos.map(a => ({ id: a.id, nome: a.nome, cara: () => cara(a.nome, a.cor, a.foto), itens: social.momentos.filter(m => m.pessoa === a.id) })).filter(g => g.itens.length), grupos = quem === 'eu' ? meu : deles, k = grupos.findIndex(g => g.id === quem); if (k < 0) return;
  verMomentos({ el, icone, grupos, comeca: k, capaDe: capaDoMomento, cenaDe, visto: m => { if (!visto(m)) { diario.vistos = [...diario.vistos.slice(-200), m.id]; guardar(); } }, aoFim: () => { if (!livro) desenhar(); },
    acoes: (m, g, sai) => { const c = m.obra && obra(m.obra); return [c && el('button', { class: 'forte', onclick: () => { sai(); ficha(c); } }, icone('livro'), c.tipo === 'hq' ? 'Ver a HQ' : 'Ver o livro'), g.id === 'eu' && mandaMomento(m), g.id === 'eu' && el('button', { onclick: async () => { try { await tirarMomento(m.id); sai(); avisar('Momento apagado.'); } catch (e) { sai(); avisar(e.message); } } }, 'Apagar')]; } });
}
$('b-compartilhar').onclick = () => compartilhar();
// Selecionou um pedaço do texto? O botão aparece embaixo.
document.addEventListener('selectionchange', () => { const s = getSelection(); $('b-trecho').hidden = !(livro && ehTexto() && !painel.open && String(s).trim().length > 2 && $('palco').contains(s.anchorNode)); });
$('b-trecho').onpointerdown = e => e.preventDefault(); $('b-trecho').onclick = () => { const t = String(getSelection()); getSelection().removeAllRanges(); compartilhar(t); };

/* ---------- Leitor ---------- */
const L = $('leitor');
let livro, fonte, leitor, voz, ultimo, gravar, trava, sumarioPag = [];
// (o tipo pode mudar nas opções; o leitor aberto continua o mesmo)
const ehTexto = () => leitor instanceof LeitorTexto;
function aplicarTema() {
  const escuro = matchMedia('(prefers-color-scheme: dark)').matches;
  L.dataset.tema = prefs.tema === 'auto' ? (escuro ? 'noite' : 'papel') : prefs.tema === 'cinza' ? 'lampada' : prefs.tema; pintarFora();
}
const salvarJa = () => { clearTimeout(gravar); if (livro) return db.salvarLivro(livro).catch(() => {}); };
const ao = {
  segurou: (x, y) => { if (!livro || painel.open) return; navigator.vibrate?.(12); compartilharPagina(livro, x, y); },
  meio: () => { L.classList.toggle('limpo'); if (L.classList.contains('limpo')) $('tiras').hidden = true; else marcarTrilho(); },
  limpar: () => { L.classList.add('limpo'); $('tiras').hidden = true; },
  letra: n => { mudarPref('tamanho', n); aplicarTema(); leitor.arrumar(); },
  hora: f => { const h = L.querySelector('.hora') || $('palco').appendChild(el('div', { class: 'hora' })); if (f && !+h.style.opacity) h.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); h.style.opacity = Math.min(1, f); },
  erro: avisar,
  fim: () => {
    const irmaos = serieDe(livro) ? colecoes(livro.tipo).find(c => plano(c.nome) === plano(serieDe(livro)))?.itens || [] : [], prox = irmaos[irmaos.indexOf(livro) + 1];
    livro.progresso = 1; livro.lidoEm = Date.now(); salvarJa(); vibrar([20, 60, 40]); som('fim');
    telaFim(livro, prox);
  },
  mudou: e => {
    if (!livro) return; ultimo = e; contarPagina(e);
    if (ehTexto()) livro.posTexto = e.pos; else livro.pos = e.pos;
    livro.progresso = e.fracao; livro.lidoEm = Date.now();
    if (document.activeElement !== $('trilho') || !arrastando) { $('trilho').value = Math.round(e.fracao * 1000); marcarTrilho(); }
    $('rotulo').textContent = e.detalhe ? `${e.rotulo}, ${e.detalhe}` : e.rotulo;
    clearTimeout(gravar); gravar = setTimeout(salvarJa, 500);
  },
};
// Conta a página quando a pessoa fica nela, não quando passa correndo.
let vista = null, vistas = new Set(), mexeu = 0;
function contarPagina(e) {
  const k = e ? (ehTexto() ? 't' + leitor.cap + '.' + leitor.pag : 'p' + leitor.i) : null;
  if (vista && vista.k !== k && !vistas.has(vista.k) && Date.now() - vista.t > 1500) { vistas.add(vista.k); registrar(vista.n, 0); }
  if (!vista || vista.k !== k) vista = k && { k, t: Date.now(), n: ehTexto() ? 1 : leitor.n || 1 };
  mexeu = Date.now();
}
// O relógio só anda com o livro aberto e a pessoa por perto.
setInterval(() => { if (livro && !document.hidden && (voz?.falando || Date.now() - mexeu < 180000)) { registrar(0, 10); livro.segundos = (livro.segundos || 0) + 10; } }, 10000);
addEventListener('pointerdown', () => { mexeu = Date.now(); }, { passive: true });

let abrindo = false;
/* A capa tocada voa até o meio e abre como livro de verdade; a leitura aparece atrás dela. */
let ultimaCapa = null;
addEventListener('click', e => { const c = e.target.closest?.('.capa') || e.target.closest?.('article, li, .continua, .ficha')?.querySelector('.capa') || (painel.open && painel.querySelector('.ficha>.capa')); ultimaCapa = c ? { r: c.getBoundingClientRect(), img: c.querySelector('img')?.currentSrc } : null; }, true);
function voarCapa(l) {
  const o = ultimaCapa; ultimaCapa = null; if (!o?.r.width || calmo.matches) return null;
  const c = imagemCapa(l, true), h = Math.min(innerHeight * .7, innerWidth * .78 * 1.5), w = h / 1.5, v = el('div', { class: 'voo', 'aria-hidden': 'true' }, el('div', { class: 'voo-livro', style: `width:${w}px;height:${h}px;left:${(innerWidth - w) / 2}px;top:${(innerHeight - h) / 2}px` }, el('i'), el('span', { class: 'capa' }, c)));
  document.body.append(v); const livrinho = v.firstChild, x = o.r.left + o.r.width / 2 - innerWidth / 2, y = o.r.top + o.r.height / 2 - innerHeight / 2;
  v.animate([{ backgroundColor: 'rgb(14 18 19 / 0)' }, { backgroundColor: 'rgb(14 18 19 / .8)' }], { duration: 340, fill: 'both' });
  const foi = livrinho.animate([{ transform: `translate(${x}px,${y}px) scale(${o.r.width / w})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }).finished.catch(() => {});
  return { fora: () => v.remove(), abre: async () => {
    await foi; const t = { duration: 460, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' };
    livrinho.querySelector('.capa').animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-150deg)' }], t); livrinho.animate([{ transform: 'none' }, { transform: `scale(${Math.max(innerWidth / w, innerHeight / h)})` }], t);
    await v.animate([{ opacity: 1 }, { opacity: 1, offset: .45 }, { opacity: 0 }], t).finished.catch(() => {}); v.remove(); } };
}
// Lendo no celular ou tablet, o relógio e a bateria do aparelho somem. No iPhone e no iPad quem cuida disso é a barra transparente do app instalado (index.html).
const daApple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const podeCheia = () => document.fullscreenEnabled && !document.fullscreenElement;
function telaCheia() { if (podeCheia() && !daApple && prefs.cheia !== false && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }
async function mostrarHora() { const h = $('hora-agora'); h.hidden = !document.fullscreenElement; if (h.hidden) return; const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); h.textContent = hora; try { const b = await navigator.getBattery?.(); if (b) h.textContent = `${hora}, bateria ${Math.round(b.level * 100)}%`; } catch {} }
document.addEventListener('fullscreenchange', mostrarHora);
new MutationObserver(() => { if (!L.hidden && !L.classList.contains('limpo')) mostrarHora(); }).observe($('leitor'), { attributes: true, attributeFilter: ['class'] });
// O iPhone às vezes joga fora o arquivo guardado, ou devolve um que não dá para ler. Se ele existe no catálogo ou na conta, vem de novo, e o lugar da leitura fica.
async function arquivoDe(l) {
  const a = await db.pegarArquivo(l.id), inteiro = async b => { try { return b.size > 0 && (await b.slice(-16).arrayBuffer()).byteLength > 0 && (await b.slice(0, 16).arrayBuffer()).byteLength > 0; } catch { return false; } };
  if (a && await inteiro(a.arq || a.paginas[0])) return a;
  const diz = f => avisar(`O aparelho perdeu este arquivo. Buscando de novo… ${Math.floor(f * 100)}%`, null, null, 60000), c = obra(l.catalogo);
  if (c) { diz(0); const r = await baixar(c, diz); await db.adicionar(l, r.arquivo, true); $('aviso').hidden = true; return r.arquivo; }
  if (l.enviado && l.nuvem) { diz(0); await trazerArquivo(l, diz); $('aviso').hidden = true; return db.pegarArquivo(l.id); }
  throw new Error('O aparelho perdeu este arquivo. Adicione ele de novo.');
}
async function lerLivro(l) {
  if (abrindo || livro) return; if (ehMais(l.catalogo) && !temMais() && (obra(l.catalogo)?.plus ?? PLUS)) return verMais(); abrindo = true;
  telaCheia(); som('abrir'); const voo = voarCapa(l); if (!voo) avisar('Abrindo…', null, null, 60000);
  try {
    if (l.longe) { let v = -1; const diz = f => { const p = Math.floor(f * 20) * 5; if (p !== v) { v = p; avisar(`Trazendo da sua conta… ${p}%`, null, null, 60000); } }; diz(0); await trazerArquivo(l, diz); $('aviso').hidden = true; desenhar(); }
    if (l.catalogo && !l.longe) await renovar(l, (x, a) => db.adicionar(x, a, true));
    const arq = await arquivoDe(l);
    fonte = await abrir(l, arq); livro = l; vista = null; vistas = new Set(); if (fonte.paginas) l.total = fonte.paginas.total; sumarioPag = fonte.paginas ? await fonte.paginas.sumario() : [];
    $('nome-livro').textContent = l.titulo; document.title = l.titulo;
    L.hidden = false; pintarFora(); $('casa').inert = true; document.body.style.overflow = 'hidden';
    history.pushState({ leitor: 1 }, '');
    await montar(!fonte.paginas || (fonte.doc && l.modoTexto));
    $('aviso').hidden = true; acordado(); voo?.abre(); if (nomeRuim(l.titulo)) avisar('Este veio sem o nome certo no arquivo.', 'Dar nome', () => darNome(l), 9000);
  } catch (e) { voo?.fora(); console.error(e); avisar(e.message || 'Não consegui abrir.', null, null, 8000); if (livro) fechar(); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  finally { abrindo = false; }
}
let falava = false;
async function montar(texto, pagina) {
  falava = false;
  voz?.parar(); leitor?.destruir();
  L.className = (texto ? 'texto' : 'paginas') + ' limpo'; $('tiras').hidden = true; $('tiras').replaceChildren(); aplicarTema(); aplicarLuz(); $('b-paginas').replaceChildren(icone(texto ? 'lista' : 'paginas')); $('b-paginas').setAttribute('aria-label', texto ? 'Capítulos e busca' : 'Ver as páginas');
  leitor = texto ? new LeitorTexto($('palco'), fonte.doc, ao, livro.titulo) : new LeitorPaginas($('palco'), fonte.paginas, livro, ao);
  if (texto) voz = new Voz(leitor, (sim, erro) => { $('tocador').hidden = !sim; if (L.classList.toggle('falando', !!sim) !== falava) { falava = !!sim; leitor?.arrumar?.(); } if (erro) avisar(erro, null, null, 8000); }); else voz = null;
  if (pagina != null) await (texto ? leitor.irPagPdf(pagina) : leitor.irPagina(pagina));
  else await leitor.ir(texto ? livro.posTexto : livro.pos);
  dica(texto);
}
function dica(texto) {
  const chave = texto ? 'dicaLivro2' : 'dicaBalao'; if (prefs[chave]) return;
  const troca = !texto && livro.manga, d = $('dica');
  d.replaceChildren(el('span', {}, icone('esq'), troca ? 'Avança' : 'Volta'), el('span', {}, icone(texto ? 'letra' : 'balao'), texto ? 'Toque no meio para abrir as opções' : 'Toque num balão para ele crescer. Fora dele, abre as opções.'), el('span', {}, icone('dir'), troca ? 'Volta' : 'Avança'), el('b', {}, 'Toque para começar'));
  d.hidden = false; d.focus(); d.onclick = () => { d.hidden = true; mudarPref(chave, true); };
}
function fechar() {
  contarPagina(null); if (livro && vistas.size) contarLeitura(livro);
  salvarJa(); voz?.parar(); leitor?.destruir(); fonte?.doc?.fechar(); fonte?.paginas?.fechar();
  leitor = voz = fonte = livro = null; painel.open && painel.close(); $('dica').hidden = true; $('tocador').hidden = true;
  if (!L.hidden) som('fechar'); if (!L.hidden && !calmo.matches) $('casa').animate([{ opacity: .3, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  L.hidden = true; aplicarVisual(); $('casa').inert = false; document.body.style.overflow = ''; document.title = 'Devora';
  trava?.release().catch(() => {}); trava = null; if (document.fullscreenElement) document.exitFullscreen(); desenhar();
}
addEventListener('popstate', () => { if (livro) fechar(); });
// A tela não apaga no meio da leitura.
async function acordado() { try { if (!prefs.acesa) { await trava?.release(); trava = null; } else if (livro && !document.hidden) trava = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { document.hidden ? salvarJa() : acordado(); });
addEventListener('pagehide', () => { ambiente.tocar(''); salvarJa(); if (Voz.existe()) speechSynthesis.cancel(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

$('voltar').onclick = () => history.back();
const marcarTrilho = () => $('trilho').style.setProperty('--v', $('trilho').value / 10 + '%');
const pular = async d => { vibrar(6); ao.limpar(); await (d > 0 ? leitor.proxima() : leitor.anterior()); voz?.daqui(); };
let arrastando = false;
$('trilho').oninput = e => { arrastando = true; marcarTrilho(); const f = e.target.value / 1000; $('rotulo').textContent = ehTexto() ? `${Math.floor(f * 100)}%` : `${Math.round(f * (leitor.total - 1)) + 1} de ${leitor.total}`; };
$('trilho').onchange = async e => { arrastando = false; await leitor.irFracao(e.target.value / 1000); voz?.daqui(); };
const mostraVel = () => { document.querySelector('[data-v=r]').textContent = prefs.voz.toLocaleString('pt-BR') + '×'; };
$('tocador').onclick = e => {
  const v = e.target.closest('button')?.dataset.v; if (v === '0') voz.parar(); else if (v === '1' || v === '-1') voz.pular(+v);
  else if (v === 'r') { const o = [0.8, 1, 1.2, 1.5]; mudarPref('voz', o[(o.indexOf(prefs.voz) + 1) % o.length]); mostraVel(); voz.falar(); }
};
mostraVel();

const mesmaPos = m => m.texto !== undefined ? ehTexto() && m.pos.cap === leitor.cap && leitor.paginaDoCar(m.pos.car) === leitor.pag : !ehTexto() && m.pos.pag === leitor.i;
const marcaAqui = () => (livro.marcas || []).findIndex(mesmaPos);
function marcarPagina(liga) {
  const i = marcaAqui(); livro.marcas ||= []; if (liga === i >= 0) return;
  if (i >= 0) livro.marcas.splice(i, 1);
  else livro.marcas.push(ehTexto() ? { pos: ultimo.pos, texto: leitor.trecho(), rotulo: ultimo.rotulo } : { pos: ultimo.pos, rotulo: 'Página ' + (leitor.i + 1) });
  salvarJa();
}

function abrirSumario() {
  voz?.parar();
  const ir = fn => async () => { painel.close(); await fn(); };
  const saida = el('div', { class: 'lista' }); let corte;
  const campo = ehTexto() && el('input', { class: 'campo', id: 'busca-livro', type: 'search', placeholder: 'Buscar no livro', 'aria-label': 'Buscar no livro', autocomplete: 'off' });
  let t; if (campo) campo.oninput = () => { clearTimeout(t); corte?.abort(); t = setTimeout(async () => {
    const q = campo.value.trim(); if (q.length < 2) return saida.replaceChildren();
    corte = new AbortController(); const { signal } = corte; saida.replaceChildren(el('p', { class: 'nota' }, 'Procurando…'));
    const r = await leitor.buscar(q, signal); if (signal.aborted) return;
    saida.replaceChildren(...(r.length ? r.map(x => el('button', { onclick: ir(() => leitor.ir(x)) }, el('span', {}, '…' + x.antes, el('mark', {}, x.achado), x.depois + '…'))) : [el('p', { class: 'nota' }, 'Não encontrei essa palavra.')]));
  }, 300); };
  const marcas = (livro.marcas || []).filter(m => (m.texto !== undefined) === ehTexto());
  const caps = ehTexto() ? leitor.doc.sumario : sumarioPag;
  const aqui = ehTexto() ? caps.findLastIndex?.(s => s.cap <= leitor.cap) : caps.findLastIndex?.(s => s.pag <= leitor.i);
  abrirPainel('Neste livro', campo && el('div', {}, campo, saida),
    marcas.length > 0 && bloco('Páginas marcadas', el('div', { class: 'lista' }, ...marcas.map(m => { const d = el('div', { class: 'par' },
      el('button', { onclick: ir(() => leitor.ir(m.pos)) }, m.texto ? `${m.rotulo}: ${m.texto}…` : m.rotulo),
      el('button', { 'aria-label': 'Tirar marcação', onclick: () => { livro.marcas.splice(livro.marcas.indexOf(m), 1); salvarJa(); d.remove(); ao.mudou(leitor.estado()); } }, 'Tirar')); return d; }))),
    caps.length ? bloco('Capítulos', el('div', { class: 'lista' }, ...caps.map((s, i) => el('button', { 'aria-current': String(i === aqui), style: `padding-left:${10 + Math.min(3, s.nivel) * 18}px`, onclick: ir(() => ehTexto() ? leitor.irCapitulo(s.cap, s.id) : leitor.irPagina(s.pag)) }, s.titulo))))
      : !marcas.length && el('p', { class: 'nota' }, 'Para marcar uma página, abra as configurações da leitura e ligue “Marcar esta página”. Ela aparece aqui.'));
}

/* Miniaturas das páginas, em cima da régua */
$('b-paginas').onclick = () => {
  if (ehTexto()) return abrirSumario();
  const t = $('tiras'), l = leitor; t.hidden = !t.hidden; if (t.hidden) return;
  if (!t.firstChild) {
    let fila = Promise.resolve();
    const olho = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; olho.unobserve(e.target); const b = e.target;
      fila = fila.then(async () => { if (leitor !== l) return; const p = await l.fonte.pagina(+b.dataset.i, 200), c = b.firstChild; c.width = 136; c.height = 204; const k = Math.max(136 / p.w, 204 / p.h); c.getContext('2d').drawImage(p.el, (136 - p.w * k) / 2, 0, p.w * k, p.h * k); p.fechar(); }).catch(() => {}); }), { root: t, rootMargin: '0px 300px' });
    for (let i = 0; i < l.total; i++) { const b = el('button', { 'aria-label': 'Página ' + (i + 1), onclick: () => { l.irPagina(i); atual(i); } }, el('canvas'), String(i + 1)); b.dataset.i = i; t.append(b); olho.observe(b); }
  }
  const atual = i => { [...t.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i))); }; atual(l.i);
  const b = t.children[l.i]; t.scrollLeft = b.offsetLeft - t.clientWidth / 2 + b.offsetWidth / 2;
};

/* Brilho das páginas de HQ e filtro de luz azul */
const deslizar = (id, nome, v, min, fn) => { const r = el('input', { type: 'range', id, min, max: 100, 'aria-label': nome }); r.value = v; const p = () => r.style.setProperty('--v', (r.value - min) / (100 - min) * 100 + '%'); p(); r.oninput = () => { p(); fn(+r.value); }; return r; };
const linhasBrilho = () => [linhaFixa('sol', '', 'Brilho das páginas', 'Página muito branca? Escureça só ela'), el('div', { class: 'regua' }, icone('lua'), deslizar('brilho', 'Brilho das páginas', prefs.brilhoHq * 100, 25, v => { mudarPref('brilhoHq', v / 100); aplicarLuz(); }), icone('sol'))];
function linhasLuz(refaz) {
  const hora = el('input', { type: 'time', class: 'hora-dormir', 'aria-label': 'Hora de dormir' }); hora.value = prefs.dormir; hora.onchange = () => { if (hora.value) { mudarPref('dormir', hora.value); aplicarLuz(); } };
  return [chave('relogio', '', 'Filtro de luz azul automático', 'Aquece a tela aos poucos perto da sua hora de dormir', prefs.luzAuto, v => { mudarPref('luzAuto', v); aplicarLuz(); refaz(); }), prefs.luzAuto && linhaFixa('lua', '', 'Hora de dormir', '', hora),
    linhaFixa('poente', '', 'Intensidade do filtro'), el('div', { class: 'regua' }, icone('sol'), deslizar('luz', 'Intensidade do filtro', prefs.luz * 100, 0, v => { mudarPref('luz', v / 100); aplicarLuz(); }), icone('lua'))].filter(Boolean);
}
function aplicarLuz() { const v = Math.max(prefs.luz, prefs.luzAuto ? luzAutomatica(new Date(), prefs.dormir) : 0), f = $('filtro'); f.hidden = !v; f.style.opacity = v * 0.85; const e = $('escurece'), b = livro?.tipo === 'hq' ? prefs.brilhoHq : 1; e.hidden = b >= 1; e.style.opacity = 1 - b; }
setInterval(() => livro && aplicarLuz(), 60000);

/* Configurações dentro da leitura */
function abrirFolha(...corpo) {
  const rola = painel.open && painel.classList.contains('folha-cfg') ? painel.scrollTop : 0;
  const alca = el('button', { class: 'puxador', 'aria-label': 'Fechar as configurações', onclick: () => painel.close() }, 'Fechar'); let y;
  alca.onpointerdown = e => { y = e.clientY; alca.setPointerCapture(e.pointerId); };
  alca.onpointermove = e => { if (y == null) return; if (y - e.clientY > 24) painel.classList.add('alta'); if (e.clientY - y > 60) { y = null; painel.close(); } };
  alca.onpointerup = e => { const parado = y != null && Math.abs(e.clientY - y) < 24; y = null; if (!parado) alca.onclick = ev => { ev.preventDefault(); alca.onclick = () => painel.close(); }; };
  $('painel-corpo').replaceChildren(alca, ...corpo.filter(Boolean)); painel.classList.add('folha-cfg'); painel.setAttribute('aria-label', 'Configurações da leitura');
  if (!painel.open) { painel.classList.remove('alta'); painel.showModal(); } painel.scrollTop = rola;
}
painel.addEventListener('scroll', () => { if (painel.scrollTop > 12) painel.classList.add('alta'); }, { passive: true });
// Enquanto a folha cresce, o botão pode escapar de baixo do dedo; vale o que foi tocado primeiro.
let tocado = null;
painel.addEventListener('pointerdown', e => { const b = e.target.closest('button'); tocado = b && { b, x: e.clientX, y: e.clientY }; }, true);
painel.addEventListener('click', e => { const t = tocado; tocado = null; if (t && e.detail && t.b.isConnected && !t.b.contains(e.target) && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 10) { e.stopPropagation(); e.preventDefault(); t.b.click(); } }, true);
const linhaFixa = (i, cor, texto, ajuda, fim) => el('div', { class: 'linha-cfg' }, quadradinho(i, cor), el('span', {}, texto, ajuda && el('small', {}, ajuda)), fim);
const trio = (ops, valor, fn) => { const g = escolha(ops.map(([v, t]) => [v, t]), valor, fn); [...g.children].forEach((b, k) => ops[k][2] && b.prepend(icone(ops[k][2]))); return el('div', { class: 'trio' }, g); };

const inv = () => !ehTexto() && !!livro.manga;
function configurarLeitura() {
  const texto = ehTexto(), hq = livro.tipo === 'hq', semVazio = v => v.filter(Boolean);
  const mudar = k => v => { mudarPref(k, v); aplicarTema(); leitor.arrumar(); };
  const modo = v => { livro.modoHq = v; if (hq) mudarPref('modo', v); salvarJa(); leitor.mudarModo(); configurarLeitura(); };
  const direcao = !texto && (leitor.modo === 'rolagem' ? 'baixo' : livro.manga ? 'manga' : 'hq'), dirTexto = { hq: 'As páginas avançam da esquerda para a direita', manga: 'As páginas avançam da direita para a esquerda', baixo: 'As páginas descem sem parar' };
  const capitulos = linhaCfg('lista', 'azul', texto ? 'Capítulos, marcações e busca' : 'Capítulos e marcações', () => abrirSumario()); capitulos.id = 'b-sumario';
  const marca = chave('marca', 'ambar', 'Marcar esta página', '', marcaAqui() >= 0, marcarPagina); marca.id = 'b-marca';
  const ouvir = texto && Voz.existe() && linhaCfg('som', 'coral', voz?.falando ? 'Parar de ouvir' : 'Ouvir o livro', () => { painel.close(); ao.limpar(); voz.falando ? voz.parar() : voz.comecar(); }); if (ouvir) ouvir.id = 'b-ouvir';
  const ver = fonte.paginas && fonte.doc && linhaCfg('letra', 'uva', texto ? 'Ver as páginas do PDF' : 'Ver só o texto', () => { const p = texto ? leitor.pagPdf() : leitor.i; painel.close(); livro.modoTexto = !texto; montar(!texto, p); }); if (ver) ver.id = 'b-texto';
  const neste = grupoCfg(hq ? 'Nesta HQ' : 'Neste livro', ...semVazio([marca, capitulos, ouvir, ver]));
  const luz = grupoCfg(hq ? 'Luz' : 'Filtro de luz azul', ...(hq && !texto ? linhasBrilho() : []), ...linhasLuz(configurarLeitura));
  const exibicao = grupoCfg('Exibição', ...semVazio([chave('sono', 'rosa', 'Manter a tela ligada', 'A tela não apaga enquanto você lê', prefs.acesa, v => { mudarPref('acesa', v); acordado(); }),
    !texto && leitor.modo !== 'rolagem' && chave('esticar', 'azul', 'Esticar páginas na tela toda', 'Preenche a tela toda, mesmo que as páginas pareçam esticadas', prefs.esticar, v => { mudarPref('esticar', v); leitor.pintar(); }),
    chave('relogio', 'turq', 'Mostrar o relógio sob as páginas', 'Puxe uma página para baixo para ver a hora', prefs.relogio, v => mudarPref('relogio', v)),
    innerWidth >= 860 && chave('livro', 'lima', 'Duas páginas lado a lado', '', texto ? prefs.colunas : prefs.dupla, v => { if (texto) mudar('colunas')(v); else { mudarPref('dupla', v); leitor.mudarModo(); } }),
    document.fullscreenEnabled && chave('cheia', 'coral', 'Tela cheia', '', !!document.fullscreenElement, v => (mudarPref('cheia', v), v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {}))]));
  const virar = grupoCfg('Virar páginas', ...semVazio([!texto && linhaFixa('virar', 'uva', 'Direção de leitura', dirTexto[direcao]),
    !texto && trio([['hq', hq ? 'HQ' : 'Livro', 'seta-dir'], ['manga', 'Mangá', 'seta-esq'], ['baixo', 'Webtoon', 'seta-baixo']], direcao, v => { livro.manga = v === 'manga' || (v === 'baixo' && !!livro.manga); modo(v === 'baixo' ? 'rolagem' : leitor.modo === 'rolagem' ? 'pagina' : leitor.modo); }),
    (texto || leitor.modo !== 'rolagem') && chave('toque', 'lima', 'Tocar nas bordas para virar a página', 'Toque nas bordas da tela para virar a página. Deslizar continua funcionando.', prefs.bordas, v => mudarPref('bordas', v)), chave('nota', 'ambar', 'Som de papel', 'Um farfalhar ao virar cada página', prefs.somPagina, v => { mudarPref('somPagina', v); som('pagina'); })]));
  // Ao escolher, a página de trás já vira para mostrar como fica.
  const animacao = (texto || leitor.modo !== 'rolagem') && soltoCfg('Animação da página', escolhaVirada(v => { mudarPref('virada', v); if (v !== 'nenhuma') leitor.vira.virar(leitor.vira.antes(), 1, inv()); }));
  const baloes = hq && leitor.modo !== 'rolagem' && grupoCfg('Leitura guiada', ...semVazio([chave('balao', 'coral', 'Tocar no balão para aumentar', 'Só o balão cresce, com o resto da página atrás', prefs.tocarBalao, v => mudarPref('tocarBalao', v)),
    linhaFixa('tela', 'turq', 'Mostrar por', explica[leitor.modo]), trio(modos.filter(m => m[0] !== 'rolagem'), leitor.modo, modo)]));
  const letra = texto && soltoCfg('Letra e página', bloco('Tamanho da letra', escolha([16, 20, 24, 30, 38].map(n => [n, 'A', `font-size:${n}px`]), prefs.tamanho, mudar('tamanho'), 'grupo letras')), bloco('Cor da página', escolha(temas, prefs.tema, mudar('tema'), 'cores')),
    bloco('Tipo de letra', escolha(letras, prefs.fonte, mudar('fonte'))), bloco('Espaço entre linhas', escolha(espacos, prefs.espaco, mudar('espaco')))),
    papel = texto && grupoCfg('Página do livro', ...semVazio([chave('marca', 'azul', 'Título e número na página', 'Como num livro impresso', prefs.cabecalho, mudar('cabecalho')), innerWidth >= 600 && chave('lista', 'rosa', 'Texto alinhado dos dois lados', 'Deixa as margens retinhas', prefs.justo, mudar('justo'))]));
  abrirFolha(...(texto ? [letra, papel, animacao, virar, neste, luz, exibicao] : [luz, animacao, virar, baloes, exibicao, neste]), soltoCfg('Clima', blocoSom()));
}
$('b-ajustes').onclick = configurarLeitura;

addEventListener('keydown', e => { // a lista rola pelo teclado mesmo sem estar em foco
  if (livro || document.querySelector('dialog[open]') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,#rolo') || (e.key === ' ' && e.target.closest('button'))) return;
  const p = rolo.clientHeight * .85, d = { ArrowDown: 60, ArrowUp: -60, PageDown: p, PageUp: -p, ' ': e.shiftKey ? -p : p, Home: -1e6, End: 1e6 }[e.key]; if (d) { e.preventDefault(); rolo.scrollBy({ top: d, behavior: calmo.matches ? 'auto' : 'smooth' }); }
});
addEventListener('keydown', e => {
  if (!livro || painel.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('dica').hidden) { $('dica').click(); return e.preventDefault(); }
  if (e.key === 'Tab' && L.classList.contains('limpo')) { ao.meio(); $('voltar').focus(); return e.preventDefault(); }
  if (e.target.id === 'trilho' && e.key.startsWith('Arrow')) return;
  const k = { ArrowRight: () => pular(inv() ? -1 : 1), ArrowLeft: () => pular(inv() ? 1 : -1), PageDown: () => pular(1), PageUp: () => pular(-1), ArrowDown: () => pular(1), ArrowUp: () => pular(-1),
    ' ': () => pular(e.shiftKey ? -1 : 1), Home: () => leitor.irFracao(0), End: () => leitor.irFracao(ehTexto() ? 0.99999 : 1), Escape: () => history.back(), m: ao.meio,
    f: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {}),
    '+': () => leitor.zoom?.(leitor.z * 1.4, undefined, undefined, true), '=': () => leitor.zoom?.(leitor.z * 1.4, undefined, undefined, true), '-': () => leitor.zoom?.(leitor.z / 1.4, undefined, undefined, true) }[e.key];
  if (!k || (e.key === ' ' && e.target.closest('button'))) return;
  e.preventDefault(); k();
});

/* ---------- Início ---------- */
async function compartilhados() {
  if (!new URLSearchParams(location.search).has('recebido') || !window.caches) return;
  history.replaceState(null, '', location.pathname);
  const c = await caches.open('recebidos'), fs = [];
  for (const k of await c.keys()) { const r = await c.match(k); fs.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-nome')), { type: r.headers.get('content-type') || '' })); await c.delete(k); }
  if (fs.length) receber(fs);
}
aplicarVisual();
await carregarCatalogo(); lembrarMais();
livros = await db.listar();
// Quem já usava o app tinha exemplos nossos: o guia virou tutorial e a HQ "A luz acabou" saiu.
if (prefs.exemplos !== 3) {
  const velhos = livros.filter(l => l.exemplo || (l.autor === 'Crocô Studios' && ['Comece por aqui', 'A luz acabou'].includes(l.titulo)));
  for (const l of velhos) await db.remover(l.id); livros = livros.filter(l => !velhos.includes(l)); mudarPref('exemplos', 3);
}
// Obra do catálogo tem tipo certo: um livro nunca aparece em HQs.
for (const l of livros) { const c = l.catalogo && obra(l.catalogo); if (c && l.tipo !== c.tipo) { l.tipo = c.tipo; delete l.modoHq; db.salvarLivro(l); } }
if (abasIniciais[prefs.abreEm]) aba = prefs.abreEm;
desenhar(); rolou();
// O servidor vem depois: o app abre igual sem internet.
const maisDaConta = () => atualizarMais().catch(e => (console.warn('Devora+: tento depois.', e.message), false));
if (contaAberta()) { const refaz = mudou => { if (mudou && !livro && !painel.open) { const t = rolo.scrollTop; desenhar(); rolo.scrollTop = t; } }; maisDaConta().then(refaz); document.addEventListener('visibilitychange', () => { if (!document.hidden) maisDaConta().then(refaz); });
  carregarTop().then(() => { if (aba === 'inicio' && !livro && rolo.scrollTop < 40) desenhar(); }, () => {}); iniciarSocial(meuCodigo).then(trazerNotas).then(() => { abrirLink(); if (['gente', 'perfil'].includes(aba) && !painel.open) desenhar(); }, () => {}); }
if (db.soMemoria) $('onde').textContent = 'Nesta prévia os livros não ficam guardados: eles somem ao fechar a página.';
await compartilhados();
const ensinar = () => { if (!prefs.viuTutorial && abertura.inicial && !livro && !painel.open) tutorial(); };
// Primeira vez: a abertura do estúdio, a entrada e depois o tutorial. Com a conta já aberta, o app abre direto.
abertura.pronto();
if (abertura.inicial) mudarPref('viuIntro', true);
iniciarNuvem({ espaco: avisarEspaco, livros: () => livros, lendo: () => livro, tirar: async l => { await db.remover(l.id); livros = livros.filter(x => x !== l); }, mudou: () => { if (!livro && !painel.open) { const t = rolo.scrollTop; desenhar(); rolo.scrollTop = t; } } }); sincronizar();
ligarApp(async () => { navigator.storage?.persist?.().catch(() => {}); await iniciarSocial(meuCodigo).then(trazerNotas).catch(e => console.error(e)); await maisDaConta(); retomar(); som('pronto'); desenhar(); avisar('Pronto, você entrou.'); setTimeout(async () => { if (!abertura.inicial || prefs.viuTutorial) await personalizar(); await comoSeChama(); abrirLink(); }, 400); });
painel.addEventListener('close', () => { setTimeout(abrirLink, 300); if (achadas.velha) { achadas.velha = false; if (aba === 'busca' && !livro) desenhar(); } });
passou.then(async () => { if (abertura.inicial) await personalizar(); ensinar(); setTimeout(comoSeChama, 1500); }); passou.then(() => setTimeout(melhorarCapas, 3000));
window.launchQueue?.setConsumer(async p => { if (p.files?.length) receber(await Promise.all(p.files.map(f => f.getFile()))); });
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
