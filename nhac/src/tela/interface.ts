import { CONFIG, type CartaId, type CrocId, type Nivel } from '../config';
import { devoraveisDe, type Lado } from '../logica/briga';
import { adiantarMare, avisoDeMare, mareAos, segundosAteMudar } from '../logica/mare';
import { mudancas } from '../logica/ajustes';
import { pintarCartas } from './cartas';
import type { Fotos } from './retratos';
import type { Explicacao } from './explicacoes';
import { cartasDe, motivoParaNaoUsar, nivelDaFuria, premioDe, renda, segundosDe, type Partida } from '../logica/partida';

export const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** O que o próximo toque na arena faz. */
export type Mira = 'devorar' | 'engolir' | null;

export interface PlacarDoLado {
  quem: string;
  croc: CrocId;
  vida: number;
  devorados: CartaId[];
  venceu: boolean;
}

export const NIVEIS: Record<Nivel, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };

const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

/** Enche uma fileira de marcas, com a que está chegando pela metade. */
function encher(marcas: HTMLElement[], quanto: number) {
  marcas.forEach((m, i) => {
    const parte = Math.max(0, Math.min(1, quanto - i));
    m.classList.toggle('cheia', parte === 1);
    m.style.setProperty('--parte', `${Math.round(parte * 20) * 5}%`);
  });
}

export function criarInterface({ fotos, poses }: Fotos) {
  const { cartas, moeda } = pintarCartas(poses);
  document.documentElement.style.setProperty('--moeda', `url(${moeda})`);
  // Os botões da mão são sempre os mesmos: trocar o elemento cortaria um arraste no meio.
  const lugares = Array.from({ length: CONFIG.partida.cartasNaMao }, () => {
    const botao = criar('button', 'carta', el('mao')) as HTMLButtonElement;
    botao.type = 'button';
    // A arte viva embaixo e a sem cor por cima, que encolhe conforme as crocmas chegam.
    const [viva, cinza] = ['viva', 'cinza'].map((classe) => {
      const foto = criar('img', classe, botao) as HTMLImageElement;
      foto.alt = '';
      foto.draggable = false;
      return foto;
    });
    return { botao, viva, cinza, custo: criar('i', '', botao), nome: criar('b', '', botao), dano: criar('span', 'dano', botao), vida: criar('span', 'vida', botao) };
  });
  const cargas = Array.from({ length: CONFIG.croc.cargasDaSkill }, () => criar('i', '', el('cargas')));
  const moedas = Array.from({ length: CONFIG.crocmas.maximo }, () => criar('i', '', el('moedas')));

  let recado = '';
  let recadoAte = 0;

  return {
    botoesDaMao: lugares.map((l) => l.botao),

    /** Quadro que fica aberto enquanto a pessoa segura uma carta ou um botão. */
    explicar({ titulo, etiqueta, linhas, numeros = [], carta }: Explicacao) {
      const quadro = el('explicacao');
      quadro.replaceChildren();
      quadro.classList.toggle('grande', !!carta);
      delete quadro.dataset.turma;
      if (carta) {
        quadro.dataset.turma = etiqueta;
        const palco = criar('div', 'palco', quadro);
        const janela = criar('div', 'janela', palco);
        for (const camada of ['fundo', 'meio'] as const) (criar('img', camada, janela) as HTMLImageElement).src = cartas[carta][camada];
        (criar('img', 'boneco', palco) as HTMLImageElement).src = cartas[carta].boneco;
        criar('div', 'brilho', criar('div', 'vidro', palco));
        criar('i', '', palco).textContent = String(CONFIG.cartas[carta].custo);
      }
      criar('h3', '', quadro).textContent = titulo;
      if (etiqueta) {
        const turma = criar('small', 'turma', quadro);
        turma.textContent = `Turma: ${etiqueta}`;
        turma.dataset.turma = etiqueta;
      }
      if (numeros.length) {
        const lista = criar('dl', '', quadro);
        for (const [nome, valor] of numeros) {
          const par = criar('div', '', lista);
          criar('dt', '', par).textContent = nome;
          criar('dd', '', par).textContent = valor;
        }
      }
      if (carta) {
        quadro.querySelector('h3')!.textContent = titulo.replaceAll('\u00AD', '');
        quadro.querySelector('.turma')!.textContent = etiqueta!;
      }
      for (const linha of linhas) criar('p', '', quadro).textContent = linha;
      quadro.hidden = false;
    },

    pararDeExplicar() {
      el('explicacao').hidden = true;
    },

    /** Mostra de onde veio uma crocma a mais. */
    ganhar(texto: string) {
      const ganho = el('ganho');
      ganho.textContent = texto;
      for (const a of ganho.getAnimations()) a.cancel();
      ganho.animate(
        [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0', offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
        { duration: 1500 },
      );
    },

    avisar(texto: string) {
      recado = texto;
      recadoAte = performance.now() + 1800;
    },

    anunciar(texto: string, mordida = false) {
      const letreiro = el('letreiro');
      letreiro.classList.toggle('mordida', mordida);
      letreiro.textContent = texto;
      for (const a of letreiro.getAnimations()) a.cancel();
      letreiro.animate(
        parado()
          ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
          : [
              { opacity: 0, scale: 0.4 },
              { opacity: 1, scale: 1.12, offset: 0.18 },
              { opacity: 1, scale: 1, offset: 0.3 },
              { opacity: 1, scale: 1, offset: 0.65 },
              { opacity: 0, scale: 1.25 },
            ],
        { duration: 800, easing: 'ease-out' },
      );
    },

    mostrar(p: Partida, escolhida: number | null, mira: Mira) {
      const eu = p.jogadores.jogador;
      const agora = segundosDe(p);
      const nivel = nivelDaFuria(agora);

      const inteiros = Math.floor(agora);
      escrever(el('relogio'), `${Math.floor(inteiros / 60)}:${String(inteiros % 60).padStart(2, '0')}`);
      escrever(el('mare'), mareAos(p.relogioDaMare) === 'alta' ? 'Maré alta' : 'Maré baixa');
      const testar = el<HTMLButtonElement>('testar-mare');
      testar.disabled = p.acabou || adiantarMare(p.relogioDaMare) === p.relogioDaMare;
      escrever(testar, testar.disabled ? 'Mudando...' : mareAos(p.relogioDaMare) === 'alta' ? 'Baixar maré' : 'Subir maré');
      const falta = CONFIG.furia.comecaAos - agora;
      escrever(
        el('furia'),
        nivel ? `Fúria: dano +${Math.round((p.briga.forca - 1) * 100)}%` : `Fúria em ${Math.ceil(falta)} s`,
      );
      document.body.classList.toggle('furia', nivel > 0);

      if (performance.now() > recadoAte) recado = '';
      const meus = devoraveisDe(p.briga, 'jogador');
      const mare = avisoDeMare(p.relogioDaMare);
      let dica = '';
      if (mira === 'engolir') dica = 'Toque no rival que ele vai engolir';
      else if (mira === 'devorar') dica = 'Quem ele devora? Inteiro vale mais';
      else if (mare) {
        const falta = Math.ceil(segundosAteMudar(p.relogioDaMare));
        dica = mare === 'vai subir' ? `Areia afunda em ${falta}: quem ficar morre` : `A maré vai baixar em ${falta}`;
      }
      else if (agora < 20 && !meus.length) dica = 'Arraste uma carta para a arena';
      else if (meus.length && !eu.devorados.length && agora > 8) dica = 'Toque em NHAC! para devorar';
      escrever(el('aviso'), recado || (p.acabou ? '' : dica));

      escrever(el('crocmas'), String(Math.floor(eu.crocmas)));
      encher(moedas, eu.crocmas);
      const cheio = eu.crocmas >= CONFIG.crocmas.maximo;
      const ritmo = (CONFIG.crocmas.segundosPorCrocma / renda(nivel)).toFixed(1).replace('.', ',');
      escrever(el('ritmo'), cheio ? 'Cheio! Jogue uma carta' : `+1 crocma a cada ${ritmo} s`);
      el('cofre').classList.toggle('cheio', cheio);

      const nhac = el<HTMLButtonElement>('nhac');
      const podeComer = !p.acabou && eu.descanso <= 0 && cartasDe(eu) > CONFIG.partida.cartasMinimas;
      nhac.classList.toggle('pode', podeComer && meus.length > 0);
      nhac.setAttribute('aria-pressed', String(mira === 'devorar'));
      escrever(el('nhac-estado'), eu.descanso > 0 ? `${Math.ceil(eu.descanso)} s`
        : cartasDe(eu) <= CONFIG.partida.cartasMinimas ? 'acabou'
        // Com um aliado só, o toque já devora, então o prêmio aparece antes, aqui.
        : meus.length === 1 ? `+${premioDe(p, meus[0]).ganhou} dano` : 'devorar');

      const skill = el<HTMLButtonElement>('skill');
      escrever(el('skill-nome'), CONFIG.crocs[eu.croc].skill);
      encher(cargas, eu.cargas);
      skill.classList.toggle('pode', !motivoParaNaoUsar(p, 'jogador'));
      skill.setAttribute('aria-pressed', String(mira === 'engolir'));

      lugares.forEach(({ botao, viva, cinza, custo, nome, dano, vida }, i) => {
        const carta = eu.mao[i];
        botao.classList.toggle('vazia', !carta);
        botao.disabled = !carta || p.acabou;
        if (!carta) return;
        const ficha = CONFIG.cartas[carta.tipo];
        if (botao.dataset.tipo !== carta.tipo) {
          botao.dataset.tipo = carta.tipo;
          viva.src = cartas[carta.tipo].viva;
          cinza.src = cartas[carta.tipo].cinza;
          if (!parado()) {
            botao.animate([{ translate: '0 46px', scale: 0.7, opacity: 0 }, { translate: '0 -7px', scale: 1.05, opacity: 1, offset: 0.7 }, { translate: '0 0', scale: 1 }], { duration: 340, easing: 'ease-out' });
          }
          botao.dataset.turma = ficha.turma;
        }
        escrever(custo, String(ficha.custo));
        escrever(nome, ficha.nome);
        escrever(dano, String(ficha.dano));
        escrever(vida, String(ficha.vida));
        botao.setAttribute('aria-label', `${ficha.nome.replaceAll('\u00AD', '')}, custa ${ficha.custo}, ${ficha.dano} de dano, ${ficha.vida} de vida`);
        const cara = ficha.custo > eu.crocmas;
        // Acabou de dar para jogar: um pulinho.
        if (!cara && botao.classList.contains('cara') && !parado()) {
          botao.animate([{ scale: 1 }, { scale: 1.09, offset: 0.4 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
        }
        botao.classList.toggle('cara', cara);
        const falta = cara ? Math.round((1 - eu.crocmas / ficha.custo) * 40) * 2.5 : 0;
        if (botao.dataset.falta !== String(falta)) {
          botao.dataset.falta = String(falta);
          botao.style.setProperty('--falta', `${falta}%`);
        }
        botao.setAttribute('aria-pressed', String(i === escolhida));
      });
    },

    /** Tela do fim: quem venceu e o que cada Croc devorou. */
    abrirResultado(
      fim: Lado | 'empate',
      titulo: string,
      resumo: string,
      lados: PlacarDoLado[],
      jogarDeNovo: () => void,
      trocarDeCroc: () => void,
    ) {
      el('painel').dataset.fim = fim;
      el('painel-titulo').textContent = titulo;
      const texto = document.createElement('p');
      texto.textContent = resumo;
      el('painel-texto').replaceChildren(texto);
      el('placar').replaceChildren();
      for (const l of lados) {
        const caixa = criar('div', l.venceu ? 'lado venceu' : 'lado', el('placar'));
        criar('small', '', caixa).textContent = l.quem;
        const foto = criar('img', '', caixa) as HTMLImageElement;
        foto.src = fotos[l.croc];
        foto.alt = '';
        criar('b', '', caixa).textContent = CONFIG.crocs[l.croc].nome;
        criar('span', '', caixa).textContent = l.vida ? `${l.vida} de vida` : 'Caiu';
        criar('strong', '', caixa).textContent = String(l.devorados.length);
        criar('span', '', caixa).textContent = l.devorados.length === 1 ? 'devorado' : 'devorados';
        const comidos = criar('div', 'comidos', caixa);
        for (const tipo of l.devorados) {
          const aliado = criar('img', '', comidos) as HTMLImageElement;
          aliado.src = fotos[tipo];
          aliado.alt = CONFIG.cartas[tipo].nome.replaceAll('\u00AD', '');
        }
      }
      el('placar').hidden = false;
      el('escolha').hidden = true;
      el('painel-ajuste').hidden = true;
      const b = el<HTMLButtonElement>('painel-botao');
      b.textContent = 'Jogar de novo';
      b.onclick = () => {
        el('painel').hidden = true;
        jogarDeNovo();
      };
      const outro = el<HTMLButtonElement>('painel-outro');
      outro.hidden = false;
      outro.onclick = trocarDeCroc;
      el('painel').hidden = false;
      b.focus({ preventScroll: true });
    },

    /** Painel de começo, com a escolha do Croc. */
    abrirPainel(titulo: string, linhas: string[], botao: string, atual: CrocId, dificuldade: Nivel, aoTocar: (croc: CrocId, nivel: Nivel) => void) {
      let croc = atual;
      let nivel = dificuldade;
      const contarNivel = () => {
        const menos = Math.round((1 - CONFIG.bot.niveis[nivel].ritmo) * 100);
        el('nivel-texto').textContent = menos ? `O rival ganha crocmas ${menos}% mais devagar que você.` : 'O rival ganha crocmas no mesmo ritmo que você.';
      };
      contarNivel();
      el('niveis').replaceChildren(...(Object.keys(NIVEIS) as Nivel[]).map((id) => {
        const o = document.createElement('button');
        o.type = 'button';
        o.textContent = NIVEIS[id];
        o.setAttribute('aria-pressed', String(id === nivel));
        o.addEventListener('click', () => {
          nivel = id;
          contarNivel();
          for (const irmao of el('niveis').children) irmao.setAttribute('aria-pressed', String(irmao === o));
        });
        return o;
      }));
      delete el('painel').dataset.fim;
      el('placar').hidden = true;
      el('painel-outro').hidden = true;
      el('escolha').hidden = false;
      const mudados = Object.keys(mudancas()).length;
      el('painel-ajuste').hidden = false;
      el('painel-ajuste').textContent = mudados ? `Ajustes e simulador (${mudados} mudados)` : 'Ajustes e simulador';
      el('painel-titulo').textContent = titulo;
      el('painel-texto').replaceChildren(
        ...linhas.map((texto) => {
          const p = document.createElement('p');
          p.textContent = texto;
          return p;
        }),
      );
      const opcoes = (Object.keys(CONFIG.crocs) as CrocId[]).map((id) => {
        const o = document.createElement('button');
        o.type = 'button';
        const foto = criar('img', '', o) as HTMLImageElement;
        foto.src = fotos[id];
        foto.alt = '';
        criar('b', '', o).textContent = CONFIG.crocs[id].nome;
        o.addEventListener('click', () => {
          croc = id;
          marcar();
        });
        return { id, o };
      });
      const marcar = () => {
        for (const { id, o } of opcoes) o.setAttribute('aria-pressed', String(id === croc));
        const ficha = CONFIG.crocs[croc];
        el('croc-nome').textContent = `${ficha.nome}, ${ficha.apelido}`;
        el('croc-skill').textContent = `${ficha.skill}: ${ficha.descricao}`;
      };
      el('crocs').replaceChildren(...opcoes.map(({ o }) => o));
      marcar();
      const b = el<HTMLButtonElement>('painel-botao');
      b.textContent = botao;
      b.onclick = () => {
        el('painel').hidden = true;
        aoTocar(croc, nivel);
      };
      el('painel').hidden = false;
      b.focus({ preventScroll: true });
    },
  };
}
