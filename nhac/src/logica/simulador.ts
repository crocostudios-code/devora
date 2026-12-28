import { CONFIG, type CartaId, type CrocId } from '../config';
import { criarBot } from './bot';
import type { Lado } from './briga';
import { avancarPartida, criarPartida, LADOS, segundosDe, type Partida } from './partida';

/** Vitórias em tantas vezes. Empate vale meia vitória. */
export interface Conta {
  vitorias: number;
  vezes: number;
}

export interface Resultado {
  feitas: number;
  crocs: Record<CrocId, Conta>;
  /** Conta cada vez que a carta foi jogada, e se quem jogou venceu. */
  cartas: Record<CartaId, Conta>;
  /** Duração de cada partida, em segundos. */
  duracoes: number[];
  /** Quantos aliados cada lado devorou, somando todas as partidas. */
  devorados: number;
}

export const taxa = (c: Conta) => (c.vezes ? c.vitorias / c.vezes : 0.5);

const CROCS = Object.keys(CONFIG.crocs) as CrocId[];
/** Cada Croc contra cada um dos outros, dos dois lados da arena. */
const PARES = CROCS.flatMap((a) => CROCS.filter((b) => b !== a).map((b) => ({ jogador: a, rival: b })));

const zerado = <T extends string>(ids: T[]) =>
  Object.fromEntries(ids.map((id) => [id, { vitorias: 0, vezes: 0 }])) as Record<T, Conta>;

/** Partidas de bot contra bot com os números de agora. Anda aos poucos, para a tela não travar. */
export function criarSimulador(quantas: number, semente: number) {
  const resultado: Resultado = {
    feitas: 0,
    crocs: zerado(CROCS),
    cartas: zerado(Object.keys(CONFIG.cartas) as CartaId[]),
    duracoes: [],
    devorados: 0,
  };
  let partida: Partida;
  let bots: ((p: Partida) => void)[];
  let jogadas: Record<Lado, CartaId[]>;

  const comecar = () => {
    const n = semente + resultado.feitas * 3;
    partida = criarPartida(n, PARES[resultado.feitas % PARES.length]);
    bots = [criarBot('jogador', n + 1), criarBot('rival', n + 2)];
    jogadas = { jogador: [], rival: [] };
  };
  const anotar = () => {
    resultado.feitas++;
    resultado.duracoes.push(segundosDe(partida));
    for (const lado of LADOS) {
      const { croc, devorados } = partida.jogadores[lado];
      const venceu = partida.resultado === 'empate' ? 0.5 : partida.resultado === lado ? 1 : 0;
      resultado.devorados += devorados.length;
      for (const conta of [resultado.crocs[croc], ...jogadas[lado].map((c) => resultado.cartas[c])]) {
        conta.vitorias += venceu;
        conta.vezes++;
      }
    }
  };
  comecar();

  return {
    resultado,
    /** Um segundo de partida. Devolve true quando todas acabaram. */
    avancar(): boolean {
      if (resultado.feitas >= quantas) return true;
      for (let i = 0; i < CONFIG.briga.passosPorSegundo && !partida.acabou; i++) {
        for (const bot of bots) bot(partida);
        for (const e of avancarPartida(partida)) {
          if (e.tipo !== 'entrou') continue;
          const quem = partida.briga.lutadores.find((l) => l.id === e.quem);
          if (quem?.carta != null && quem.tipo !== 'croc' && quem.tipo !== 'patinho') jogadas[quem.lado].push(quem.tipo);
        }
      }
      if (partida.acabou) {
        anotar();
        if (resultado.feitas < quantas) comecar();
      }
      return resultado.feitas >= quantas;
    },
  };
}
