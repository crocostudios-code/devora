import { CONFIG, type CartaId } from '../config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, mudarMare, outroLado, pontoDeEntrada,
  type Briga, type Evento, type Lado,
} from './briga';
import { mareDaRodada } from './mare';
import { criarSorteio, embaralhar, type Sorteio } from './sorteio';
import type { Ponto } from './terreno';

export type Fase = 'escolha' | 'revelacao' | 'briga' | 'fim';

/** Uma carta de verdade do deck. Pode haver duas iguais, então cada uma tem o seu número. */
export interface Carta {
  id: number;
  tipo: CartaId;
}

export interface AliadoPlanejado extends Ponto {
  carta: Carta;
}

export interface Jogador {
  crocmas: number;
  mao: Carta[];
  /** A próxima carta é a primeira. */
  deck: Carta[];
  /** A jogada desta rodada, que o outro lado só vê na revelação. */
  jogada: { aliados: AliadoPlanejado[]; marcado: number | null; pronto: boolean };
  bonusNaRodada: number;
}

export interface Partida {
  rodada: number;
  fase: Fase;
  /** Passos que faltam para a fase acabar. */
  passosRestantes: number;
  briga: Briga;
  jogadores: Record<Lado, Jogador>;
  resultado: Lado | 'empate' | null;
  sorteio: Sorteio;
}

export type EventoDePartida =
  | Evento
  | { tipo: 'fase'; fase: Fase }
  | { tipo: 'entrou'; quem: number }
  | { tipo: 'crocmas'; lado: Lado; quanto: number; motivo: 'queda' | 'roubo' };

export const LADOS: readonly Lado[] = ['jogador', 'rival'];
const P = CONFIG.partida;
const C = CONFIG.crocmas;

const emPassos = (segundos: number) => Math.round(segundos * CONFIG.briga.passosPorSegundo);
export const segundosRestantes = (p: Partida) => p.passosRestantes / CONFIG.briga.passosPorSegundo;

export function criarPartida(semente: number): Partida {
  const sorteio = criarSorteio(semente);
  const criarJogador = (): Jogador => ({
    crocmas: 0,
    mao: [],
    deck: embaralhar(CONFIG.deck as CartaId[], sorteio).map((tipo, id) => ({ id, tipo })),
    jogada: { aliados: [], marcado: null, pronto: false },
    bonusNaRodada: 0,
  });
  const partida: Partida = {
    rodada: 0,
    fase: 'escolha',
    passosRestantes: 0,
    briga: criarBriga(mareDaRodada(1)),
    jogadores: { jogador: criarJogador(), rival: criarJogador() },
    resultado: null,
    sorteio,
  };
  iniciarRodada(partida);
  return partida;
}

function iniciarRodada(p: Partida) {
  p.rodada++;
  mudarMare(p.briga, mareDaRodada(p.rodada));
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    j.crocmas = Math.min(C.maximo, j.crocmas + C.porRodada);
    j.bonusNaRodada = 0;
    j.jogada = { aliados: [], marcado: null, pronto: false };
    p.briga.marcados[lado] = null;
    while (j.mao.length < P.cartasNaMao && j.deck.length) j.mao.push(j.deck.shift()!);
  }
  p.fase = 'escolha';
  p.passosRestantes = emPassos(P.segundosDeEscolha);
}

/** Crocmas que ainda dá para gastar nesta escolha. */
export function crocmasLivres(j: Jogador): number {
  return j.jogada.aliados.reduce((resto, a) => resto - CONFIG.cartas[a.carta.tipo].custo, j.crocmas);
}

export type Recusa = 'fora de hora' | 'sem crocmas' | 'arena cheia';

/** Planeja um aliado, ou muda de lugar um já planejado. Devolve o motivo se não puder. */
export function planejarAliado(p: Partida, lado: Lado, idDaCarta: number, onde: Ponto): Recusa | null {
  const j = p.jogadores[lado];
  const carta = j.mao.find((c) => c.id === idDaCarta);
  if (p.fase !== 'escolha' || j.jogada.pronto || !carta) return 'fora de hora';
  const ponto = pontoDeEntrada(p.briga, lado, onde);
  const planejado = j.jogada.aliados.find((a) => a.carta.id === idDaCarta);
  if (planejado) {
    Object.assign(planejado, ponto);
    return null;
  }
  if (CONFIG.cartas[carta.tipo].custo > crocmasLivres(j)) return 'sem crocmas';
  if (aliadosDe(p.briga, lado).length + j.jogada.aliados.length >= CONFIG.briga.maxAliados) return 'arena cheia';
  j.jogada.aliados.push({ carta, ...ponto });
  return null;
}

export function cancelarAliado(p: Partida, lado: Lado, idDaCarta: number) {
  const { jogada } = p.jogadores[lado];
  if (p.fase !== 'escolha' || jogada.pronto) return;
  jogada.aliados = jogada.aliados.filter((a) => a.carta.id !== idDaCarta);
}

/** Marca um inimigo como alvo do seu Croc. Marcar o mesmo de novo desmarca. */
export function marcarAlvo(p: Partida, lado: Lado, id: number) {
  const { jogada } = p.jogadores[lado];
  if (p.fase !== 'escolha' || jogada.pronto) return;
  if (aliadosDe(p.briga, outroLado(lado)).some((l) => l.id === id)) jogada.marcado = jogada.marcado === id ? null : id;
}

/** Termina a escolha deste lado. Com os dois prontos, a revelação começa sem esperar o relógio. */
export function ficarPronto(p: Partida, lado: Lado) {
  if (p.fase === 'escolha') p.jogadores[lado].jogada.pronto = true;
}

function revelar(p: Partida, eventos: EventoDePartida[]) {
  // Ordem: devorados e skills dos Crocs entram aqui na etapa 4, antes dos aliados.
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    j.crocmas = crocmasLivres(j);
    p.briga.marcados[lado] = j.jogada.marcado;
    for (const { carta, x, z } of j.jogada.aliados) {
      j.mao = j.mao.filter((c) => c.id !== carta.id);
      j.deck.push(carta);
      const aliado = colocarAliado(p.briga, lado, carta.tipo, { x, z });
      if (aliado) eventos.push({ tipo: 'entrou', quem: aliado.id });
    }
    j.jogada = { aliados: [], marcado: j.jogada.marcado, pronto: false };
  }
}

function pagarQuedas(p: Partida, daBriga: Evento[], eventos: EventoDePartida[]) {
  const quedas = daBriga.flatMap((e) => (e.tipo === 'caiu' && e.oQue !== 'croc' ? [e] : []));
  for (let n = 0; n < quedas.length; n++) {
    for (const lado of LADOS) {
      const j = p.jogadores[lado];
      const cabe = Math.min(C.porQueda, C.limiteDeBonusPorRodada - j.bonusNaRodada, C.maximo - j.crocmas);
      if (cabe <= 0) continue;
      j.bonusNaRodada += cabe;
      j.crocmas += cabe;
      eventos.push({ tipo: 'crocmas', lado, quanto: cabe, motivo: 'queda' });
    }
  }
  // Roubo não conta no limite de bônus. Os dois lados roubam ao mesmo tempo.
  const roubo = { jogador: 0, rival: 0 };
  for (const queda of quedas) {
    const ladra = queda.por.find((l) => l.tipo !== 'croc' && CONFIG.cartas[l.tipo].roubaCrocmas > 0);
    if (ladra && ladra.tipo !== 'croc') roubo[ladra.lado] += CONFIG.cartas[ladra.tipo].roubaCrocmas;
  }
  const levado = {
    jogador: Math.min(roubo.jogador, p.jogadores.rival.crocmas),
    rival: Math.min(roubo.rival, p.jogadores.jogador.crocmas),
  };
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    j.crocmas = Math.min(C.maximo, j.crocmas - levado[outroLado(lado)] + levado[lado]);
    if (levado[lado]) eventos.push({ tipo: 'crocmas', lado, quanto: levado[lado], motivo: 'roubo' });
  }
}

function terminar(p: Partida, eventos: EventoDePartida[]) {
  const meu = crocDe(p.briga, 'jogador')?.vida ?? 0;
  const rival = crocDe(p.briga, 'rival')?.vida ?? 0;
  p.resultado = meu > rival ? 'jogador' : rival > meu ? 'rival' : 'empate';
  p.fase = 'fim';
  p.passosRestantes = 0;
  eventos.push({ tipo: 'fase', fase: 'fim' });
}

/** Avança a partida um passo fixo. */
export function avancarPartida(p: Partida): EventoDePartida[] {
  if (p.fase === 'fim') return [];
  const eventos: EventoDePartida[] = [];
  p.passosRestantes--;

  if (p.fase === 'briga') {
    const daBriga = avancar(p.briga);
    eventos.push(...daBriga);
    pagarQuedas(p, daBriga, eventos);
    if (p.briga.fim) {
      terminar(p, eventos);
      return eventos;
    }
  }

  const todosProntos = p.fase === 'escolha' && LADOS.every((l) => p.jogadores[l].jogada.pronto);
  if (p.passosRestantes > 0 && !todosProntos) return eventos;

  if (p.fase === 'escolha') {
    p.fase = 'revelacao';
    p.passosRestantes = emPassos(P.segundosDeRevelacao);
    revelar(p, eventos);
  } else if (p.fase === 'revelacao') {
    p.fase = 'briga';
    p.passosRestantes = emPassos(P.segundosDeBriga);
  } else if (p.rodada >= P.rodadas) {
    terminar(p, eventos);
    return eventos;
  } else {
    iniciarRodada(p);
  }
  eventos.push({ tipo: 'fase', fase: p.fase });
  return eventos;
}
