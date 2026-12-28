import { CONFIG } from '../config';
import { avisoDeMare, mareDaRodada } from '../logica/mare';
import { crocmasLivres, segundosRestantes, type Partida } from '../logica/partida';

export const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const NOME_DA_FASE = { escolha: 'Escolha!', revelacao: 'Revelação!', briga: 'Briga!', fim: '' };
const TOTAL = CONFIG.partida.rodadas;

/** Só mexe na página quando o texto muda de verdade. */
function escrever(alvo: HTMLElement, texto: string) {
  if (alvo.textContent !== texto) alvo.textContent = texto;
}

function criar(marca: string, classe: string, pai: HTMLElement) {
  const novo = document.createElement(marca);
  novo.className = classe;
  pai.append(novo);
  return novo;
}

export function criarInterface(fotos: Record<string, string>) {
  // Os botões da mão são sempre os mesmos: trocar o elemento cortaria um arraste no meio.
  const lugares = Array.from({ length: CONFIG.partida.cartasNaMao }, () => {
    const botao = criar('button', 'carta', el('mao')) as HTMLButtonElement;
    botao.type = 'button';
    const foto = criar('img', '', botao) as HTMLImageElement;
    foto.alt = '';
    foto.draggable = false;
    return {
      botao, foto,
      custo: criar('i', '', botao),
      nome: criar('b', '', botao),
      numeros: criar('span', '', botao),
    };
  });
  const marcas = Array.from({ length: TOTAL }, (_, i) => {
    const li = criar('li', '', el('marcas'));
    li.classList.toggle('alta', mareDaRodada(i + 1) === 'alta');
    return li;
  });
  const moedas = Array.from({ length: CONFIG.crocmas.maximo }, () => criar('i', '', el('moedas')));

  let recado = '';
  let recadoAte = 0;

  return {
    botoesDaMao: lugares.map((l) => l.botao),

    avisar(texto: string) {
      recado = texto;
      recadoAte = performance.now() + 1800;
    },

    anunciar(texto: string) {
      const letreiro = el('letreiro');
      letreiro.textContent = texto;
      for (const a of letreiro.getAnimations()) a.cancel();
      const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
      letreiro.animate(
        parado
          ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
          : [
              { opacity: 0, scale: 0.4 },
              { opacity: 1, scale: 1.12, offset: 0.18 },
              { opacity: 1, scale: 1, offset: 0.3 },
              { opacity: 1, scale: 1, offset: 0.75 },
              { opacity: 0, scale: 1.25 },
            ],
        { duration: 950, easing: 'ease-out' },
      );
    },

    anunciarFase(p: Partida) {
      if (p.fase !== 'fim') this.anunciar(p.fase === 'escolha' ? `Rodada ${p.rodada}` : NOME_DA_FASE[p.fase]);
    },

    mostrar(p: Partida, escolhida: number | null) {
      const eu = p.jogadores.jogador;
      const livres = crocmasLivres(eu);
      const escolhendo = p.fase === 'escolha' && !eu.jogada.pronto;
      const aviso = avisoDeMare(p.rodada);

      escrever(el('rodada'), `Rodada ${p.rodada} de ${TOTAL}`);
      escrever(el('mare'), mareDaRodada(p.rodada) === 'alta' ? 'Maré alta: só pelo meio' : 'Maré baixa');
      marcas.forEach((li, i) => {
        li.classList.toggle('feita', i + 1 < p.rodada);
        li.classList.toggle('atual', i + 1 === p.rodada);
      });

      const segundos = Math.ceil(segundosRestantes(p));
      escrever(el('relogio'), String(segundos));
      el('relogio').dataset.fase = p.fase;
      el('relogio').classList.toggle('pressa', p.fase === 'escolha' && segundos <= 5);

      if (performance.now() > recadoAte) recado = '';
      const dica =
        p.rodada === 1 && escolhendo && !eu.jogada.aliados.length ? 'Arraste uma carta para a sua metade' : '';
      escrever(el('aviso'), recado || dica || (aviso && p.fase !== 'fim' ? `A maré ${aviso} na próxima rodada!` : ''));

      escrever(el('crocmas'), String(livres));
      moedas.forEach((m, i) => {
        m.classList.toggle('cheia', i < livres);
        m.classList.toggle('reservada', i >= livres && i < eu.crocmas);
      });

      const pronto = el<HTMLButtonElement>('pronto');
      pronto.disabled = !escolhendo;
      escrever(pronto, p.fase === 'escolha' ? 'Pronto!' : NOME_DA_FASE[p.fase] || 'Fim');

      lugares.forEach(({ botao, foto, custo, nome, numeros }, i) => {
        const carta = eu.mao[i];
        botao.classList.toggle('vazia', !carta);
        botao.disabled = !carta || !escolhendo;
        if (!carta) return;
        const ficha = CONFIG.cartas[carta.tipo];
        const posta = eu.jogada.aliados.some((a) => a.carta.id === carta.id);
        if (botao.dataset.tipo !== carta.tipo) {
          botao.dataset.tipo = carta.tipo;
          foto.src = fotos[carta.tipo];
        }
        escrever(custo, String(ficha.custo));
        escrever(nome, ficha.nome);
        escrever(numeros, posta ? 'Tirar' : `${ficha.dano} dano\n${ficha.vida} vida`);
        botao.classList.toggle('posta', posta);
        botao.classList.toggle('cara', !posta && ficha.custo > livres);
        botao.setAttribute('aria-pressed', String(carta.id === escolhida));
      });
    },

    abrirPainel(titulo: string, linhas: string[], botao: string, aoTocar: () => void) {
      el('painel-titulo').textContent = titulo;
      el('painel-texto').replaceChildren(
        ...linhas.map((texto) => {
          const p = document.createElement('p');
          p.textContent = texto;
          return p;
        }),
      );
      const b = el<HTMLButtonElement>('painel-botao');
      b.textContent = botao;
      b.onclick = () => {
        el('painel').hidden = true;
        aoTocar();
      };
      el('painel').hidden = false;
      b.focus({ preventScroll: true });
    },
  };
}
