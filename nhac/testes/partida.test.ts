import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { aliadosDe, colocarAliado, crocDe } from '../src/logica/briga';
import {
  avancarPartida, cancelarAliado, criarPartida, crocmasLivres, ficarPronto, LADOS, marcarAlvo, planejarAliado,
  type EventoDePartida, type Fase, type Partida,
} from '../src/logica/partida';
import { jogarNoSorteio } from '../src/logica/rivalProvisorio';

const CROCS = Object.keys(CONFIG.crocs) as CrocId[];
const passos = (s: number) => s * CONFIG.briga.passosPorSegundo;

function ate(p: Partida, fase: Fase): EventoDePartida[] {
  const eventos: EventoDePartida[] = [];
  do eventos.push(...avancarPartida(p));
  while (p.fase !== fase && p.fase !== 'fim');
  return eventos;
}

/** Troca a mão por cartas conhecidas. */
function darMao(p: Partida, ...tipos: CartaId[]) {
  p.jogadores.jogador.mao = tipos.map((tipo, i) => ({ id: 100 + i, tipo }));
}

describe('rodada', () => {
  it('começa com 3 crocmas e 4 cartas na mão', () => {
    const p = criarPartida(1);
    for (const lado of LADOS) {
      expect(p.jogadores[lado].crocmas).toBe(3);
      expect(p.jogadores[lado].mao).toHaveLength(4);
      expect(p.jogadores[lado].deck).toHaveLength(4);
    }
  });

  it('dura 15, 2 e 10 segundos', () => {
    const p = criarPartida(1);
    const duracao: number[] = [];
    for (const fase of ['revelacao', 'briga', 'escolha'] as const) {
      let n = 0;
      while (p.fase !== fase) {
        avancarPartida(p);
        n++;
      }
      duracao.push(n);
    }
    expect(duracao).toEqual([passos(15), passos(2), passos(10)]);
    expect(p.rodada).toBe(2);
  });

  it('com os dois prontos, não espera o relógio', () => {
    const p = criarPartida(1);
    ficarPronto(p, 'jogador');
    avancarPartida(p);
    expect(p.fase).toBe('escolha');
    ficarPronto(p, 'rival');
    avancarPartida(p);
    expect(p.fase).toBe('revelacao');
  });
});

describe('jogada', () => {
  it('fica escondida até a revelação e devolve a carta para o fim do deck', () => {
    const p = criarPartida(1);
    const j = p.jogadores.jogador;
    j.crocmas = 10;
    const carta = j.mao[1];
    expect(planejarAliado(p, 'jogador', carta.id, { x: 0, z: 4 })).toBeNull();
    expect(aliadosDe(p.briga, 'jogador')).toHaveLength(0);
    ate(p, 'briga');
    expect(aliadosDe(p.briga, 'jogador').map((l) => l.tipo)).toEqual([carta.tipo]);
    expect(j.crocmas).toBe(10 - CONFIG.cartas[carta.tipo].custo);
    expect(j.mao).toHaveLength(3);
    expect(j.deck.at(-1)).toEqual(carta);
  });

  it('não deixa gastar mais do que tem, e cancelar devolve as crocmas', () => {
    const p = criarPartida(1);
    darMao(p, 'tatu', 'caranguarda');
    expect(planejarAliado(p, 'jogador', 100, { x: 0, z: 4 })).toBeNull();
    expect(planejarAliado(p, 'jogador', 101, { x: 0, z: 4 })).toBe('sem crocmas');
    cancelarAliado(p, 'jogador', 100);
    expect(crocmasLivres(p.jogadores.jogador)).toBe(3);
    expect(planejarAliado(p, 'jogador', 101, { x: 0, z: 4 })).toBeNull();
  });

  it('conta no limite de 4 quem já está na arena', () => {
    const p = criarPartida(1);
    p.jogadores.jogador.crocmas = 10;
    darMao(p, 'tatu', 'tatu');
    for (let i = 0; i < 3; i++) colocarAliado(p.briga, 'jogador', 'tatu', { x: i, z: 3 });
    expect(planejarAliado(p, 'jogador', 100, { x: 0, z: 4 })).toBeNull();
    expect(planejarAliado(p, 'jogador', 101, { x: 0, z: 4 })).toBe('arena cheia');
    // Mudar de lugar um que já foi planejado continua valendo.
    expect(planejarAliado(p, 'jogador', 100, { x: 1, z: 6 })).toBeNull();
  });

  it('o alvo marcado vale só depois da revelação', () => {
    const p = criarPartida(1);
    const alvo = colocarAliado(p.briga, 'rival', 'caranguarda', { x: 0, z: -4 })!;
    marcarAlvo(p, 'jogador', alvo.id);
    expect(p.briga.marcados.jogador).toBeNull();
    ate(p, 'briga');
    expect(p.briga.marcados.jogador).toBe(alvo.id);
  });
});

describe('crocmas', () => {
  it('cada queda paga os dois lados, com limite de 2 por rodada', () => {
    const p = criarPartida(1);
    ate(p, 'briga');
    for (let i = 0; i < 3; i++) colocarAliado(p.briga, 'rival', 'tatu', { x: i, z: -1 })!.vida = 1;
    for (let i = 0; i < 3; i++) colocarAliado(p.briga, 'jogador', 'caranguarda', { x: i, z: 1 });
    ate(p, 'escolha');
    expect(aliadosDe(p.briga, 'rival')).toHaveLength(0);
    for (const lado of LADOS) expect(p.jogadores[lado].crocmas).toBe(3 + 2 + 3);
  });

  it('a Lontrombadinha rouba 1 por inimigo que derrubar, fora do limite', () => {
    const p = criarPartida(1);
    ate(p, 'briga');
    colocarAliado(p.briga, 'rival', 'caranguarda', { x: 0, z: -0.3 })!.vida = 1;
    colocarAliado(p.briga, 'jogador', 'lontrombadinha', { x: 0, z: 0.3 });
    let eventos: EventoDePartida[] = [];
    while (!eventos.some((e) => e.tipo === 'caiu')) eventos = avancarPartida(p);
    expect(p.jogadores.jogador.crocmas).toBe(3 + 1 + 1);
    expect(p.jogadores.rival.crocmas).toBe(3 + 1 - 1);
  });

  it('guarda no máximo 10', () => {
    const p = criarPartida(1);
    p.jogadores.jogador.crocmas = 9;
    ate(p, 'briga');
    ate(p, 'escolha');
    expect(p.jogadores.jogador.crocmas).toBe(10);
  });
});

describe('fim', () => {
  it('sem jogadas, a partida vai até a trava de segurança e empata', () => {
    const p = criarPartida(1);
    while (p.fase !== 'fim') avancarPartida(p);
    expect([p.rodada, p.resultado]).toEqual([CONFIG.partida.rodadaLimite, 'empate']);
  });

  it('na trava de segurança, vence o Croc com mais vida', () => {
    const p = criarPartida(1);
    crocDe(p.briga, 'rival')!.vida = 1499;
    while (p.fase !== 'fim') avancarPartida(p);
    expect(p.resultado).toBe('jogador');
  });

  it('acaba na hora em que um Croc cai', () => {
    const p = criarPartida(1);
    crocDe(p.briga, 'jogador')!.vida = 1;
    ate(p, 'briga');
    colocarAliado(p.briga, 'rival', 'tatu', { x: 0, z: 0 });
    while (p.fase !== 'fim') avancarPartida(p);
    expect([p.rodada, p.resultado]).toEqual([1, 'rival']);
  });
});

it('75 partidas no sorteio respeitam as regras e se repetem com a mesma semente', { timeout: 20000 }, () => {
  const jogar = (semente: number) => {
    const p = criarPartida(semente, { jogador: CROCS[semente % 5], rival: CROCS[Math.floor(semente / 5) % 5] });
    let rodada = 0;
    while (p.fase !== 'fim') {
      if (p.rodada !== rodada) {
        rodada = p.rodada;
        for (const lado of LADOS) jogarNoSorteio(p, lado);
      }
      avancarPartida(p);
      for (const lado of LADOS) {
        const j = p.jogadores[lado];
        if (j.crocmas < 0 || j.crocmas > 10) throw new Error('crocmas fora da faixa');
        if (j.mao.length + j.deck.length + j.devorados.length !== 8) throw new Error('carta perdida');
        if (aliadosDe(p.briga, lado).length > 4) throw new Error('arena cheia demais');
      }
    }
    return [p.resultado, p.rodada, ...p.briga.lutadores.map((l) => l.vida)].join();
  };
  const resultados = Array.from({ length: 75 }, (_, i) => jogar(i));
  expect(jogar(7)).toBe(resultados[7]);
  const conta = (r: string) => resultados.filter((x) => x.startsWith(r)).length;
  // Mesmo rival dos dois lados: nenhum lado pode ter vantagem clara.
  expect(Math.abs(conta('jogador') - conta('rival'))).toBeLessThan(26);
});
