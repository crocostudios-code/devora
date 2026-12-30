import { CONFIG, eCarta, type CartaId, type CrocId } from '../config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, guaritasDe, lancarMagia, miraveisDe, mudarMare, outroLado, recolherCaidos,
  type Briga, type Evento, type Lado,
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
  /** Carta já solta na arena que espera as crocmas que faltam. */
  pedido: { carta: number; onde: Ponto } | null;
  /** A próxima carta é a primeira. */
  deck: Carta[];
  /** Cargas da skill, também com a parte que está chegando. */
  cargas: number;
  /** Última carta que jogou, para o Repeteco. */
  ultima: CartaId | null;
  /** Quantos rivais a Bocarra já engoliu. */
  engolidos: number;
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
  | { tipo: 'mare'; mare: Mare }
  | { tipo: 'furia'; nivel: number }
  | { tipo: 'fim' };

export type Crocs = Record<Lado, CrocId>;

export type Recusa = 'acabou' | 'sem crocmas' | 'sem carga' | 'sem jogada' | 'sem alvo';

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
    // Sempre com magiasNoDeck magias, para todo mundo ter como responder a um bando.
    const cartas = embaralhar(CONFIG.deck as CartaId[], sorteio);
    const magias = cartas.filter((c) => CONFIG.cartas[c].magia).slice(0, P.magiasNoDeck);
    const animais = cartas.filter((c) => !CONFIG.cartas[c].magia).slice(0, P.cartasNoDeck - magias.length);
    const deck = embaralhar([...magias, ...animais], sorteio).map((tipo, id) => ({ id, tipo }));
    return {
      croc,
      crocmas: C.inicio,
      ritmo: 1,
      mao: deck.splice(0, P.cartasNaMao),
      pedido: null,
      deck,
      cargas: 0,
      ultima: null,
      engolidos: 0,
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

/** Joga uma carta. O aliado cai na arena na hora, ou a magia é lançada, e a próxima carta ocupa o lugar dela na mão. */
export function jogarCarta(p: Partida, lado: Lado, lugar: number, onde: Ponto): Recusa | null {
  const j = p.jogadores[lado];
  const carta = j.mao[lugar];
  if (p.acabou || !carta) return 'acabou';
  const { custo, magia } = CONFIG.cartas[carta.tipo];
  if (custo > j.crocmas) return 'sem crocmas';
  const aliado = magia ? null : colocarAliado(p.briga, lado, carta.tipo, onde, carta.id);
  if (magia) p.eventos.push(lancarMagia(p.briga, lado, carta.tipo, onde));
  else if (!aliado) return 'acabou';
  j.crocmas -= custo;
  j.ultima = carta.tipo;
  j.deck.push(carta);
  j.mao[lugar] = j.deck.shift() ?? null;
  // Quem veio junto tem número maior que o dele.
  for (const l of aliado ? p.briga.lutadores.filter((x) => x.id >= aliado.id) : []) {
    l.entrando = P.segundosDeEntrada;
    p.eventos.push({ tipo: 'entrou', quem: l.id });
  }
  return null;
}

/** Joga a carta, ou deixa ela esperando no lugar se faltam crocmas. Só uma espera por vez: vale a última. */
export function pedirCarta(p: Partida, lado: Lado, lugar: number, onde: Ponto): Recusa | null {
  const j = p.jogadores[lado];
  const carta = j.mao[lugar];
  const recusa = jogarCarta(p, lado, lugar, onde);
  if (recusa === 'sem crocmas' && carta) j.pedido = { carta: carta.id, onde: { x: onde.x, z: onde.z } };
  else if (!recusa && j.pedido?.carta === carta?.id) j.pedido = null;
  return recusa === 'sem crocmas' ? null : recusa;
}

/** Lugar na mão da carta que está esperando, ou -1. */
export const lugarDoPedido = (j: Jogador) => (j.pedido ? j.mao.findIndex((c) => c?.id === j.pedido!.carta) : -1);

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
  if (j.croc === 'croc' && !j.ultima) return 'sem jogada';
  if (j.croc === 'harry' && !miraveisDe(p.briga, outroLado(lado)).length) return 'sem alvo';
  if (j.croc === 'croc' && j.ultima === 'peligancho' && !aliadosDe(p.briga, outroLado(lado)).length) return 'sem alvo';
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
  for (const lado of LADOS) p.jogadores[lado].pedido = null;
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
    }

    // Quem esperava entra assim que dá para pagar.
    for (const lado of LADOS) {
      const { pedido } = p.jogadores[lado];
      if (pedido) pedirCarta(p, lado, lugarDoPedido(p.jogadores[lado]), pedido.onde);
    }

    const daBriga = avancar(p.briga);
    p.eventos.push(...daBriga);
    pagarQuedas(p, daBriga);
    verFim(p);
  }
  return p.eventos.splice(0);
}
