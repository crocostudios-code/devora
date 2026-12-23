// Tutorial de verdade: cada página ensina um gesto, e é fazendo o gesto que se passa de página.
import { prefs, mudarPref } from './db.js';
import { Virada, viradas } from './virada.js';
import { som } from './sons.js';
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

export function abrirTutorial({ el, icone, verHq, aoFim }) {
  const d = document.getElementById('tutorial'), corte = new AbortController();
  let i = 0, virando = false, fila = null, tamanho = prefs.tamanho; const feito = new Set();
  const palco = el('div', { class: 'tut-palco' }), passos = el('div', { class: 'tut-passos', 'aria-hidden': 'true' }), diz = el('p', { class: 'oculto', role: 'status' });
  const fechar = () => { corte.abort(); mudarPref('viuTutorial', true); d.close(); d.replaceChildren(); aoFim(); };
  const cumpriu = (k, onde, frase) => { if (feito.has(k)) return; feito.add(k); onde.textContent = frase; onde.classList.add('ok'); navigator.vibrate && prefs.tatil && navigator.vibrate(12); };
  const pagina = (classe, titulo, texto, ...resto) => el('article', { class: 'tut-pagina ' + classe }, el('h2', { tabindex: -1 }, titulo), el('p', { class: 'tut-texto' }, texto), ...resto);
  const dedo = lado => el('div', { class: 'tut-dedo ' + lado, 'aria-hidden': 'true' }, el('i'), icone('toque'));
  const seguir = () => el('p', { class: 'tut-seguir' }, 'Toque na direita para continuar', icone('seta-dir'));

  const paginas = [
    () => pagina('p-marca', 'Comece por aqui', 'Toque no lado direito da tela para virar a página.', el('span', { class: 'tut-logo' }, el('img', { src: 'icones/devora.svg', alt: '' })), dedo('dir')),
    () => pagina('p-volta', 'Isso! Virou.', 'O lado esquerdo volta. Deslizar o dedo também funciona, para os dois lados.', el('div', { class: 'tut-lados', 'aria-hidden': 'true' }, el('span', {}, icone('seta-esq'), 'Volta'), el('span', {}, icone('letra'), 'Opções'), el('span', {}, 'Avança', icone('seta-dir'))), seguir()),
    () => { const conta = el('p', { class: 'tut-conta' }, 'Toque bem no meio da página.'); const p = pagina('p-meio', 'As opções ficam escondidas', 'Enquanto você lê, a tela fica limpa. Um toque no meio mostra as opções, outro esconde.', conta, dedo('meio'), seguir());
      p.meio = () => { barras.classList.toggle('some'); cumpriu('meio', conta, 'Boa! O Voltar e a engrenagem moram aqui.'); }; return p; },
    () => { const conta = el('p', { class: 'tut-conta' }, 'Escolha uma e veja.'), folhas = ['pepper-04', 'pepper-07'], mini = el('div', { class: 'tut-mini' }), por = () => mini.replaceChildren(el('img', { src: `catalogo/${folhas[0]}.jpg`, alt: '' })); por();
      const v = new Virada(mini, { foto: () => mini.firstChild.cloneNode(), area: () => ({ left: 0, top: 0, width: mini.clientWidth, height: mini.clientHeight }) });
      const ops = viradas.map(([k, nome]) => { const b = el('button', { 'aria-pressed': String(prefs.virada === k), onclick: () => { mudarPref('virada', k); ops.forEach(o => o.setAttribute('aria-pressed', String(o === b))); const velha = v.antes(); folhas.reverse(); por(); som('pagina'); v.virar(velha, 1); cumpriu('virada', conta, 'Fica guardado. Dá para trocar nas opções.'); } }, nome); return b; });
      return pagina('p-virar', 'Como a página vira?', 'Igual papel, deslizando, sumindo aos poucos ou sem animação. Você decide.', mini, el('div', { class: 'tut-ajustes' }, ...ops), conta, seguir()); },
    () => { const amostra = el('p', { class: 'tut-amostra' }, 'Era uma vez uma noite sem luz e um livro que não podia esperar.'), por = () => { amostra.style.fontSize = tamanho + 'px'; }; por();
      const muda = n => { tamanho = Math.min(36, Math.max(14, tamanho + n)); por(); mudarPref('tamanho', tamanho); cumpriu('letra', conta, 'Pronto, já ficou guardado para os seus livros.'); };
      const cor = (t, nome) => { const b = el('button', { class: 'tut-cor t-' + t, 'aria-pressed': String(prefs.tema === t), onclick: () => { mudarPref('tema', t); amostra.dataset.t = t; b.parentElement.querySelectorAll('.tut-cor').forEach(x => x.setAttribute('aria-pressed', String(x === b))); cumpriu('letra', conta, 'Pronto, já ficou guardado para os seus livros.'); } }, nome); return b; };
      const conta = el('p', { class: 'tut-conta' }, 'Mexa à vontade.'); amostra.dataset.t = prefs.tema;
      return pagina('p-letra', 'Do jeito que seu olho gosta', 'Letra maior, menor, papel claro ou escuro.', amostra, el('div', { class: 'tut-ajustes' }, el('button', { 'aria-label': 'Letra menor', onclick: () => muda(-2) }, 'A−'), el('button', { 'aria-label': 'Letra maior', onclick: () => muda(2) }, 'A+'), cor('claro', 'Clara'), cor('papel', 'Papel'), cor('noite', 'Noite')), conta, seguir()); },
    () => { const conta = el('p', { class: 'tut-conta' }, 'Toque num ícone para ver o que ele faz.');
      const b = (ic, nome, frase) => { const x = el('button', { 'aria-pressed': 'false', 'aria-label': nome, onclick: () => { const sim = x.getAttribute('aria-pressed') !== 'true'; x.setAttribute('aria-pressed', String(sim)); x.classList.toggle('bate', sim); conta.textContent = frase; conta.classList.add('ok'); } }, icone(ic), el('span', {}, nome)); return x; };
      return pagina('p-icones', 'Guarde o que gostar', 'Curta, salve para depois ou monte suas estantes.', el('img', { class: 'tut-capa', src: 'catalogo/dom-casmurro.jpg', alt: 'Capa de Dom Casmurro' }), el('div', { class: 'icones ficha-icones' }, b('coracao', 'Curtir', 'Vai para a estante Curtidos, no Início.'), b('relogio', 'Ler depois', 'Fica te esperando na estante Ler depois.'), b('estante', 'Estante', 'Você cria estantes com o nome que quiser.')), conta, seguir()); },
    () => { const rotulo = el('span', {}, 'Baixar e ler agora'), conta = el('p', { class: 'tut-conta' }, 'Toque para ver como é.');
      const b = el('button', { class: 'forte', 'data-baixa': 'tutorial', onclick: () => { if (b.classList.contains('indo')) return; b.classList.add('indo'); let f = 0; const t = setInterval(() => { f = Math.min(1, f + .08); b.style.setProperty('--f', f); rotulo.textContent = f < 1 ? `Baixando ${Math.round(f * 100)}%` : 'Pronto para ler'; if (f >= 1 || corte.signal.aborted) { clearInterval(t); cumpriu('baixar', conta, 'O livro fica no aparelho e abre até sem internet.'); } }, 60); } }, icone('baixar'), rotulo);
      return pagina('p-baixar', 'Nada pesa no seu aparelho', 'As histórias livres só ocupam espaço quando você pede. E o botão com o sinal de mais traz os seus: EPUB, PDF e TXT para livros, CBZ, CBR e PDF para HQs.', b, conta, seguir()); },
    () => pagina('p-fim', 'Agora é com você', 'Que tal uma HQ para treinar?', el('img', { class: 'tut-capa', src: 'catalogo/pepper-01.jpg', alt: 'Capa de Pepper e Cenoura, episódio 1' }), el('div', { class: 'acoes' }, verHq && el('button', { class: 'forte', onclick: () => { fechar(); verHq(); } }, 'Ver “A Poção de Voo”'), el('button', { onclick: fechar }, 'Ir para o Início'))),
  ];
  const barras = el('div', { class: 'tut-barras some', 'aria-hidden': 'true' }, el('span', {}, icone('esq')), el('b', {}, 'Nome do livro'), el('span', {}, icone('engrenagem')));
  let atual;
  async function ir(n) {
    if (virando) { fila = n; return; }
    if (n < 0 || n >= paginas.length) { if (n < 0) { atual.classList.remove('nega'); void atual.offsetWidth; atual.classList.add('nega'); } return; }
    const frente = n > i, sai = atual, entra = paginas[n](); i = n; barras.classList.add('some');
    passos.replaceChildren(...paginas.map((_, k) => el('i', { class: k <= i && 'foi' }))); diz.textContent = `Página ${i + 1} de ${paginas.length}`;
    atual = entra; volta.disabled = !i; avanca.disabled = i === paginas.length - 1;
    if (!sai || calmo.matches) { palco.replaceChildren(entra); entra.querySelector('h2').focus({ preventScroll: true }); return; }
    // A folha vira presa pela lombada; a sombra corre junto.
    virando = true; som('pagina'); const folha = frente ? sai : entra; frente ? palco.prepend(entra) : palco.append(entra); folha.classList.add('virando');
    const q = [{ transform: 'rotateY(0deg)', filter: 'brightness(1)' }, { transform: 'rotateY(-60deg) skewY(-3deg)', filter: 'brightness(.72)', offset: .55 }, { transform: 'rotateY(-112deg)', filter: 'brightness(.5)' }];
    await folha.animate(q, { duration: 480, easing: 'cubic-bezier(.45,.05,.3,1)', direction: frente ? 'normal' : 'reverse', fill: 'both' }).finished.catch(() => {});
    folha.getAnimations().forEach(a => a.cancel()); folha.classList.remove('virando'); sai.remove(); virando = false;
    if (fila != null) { const f = fila; fila = null; return ir(f); } entra.querySelector('h2').focus({ preventScroll: true });
  }
  const volta = el('button', { class: 'tut-seta', 'aria-label': 'Página anterior', onclick: () => ir(i - 1) }, icone('esq')), avanca = el('button', { class: 'tut-seta', 'aria-label': 'Próxima página', onclick: () => ir(i + 1) }, icone('dir'));
  d.replaceChildren(el('div', { class: 'luzes', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')), el('header', {}, passos, el('button', { class: 'tut-pular', onclick: fechar }, 'Pular')), el('div', { class: 'tut-meio' }, volta, el('div', { class: 'tut-livro' }, palco, barras), avanca), diz);
  const on = (t, f) => d.addEventListener(t, f, { signal: corte.signal }); let toque = null, deslizou = 0;
  on('pointerdown', e => { toque = { x: e.clientX, y: e.clientY }; });
  on('pointerup', e => { if (!toque) return; const dx = e.clientX - toque.x, dy = e.clientY - toque.y; toque = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { deslizou = performance.now(); ir(i + (dx < 0 ? 1 : -1)); } });
  on('click', e => { if (performance.now() - deslizou < 400 || e.target.closest('button, header')) return; const r = palco.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; x < .3 ? ir(i - 1) : x > .7 ? ir(i + 1) : atual.meio?.(); });
  on('keydown', e => { if (e.key === 'ArrowRight') ir(i + 1); else if (e.key === 'ArrowLeft') ir(i - 1); });
  on('cancel', e => { e.preventDefault(); fechar(); });
  d.showModal(); ir(0);
}
