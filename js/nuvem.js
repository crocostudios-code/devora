// A biblioteca na conta: o que a pessoa põe num aparelho aparece nos outros, com o lugar da leitura, as marcas e as estantes.
// Cada livro guarda: nuvem (nome dele na conta), dono, mudouEm (última mudança aqui), foiEm (última mudança já enviada), enviado (arquivo já subiu), longe (arquivo ainda não está neste aparelho).
import * as db from './db.js';
import { api, chamarArquivo, contaAtual, contaAberta } from './conta.js';
import { diario, guardar } from './leitura.js';
import { obra, baixar, capaUrl } from './catalogo.js';
import { embrulhar, desembrulhar } from './pacote.js';
import { importar, VERSAO_CAPA } from './formatos.js';
const MAIOR = 50 * 1048576, soDaqui = ['id', 'capa', 'mini', 'miniDe', 'capaFraca', 'imagens', 'nuvem', 'dono', 'foiEm', 'enviado', 'longe', 'ficou', 'capaV', 'capaFoi', 'textoV']; // capaPropria: quando a pessoa trocou a capa (negativo = voltou para a original)
export const ligada = () => contaAberta() && !!contaAtual() && db.prefs.nuvem !== false && !db.soMemoria;
export const espaco = async () => (await api('rpc/devora_espaco', { metodo: 'POST', corpo: {} }))[0];
let app, rodando = null, denovo = false, parado = false, espera, ultima = 0;
export const retomar = () => { parado = false; return sincronizar(); };
const eu = () => contaAtual()?.id, estado = () => { const n = diario.nuvem; if (n?.dono === eu()) return n; if (n) Object.assign(diario, { estantes: [], curtidos: [], depois: [], gosta: null, jaLeu: {}, naoQuero: [], viu: {}, cansa: {}, notas: {}, top: [], topVai: 0 }); /* eram de outra pessoa */ return (diario.nuvem = { dono: eu(), ate: '', base: '', apagar: [] }); };
const caminho = chave => 'devora-livros/' + eu() + '/' + chave.replace(/:/g, '-');
const meu = l => !l.dono || l.dono === eu();
const chaveDe = l => l.nuvem || (l.catalogo ? 'c:' + l.catalogo : 'a:' + l.id);
const dadosDe = l => Object.fromEntries(Object.entries(l).filter(([k, v]) => !soDaqui.includes(k) && v !== undefined && !(v instanceof Blob)));

export function iniciarNuvem(a) { app = a; db.aoMudar(() => depois()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (espera) sincronizar(); } else if (Date.now() - ultima > 20000) sincronizar(); }); addEventListener('online', () => sincronizar()); }
export const depois = (ms = 6000) => { if (!ligada()) return; clearTimeout(espera); espera = setTimeout(() => sincronizar(), ms); };
// Uma vez por vez; se algo mudar no meio, roda de novo no fim.
export function sincronizar() {
  clearTimeout(espera); espera = null; if (!app || !ligada() || parado) return Promise.resolve();
  if (rodando) { denovo = true; return rodando; }
  return rodando = (async () => { const dono = eu(); try { do { denovo = false; const mudou = await puxar(dono); if (mudou) app.mudou(); await empurrar(dono); } while (denovo && eu() === dono); ultima = Date.now(); } catch (e) { if (eu() !== dono) return; console.warn('Biblioteca: tento de novo depois.', e.message); } finally { rodando = null; } })();
}
const confere = dono => { if (eu() !== dono) throw new Error('A conta mudou no meio.'); };

async function puxar(dono) {
  const n = estado(); let mudou = false, linhas;
  do {
    linhas = await api(`devora_biblioteca?select=livro,dados,arquivo,apagado,mudou&order=mudou&limit=500${n.ate ? '&mudou=gt.' + encodeURIComponent(n.ate) : ''}`); confere(dono);
    const faltam = linhas.filter(r => r.arquivo && !r.apagado && (l => !l || trocou(l, r))(achar(r))).map(r => r.livro), capas = new Map();
    for (let i = 0; i < faltam.length; i += 40) for (const c of await api(`devora_biblioteca?select=livro,capa&livro=in.(${faltam.slice(i, i + 40).map(c => `"${c}"`).join(',')})`)) capas.set(c.livro, c.capa);
    confere(dono); for (const r of linhas) { if (await aplicar(r, capas.get(r.livro), dono)) mudou = true; n.ate = r.mudou; } guardar();
  } while (linhas.length === 500);
  return mudou;
}
const trocou = (l, r) => !l.catalogo && (r.dados.capaPropria || 0) !== (l.capaPropria || 0) && (r.dados.mudouEm || 0) > (l.mudouEm || 0);
const achar = r => { const ls = app.livros().filter(meu); return ls.find(l => l.nuvem === r.livro) || ls.find(l => l.catalogo && 'c:' + l.catalogo === r.livro)
  || (!r.apagado && r.dados.tamanho && ls.find(l => !l.nuvem && !l.catalogo && l.tamanho === r.dados.tamanho && l.formato === r.dados.formato)); }; // o mesmo arquivo posto nos dois aparelhos vira um só
async function aplicar(r, capa, dono) {
  if (r.livro === '_conta') return juntar(r.dados);
  const l = achar(r), dela = r.dados.mudouEm || 0;
  if (r.apagado) { if (!l || app.lendo() === l || (l.mudouEm || 0) > dela) return false; await app.tirar(l); return true; }
  if (l && !l.catalogo) { // a cópia saiu da conta em outro aparelho: quem tem o arquivo fica com ele, quem não tem não abre mais
    if (!r.arquivo && l.enviado) { if (l.longe) { await app.tirar(l); return true; } l.enviado = false; l.ficou = 'solto'; await db.gravar(l); }
    else if (r.arquivo && l.ficou === 'solto') { l.enviado = true; delete l.ficou; await db.gravar(l); }
  }
  if (l) {
    const novo = dela > (l.mudouEm || 0) && app.lendo() !== l; if (!novo && l.nuvem) { if (r.arquivo) l.enviado = true; return false; }
    if (novo && capa && trocou(l, r)) { try { l.capa = deTexto(capa); l.capaV = r.dados.capaPropria > 0 ? VERSAO_CAPA : 0; } catch {} }
    if (novo) { l.capaFoi = r.dados.capaPropria; for (const k of Object.keys(l)) if (!soDaqui.includes(k)) delete l[k]; Object.assign(l, r.dados); l.foiEm = dela; }
    l.nuvem = r.livro; l.dono = dono; if (r.arquivo) l.enviado = true; await db.gravar(l); return novo;
  }
  const item = r.dados.catalogo && obra(r.dados.catalogo); if (!item && !r.arquivo && !/^m-/.test(r.dados.catalogo || '')) return false; // sem arquivo na conta não há o que abrir
  const novo = { ...r.dados, id: r.livro.startsWith('a:') ? r.livro.slice(2) : crypto.randomUUID?.() || String(Math.random()).slice(2), nuvem: r.livro, dono, foiEm: dela, longe: true, enviado: !!r.arquivo, capa: null, capaV: r.dados.capaPropria > 0 ? VERSAO_CAPA : 0, capaFoi: r.dados.capaPropria };
  try { const f = item ? capaUrl(item) : capa; if (f) novo.capa = item ? await (await fetch(f)).blob() : deTexto(f); } catch {}
  confere(dono); if (achar(r)) return false; await db.gravar(novo); app.livros().push(novo); return true;
}
// Estantes, curtidos e "ler depois". Se os dois lados mudaram, junta.
const daConta = () => ({ estantes: diario.estantes || [], curtidos: diario.curtidos || [], depois: diario.depois || [], gosta: diario.gosta || null, jaLeu: diario.jaLeu || {}, naoQuero: diario.naoQuero || [], nomeado: diario.nomeado === contaAtual()?.email });
function juntar(dela) {
  const n = estado(), aqui = JSON.stringify(daConta()), la = JSON.stringify({ estantes: dela.estantes || [], curtidos: dela.curtidos || [], depois: dela.depois || [], gosta: dela.gosta || null, jaLeu: dela.jaLeu || {}, naoQuero: dela.naoQuero || [], nomeado: !!dela.nomeado }); if (aqui === la) { n.base = la; return false; }
  const v = JSON.parse(la); if (aqui !== n.base && n.base !== null) { const a = JSON.parse(aqui), une = (x, y) => [...new Set([...x, ...y])]; v.curtidos = une(a.curtidos, v.curtidos); v.depois = une(a.depois, v.depois); v.naoQuero = une(a.naoQuero, v.naoQuero); v.jaLeu = { ...v.jaLeu, ...a.jaLeu }; if (a.gosta) v.gosta = une(a.gosta, v.gosta || []); v.nomeado ||= a.nomeado;
    for (const e of a.estantes) { const o = v.estantes.find(x => x.id === e.id); if (o) { o.nome = e.nome; o.itens = une(o.itens || [], e.itens || []); } else v.estantes.push(e); } }
  const nomeado = v.nomeado ? contaAtual().email : ''; Object.assign(diario, v, { nomeado }); n.base = la; guardar(); return true;
}

const manda = linhas => linhas.length ? api('devora_biblioteca?on_conflict=pessoa,livro', { metodo: 'POST', corpo: linhas, mais: { prefer: 'resolution=merge-duplicates,return=minimal' } }) : null;
async function empurrar(dono) {
  const n = estado();
  while (n.apagar.length) { const a = n.apagar[0]; if (a.arquivo) await chamarArquivo('DELETE', 'devora-livros', { prefixes: [caminho(a.livro).slice(14)] }); await manda([{ pessoa: dono, livro: a.livro, dados: { mudouEm: a.em }, capa: null, arquivo: 0, apagado: true }]); confere(dono); n.apagar.shift(); guardar(); }
  // Abriu espaço na conta? O que tinha ficado de fora tenta de novo.
  const fora = app.livros().filter(l => meu(l) && l.ficou === 'cheio'); if (fora.length) { const e = await espaco(); confere(dono); let u = e.usado; for (const l of fora) { const t = l.tamanho || MAIOR; if (e.cabe && u + t <= e.limite) { u += t; delete l.ficou; } } }
  const leves = [];
  for (const l of app.livros().filter(meu)) {
    const sobe = !l.catalogo && !l.enviado && !l.longe && !l.ficou; if (l.nuvem && l.foiEm === l.mudouEm && !sobe) continue;
    l.nuvem = chaveDe(l); l.dono = dono; l.mudouEm ||= Date.now(); const em = l.mudouEm, linha = { pessoa: dono, livro: l.nuvem, dados: dadosDe(l), apagado: false };
    if (JSON.stringify(linha.dados).length > 55000) linha.dados.marcas = (linha.dados.marcas || []).slice(-100);
    if (!l.catalogo && !l.enviado) {
      if (l.longe || l.ficou) { await db.gravar(l); continue; }
      const t = await subir(l); confere(dono); if (!t) { await db.gravar(l); app.mudou(); continue; }
      await manda([{ ...linha, capa: await capaLeve(l.capa), arquivo: t }]); l.enviado = true; l.foiEm = em; l.capaFoi = linha.dados.capaPropria; await db.gravar(l); continue;
    }
    if (!l.catalogo && l.capaPropria !== l.capaFoi) { const foi = l.capaPropria; await manda([{ ...linha, capa: await capaLeve(l.capa) }]); confere(dono); l.foiEm = em; l.capaFoi = foi; await db.gravar(l); continue; }
    leves.push([l, em, linha]);
  }
  for (let i = 0; i < leves.length; i += 50) { const g = leves.slice(i, i + 50); await manda(g.map(x => x[2])); confere(dono); for (const [l, em] of g) { l.foiEm = em; await db.gravar(l); } }
  const c = daConta(), s = JSON.stringify(c); if (s !== n.base && (n.base || c.nomeado || c.estantes.length + c.curtidos.length + c.depois.length + c.naoQuero.length + (c.gosta?.length || 0))) { await manda([{ pessoa: dono, livro: '_conta', dados: c, apagado: false }]); confere(dono); n.base = s; guardar(); }
}
// Devolve o tamanho guardado, ou 0 se não coube (e anota por quê).
async function subir(l) {
  const a = await db.pegarArquivo(l.id); if (!a) { l.ficou = 'sumiu'; return 0; }
  const b = a.paginas ? embrulhar(a.paginas) : a.arq; if (b.size > MAIOR) { l.ficou = 'grande'; return 0; }
  const e = await espaco(); if (!e.cabe || e.usado + b.size > e.limite) { l.ficou = 'cheio'; app.espaco?.({ ...e, cheio: true }); return 0; }
  const r = await chamarArquivo('POST', caminho(l.nuvem), b); if (r.ok || r.status === 409 || (await r.clone().text()).includes('Duplicate')) { app.espaco?.({ ...e, usado: e.usado + b.size }); return b.size; }
  throw new Error('O arquivo não subiu (' + r.status + ').');
}
// Cópias na conta de arquivos que também estão neste aparelho. O que só existe na conta fica fora: tirar de lá seria perder.
export async function copias() { const v = []; for (const l of app.livros()) if (contaAtual() && l.dono === eu() && !l.catalogo && l.enviado && !l.longe && l.nuvem && await db.pegarArquivo(l.id)) v.push(l); return v; }
export async function soltarCopias() {
  const dono = eu(); await rodando; let n = 0;
  for (const l of await copias()) {
    confere(dono); const r = await chamarArquivo('DELETE', 'devora-livros', { prefixes: [caminho(l.nuvem).slice(14)] }); if (!r.ok) throw new Error('Não consegui tirar todas as cópias agora. Tente de novo.');
    await manda([{ pessoa: dono, livro: l.nuvem, dados: dadosDe(l), capa: null, arquivo: 0, apagado: false }]); l.enviado = false; l.ficou = 'solto'; await db.gravar(l); n++;
  }
  return n;
}
export async function voltarCopias() { for (const l of app.livros()) if (l.ficou === 'solto') { delete l.ficou; await db.gravar(l); } return sincronizar(); }
// Traz para este aparelho o arquivo de um livro que veio de outro.
const trazendo = new Map();
export function trazerArquivo(l, andou = () => {}) {
  if (!trazendo.has(l)) trazendo.set(l, (async () => { try {
    const item = l.catalogo && obra(l.catalogo); let r;
    if (item) r = await baixar(item, andou); else if (/^m-/.test(l.catalogo || '')) throw new Error('Essa obra saiu do Devora+, ou falta internet para achar.');
    else {
      const x = await chamarArquivo('GET', 'authenticated/' + caminho(l.nuvem)); if (!x.ok) throw new Error('Não achei o arquivo na sua conta. Adicione de novo neste aparelho.');
      const total = +x.headers.get('content-length') || l.tamanho, partes = []; let veio = 0; try { for (const c = x.body.getReader();;) { const { done, value } = await c.read(); if (done) break; partes.push(value); veio += value.length; andou(Math.min(1, veio / total)); } } catch { throw new Error('A internet caiu no meio do caminho. Tente de novo.'); }
      const b = new Blob(partes), ps = await desembrulhar(b); r = ps ? { arquivo: { paginas: ps }, livro: {} } : await importar([new File([b], 'livro.' + (l.formato || 'cbz'))]);
    }
    if (r.livro.capa && !(l.capaPropria > 0)) { l.capa = r.livro.capa; l.capaV = VERSAO_CAPA; } // a da conta é menor
    for (const k of ['imagens', 'total', 'formato', 'capa']) if (l[k] == null && r.livro[k] != null) l[k] = r.livro[k];
    if (item) l.textoV = item.texto || 1;
    delete l.longe; await db.adicionar(l, r.arquivo, true); return l;
  } finally { trazendo.delete(l); } })());
  return trazendo.get(l);
}
export function apagarDaConta(l) { if (!contaAtual() || !l.nuvem || l.dono !== eu()) return; estado().apagar.push({ livro: l.nuvem, arquivo: !l.catalogo && !!l.enviado, em: Date.now() }); for (const x of app.livros()) if (x.ficou === 'cheio') delete x.ficou; guardar(); depois(200); }
export const podeTirarDaqui = l => ligada() && l.dono === eu() && !l.longe && (l.catalogo || l.enviado);
export async function tirarDaqui(l) { l.longe = true; await db.tirarArquivo(l.id); await db.gravar(l); }
// Ao apagar o perfil: os arquivos primeiro, porque depois ninguém mais acha.
export async function apagarTudo() { parado = true; denovo = false; await rodando; for (;;) { const x = await chamarArquivo('POST', 'list/devora-livros', { prefix: eu(), limit: 100 }), ls = x.ok ? await x.json() : null; if (ls && !ls.length) break; const r = ls && await chamarArquivo('DELETE', 'devora-livros', { prefixes: ls.map(o => eu() + '/' + o.name) }); if (!r?.ok) throw new Error('Não consegui apagar seus arquivos agora. Tente de novo.'); } for (const l of app.livros()) if (l.dono === eu()) { for (const k of ['nuvem', 'dono', 'foiEm', 'enviado']) delete l[k]; if (l.longe) await app.tirar(l); else await db.gravar(l); } delete diario.nuvem; guardar(); }

const deTexto = t => { const [c, d] = t.split(','); return new Blob([Uint8Array.from(atob(d), x => x.charCodeAt(0))], { type: c.slice(5).split(';')[0] }); };
async function capaLeve(b) {
  if (!b) return null; try { const i = await createImageBitmap(b), w = Math.min(540, i.width), c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.height * w / i.width); { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); } i.close?.();
    for (const q of [.86, .74, .55, .3]) { const t = c.toDataURL('image/jpeg', q); if (t.length <= 180000) return t; } } catch {} return null;
}
