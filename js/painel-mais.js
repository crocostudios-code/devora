// O painel do dono: pôr obras no ar, no plano normal ou no Devora+, dar acesso e escolher o espaço de cada plano. Só abre para a conta dona; o servidor confere de novo em cada pedido.
import { abrirZip } from './zip.js';
import { mais, PLUS, DIREITOS, limitar, espacoMais, gente, darAcesso, tirarAcesso, publicar, editar, retirar } from './mais.js';
import { importar, agrupar, aliviar } from './formatos.js';
const GENEROS = ['Aventura', 'Conto', 'Fantasia', 'Ficção científica', 'Humor', 'Infantil', 'Mistério', 'Poesia', 'Romance', 'Teatro', 'Viagem'];
const mb = b => (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: b < 1e7 ? 1 : 0 }) + ' MB', diaDe = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
export function painelMais({ el, icone, abrirPainel, avisar, escolha, cara, limpar, mudou }) {
  const painel = document.getElementById('painel'), campo = (nome, valor, mais = {}) => { const { linhas, ...a } = mais, c = el(linhas ? 'textarea' : 'input', { class: 'campo', 'aria-label': nome, placeholder: nome, autocomplete: 'off', ...a }); c.value = valor ?? ''; return c; };
  const rotulo = (t, c) => el('label', { class: 'rotulado' }, el('span', {}, t), c), atualiza = async () => { await mudou(); };
  const capaLinha = c => el('span', { class: 'capa' }, c ? el('img', { src: c, alt: '', loading: 'lazy' }) : icone('livro'));
  const direito = (valor, fn) => { const s = el('select', { class: 'campo', 'aria-label': 'De quem é' }, el('option', { value: '' }, 'De quem é? Escolha'), ...DIREITOS.map(([v, t]) => el('option', { value: v }, t))); s.value = valor || ''; s.onchange = () => fn(s.value); return s; };
  const planos = (valor, nome) => { const s = el('select', { class: 'campo', 'aria-label': nome }, el('option', { value: 'normal' }, 'Plano normal'), el('option', { value: 'plus' }, 'Só Devora+')); s.value = valor; return s; };
  // Um ZIP com vários gibis dentro vira vários arquivos. Pasta com nome vira coleção.
  async function soltar(arquivos) {
    const sai = [];
    for (const f of arquivos) { let z = null; if (/\.zip$/i.test(f.name)) try { z = await abrirZip(f); } catch {} const ns = (z?.nomes || []).filter(n => /\.(cbz|cbr|cb7|epub|pdf|zip)$/i.test(n) && !/(^|\/)(__MACOSX\/|\.)/.test(n)); if (!ns.length) { sai.push(f); continue; }
      const pasta = n => n.split('/').slice(-2, -1)[0] || '', varias = new Set(ns.map(pasta)).size > 1;
      for (const [i, n] of ns.sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })).entries()) { avisar(`Abrindo o ZIP: ${i + 1} de ${ns.length}…`, null, null, 600000); const g = new File([await z.ler(n, true)], n.split('/').pop()); if (varias) g.pasta = pasta(n); sai.push(g); } }
    return sai;
  }
  const regra = () => el('p', { class: 'nota' }, 'Só vale obra que você pode distribuir: sua, com autorização do autor, de licença livre ou em domínio público. Gibi comprado ou baixado por aí não pode ir para outras pessoas.');
  const semCredito = (d, c) => ['livre', 'autorizado'].includes(d) && !c.trim() ? 'Escreva o crédito: autor, de onde veio e a licença.' : '';

  function inicio() {
    const conta = el('p', { class: 'nota' }, 'Vendo o espaço…'), entradaArq = el('input', { type: 'file', multiple: true, hidden: true, id: 'arquivos-mais', onchange: e => conferir([...e.target.files]) });
    espacoMais().then(e => { conta.textContent = `${mais.linhas.length === 1 ? '1 obra' : mais.linhas.length + ' obras'}, ${mb(e.mais)}. Ainda cabem ${mb(e.sobra)}.`; }, e => { conta.textContent = e.message; });
    abrirPainel('Painel do Devora', conta, entradaArq,
      el('div', { class: 'linhas-perfil' }, el('button', { class: 'forte', onclick: () => entradaArq.click() }, icone('mais'), el('span', {}, 'Pôr livros e gibis')), PLUS && el('button', { onclick: pessoas }, icone('gente'), el('span', {}, 'Quem tem Devora+'), icone('dir')), el('button', { onclick: limites }, icone('baixar'), el('span', {}, PLUS ? 'Espaço de cada plano' : 'Espaço de cada pessoa'), icone('dir'))),
      mais.linhas.length ? el('section', {}, el('h3', {}, 'No ar'), el('ul', { class: 'achados obras-mais' }, ...mais.linhas.map(l => { const c = l.capa && mais.capaDe(l); return el('li', {}, el('button', { class: 'alvo', 'aria-label': 'Editar ' + l.titulo, onclick: () => ficha(l) }, capaLinha(c), el('span', {}, el('strong', {}, l.titulo), el('small', {}, `${l.tipo === 'hq' ? 'HQ' : 'Livro'}, ${PLUS ? (l.plano === 'plus' ? 'Devora+, ' : 'normal, ') : ''}${mb(+l.bytes)}`))), icone('lapis')); }))) : el('p', { class: 'nota' }, 'Nada no ar ainda. Escolha vários arquivos de uma vez, ou um ZIP com todos dentro.'));
  }

  // Depois de escolher os arquivos: confere nome e autor de todos numa tela só e publica em fila.
  async function conferir(arquivos) {
    if (!arquivos.length) return; try { arquivos = await soltar(arquivos); } catch (e) { return avisar(e.message); } const grupos = agrupar(arquivos), lidos = [], erros = [];
    for (const [i, g] of grupos.entries()) { avisar(`Abrindo ${i + 1} de ${grupos.length}…`, null, null, 600000); try { const r = await importar(g); if (g[0].pasta) r.livro.serie = g[0].pasta; lidos.push(r); } catch (e) { erros.push(`${g[0].name}: ${e.message}`); } }
    document.getElementById('aviso').hidden = true; if (erros.length) avisar(erros[0], null, null, 9000); if (!lidos.length) return;
    let de = ''; const erro = el('p', { class: 'erro', role: 'alert' }), cred = campo('Crédito: autor, de onde veio, licença', '', { maxlength: 600 }), caixa = el('div', { hidden: true }, cred), vai = el('button', { class: 'forte' }, icone('foguete'), el('span', {}, lidos.length === 1 ? 'Publicar' : `Publicar ${lidos.length}`));
    const itens = lidos.map(r => { const l = r.livro, i = l.info || {}, o = { r, tipo: l.tipo, nome: campo('Título', limpar(l.titulo) || l.titulo, { maxlength: 160 }), autor: campo('Autor', l.autor || i.escritor || '', { maxlength: 120 }), plano: planos('normal', 'Plano de ' + l.titulo), estado: el('small', { class: 'nota', role: 'status' }, mb(l.tamanho)) }, url = l.capa && URL.createObjectURL(l.capa);
      o.li = el('li', {}, capaLinha(url), el('div', {}, o.nome, o.autor, escolha([['livro', 'Livro'], ['hq', 'HQ']], o.tipo, v => { o.tipo = v; }), PLUS && o.plano, o.estado)); return o; });
    const todas = planos('normal', 'Quem pode ler todas'); todas.onchange = () => itens.forEach(o => { if (!o.feito) o.plano.value = todas.value; });
    let leve = true; const chave = el('button', { class: 'linha-cfg', role: 'switch', 'aria-checked': 'true', onclick: () => { leve = !leve; chave.setAttribute('aria-checked', String(leve)); } }, el('span', {}, 'Deixar as HQs mais leves', el('small', {}, 'Diminui o peso e continua boa para ler. Cabe mais no servidor.')), el('i', { class: 'chave' }));
    let indo = false; vai.onclick = async () => {
      if (indo) return; const p = !de ? 'Falta dizer de quem são as obras.' : semCredito(de, cred.value) || (itens.some(o => !o.feito && !o.nome.value.trim()) ? 'Tem obra sem título.' : ''); erro.textContent = p; if (p) return;
      indo = vai.disabled = true; let n = 0;
      for (const o of itens.filter(o => !o.feito)) { const l = o.r.livro, i = l.info || {}; o.estado.textContent = 'Subindo…';
        try { if (leve && o.tipo === 'hq' && !o.leve) o.leve = await aliviar({ ...l, tipo: 'hq' }, o.r.arquivo, f => { o.estado.textContent = `Deixando mais leve… ${Math.floor(f * 100)}%`; }).catch(() => o.r.arquivo); const arquivo = leve && o.leve || o.r.arquivo;
          await publicar({ titulo: o.nome.value.trim(), autor: o.autor.value.trim(), tipo: o.tipo, plano: o.plano.value, formato: !arquivo.paginas && /^[a-z0-9]{2,8}$/.test(l.formato || '') ? l.formato : 'cbz', serie: (l.serie || '').slice(0, 120) || null, ano: +i.ano >= 1 && +i.ano <= 2200 ? Math.floor(+i.ano) : null, sinopse: (i.sinopse || '').slice(0, 1500), generos: (i.generos || []).filter(g => GENEROS.includes(g)).slice(0, 4), direito: de, credito: caixa.hidden ? '' : cred.value.trim(), total: l.total > 0 && l.tipo === o.tipo ? Math.min(20000, l.total) : null }, arquivo, l.capa, f => { o.estado.textContent = `Subindo… ${Math.floor(f * 100)}%`; }); o.feito = true; n++; o.estado.textContent = 'No ar'; o.li.classList.add('feito'); }
        catch (e) { console.error(e); o.estado.textContent = e.message; } }
      indo = vai.disabled = false; await atualiza().catch(() => {}); if (!vai.isConnected) return; if (itens.every(o => o.feito)) { inicio(); avisar(n === 1 ? 'Obra no ar.' : `${n} obras no ar.`); } else { vai.lastChild.textContent = 'Tentar de novo'; erro.textContent = 'Algumas não subiram. Toque para tentar de novo.'; }
    };
    abrirPainel(lidos.length === 1 ? 'Conferir a obra' : `Conferir ${lidos.length} obras`, PLUS && itens.length > 1 && rotulo('Quem pode ler todas', todas), el('ul', { class: 'conferir' }, ...itens.map(o => o.li)), direito('', v => { de = v; caixa.hidden = !['livre', 'autorizado'].includes(v); erro.textContent = ''; }), caixa, itens.some(o => o.tipo === 'hq') && el('div', { class: 'cartao-cfg' }, chave), regra(), erro, vai, el('p', { class: 'nota' }, 'Deixe esta tela aberta até terminar. Sinopse, gênero e capa você muda depois, tocando na obra.'));
  }

  function ficha(l) {
    let tipo = l.tipo, de = l.direito, capaNova = null; const gs = new Set(l.generos), erro = el('p', { class: 'erro', role: 'alert' }), salva = el('button', { class: 'forte' }, 'Guardar');
    const nome = campo('Título', l.titulo, { maxlength: 160 }), autor = campo('Autor', l.autor, { maxlength: 120 }), serie = campo('Coleção', l.serie, { maxlength: 120 }), ano = campo('Ano', l.ano, { inputmode: 'numeric', maxlength: 4 }), sin = campo('Sinopse', l.sinopse, { linhas: true, maxlength: 1500 }), cred = campo('Crédito', l.credito, { maxlength: 600 });
    const plano = planos(l.plano, 'Quem pode ler'); const img = capaLinha(l.capa && mais.capaDe(l)), arq = el('input', { type: 'file', accept: 'image/*', hidden: true, id: 'capa-mais', onchange: e => { const f = e.target.files[0]; if (!f) return; capaNova = f; img.replaceChildren(el('img', { src: URL.createObjectURL(f), alt: '' })); } });
    const generos = el('div', { class: 'grupo solto-g', role: 'group', 'aria-label': 'Gêneros' }, ...GENEROS.map(g => el('button', { type: 'button', 'aria-pressed': String(gs.has(g)), onclick: e => { gs.has(g) ? gs.delete(g) : gs.size < 4 && gs.add(g); e.currentTarget.setAttribute('aria-pressed', String(gs.has(g))); } }, g)));
    salva.onclick = async () => { const a = ano.value.trim(), p = !nome.value.trim() ? 'Falta o título.' : a && !/^\d{1,4}$/.test(a) || +a > 2200 ? 'O ano é só número, como 1999.' : !de ? 'Falta dizer de quem é.' : semCredito(de, cred.value); erro.textContent = p; if (p) return; salva.disabled = true;
      try { await editar(l, { titulo: nome.value.trim(), autor: autor.value.trim(), serie: serie.value.trim() || null, ano: +a || null, sinopse: sin.value.trim(), generos: [...gs], direito: de, credito: cred.value.trim(), tipo, plano: PLUS ? plano.value : 'normal' }, capaNova); await atualiza(); inicio(); avisar('Guardado.'); } catch (e) { erro.textContent = e.message; salva.disabled = false; } };
    const tirar = el('button', { class: 'perigo', onclick: () => abrirPainel('Tirar do ar?', el('p', {}, `“${l.titulo}” sai do ar e o arquivo é apagado do servidor. Para voltar, você põe o arquivo de novo.`), el('div', { class: 'acoes' }, el('button', { class: 'perigo', onclick: async e => { e.currentTarget.disabled = true; try { await retirar(l); await atualiza(); inicio(); avisar('Saiu do ar.'); } catch (x) { avisar(x.message); } } }, 'Tirar do ar'), el('button', { onclick: () => ficha(l) }, 'Deixar como está'))) }, 'Tirar do ar');
    abrirPainel('Editar obra', el('div', { class: 'ed-capa' }, img, arq, el('button', { onclick: () => arq.click() }, icone('imagem'), 'Trocar a capa')), PLUS && rotulo('Quem pode ler', plano), rotulo('Título', nome), rotulo('Autor', autor), rotulo('Sinopse', sin), el('div', { class: 'rotulado' }, el('span', {}, 'Tipo'), escolha([['livro', 'Livro'], ['hq', 'HQ']], tipo, v => { tipo = v; })), el('div', { class: 'rotulado' }, el('span', {}, 'Gêneros, até quatro'), generos), rotulo('Coleção', serie), rotulo('Ano', ano), rotulo('De quem é', direito(de, v => { de = v; })), rotulo('Crédito', cred), erro, el('div', { class: 'acoes' }, salva, tirar));
  }

  function pessoas() {
    const busca = campo('Nome ou código da pessoa', '', { type: 'search' }), lista = el('ul', { class: 'achados gente-mais' }), aviso = el('p', { class: 'nota', role: 'status' }, 'Buscando…'); let espera, vez = 0;
    const troca = async (p, fn, texto) => { try { await fn(); avisar(texto); await ver(); } catch (e) { avisar(e.message); } };
    const dar = p => abrirPainel(`Liberar para ${p.nome || 'esta pessoa'}`, el('p', {}, 'Por quanto tempo?'), el('div', { class: 'linhas-perfil' }, ...[[null, 'Sem prazo'], [30, '30 dias'], [90, '3 meses'], [365, '1 ano']].map(([d, t]) => el('button', { onclick: async () => { try { await darAcesso(p.id, d); pessoas(); avisar(`${p.nome || 'A pessoa'} já pode ler o Devora+.`); } catch (e) { avisar(e.message); } } }, icone('relogio'), el('span', {}, t), icone('dir')))), el('button', { onclick: pessoas }, 'Voltar'));
    async function ver() { const n = ++vez; try { const ps = await gente(busca.value.trim()); if (n !== vez) return; const tem = ps.filter(p => p.tem).length;
      aviso.textContent = ps.length ? (tem === 1 ? '1 pessoa liberada.' : `${tem} pessoas liberadas.`) + ' Aparece aqui quem já entrou no Devora.' : busca.value ? 'Não achei ninguém. Peça o código que aparece no Devora+ da pessoa.' : 'Ninguém além de você entrou no Devora ainda.';
      lista.replaceChildren(...ps.map(p => el('li', {}, cara(p.nome || '?', p.cor), el('span', { class: 'quem' }, el('strong', {}, p.nome || 'Sem nome'), el('small', {}, p.tem ? (p.ate ? 'Até ' + diaDe(p.ate) : 'Liberada, sem prazo') : p.codigo.replace(/(.{4})/, '$1-'))), el('button', { class: p.tem ? '' : 'forte', 'aria-label': `${p.tem ? 'Tirar o acesso de' : 'Liberar para'} ${p.nome || p.codigo}`, onclick: () => p.tem ? troca(p, () => tirarAcesso(p.id), `${p.nome || 'A pessoa'} ficou sem o Devora+.`) : dar(p) }, p.tem ? 'Tirar' : 'Liberar')))); } catch (e) { if (n === vez) aviso.textContent = e.message; } }
    busca.oninput = () => { clearTimeout(espera); espera = setTimeout(ver, 250); };
    abrirPainel('Quem tem Devora+', busca, aviso, lista, el('button', { onclick: inicio }, 'Voltar ao painel')); ver();
  }
  function limites() {
    const ops = [50, 100, 150, 200, 300, 400, 500], faz = (nome, k) => { const s = el('select', { class: 'campo', 'aria-label': nome }, ...ops.map(n => el('option', { value: n }, n + ' MB'))), agora = Math.round(mais.limites[k] / 1048576); if (!ops.includes(agora)) s.append(el('option', { value: agora }, agora + ' MB')); s.value = agora; return s; }, a = faz('Plano normal', 'normal'), b = faz('Devora+', 'mais'), erro = el('p', { class: 'erro', role: 'alert' });
    if (!PLUS) return abrirPainel('Espaço de cada pessoa', el('p', {}, 'Quanto cada pessoa pode guardar na conta com os próprios livros e gibis. Um gibi costuma ter de 15 a 40 MB.'), rotulo('Espaço por pessoa', a), erro,
      el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: async () => { try { const n = a.value * 1048576; await limitar({ normal: n, mais: Math.max(n, mais.limites.mais) }); await atualiza(); inicio(); avisar('Limite guardado.'); } catch (e) { erro.textContent = e.message; } } }, 'Guardar'), el('button', { onclick: inicio }, 'Voltar')),
      el('p', { class: 'nota' }, 'Quem passar do limite não perde nada: o arquivo fica só no aparelho. Os arquivos das pessoas, somados, param em 300 MB, para sobrar lugar para as suas obras.'));
    abrirPainel('Espaço de cada plano', el('p', {}, 'Quanto cada pessoa pode guardar na conta com os próprios livros e gibis. Um gibi costuma ter de 15 a 40 MB.'), rotulo('Plano normal', a), rotulo('Devora+', b), erro,
      el('div', { class: 'acoes' }, el('button', { class: 'forte', onclick: async () => { if (+a.value > +b.value) { erro.textContent = 'O Devora+ não pode ter menos espaço que o plano normal.'; return; } try { await limitar({ normal: a.value * 1048576, mais: b.value * 1048576 }); await atualiza(); inicio(); avisar('Limites guardados.'); } catch (e) { erro.textContent = e.message; } } }, 'Guardar'), el('button', { onclick: inicio }, 'Voltar')),
      el('p', { class: 'nota' }, 'Quem passar do limite não perde nada: os arquivos novos ficam só no aparelho. No servidor grátis, tudo junto cabe em 700 MB.'));
  }
  inicio();
}
