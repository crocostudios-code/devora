import { CONFIG, type CartaId, type CrocId } from '../config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, mudarMare, outroLado, pontoDeEntrada, recolherCaidos,
  type Briga, type Evento, type Lado,
} from './briga';
import { mareDaRodada } from './mare';
import { roubarCrocmas, usarSkills, type EventoDeSkill } from './skills';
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

export interface Jogada {
  aliados: AliadoPlanejado[];
  marcado: number | null;
  /** Aliado seu, já na arena, que o Croc vai comer. */
  devorar: number | null;
  /** Skill armada. alvo só é usado pela Bocarra. */
  skill: { alvo: number | null } | null;
  pronto: boolean;
  /** Os aliados planejados já foram cobrados. */
  paga: boolean;
}

const jogadaVazia = (): Jogada => ({ aliados: [], marcado: null, devorar: null, skill: null, pronto: false, paga: false });

export interface Jogador {
  croc: CrocId;
  crocmas: number;
  mao: Carta[];
  /** A próxima carta é a primeira. */
  deck: Carta[];
  /** A jogada desta rodada, que o outro lado só vê na revelação. */
  jogada: Jogada;
  bonusNaRodada: number;
  /** Cargas da skill. */
  cargas: number;
  /** O que o Croc já devorou, em ordem. */
  devorados: CartaId[];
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
  | EventoDeSkill
  | { tipo: 'devorou'; lado: Lado; quem: number; ganhou: number }
  | { tipo: 'fase'; fase: Fase }
  | { tipo: 'entrou'; quem: number };

export type Crocs = Record<Lado, CrocId>;

export const LADOS: readonly Lado[] = ['jogador', 'rival'];
const P = CONFIG.partida;
const C = CONFIG.crocmas;

const emPassos = (segundos: number) => Math.round(segundos * CONFIG.briga.passosPorSegundo);
export const segundosRestantes = (p: Partida) => p.passosRestantes / CONFIG.briga.passosPorSegundo;

/** Quanto o dano e os poderes estão multiplicados nesta rodada. */
export function forcaDaRodada(rodada: number): number {
  return 1 + Math.max(0, rodada - CONFIG.furia.ultimaRodadaNormal) * CONFIG.furia.porRodada;
}

export function criarPartida(semente: number, crocs: Crocs = { jogador: 'croc', rival: 'croc' }): Partida {
  const sorteio = criarSorteio(semente);
  const criarJogador = (croc: CrocId): Jogador => ({
    croc,
    crocmas: 0,
    mao: [],
    deck: embaralhar(CONFIG.deck as CartaId[], sorteio).map((tipo, id) => ({ id, tipo })),
    jogada: jogadaVazia(),
    bonusNaRodada: 0,
    cargas: 0,
    devorados: [],
  });
  const partida: Partida = {
    rodada: 0,
    fase: 'escolha',
    passosRestantes: 0,
    briga: criarBriga(mareDaRodada(1)),
    jogadores: { jogador: criarJogador(crocs.jogador), rival: criarJogador(crocs.rival) },
    resultado: null,
    sorteio,
  };
  iniciarRodada(partida);
  return partida;
}

function iniciarRodada(p: Partida) {
  p.rodada++;
  p.briga.forca = forcaDaRodada(p.rodada);
  mudarMare(p.briga, mareDaRodada(p.rodada));
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    j.crocmas = Math.min(C.maximo, j.crocmas + C.porRodada);
    j.bonusNaRodada = 0;
    j.jogada = jogadaVazia();
    j.cargas = Math.min(CONFIG.croc.cargasDaSkill, j.cargas + 1);
    p.briga.marcados[lado] = null;
    while (j.mao.length < P.cartasNaMao && j.deck.length) j.mao.push(j.deck.shift()!);
  }
  p.fase = 'escolha';
  p.passosRestantes = emPassos(P.segundosDeEscolha);
}

/** Crocmas que ainda dá para gastar nesta escolha. */
export function crocmasLivres(j: Jogador): number {
  if (j.jogada.paga) return j.crocmas;
  return j.jogada.aliados.reduce((resto, a) => resto - CONFIG.cartas[a.carta.tipo].custo, j.crocmas);
}

export type Recusa =
  | 'fora de hora' | 'sem crocmas' | 'arena cheia' | 'vai ser devorada' | 'sem carga' | 'sem devorado' | 'sem alvo';

const podeEscolher = (p: Partida, lado: Lado) => p.fase === 'escolha' && !p.jogadores[lado].jogada.pronto;

/** Aliados que este lado terá na arena depois da revelação. */
function vagasUsadas(p: Partida, lado: Lado): number {
  const { jogada } = p.jogadores[lado];
  return aliadosDe(p.briga, lado).length + jogada.aliados.length - (jogada.devorar === null ? 0 : 1);
}

/** A carta do aliado que vai ser devorado pode já ter voltado para a mão. Ela sai da partida junto. */
export function cartaCondenada(p: Partida, lado: Lado): number | null {
  const { devorar } = p.jogadores[lado].jogada;
  return p.briga.lutadores.find((l) => l.id === devorar)?.carta ?? null;
}

/** Planeja um aliado, ou muda de lugar um já planejado. Devolve o motivo se não puder. */
export function planejarAliado(p: Partida, lado: Lado, idDaCarta: number, onde: Ponto): Recusa | null {
  const j = p.jogadores[lado];
  const carta = j.mao.find((c) => c.id === idDaCarta);
  if (!podeEscolher(p, lado) || !carta) return 'fora de hora';
  if (cartaCondenada(p, lado) === idDaCarta) return 'vai ser devorada';
  const ponto = pontoDeEntrada(p.briga, lado, onde);
  const planejado = j.jogada.aliados.find((a) => a.carta.id === idDaCarta);
  if (planejado) {
    Object.assign(planejado, ponto);
    return null;
  }
  if (CONFIG.cartas[carta.tipo].custo > crocmasLivres(j)) return 'sem crocmas';
  if (vagasUsadas(p, lado) >= CONFIG.briga.maxAliados) return 'arena cheia';
  j.jogada.aliados.push({ carta, ...ponto });
  return null;
}

export function cancelarAliado(p: Partida, lado: Lado, idDaCarta: number) {
  const { jogada } = p.jogadores[lado];
  if (!podeEscolher(p, lado)) return;
  jogada.aliados = jogada.aliados.filter((a) => a.carta.id !== idDaCarta);
}

/** Marca um inimigo como alvo do seu Croc. Marcar o mesmo de novo desmarca. */
export function marcarAlvo(p: Partida, lado: Lado, id: number) {
  const { jogada } = p.jogadores[lado];
  if (!podeEscolher(p, lado)) return;
  if (aliadosDe(p.briga, outroLado(lado)).some((l) => l.id === id)) jogada.marcado = jogada.marcado === id ? null : id;
}

/** Escolhe o aliado que o Croc vai comer. Escolher o mesmo de novo desiste. */
export function escolherDevorado(p: Partida, lado: Lado, id: number): Recusa | null {
  const j = p.jogadores[lado];
  if (!podeEscolher(p, lado)) return 'fora de hora';
  if (!aliadosDe(p.briga, lado).some((l) => l.id === id)) return 'sem alvo';
  j.jogada.devorar = j.jogada.devorar === id ? null : id;
  const condenada = cartaCondenada(p, lado);
  j.jogada.aliados = j.jogada.aliados.filter((a) => a.carta.id !== condenada);
  // Desistir devolve a vaga ao aliado: o último planejado pode não caber mais.
  while (vagasUsadas(p, lado) > CONFIG.briga.maxAliados) j.jogada.aliados.pop();
  if (motivoParaNaoUsar(p, lado)) j.jogada.skill = null;
  return null;
}

/** Por que a skill não pode ser usada agora, ou null se pode. */
export function motivoParaNaoUsar(p: Partida, lado: Lado): Recusa | null {
  const j = p.jogadores[lado];
  if (j.cargas < CONFIG.croc.cargasDaSkill) return 'sem carga';
  // Os devorados vêm antes das skills, então o devorado desta rodada já serve para a Digestão.
  if (j.croc === 'croc' && !j.devorados.length && j.jogada.devorar === null) return 'sem devorado';
  if (j.croc === 'harry' && !aliadosDe(p.briga, outroLado(lado)).length) return 'sem alvo';
  return null;
}

export function armarSkill(p: Partida, lado: Lado, alvo: number | null = null): Recusa | null {
  const j = p.jogadores[lado];
  if (!podeEscolher(p, lado)) return 'fora de hora';
  const motivo = motivoParaNaoUsar(p, lado);
  if (motivo) return motivo;
  if (j.croc === 'harry' && !aliadosDe(p.briga, outroLado(lado)).some((l) => l.id === alvo)) return 'sem alvo';
  j.jogada.skill = { alvo };
  return null;
}

export function desarmarSkill(p: Partida, lado: Lado) {
  if (podeEscolher(p, lado)) p.jogadores[lado].jogada.skill = null;
}

/** Termina a escolha deste lado. Com os dois prontos, a revelação começa sem esperar o relógio. */
export function ficarPronto(p: Partida, lado: Lado) {
  if (p.fase === 'escolha') p.jogadores[lado].jogada.pronto = true;
}

function devorar(p: Partida, eventos: EventoDePartida[]) {
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    const croc = crocDe(p.briga, lado);
    const comido = p.briga.lutadores.find((l) => l.id === j.jogada.devorar);
    if (!croc || !comido || comido.tipo === 'croc') continue;
    p.briga.lutadores = p.briga.lutadores.filter((l) => l !== comido);
    j.mao = j.mao.filter((c) => c.id !== comido.carta);
    j.deck = j.deck.filter((c) => c.id !== comido.carta);
    const ganhou = CONFIG.cartas[comido.tipo].dano;
    croc.dano += ganhou;
    j.devorados.push(comido.tipo);
    eventos.push({ tipo: 'devorou', lado, quem: comido.id, ganhou });
  }
}

function soltarSkills(p: Partida, eventos: EventoDePartida[]) {
  eventos.push(...usarSkills(p));
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    if (j.jogada.skill) j.cargas = 0;
    // A carga do devorado entra depois de zerar, para valer na próxima escolha.
    if (j.jogada.devorar !== null) j.cargas = Math.min(CONFIG.croc.cargasDaSkill, j.cargas + 1);
  }
  eventos.push(...recolherCaidos(p.briga));
}

function entrarAliados(p: Partida, eventos: EventoDePartida[]) {
  for (const lado of LADOS) {
    const j = p.jogadores[lado];
    p.briga.marcados[lado] = j.jogada.marcado;
    for (const { carta, x, z } of j.jogada.aliados) {
      j.mao = j.mao.filter((c) => c.id !== carta.id);
      j.deck.push(carta);
      const aliado = colocarAliado(p.briga, lado, carta.tipo, { x, z }, carta.id);
      if (aliado) eventos.push({ tipo: 'entrou', quem: aliado.id });
    }
    j.jogada = { ...jogadaVazia(), marcado: j.jogada.marcado };
  }
}

/** Primeiro os devorados, depois as skills dos Crocs, depois os aliados entram. */
function passoDaRevelacao(p: Partida, eventos: EventoDePartida[]) {
  const passados = emPassos(P.segundosDeRevelacao) - p.passosRestantes;
  if (passados === 1) {
    // Paga logo, para o rival só poder roubar o que sobrou.
    for (const lado of LADOS) {
      const j = p.jogadores[lado];
      j.crocmas = crocmasLivres(j);
      j.jogada.paga = true;
    }
    devorar(p, eventos);
  }
  if (passados === emPassos(P.skillsAos)) soltarSkills(p, eventos);
  if (passados === emPassos(P.entradasAos)) entrarAliados(p, eventos);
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
  roubarCrocmas(p.jogadores, roubo, eventos);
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

  if (p.fase === 'revelacao') {
    passoDaRevelacao(p, eventos);
    if (p.briga.fim) {
      terminar(p, eventos);
      return eventos;
    }
  }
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
  } else if (p.fase === 'revelacao') {
    p.fase = 'briga';
    p.passosRestantes = emPassos(P.segundosDeBriga);
  } else if (p.rodada >= P.rodadaLimite) {
    terminar(p, eventos);
    return eventos;
  } else {
    iniciarRodada(p);
  }
  eventos.push({ tipo: 'fase', fase: p.fase });
  return eventos;
}
