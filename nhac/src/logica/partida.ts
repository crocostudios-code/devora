import { CONFIG, eCarta, type CartaId, type CrocId } from '../config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, devoraveisDe, guaritasDe, miraveisDe, mudarMare, outroLado, recolherCaidos,
  type Briga, type Evento, type Lado, type Lutador,
} from './briga';
import { adiantarMare, mareAos, type Mare } from './mare';
import { soltarSkill, type EventoDeSkill } from './skills';
import { criarSorteio, embaralhar } from './sorteio';
import type { Ponto } from './terreno';

/** Uma carta de verdade do deck. Pode haver duas iguais, então cada uma tem o seu número. */
export interface Carta {
  id: number;
  tipo: CartaId;
}

export interface Jogador {
  croc: CrocId;
  /** Tem casas depois da vírgula: a parte quebrada é a próxima crocma chegando. */
  crocmas: number;
  /** Quanto chega de crocma e de carga: 1 é o normal. Nos níveis fáceis, o rival recebe menos. */
  ritmo: number;
  /** Cada carta fica sempre no mesmo lugar da mão. null é lugar vazio. */
  mao: (Carta | null)[];
  /** A próxima carta é a primeira. */
  deck: Carta[];
  /** Cargas da skill, também com a parte que está chegando. */
  cargas: number;
  /** O que o Croc já devorou, em ordem. */
  devorados: CartaId[];
  /** Segundos até poder devorar de novo. */
  descanso: number;
  /** Bônus de queda já recebido na janela atual. */
  bonus: { janela: number; quanto: number };
}

export interface Partida {
  passos: number;
  acabou: boolean;
  /** Segundos que mandam na maré. Anda junto com a partida, e o botão de teste adianta. */
  relogioDaMare: number;
  briga: Briga;
  jogadores: Record<Lado, Jogador>;
  resultado: Lado | 'empate' | null;
  /** O que aconteceu desde o último passo, incluindo as jogadas. */
  eventos: EventoDePartida[];
}

export type EventoDePartida =
  | Evento
  | EventoDeSkill
  | { tipo: 'entrou'; quem: number }
  | { tipo: 'devorou'; lado: Lado; quem: number; ganhou: number; curou: number }
  | { tipo: 'mare'; mare: Mare }
  | { tipo: 'furia'; nivel: number }
  | { tipo: 'fim' };

export type Crocs = Record<Lado, CrocId>;

export type Recusa = 'acabou' | 'sem crocmas' | 'descansando' | 'sem carga' | 'sem devorado' | 'sem cartas' | 'sem alvo';

export const LADOS: readonly Lado[] = ['jogador', 'rival'];
const P = CONFIG.partida;
const C = CONFIG.crocmas;
const F = CONFIG.furia;

export const segundosDe = (p: Partida) => p.passos / CONFIG.briga.passosPorSegundo;

/** 0 antes da Fúria, 1 quando ela começa, e sobe com o tempo. */
export function nivelDaFuria(segundos: number): number {
  return segundos < F.comecaAos ? 0 : 1 + Math.floor((segundos - F.comecaAos) / F.segundosPorNivel + 1e-6);
}

/** Quantas vezes mais rápido chegam crocmas e cargas. */
export const renda = (nivel: number) => Math.min(F.rendaMaxima, 1 + nivel * F.rendaPorNivel);

export function criarPartida(semente: number, crocs: Crocs = { jogador: 'croc', rival: 'croc' }): Partida {
  const sorteio = criarSorteio(semente);
  const criarJogador = (croc: CrocId): Jogador => {
    const deck = embaralhar(CONFIG.deck as CartaId[], sorteio).map((tipo, id) => ({ id, tipo }));
    return {
      croc,
      crocmas: C.inicio,
      ritmo: 1,
      mao: deck.splice(0, P.cartasNaMao),
      deck,
      cargas: 0,
      devorados: [],
      descanso: 0,
      bonus: { janela: 0, quanto: 0 },
    };
  };
  return {
    passos: 0,
    acabou: false,
    relogioDaMare: 0,
    briga: criarBriga(mareAos(0)),
    jogadores: { jogador: criarJogador(crocs.jogador), rival: criarJogador(crocs.rival) },
    resultado: null,
    eventos: [],
  };
}

/** Joga uma carta. O aliado cai na arena na hora, e a próxima carta ocupa o lugar dela na mão. */
export function jogarCarta(p: Partida, lado: Lado, lugar: number, onde: Ponto): Recusa | null {
  const j = p.jogadores[lado];
  const carta = j.mao[lugar];
  if (p.acabou || !carta) return 'acabou';
  const { custo } = CONFIG.cartas[carta.tipo];
  if (custo > j.crocmas) return 'sem crocmas';
  const aliado = colocarAliado(p.briga, lado, carta.tipo, onde, carta.id);
  if (!aliado) return 'acabou';
  j.crocmas -= custo;
  j.deck.push(carta);
  j.mao[lugar] = j.deck.shift() ?? null;
  // Quem veio junto tem número maior que o dele.
  for (const l of p.briga.lutadores.filter((x) => x.id >= aliado.id)) {
    l.entrando = P.segundosDeEntrada;
    p.eventos.push({ tipo: 'entrou', quem: l.id });
  }
  return null;
}

/** Quantas cartas ainda estão na partida. Quem está na arena já voltou para o ciclo. */
export const cartasDe = (j: Jogador) => j.mao.filter(Boolean).length + j.deck.length;

/** O que o Croc ganha se comer este aliado agora. Quanto mais inteiro ele estiver, melhor. */
export function premioDe(p: Partida, comido: Lutador): { ganhou: number; curou: number } {
  const croc = crocDe(p.briga, comido.lado);
  if (!croc || !eCarta(comido.tipo)) return { ganhou: 0, curou: 0 };
  return {
    ganhou: Math.round(CONFIG.cartas[comido.tipo].dano * (1 + (comido.vida / comido.vidaMaxima) * P.danoPorEstarInteiro)),
    curou: Math.min(Math.round(comido.vida * P.curaDoDevorado), croc.vidaMaxima - croc.vida),
  };
}

/** O Croc come um aliado seu: ganha dano para sempre, vida e uma carga, e a carta sai da partida. */
export function devorar(p: Partida, lado: Lado, id: number): Recusa | null {
  const j = p.jogadores[lado];
  const croc = crocDe(p.briga, lado);
  if (p.acabou || !croc) return 'acabou';
  if (j.descanso > 0) return 'descansando';
  if (cartasDe(j) <= P.cartasMinimas) return 'sem cartas';
  const comido = devoraveisDe(p.briga, lado).find((l) => l.id === id);
  if (!comido || !eCarta(comido.tipo)) return 'sem alvo';
  const { ganhou, curou } = premioDe(p, comido);
  p.briga.lutadores = p.briga.lutadores.filter((l) => l !== comido);
  // A carta já voltou para o ciclo. Se estiver na mão, a próxima do deck entra no lugar.
  j.deck = j.deck.filter((c) => c.id !== comido.carta);
  j.mao = j.mao.map((c) => (c && c.id === comido.carta ? (j.deck.shift() ?? null) : c));
  croc.dano += ganhou;
  j.devorados.push(comido.tipo);
  j.descanso = P.segundosEntreDevorados;
  j.cargas = Math.min(CONFIG.croc.cargasDaSkill, j.cargas + 1);
  croc.vida += curou;
  p.eventos.push({ tipo: 'devorou', lado, quem: comido.id, ganhou, curou });
  return null;
}

/** Marca um inimigo como alvo do seu Croc. Marcar o mesmo de novo desmarca. */
export function marcarAlvo(p: Partida, lado: Lado, id: number) {
  if (!miraveisDe(p.briga, outroLado(lado)).some((l) => l.id === id)) return;
  p.briga.marcados[lado] = p.briga.marcados[lado] === id ? null : id;
}

/** Por que a skill não pode ser usada agora, ou null se pode. */
export function motivoParaNaoUsar(p: Partida, lado: Lado): Recusa | null {
  const j = p.jogadores[lado];
  if (p.acabou) return 'acabou';
  if (j.cargas < CONFIG.croc.cargasDaSkill) return 'sem carga';
  if (j.croc === 'croc' && !j.devorados.length) return 'sem devorado';
  if (j.croc === 'harry' && !miraveisDe(p.briga, outroLado(lado)).length) return 'sem alvo';
  if (j.croc === 'croc' && j.devorados.at(-1) === 'peligancho' && !aliadosDe(p.briga, outroLado(lado)).length) return 'sem alvo';
  return null;
}

/** Solta a skill do Croc na hora. alvo só é usado pela Bocarra. */
export function usarSkill(p: Partida, lado: Lado, alvo: number | null = null): Recusa | null {
  const motivo = motivoParaNaoUsar(p, lado);
  if (motivo) return motivo;
  const j = p.jogadores[lado];
  if (j.croc === 'harry' && !miraveisDe(p.briga, outroLado(lado)).some((l) => l.id === alvo)) return 'sem alvo';
  j.cargas = 0;
  p.eventos.push(...soltarSkill(p, lado, alvo));
  p.eventos.push(...recolherCaidos(p.briga));
  verFim(p);
  return null;
}

function pagarQuedas(p: Partida, daBriga: Evento[]) {
  const janela = Math.floor(segundosDe(p) / C.janelaDoBonus);
  const roubo = { jogador: 0, rival: 0 };
  for (const e of daBriga) {
    if (e.tipo !== 'caiu' || !eCarta(e.oQue)) continue;
    for (const lado of LADOS) {
      const j = p.jogadores[lado];
      if (j.bonus.janela !== janela) j.bonus = { janela, quanto: 0 };
      if (j.bonus.quanto + C.porQueda > C.limiteDeBonus) continue;
      j.bonus.quanto += C.porQueda;
      j.crocmas = Math.min(C.maximo, j.crocmas + C.porQueda);
      p.eventos.push({ tipo: 'crocmas', lado, quanto: C.porQueda, motivo: 'queda' });
    }
    const quanto = (l: { tipo: string }) => (eCarta(l.tipo) ? CONFIG.cartas[l.tipo].roubaCrocmas : 0);
    const ladra = e.por.find((l) => quanto(l) > 0);
    if (ladra) roubo[ladra.lado] += quanto(ladra);
  }
  // Roubo não conta no limite de bônus.
  for (const lado of LADOS) roubarCrocmas(p, lado, roubo[lado]);
}

/** Leva crocmas inteiras do outro lado, sem passar do que ele tem. */
export function roubarCrocmas(p: Partida, lado: Lado, pedido: number) {
  const vitima = p.jogadores[outroLado(lado)];
  const j = p.jogadores[lado];
  const levado = Math.min(pedido, Math.floor(vitima.crocmas));
  if (levado <= 0) return;
  vitima.crocmas -= levado;
  j.crocmas = Math.min(C.maximo, j.crocmas + levado);
  p.eventos.push({ tipo: 'crocmas', lado, quanto: levado, motivo: 'roubo' });
}

function verFim(p: Partida) {
  const noLimite = segundosDe(p) >= P.limiteDeSegundos;
  if (p.acabou || (!p.briga.fim && !noLimite)) return;
  // No limite de tempo, as guaritas que sobraram também contam.
  const forca = (lado: Lado) => (crocDe(p.briga, lado)?.vida ?? 0) + (p.briga.fim ? 0 : guaritasDe(p.briga, lado).reduce((s, g) => s + g.vida, 0));
  const [meu, rival] = [forca('jogador'), forca('rival')];
  p.resultado = meu > rival ? 'jogador' : rival > meu ? 'rival' : 'empate';
  p.acabou = true;
  p.eventos.push({ tipo: 'fim' });
}

/** Botão de teste: faz a maré subir ou baixar agora. */
export function testarMare(p: Partida) {
  if (!p.acabou) p.relogioDaMare = adiantarMare(p.relogioDaMare);
}

/** Avança a partida um passo fixo e devolve tudo que aconteceu desde o passo anterior. */
export function avancarPartida(p: Partida): EventoDePartida[] {
  if (!p.acabou) {
    const nivelAntes = nivelDaFuria(segundosDe(p));
    p.passos++;
    const agora = segundosDe(p);
    const dt = 1 / CONFIG.briga.passosPorSegundo;

    const nivel = nivelDaFuria(agora);
    p.briga.forca = 1 + nivel * F.danoPorNivel;
    p.briga.ritmo = Math.min(F.ritmoMaximo, 1 + nivel * F.ritmoPorNivel);
    if (nivel !== nivelAntes) p.eventos.push({ tipo: 'furia', nivel });

    p.relogioDaMare += dt;
    const mare = mareAos(p.relogioDaMare);
    if (mare !== p.briga.mare) {
      p.eventos.push({ tipo: 'mare', mare });
      const afogados = mudarMare(p.briga, mare);
      p.eventos.push(...afogados);
      pagarQuedas(p, afogados);
    }

    for (const lado of LADOS) {
      const j = p.jogadores[lado];
      j.crocmas = Math.min(C.maximo, j.crocmas + (dt * renda(nivel) * j.ritmo) / C.segundosPorCrocma);
      j.cargas = Math.min(CONFIG.croc.cargasDaSkill, j.cargas + (dt * renda(nivel) * j.ritmo) / CONFIG.croc.segundosPorCarga);
      j.descanso = Math.max(0, j.descanso - dt);
    }

    const daBriga = avancar(p.briga);
    p.eventos.push(...daBriga);
    pagarQuedas(p, daBriga);
    verFim(p);
  }
  return p.eventos.splice(0);
}
