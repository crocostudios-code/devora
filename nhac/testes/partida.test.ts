import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { aliadosDe, colocarAliado, crocDe, distancia, podeEntrar, pontoDeEntrada } from '../src/logica/briga';
import {
  avancarPartida, criarPartida, jogarCarta, LADOS, lugarDoPedido, marcarAlvo, nivelDaFuria, pedirCarta, segundosDe,
  type EventoDePartida, type Partida,
} from '../src/logica/partida';
import { criarBot } from '../src/logica/bot';

const CROCS = Object.keys(CONFIG.crocs) as CrocId[];

function correr(p: Partida, segundos: number): EventoDePartida[] {
  const eventos: EventoDePartida[] = [];
  for (let i = 0; i < Math.round(segundos * CONFIG.briga.passosPorSegundo); i++) eventos.push(...avancarPartida(p));
  return eventos;
}

function darMao(p: Partida, ...tipos: CartaId[]) {
  p.jogadores.jogador.mao = tipos.map((tipo, i) => ({ id: 100 + i, tipo }));
}

describe('crocmas', () => {
  it('chegam sozinhas com o tempo, até 10', () => {
    const p = criarPartida(1);
    const { inicio, segundosPorCrocma } = CONFIG.crocmas;
    correr(p, segundosPorCrocma * 2);
    expect(p.jogadores.jogador.crocmas).toBeCloseTo(inicio + 2);
    correr(p, 60);
    expect(p.jogadores.jogador.crocmas).toBe(10);
  });

  it('cada queda paga os dois lados, com limite de 2 na mesma janela', () => {
    const p = criarPartida(1);
    for (let i = 0; i < 3; i++) colocarAliado(p.briga, 'rival', 'tatu', { x: i / 2, z: -0.4 })!.vida = 1;
    for (let i = 0; i < 3; i++) colocarAliado(p.briga, 'jogador', 'caranguarda', { x: i / 2, z: 0.4 });
    const eventos = correr(p, 4);
    expect(eventos.filter((e) => e.tipo === 'caiu')).toHaveLength(3);
    for (const lado of LADOS) {
      expect(eventos.filter((e) => e.tipo === 'crocmas' && e.lado === lado)).toHaveLength(2);
    }
  });

  it('a Lontrombadinha rouba 1 por inimigo que derrubar', () => {
    const p = criarPartida(1);
    colocarAliado(p.briga, 'rival', 'caranguarda', { x: 0, z: -0.3 })!.vida = 1;
    colocarAliado(p.briga, 'jogador', 'lontrombadinha', { x: 0, z: 0.3 });
    expect(correr(p, 1)).toContainEqual({ tipo: 'crocmas', lado: 'jogador', quanto: 1, motivo: 'roubo' });
  });
});

describe('jogar carta', () => {
  it('entra na hora, cobra, e a próxima do deck ocupa o mesmo lugar', () => {
    const p = criarPartida(1);
    const j = p.jogadores.jogador;
    j.crocmas = 10;
    const [carta, proxima] = [j.mao[2]!, j.deck[0]];
    expect(jogarCarta(p, 'jogador', 2, { x: 0, z: 4 })).toBeNull();
    expect(aliadosDe(p.briga, 'jogador')[0].tipo).toBe(carta.tipo);
    expect(j.crocmas).toBe(10 - CONFIG.cartas[carta.tipo].custo);
    expect(j.mao[2]).toBe(proxima);
    expect(j.deck.at(-1)).toBe(carta);
  });

  it('o aliado espera um pouco antes de agir', () => {
    const p = criarPartida(1);
    jogarCarta(p, 'jogador', 0, { x: 0, z: 4 });
    const [a] = aliadosDe(p.briga, 'jogador');
    const z = a.z;
    correr(p, CONFIG.partida.segundosDeEntrada - 0.1);
    expect(a.z).toBe(z);
    correr(p, 0.5);
    expect(a.z).toBeLessThan(z);
  });

  it('recusa sem crocmas', () => {
    const p = criarPartida(1);
    darMao(p, 'tatu');
    p.jogadores.jogador.crocmas = 1.9;
    expect(jogarCarta(p, 'jogador', 0, { x: 0, z: 4 })).toBe('sem crocmas');
  });

  it('não tem limite de aliados na arena', () => {
    const p = criarPartida(1);
    for (let i = 0; i < 12; i++) {
      p.jogadores.jogador.crocmas = 10;
      p.jogadores.jogador.mao[i % 4] = { id: i, tipo: 'caranguarda' };
      expect(jogarCarta(p, 'jogador', i % 4, { x: 0, z: 4 })).toBeNull();
    }
    expect(aliadosDe(p.briga, 'jogador').filter((l) => l.tipo === 'caranguarda')).toHaveLength(12);
  });

  it('marcar o alvo vale na hora, e de novo desmarca', () => {
    const p = criarPartida(1);
    const alvo = colocarAliado(p.briga, 'rival', 'caranguarda', { x: 0, z: -4 })!;
    marcarAlvo(p, 'jogador', alvo.id);
    expect(p.briga.marcados.jogador).toBe(alvo.id);
    marcarAlvo(p, 'jogador', alvo.id);
    expect(p.briga.marcados.jogador).toBeNull();
  });
});

describe('tempo', () => {
  it('a maré muda sozinha e tira os aliados dos lados', () => {
    const p = criarPartida(1);
    correr(p, CONFIG.mare.segundosPorMare - 0.1);
    expect(p.briga.mare).toBe('baixa');
    expect(correr(p, 0.2)).toContainEqual({ tipo: 'mare', mare: 'alta' });
    expect(p.briga.mare).toBe('alta');
  });

  it('a Fúria acelera tudo a partir de um tempo', () => {
    const { comecaAos, segundosPorNivel, danoPorNivel, ritmoPorNivel } = CONFIG.furia;
    expect([0, comecaAos - 0.1, comecaAos, comecaAos + segundosPorNivel].map(nivelDaFuria)).toEqual([0, 0, 1, 2]);
    const p = criarPartida(1);
    correr(p, comecaAos - 1);
    p.jogadores.jogador.crocmas = 0;
    correr(p, 1);
    const antes = p.jogadores.jogador.crocmas;
    correr(p, 1);
    expect(p.jogadores.jogador.crocmas - antes).toBeGreaterThan(antes * 1.2);
    expect([p.briga.forca, p.briga.ritmo]).toEqual([1 + danoPorNivel, 1 + ritmoPorNivel]);
  });
});

describe('fim', () => {
  it('no limite de tempo, vence o Croc com mais vida', () => {
    const p = criarPartida(1);
    crocDe(p.briga, 'rival')!.vida -= 1;
    correr(p, CONFIG.partida.limiteDeSegundos + 1);
    expect([p.acabou, p.resultado]).toEqual([true, 'jogador']);
    const q = criarPartida(1);
    correr(q, CONFIG.partida.limiteDeSegundos + 1);
    expect(q.resultado).toBe('empate');
  });

  it('acaba na hora em que um Croc cai', () => {
    const p = criarPartida(1);
    p.briga.lutadores = p.briga.lutadores.filter((l) => l.tipo !== 'guarita');
    crocDe(p.briga, 'jogador')!.vida = 1;
    colocarAliado(p.briga, 'rival', 'tatu', { x: 0, z: 0 });
    correr(p, 10);
    expect(p.resultado).toBe('rival');
    expect(segundosDe(p)).toBeLessThan(10);
  });
});

describe('carta esperando crocmas', () => {
  const comMao = (tipo: 'tatu' | 'choque', crocmas: number) => {
    const p = criarPartida(1);
    p.jogadores.jogador.mao[0] = { id: 90, tipo };
    p.jogadores.jogador.mao[1] = { id: 91, tipo: 'patinhos' };
    p.jogadores.jogador.crocmas = crocmas;
    return p;
  };
  const meus = (p: ReturnType<typeof criarPartida>) => p.briga.lutadores.filter((l) => l.lado === 'jogador' && !l.fixo).length;

  it('fica no lugar e entra sozinha quando dá para pagar', () => {
    const { custo } = CONFIG.cartas.tatu;
    const p = comMao('tatu', custo - 1);
    expect(pedirCarta(p, 'jogador', 0, { x: 0, z: 5 })).toBe(null);
    expect([meus(p), lugarDoPedido(p.jogadores.jogador)]).toEqual([0, 0]);
    expect(p.jogadores.jogador.crocmas).toBe(custo - 1);
    correr(p, CONFIG.crocmas.segundosPorCrocma - 0.2);
    expect(meus(p)).toBe(0);
    correr(p, 0.3);
    expect([meus(p), p.jogadores.jogador.pedido]).toEqual([1, null]);
    expect(p.jogadores.jogador.crocmas).toBeLessThan(0.2);
    expect(p.jogadores.jogador.mao[0]?.id).not.toBe(90);
  });

  it('a magia também espera, e uma carta barata pode passar na frente', () => {
    const p = comMao('choque', 1);
    pedirCarta(p, 'jogador', 0, { x: 0, z: -4 });
    pedirCarta(p, 'jogador', 1, { x: 0, z: 5 });
    expect(meus(p)).toBe(CONFIG.cartas.patinhos.patinhos);
    expect(lugarDoPedido(p.jogadores.jogador)).toBe(0);
    expect(p.jogadores.jogador.crocmas).toBe(0);
  });
});

it('a área pintada é onde a carta entra de verdade', () => {
  for (const mare of ['baixa', 'alta'] as const) for (const tipo of ['tatu', 'famiranha', 'morceco'] as const) {
    const b = criarPartida(1).briga;
    b.mare = mare;
    b.lutadores = [];
    for (let x = -5; x <= 5; x += 0.2) for (let z = -2; z <= 9; z += 0.2) {
      const d = distancia(pontoDeEntrada(b, 'jogador', { x, z }, tipo), { x, z });
      if (podeEntrar('jogador', { x, z }, tipo, mare)) expect(d).toBeLessThan(0.3);
      else if (tipo === 'tatu') expect(d).toBeGreaterThan(0);
    }
  }
});

it('75 partidas de bot contra bot respeitam as regras e se repetem com a mesma semente', { timeout: 30000 }, () => {
  const jogar = (semente: number) => {
    const p = criarPartida(semente, { jogador: CROCS[semente % 5], rival: CROCS[Math.floor(semente / 5) % 5] });
    const bots = [criarBot('jogador', semente * 2), criarBot('rival', semente * 2 + 1)];
    while (!p.acabou) {
      for (const bot of semente % 2 ? bots : [...bots].reverse()) bot(p);
      avancarPartida(p);
      for (const lado of LADOS) {
        const j = p.jogadores[lado];
        if (j.crocmas < 0 || j.crocmas > 10) throw new Error('crocmas fora da faixa');
        if (j.mao.filter(Boolean).length + j.deck.length > 8) throw new Error('carta a mais');
      }
    }
    return [p.resultado, p.passos, ...p.briga.lutadores.map((l) => l.vida)].join();
  };
  const resultados = Array.from({ length: 75 }, (_, i) => jogar(i));
  expect(jogar(7)).toBe(resultados[7]);
  const conta = (r: string) => resultados.filter((x) => x.startsWith(r)).length;
  expect(Math.abs(conta('jogador') - conta('rival'))).toBeLessThan(26);
});
