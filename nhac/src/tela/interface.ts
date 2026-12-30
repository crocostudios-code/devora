import { CONFIG, type CartaId, type CrocId, type Nivel } from '../config';
import type { Lado } from '../logica/briga';
import { adiantarMare, avisoDeMare, mareAos, segundosAteMudar } from '../logica/mare';
import { mudancas } from '../logica/ajustes';
import { PLANTAS, SALTO, type Arte } from './cartas';
import type { Explicacao } from './explicacoes';
import { CALHA } from './moldura';
import { lugarDoPedido, motivoParaNaoUsar, nivelDaFuria, segundosDe, type Partida } from '../logica/partida';

export const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** O que o próximo toque na arena faz. */
export type Mira = 'engolir' | null;

export interface PlacarDoLado {
  quem: string;
  croc: CrocId;
  vida: number;
  dentes: number;
  venceu: boolean;
}

export const NIVEIS: Record<Nivel, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };

/** Dentes de ouro que cada lado pode ganhar: um por guarita e um pelo Croc. */
const DENTES = CONFIG.guarita.lugares.length + 1;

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

const semHifen = (nome: string) => nome.replaceAll('\u00AD', '');

export function criarInterface(fotos: Record<string, string>, { cartas, pecas }: Arte) {
  // Cada nome cabe em uma linha só: a letra encolhe o quanto precisar.
  const medidor = document.createElement('canvas').getContext('2d')!;
  const letraDoNome = (nome: string, largura: number, maior: number) => {
    medidor.font = '400 100px "Lilita One", Nunito, sans-serif';
    return Math.min(maior, (largura / medidor.measureText(nome).width) * 100);
  };
  // A primeira carta grande já precisa da letra certa para medir.
  void document.fonts.load('400 20px "Lilita One"').catch(() => {});
  for (const [nome, url] of Object.entries(pecas)) document.documentElement.style.setProperty(`--${nome}`, `url(${url})`);
  // Os botões da mão são sempre os mesmos: trocar o elemento cortaria um arraste no meio.
  const lugares = Array.from({ length: CONFIG.partida.cartasNaMao }, () => {
    const botao = criar('button', 'carta', el('mao')) as HTMLButtonElement;
    botao.type = 'button';
    // A arte viva embaixo e a sem cor por cima, que encolhe conforme as crocmas chegam.
    const [viva, cinza] = ['viva', 'cinza'].map((classe) => {
      const arte = criar('canvas', classe, botao) as HTMLCanvasElement;
      arte.width = PLANTAS.mao.w;
      arte.height = PLANTAS.mao.h + SALTO.mao;
      return arte;
    });
    return { botao, viva, cinza, custo: criar('i', '', botao) };
  });
  const encaixes = Object.fromEntries((['rival', 'jogador'] as Lado[]).map((lado) => {
    const time = criar('div', `time ${lado}`, el('dentes'));
    return [lado, Array.from({ length: DENTES }, () => criar('i', '', time))];
  })) as Record<Lado, HTMLElement[]>;
  const ganhos: Record<Lado, number> = { jogador: 0, rival: 0 };
  const contarDentes = () => el('dentes').setAttribute('aria-label', `Dentes de ouro: você ${ganhos.jogador}, rival ${ganhos.rival}`);
  contarDentes();
  const moedas = Array.from({ length: CONFIG.crocmas.maximo }, (_, i) => {
    const m = criar('i', '', el('moedas'));
    m.style.left = `${((CALHA.primeiro + i * CALHA.passo - CALHA.raio) / CALHA.w) * 100}%`;
    m.style.setProperty('--n', String(i));
    return m;
  });
  const proxima = el<HTMLCanvasElement>('proxima-arte');
  proxima.width = PLANTAS.mao.w;
  proxima.height = PLANTAS.mao.h + SALTO.mao;
  let crocmasAntes = 0;
  /** A moeda que fecha gira e pula, e as gastas piscam e somem. */
  const festejar = (agora: number) => {
    const antes = crocmasAntes;
    crocmasAntes = agora;
    if (agora === antes || parado()) return;
    if (agora > antes) {
      for (const m of moedas.slice(antes, agora)) {
        m.animate(
          [{ transform: 'translateY(0) rotateY(0) scale(1)', filter: 'brightness(1)' }, { transform: 'translateY(-70%) rotateY(200deg) scale(1.45)', filter: 'brightness(1.5)', offset: 0.45 }, { transform: 'translateY(0) rotateY(360deg) scale(.86)', offset: 0.8 }, { transform: 'translateY(0) rotateY(360deg) scale(1)', filter: 'brightness(1)' }],
          { duration: 460, easing: 'ease-out' },
        );
      }
      el('crocmas').animate([{ scale: 1 }, { scale: 1.2, offset: 0.35 }, { scale: 1 }], { duration: 300, delay: 160, easing: 'ease-out' });
    } else {
      moedas.slice(agora, antes).reverse().forEach((m, i) => {
        m.animate([{ scale: 1.35, filter: 'brightness(2.2)' }, { scale: 1, filter: 'brightness(1)' }], { duration: 260, delay: i * 45, easing: 'ease-out' });
      });
    }
  };

  /** Camadas da carta grande: cenário, placa, personagem (o único que passa da borda) e moeda. */
  const abrirCartaGrande = (quadro: HTMLElement, id: CartaId, texto: string, tipo: string, numeros: [string, string][], viradas: [string, string][]) => {
    const { w, h, janela: [jx, jy, jw, jh], escuros: [noNome, nosNumeros], claros: [noTexto], moeda: [mx, my, mr] } = PLANTAS.grande;
    const arte = cartas[id];
    const lugar = (alvo: HTMLElement, x: number, y: number, lw: number, lh?: number) => {
      Object.assign(alvo.style, { left: `${x}px`, top: `${y}px`, width: `${lw}px`, height: lh ? `${lh}px` : '' });
      return alvo;
    };
    // Celular pequeno: a carta inteira encolhe junto, sem apertar nada.
    const escala = Math.min(1, (document.body.clientWidth - 24) / w, Math.max(0.8, (innerHeight - 236) / h));
    const topo = Math.max(SALTO.grande * escala + 6, innerHeight - 186 - h * escala);
    quadro.style.setProperty('--escala', String(escala));
    quadro.style.setProperty('--topo', `${topo}px`);
    const carta = lugar(criar('div', 'corpo', quadro), 0, 0, w, h);
    const janela = lugar(criar('div', 'janela', carta), jx - 2, jy - 2, jw + 4, jh + 4);
    // As vistas têm 14 de folga em cada lado, para o balanço.
    janela.append(lugar(arte.cenario, -12, jh + 2 - (jh + jy + SALTO.grande), jw + 28));
    criar('div', 'brilho', janela);
    arte.cenario.className = 'cenario';
    arte.boneco.className = 'boneco';
    carta.append(lugar(arte.placa, 0, 0, w));
    const recorte = lugar(criar('div', 'recorte', carta), jx, -SALTO.grande, jw, jh + jy + SALTO.grande);
    recorte.append(lugar(arte.boneco, -14, 0, jw + 28));
    carta.append(lugar(arte.canto, 0, 0, w));
    lugar(criar('i', '', carta), mx - mr, my - mr, mr * 2, mr * 2).textContent = String(CONFIG.cartas[id].custo);
    const nome = semHifen(CONFIG.cartas[id].nome);
    const placaDoNome = lugar(criar('div', 'nome', carta), noNome[0], noNome[1], noNome[2], noNome[3]);
    const titulo = criar('h3', '', placaDoNome);
    titulo.textContent = nome;
    titulo.style.fontSize = `${letraDoNome(nome, noNome[2] - 28, 31)}px`;
    criar('small', '', placaDoNome).textContent = tipo;
    const grandes = numeros.filter(([rotulo]) => rotulo === 'Dano' || rotulo === 'Vida');
    const resto = numeros.slice(grandes.length);
    const linha = lugar(criar('div', 'numeros', carta), nosNumeros[0], nosNumeros[1], nosNumeros[2], nosNumeros[3]);
    for (const [rotulo, valor] of grandes) {
      const n = criar('b', '', linha);
      n.textContent = valor;
      n.setAttribute('aria-label', `${valor} de ${rotulo.toLowerCase()}`);
    }
    for (const [rotulo, valor] of resto) {
      const par = criar('span', '', linha);
      criar('small', '', par).textContent = rotulo;
      par.append(valor);
    }
    const caixa = lugar(criar('div', 'texto', carta), noTexto[0], noTexto[1], noTexto[2], noTexto[3]);
    criar('p', '', caixa).textContent = texto;
    for (const [rotulo, valor] of viradas) {
      const p = criar('p', 'virada', caixa);
      criar('b', '', p).textContent = rotulo;
      criar('span', '', p).textContent = valor;
    }
    quadro.hidden = false;
  };

  return {
    botoesDaMao: lugares.map((l) => l.botao),

    /** Quadro que fica aberto enquanto a pessoa segura uma carta ou um botão. */
    explicar({ titulo, etiqueta, linhas, numeros = [], carta, viradas = [] }: Explicacao) {
      const quadro = el('explicacao');
      quadro.replaceChildren();
      quadro.classList.toggle('grande', !!carta);
      if (carta) {
        abrirCartaGrande(quadro, carta, linhas[0], etiqueta!, numeros, viradas);
        return;
      }
      criar('h3', '', quadro).textContent = titulo;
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

    dentesDe: (lado: Lado) => ganhos[lado],

    zerarPlacar() {
      ganhos.jogador = ganhos.rival = 0;
      for (const i of Object.values(encaixes).flat()) i.classList.remove('cheio');
      contarDentes();
    },

    /** O dente salta de onde a torre caiu, brilha grande no meio e voa para o placar de quem derrubou. */
    ganharDente(lado: Lado, de: [number, number] | null) {
      const vaga = encaixes[lado][ganhos[lado]];
      if (!vaga) return;
      ganhos[lado]++;
      contarDentes();
      const chegar = () => {
        vaga.classList.add('cheio');
        if (!parado()) vaga.animate([{ scale: 2.1, filter: 'brightness(2)' }, { scale: 0.85, offset: 0.55 }, { scale: 1, filter: 'brightness(1)' }], { duration: 420, easing: 'ease-out' });
      };
      if (parado() || !de) {
        chegar();
        return;
      }
      const tela = el('arena').getBoundingClientRect();
      const fim = vaga.getBoundingClientRect();
      const voo = criar('div', `voo ${lado}`, document.body);
      criar('i', 'raios', voo);
      const dente = criar('i', 'ouro', voo);
      const lugar = (x: number, y: number, escala: number, giro = 0) => `translate(${x}px, ${y}px) scale(${escala}) rotate(${giro}deg)`;
      const [x0, y0] = [de[0] * tela.width, de[1] * tela.height];
      // O próprio deslize respeita as beiradas: guarita de canto não joga o dente para fora.
      const [xm, ym] = [Math.max(80, Math.min(tela.width - 80, x0)), Math.max(120, y0 - 34)];
      const [x1, y1] = [fim.left - tela.left + fim.width / 2, fim.top - tela.top + fim.height / 2];
      voo.animate([
        { transform: lugar(x0, y0, 0.1), easing: 'cubic-bezier(.2,1.5,.5,1)' },
        { transform: lugar(xm, ym, 1), offset: 0.24 },
        { transform: lugar(xm, ym, 1), offset: 0.62, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { transform: lugar(x1, y1, fim.width / 110) },
      ], { duration: 1450 }).finished.then(() => {
        voo.remove();
        // A partida pode ter recomeçado no caminho.
        if (ganhos[lado]) chegar();
      }, () => voo.remove());
      dente.animate([{ transform: 'rotate(-22deg)' }, { transform: 'rotate(10deg)', offset: 0.24 }, { transform: 'rotate(-4deg)', offset: 0.4 }, { transform: 'none', offset: 0.6 }, { transform: 'rotate(360deg)' }], { duration: 1450, easing: 'ease-in-out' });
    },

    /** Não deu: treme o que está faltando, sem texto. */
    negar(qual: 'cofre' | 'skill') {
      for (const a of el(qual).getAnimations()) if (a.id === 'nega') a.cancel();
      const a = el(qual).animate(
        parado()
          ? [{ filter: 'brightness(1.8)' }, { filter: 'none' }]
          : [0, -7, 7, -5, 5, -2, 0].map((x, i) => ({ translate: `${x}px 0`, filter: i && i < 6 ? 'brightness(1.35) saturate(1.5)' : 'none' })),
        { duration: 340 },
      );
      a.id = 'nega';
    },

    /** A Fúria começa: a beirada da tela acende e o relógio pula. */
    piscarFuria() {
      el('brasa').animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.4, offset: 0.45 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: 1500 });
      if (!parado()) el('relogio').animate([{ scale: 1 }, { scale: 1.35, offset: 0.3 }, { scale: 1 }], { duration: 600, iterations: 2, easing: 'ease-out' });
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
      const ateMudar = segundosAteMudar(p.relogioDaMare);
      el('mare').style.setProperty('--ate', `${Math.round((ateMudar / CONFIG.mare.segundosPorMare) * 100)}%`);
      const testar = el<HTMLButtonElement>('testar-mare');
      testar.disabled = p.acabou || adiantarMare(p.relogioDaMare) === p.relogioDaMare;
      escrever(testar, testar.disabled ? 'Mudando...' : mareAos(p.relogioDaMare) === 'alta' ? 'Baixar maré' : 'Subir maré');
      const falta = CONFIG.furia.comecaAos - agora;
      escrever(
        el('furia'),
        nivel ? `Fúria: dano +${Math.round((p.briga.forca - 1) * 100)}%` : `Fúria em ${Math.ceil(falta)} s`,
      );
      document.body.classList.toggle('furia', nivel > 0);

      // O único aviso que sobra é o da maré, que enche de água junto com a contagem.
      const mare = p.acabou ? null : avisoDeMare(p.relogioDaMare);
      const aviso = el('aviso');
      const faltam = Math.ceil(ateMudar);
      escrever(aviso, !mare ? '' : mare === 'vai subir' ? `A areia some em ${faltam}` : `A areia volta em ${faltam}`);
      aviso.classList.toggle('subindo', mare === 'vai subir');
      aviso.style.setProperty('--agua', `${mare ? Math.round((1 - ateMudar / CONFIG.mare.avisoAntes) * 100) : 0}%`);
      // Quem ainda não jogou nada vê as cartas acenarem.
      el('mao').classList.toggle('convida', !p.acabou && !eu.ultima && agora > 2.5);

      escrever(el('crocmas'), String(Math.floor(eu.crocmas)));
      encher(moedas, eu.crocmas);
      const cheio = eu.crocmas >= CONFIG.crocmas.maximo;
      festejar(Math.floor(eu.crocmas));
      el('cofre').classList.toggle('cheio', cheio);

      const skill = el<HTMLButtonElement>('skill');
      if (skill.dataset.croc !== eu.croc) {
        skill.dataset.croc = eu.croc;
        skill.style.setProperty('--simbolo', `var(--skill-${eu.croc})`);
      }
      const parte = Math.min(1, eu.cargas / CONFIG.croc.cargasDaSkill);
      skill.style.setProperty('--carga', `${Math.round(parte * 100)}%`);
      const pronta = !motivoParaNaoUsar(p, 'jogador');
      const nome = CONFIG.crocs[eu.croc].skill;
      const estado = `Skill ${nome}, ${pronta ? 'pronta' : 'carregando'}`;
      if (skill.getAttribute('aria-label') !== estado) skill.setAttribute('aria-label', estado);
      skill.classList.toggle('pode', pronta);
      skill.setAttribute('aria-pressed', String(mira === 'engolir'));

      const depois = eu.deck[0]?.tipo ?? '';
      if (proxima.dataset.tipo !== depois) {
        proxima.dataset.tipo = depois;
        const g = proxima.getContext('2d')!;
        g.clearRect(0, 0, proxima.width, proxima.height);
        if (depois) g.drawImage(cartas[depois].viva, 0, 0);
        el('proxima').setAttribute('aria-label', depois ? `Próxima carta: ${semHifen(CONFIG.cartas[depois].nome)}` : '');
      }
      el('proxima').classList.toggle('vazia', !depois);

      lugares.forEach(({ botao, viva, cinza, custo }, i) => {
        const carta = eu.mao[i];
        botao.classList.toggle('vazia', !carta);
        botao.disabled = !carta || p.acabou;
        if (!carta) return;
        const ficha = CONFIG.cartas[carta.tipo];
        if (botao.dataset.tipo !== carta.tipo) {
          botao.dataset.tipo = carta.tipo;
          for (const [alvo, arte] of [[viva, cartas[carta.tipo].viva], [cinza, cartas[carta.tipo].cinza]]) {
            const p = alvo.getContext('2d')!;
            p.clearRect(0, 0, alvo.width, alvo.height);
            p.drawImage(arte, 0, 0);
          }
          if (!parado()) {
            botao.animate([{ translate: '0 46px', scale: 0.7, opacity: 0 }, { translate: '0 -7px', scale: 1.05, opacity: 1, offset: 0.7 }, { translate: '0 0', scale: 1 }], { duration: 340, easing: 'ease-out' });
          }
        }
        escrever(custo, String(ficha.custo));
        botao.setAttribute('aria-label', `${i === lugarDoPedido(eu) ? 'Esperando crocmas, toque para cancelar: ' : ''}${semHifen(ficha.nome)}, custa ${ficha.custo}, ${ficha.magia ? `magia de ${ficha.magia.dano} de dano` : `${ficha.dano} de dano, ${ficha.vida} de vida`}`);
        const espera = i === lugarDoPedido(eu);
        botao.classList.toggle('esperando', espera);
        if (espera) botao.style.setProperty('--pronto', `${Math.round((eu.crocmas / ficha.custo) * 100)}%`);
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

    /** Tela do fim: quem venceu e quantos dentes de ouro cada um ganhou. */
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
        const fileira = criar('div', 'dentes', caixa);
        fileira.setAttribute('role', 'img');
        fileira.setAttribute('aria-label', `${l.dentes} de ${DENTES} dentes de ouro`);
        for (let i = 0; i < DENTES; i++) criar('i', i < l.dentes ? 'cheio' : '', fileira);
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
