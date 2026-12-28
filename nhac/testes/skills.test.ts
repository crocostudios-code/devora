import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { aliadosDe, colocarAliado, crocDe, distancia } from '../src/logica/briga';
import {
  armarSkill, avancarPartida, cartaCondenada, criarPartida, escolherDevorado, forcaDaRodada, planejarAliado,
  type EventoDePartida, type Fase, type Partida,
} from '../src/logica/partida';

function ate(p: Partida, fase: Fase) {
  const eventos: EventoDePartida[] = [];
  do eventos.push(...avancarPartida(p));
  while (p.fase !== fase && p.fase !== 'fim');
  return eventos;
}

function nova(jogador: CrocId, rival: CrocId = 'croc', cargas = 3): Partida {
  const p = criarPartida(1, { jogador, rival });
  p.jogadores.jogador.cargas = cargas;
  return p;
}

const meu = (p: Partida, carta: CartaId, z = 5) => colocarAliado(p.briga, 'jogador', carta, { x: 2, z }, 0)!;
const dele = (p: Partida, carta: CartaId, x = 0) => colocarAliado(p.briga, 'rival', carta, { x, z: -1 }, 0)!;

describe('devorar', () => {
  it('dá o dano base para sempre, +1 carga na próxima escolha, e a carta sai da partida', () => {
    const p = nova('mike', 'croc', 1);
    const j = p.jogadores.jogador;
    const comido = meu(p, 'lontrombadinha');
    comido.carta = j.deck[3].id;
    expect(escolherDevorado(p, 'jogador', comido.id)).toBeNull();
    ate(p, 'briga');
    expect(aliadosDe(p.briga, 'jogador')).toHaveLength(0);
    expect(crocDe(p.briga, 'jogador')!.dano).toBe(80);
    expect(j.mao.length + j.deck.length).toBe(7);
    ate(p, 'escolha');
    expect(j.cargas).toBe(3);
    expect(crocDe(p.briga, 'jogador')!.dano).toBe(80);
  });

  it('não dá bônus de crocma e abre vaga na arena', () => {
    const p = nova('mike');
    const aliados = [1, 2, 3, 4].map((z) => meu(p, 'tatu', z));
    const carta = p.jogadores.jogador.mao[0];
    p.jogadores.jogador.crocmas = 10;
    for (const a of aliados) a.carta = null;
    expect(planejarAliado(p, 'jogador', carta.id, { x: 0, z: 5 })).toBe('arena cheia');
    escolherDevorado(p, 'jogador', aliados[0].id);
    expect(planejarAliado(p, 'jogador', carta.id, { x: 0, z: 5 })).toBeNull();
    escolherDevorado(p, 'jogador', aliados[0].id);
    expect(p.jogadores.jogador.jogada.aliados).toHaveLength(0);
    escolherDevorado(p, 'jogador', aliados[0].id);
    expect(ate(p, 'briga').some((e) => e.tipo === 'crocmas')).toBe(false);
  });

  it('se a carta do devorado já voltou para a mão, ela não pode ser jogada', () => {
    const p = nova('mike');
    const carta = p.jogadores.jogador.mao[0];
    const comido = meu(p, carta.tipo);
    comido.carta = carta.id;
    planejarAliado(p, 'jogador', carta.id, { x: 0, z: 5 });
    escolherDevorado(p, 'jogador', comido.id);
    expect(cartaCondenada(p, 'jogador')).toBe(carta.id);
    expect(p.jogadores.jogador.jogada.aliados).toHaveLength(0);
    expect(planejarAliado(p, 'jogador', carta.id, { x: 0, z: 5 })).toBe('vai ser devorada');
  });
});

describe('barra', () => {
  it('sem devorar, enche na rodada 3 e na 6', () => {
    const p = criarPartida(1, { jogador: 'mike', rival: 'mike' });
    const usos: number[] = [];
    while (p.rodada < 7) {
      if (armarSkill(p, 'jogador') === null) usos.push(p.rodada);
      ate(p, 'briga');
      ate(p, 'escolha');
    }
    expect(usos).toEqual([3, 6]);
  });
});

describe('skills', () => {
  it('Digestão fica bloqueada sem devorar, e aceita o devorado da mesma rodada', () => {
    const p = nova('croc');
    expect(armarSkill(p, 'jogador')).toBe('sem devorado');
    const tatu = meu(p, 'tatu');
    escolherDevorado(p, 'jogador', tatu.id);
    expect(armarSkill(p, 'jogador')).toBeNull();
    ate(p, 'briga');
    expect(crocDe(p.briga, 'rival')!.vida).toBe(1350);
    expect(p.jogadores.jogador.cargas).toBe(1);
  });

  it('desistir de devorar desarma a Digestão que dependia dele', () => {
    const p = nova('croc');
    const tatu = meu(p, 'tatu');
    escolherDevorado(p, 'jogador', tatu.id);
    armarSkill(p, 'jogador');
    escolherDevorado(p, 'jogador', tatu.id);
    expect(p.jogadores.jogador.jogada.skill).toBeNull();
  });

  it('Digestão do Caranguarda dá escudo, e a da Lontrombadinha rouba 2 crocmas', () => {
    const p = nova('croc');
    p.jogadores.jogador.devorados = ['caranguarda'];
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    expect(crocDe(p.briga, 'jogador')!.escudo).toBe(300);
    const q = nova('croc');
    q.jogadores.jogador.devorados = ['lontrombadinha'];
    armarSkill(q, 'jogador');
    ate(q, 'briga');
    expect([q.jogadores.jogador.crocmas, q.jogadores.rival.crocmas]).toEqual([5, 1]);
  });

  it('Bocarra engole o aliado escolhido, sem bônus de crocma', () => {
    const p = nova('harry');
    expect(armarSkill(p, 'jogador')).toBe('sem alvo');
    const alvo = dele(p, 'tatu', 0);
    const outro = dele(p, 'caranguarda', 2);
    expect(armarSkill(p, 'jogador', alvo.id)).toBeNull();
    const eventos = ate(p, 'briga');
    expect(aliadosDe(p.briga, 'rival').map((l) => l.id)).toEqual([outro.id]);
    expect(eventos.some((e) => e.tipo === 'crocmas')).toBe(false);
  });

  it('Grave para todos os rivais por 2,5 segundos, até o Croc, mas não quem entra depois', () => {
    const p = nova('mike');
    const lontra = dele(p, 'lontrombadinha');
    const carta = p.jogadores.rival.mao[0];
    planejarAliado(p, 'rival', carta.id, { x: 3, z: -5 });
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    expect(crocDe(p.briga, 'rival')!.atordoado).toBe(2.5);
    const nova_ = aliadosDe(p.briga, 'rival').find((l) => l.id !== lontra.id)!;
    expect(nova_.atordoado).toBe(0);
    const antes = { x: lontra.x, z: lontra.z };
    for (let i = 0; i < 74; i++) avancarPartida(p);
    expect(distancia(antes, lontra)).toBeLessThan(0.01);
    for (let i = 0; i < 10; i++) avancarPartida(p);
    expect(distancia(antes, lontra)).toBeGreaterThan(0.1);
  });

  it('Manobra desvia de tudo por 5 segundos e dobra a velocidade do golpe', () => {
    const p = nova('tony');
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    const tony = crocDe(p.briga, 'jogador')!;
    const alvo = dele(p, 'caranguarda');
    alvo.vida = 99999;
    Object.assign(alvo, { x: tony.x, z: tony.z - 1.1 });
    const golpes: number[] = [];
    for (let i = 0; i < 145; i++) {
      if (avancarPartida(p).some((e) => e.tipo === 'golpe' && e.de === tony.id)) golpes.push(i);
    }
    expect(tony.vida).toBe(1500);
    expect(golpes[1] - golpes[0]).toBe(18);
    for (let i = 0; i < 60; i++) avancarPartida(p);
    expect(tony.vida).toBeLessThan(1500);
  });

  it('Bote dá 3 mordidas de dano dobrado, ninguém mira nela e ela volta para o lugar', () => {
    const p = nova('nina');
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    const nina = crocDe(p.briga, 'jogador')!;
    const tatu = dele(p, 'tatu');
    tatu.vida = 99999;
    avancarPartida(p);
    expect(tatu.alvo).toBeNull();
    for (let i = 0; i < 120; i++) avancarPartida(p);
    expect(crocDe(p.briga, 'rival')!.vida).toBe(1500 - 3 * 100);
    expect(nina.bote).toBeNull();
    expect(distancia(nina, CONFIG.arena.posicaoCroc.jogador)).toBeLessThan(1.5);
  });

  it('a skill pode derrubar o Croc rival e acabar a partida na revelação', () => {
    const p = nova('croc');
    p.jogadores.jogador.devorados = ['tatu'];
    crocDe(p.briga, 'rival')!.vida = 100;
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    expect([p.fase, p.resultado]).toEqual(['fim', 'jogador']);
  });
});

describe('Fúria', () => {
  it('só começa depois da rodada 6 e cresce a cada rodada', () => {
    const { porRodada } = CONFIG.furia;
    expect([1, 6, 7, 8].map(forcaDaRodada)).toEqual([1, 1, 1 + porRodada, 1 + 2 * porRodada]);
  });

  it('aumenta os golpes e os poderes', () => {
    const p = nova('croc');
    p.briga.forca = 2;
    p.jogadores.jogador.devorados = ['tatu'];
    armarSkill(p, 'jogador');
    ate(p, 'briga');
    expect(crocDe(p.briga, 'rival')!.vida).toBe(1200);
    const tatu = meu(p, 'tatu', 0.5);
    const golpe = ate(p, 'escolha').find((e) => e.tipo === 'golpe' && e.de === tatu.id);
    expect(golpe).toMatchObject({ dano: 60 });
  });
});
