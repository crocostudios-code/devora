import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId } from '../src/config';
import {
  aliadosDe, atingidosPor, avancar, colocarAliado, criarBriga, crocDe, danoDe, distancia, escondido, guaritasDe, lancarMagia, mudarMare, puxar,
  type Briga, type Evento,
} from '../src/logica/briga';
import { emAgua } from '../src/logica/terreno';
import { avancarPartida, criarPartida, jogarCarta } from '../src/logica/partida';

function rodar(b: Briga, segundos: number, aCadaPasso = () => {}): Evento[] {
  return Array.from({ length: Math.round(segundos * CONFIG.briga.passosPorSegundo) }, () => {
    const eventos = avancar(b);
    aCadaPasso();
    return eventos;
  }).flat();
}

it('todas as cartas estão liberadas, uma de cada', () => {
  expect([...CONFIG.deck].sort()).toEqual(Object.keys(CONFIG.cartas).sort());
});

it('Dra. Sanguessuga: cada golpe cura 15 do aliado mais machucado, sem passar do máximo', () => {
  const b = criarBriga('baixa');
  const dra = colocarAliado(b, 'jogador', 'sanguessuga', { x: 0, z: 0 })!;
  const [pior, melhor] = [5, 6].map((z) => colocarAliado(b, 'jogador', 'caranguarda', { x: 2, z })!);
  pior.vida = 100;
  melhor.vida = 290;
  for (const l of [pior, melhor]) l.velocidade = 0;
  colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -0.9 })!.dano = 0;
  const eventos = rodar(b, 0.2);
  expect(eventos).toContainEqual({ tipo: 'curou', de: dra.id, em: pior.id, quanto: 15 });
  expect([pior.vida, melhor.vida]).toEqual([115, 290]);
  pior.vida = 299;
  expect(rodar(b, 1.1)).toContainEqual({ tipo: 'curou', de: dra.id, em: melhor.id, quanto: 10 });
});

describe('Peligancho', () => {
  it('puxa um inimigo a cada 5 segundos, mesmo escondido', () => {
    const b = criarBriga('baixa');
    const peli = colocarAliado(b, 'jogador', 'peligancho', { x: 0, z: 1 })!;
    const fami = colocarAliado(b, 'rival', 'famiranha', { x: 2.6, z: -1.5 })!;
    fami.velocidade = 0;
    expect(escondido(fami)).toBe(true);
    expect(avancar(b)).toContainEqual({ tipo: 'puxou', de: peli.id, quem: fami.id });
    expect(escondido(fami)).toBe(false);
    // Vem arrastada, sem dar pulo.
    let [antes, maior] = [distancia(peli, fami), 0];
    rodar(b, 0.4, () => {
      const agora = distancia(peli, fami);
      maior = Math.max(maior, antes - agora);
      antes = agora;
    });
    expect(maior).toBeLessThan(0.5);
    expect(antes).toBeLessThan(1.1);
  });

  it('é o pescador: fisga a Famiranha antes de qualquer outro e bate nela quatro vezes mais forte', () => {
    const b = criarBriga('baixa');
    const peli = colocarAliado(b, 'jogador', 'peligancho', { x: 0, z: 1 })!;
    const fami = colocarAliado(b, 'rival', 'famiranha', { x: 2, z: 0 })!;
    const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -2.5 })!;
    fami.velocidade = guarda.velocidade = 0;
    expect(avancar(b)).toContainEqual({ tipo: 'puxou', de: peli.id, quem: fami.id });
    expect(rodar(b, 2)).toContainEqual({ tipo: 'golpe', de: peli.id, em: fami.id, dano: 80 });
  });

  it('não puxa além de 5 unidades nem puxa o Croc', () => {
    const b = criarBriga('baixa');
    const peli = colocarAliado(b, 'jogador', 'peligancho', { x: 0, z: 0 })!;
    Object.assign(peli, { x: 0, z: -4, velocidade: 0 });
    const longe = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: 0 })!;
    Object.assign(longe, { x: 0, z: 1.5, velocidade: 0 });
    expect(rodar(b, 0.5).some((e) => e.tipo === 'puxou')).toBe(false);
  });
});

describe('Famiranha', () => {
  it('nada só na água, nas duas marés, e chega ao Croc rival', () => {
    for (const mare of ['baixa', 'alta'] as const) {
      for (const x of [-4.8, 0, 2.6, 4.8]) {
        const b = criarBriga(mare);
        const fami = colocarAliado(b, 'jogador', 'famiranha', { x, z: 4.5 })!;
        fami.vida = 99999;
        let mordeu = false;
        for (let i = 0; i < 20 * 30; i++) {
          mordeu ||= avancar(b).some((e) => e.tipo === 'golpe' && e.de === fami.id);
          if (!escondido(fami)) continue;
          const naBeira = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]];
          expect(naBeira.some(([dx, dz]) => emAgua({ x: fami.x + dx, z: fami.z + dz }, mare))).toBe(true);
        }
        expect(mordeu, `x=${x} maré ${mare}`).toBe(true);
      }
    }
  });

  it('só dá para acertá-la durante o bote', () => {
    const b = criarBriga('baixa');
    const fami = colocarAliado(b, 'jogador', 'famiranha', { x: 2.6, z: 1 })!;
    const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: 0 })!;
    Object.assign(guarda, { velocidade: 0, vida: 99999 });
    let [apanhou, botes] = [0, 0];
    for (let i = 0; i < 12 * 30; i++) {
      const escondida = escondido(fami);
      for (const e of avancar(b)) {
        if (e.tipo !== 'golpe') continue;
        if (e.de === fami.id) botes++;
        if (e.em === fami.id) {
          apanhou++;
          expect(escondida).toBe(false);
        }
      }
    }
    expect(botes).toBeGreaterThan(4);
    expect(apanhou).toBeGreaterThan(1);
  });

  it('puxada para o seco, fica encalhada e depois volta para a água', () => {
    const b = criarBriga('baixa');
    const fami = colocarAliado(b, 'rival', 'famiranha', { x: 2.6, z: -1 })!;
    puxar(b, fami, { x: 0, z: 0 }, 0.8);
    expect(escondido(fami)).toBe(false);
    rodar(b, CONFIG.salto.encalhado + CONFIG.salto.volta + 0.1);
    expect(fami.salto?.fase).not.toBe('encalhado');
    expect(emAgua(fami, 'baixa') || !!fami.salto).toBe(true);
  });

  it('o dano que ela ganha com as quedas tem teto', () => {
    const b = criarBriga('baixa');
    const fami = colocarAliado(b, 'jogador', 'famiranha', { x: -2.6, z: 4 })!;
    for (let i = 0; i < 8; i++) {
      colocarAliado(b, 'rival', 'tatu', { x: 0, z: -5 })!.vida = 0;
      avancar(b);
    }
    expect(fami.dano).toBe(CONFIG.cartas.famiranha.dano + CONFIG.cartas.famiranha.tetoPorQueda);
  });

  it('ganha 10 de dano por queda de qualquer lado, menos de patinho', () => {
    const b = criarBriga('baixa');
    const fami = colocarAliado(b, 'jogador', 'famiranha', { x: -2.6, z: 4 })!;
    const outros = [
      colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 5 })!,
      colocarAliado(b, 'rival', 'tatu', { x: 0, z: -5 })!,
    ];
    colocarAliado(b, 'rival', 'patrulha', { x: 0, z: -6 });
    outros.push(b.lutadores.find((l) => l.tipo === 'patinho')!);
    for (const l of outros) l.vida = 0;
    avancar(b);
    expect(fami.dano).toBe(40);
  });
});

describe('Patrulha', () => {
  it('os patinhos andam em volta dela, e não na frente nem para trás', () => {
    const b = criarBriga('baixa');
    const [chefe] = [colocarAliado(b, 'jogador', 'patrulha', { x: 0, z: 6 })!];
    const patos = aliadosDe(b, 'jogador').filter((l) => l.tipo === 'patinho');
    let andou = 0;
    // A guarita atira de longe: aqui só importa a marcha.
    for (const g of guaritasDe(b, 'rival')) g.dano = 0;
    for (let i = 0; i < 9 * 30; i++) {
      const antes = { x: chefe.x, z: chefe.z };
      avancar(b);
      andou += distancia(antes, chefe);
      if (i > 45) for (const pato of patos) expect(distancia(chefe, pato), `passo ${i}`).toBeLessThan(1.6);
    }
    expect(andou).toBeGreaterThan(4);
    expect(patos.some((p) => p.x < chefe.x - 0.3) && patos.some((p) => p.x > chefe.x + 0.3)).toBe(true);
  });

  it('os patinhos atacam quem chega perto dela', () => {
    const b = criarBriga('baixa');
    colocarAliado(b, 'jogador', 'patrulha', { x: 0, z: 0 });
    const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -1.4 })!;
    guarda.vida = 99999;
    const batem = new Set(rodar(b, 4).flatMap((e) => (e.tipo === 'golpe' && e.em === guarda.id ? [e.de] : [])));
    const patos = aliadosDe(b, 'jogador').filter((l) => l.tipo === 'patinho');
    expect(patos.filter((p) => batem.has(p.id)).length).toBeGreaterThan(2);
  });

  it('entra com 5 patinhos, que não dão crocma', () => {
    const p = criarPartida(1);
    p.jogadores.jogador.mao[0] = { id: 99, tipo: 'patrulha' };
    expect(jogarCarta(p, 'jogador', 0, { x: 0, z: 5 })).toBeNull();
    const [, ...patinhos] = aliadosDe(p.briga, 'jogador');
    expect(patinhos.map((l) => [l.tipo, l.dano, l.vida])).toEqual(Array(5).fill(['patinho', 10, 50]));
    expect(patinhos.every((l) => l.entrando > 0)).toBe(true);
    patinhos[0].vida = 0;
    const eventos = avancarPartida(p);
    expect(eventos.some((e) => e.tipo === 'caiu')).toBe(true);
    expect(eventos.some((e) => e.tipo === 'crocmas')).toBe(false);
  });
});

const TATU = CONFIG.cartas.tatu.dano;
describe('Coachmingo', () => {
  it('dá +10 aos outros aliados enquanto está vivo, menos a ele e ao Croc', () => {
    const b = criarBriga('baixa');
    const coach = colocarAliado(b, 'jogador', 'coachmingo', { x: 0, z: 5 })!;
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 4 })!;
    expect([coach, tatu, crocDe(b, 'jogador')!].map((l) => danoDe(b, l))).toEqual([10, TATU + 10, CONFIG.croc.dano]);
    coach.vida = 0;
    avancar(b);
    expect(danoDe(b, tatu)).toBe(TATU);
  });

  it('dois não somam', () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 4 })!;
    for (const x of [-1, 1]) colocarAliado(b, 'jogador', 'coachmingo', { x, z: 5 });
    expect(danoDe(b, tatu)).toBe(TATU + 10);
  });

  it('bate de longe', () => {
    const b = criarBriga('baixa');
    const coach = colocarAliado(b, 'jogador', 'coachmingo', { x: 0, z: 0 })!;
    const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: 0 })!;
    Object.assign(guarda, { x: -1, z: -3.2, velocidade: 0 });
    expect(avancar(b).some((e) => e.tipo === 'golpe' && e.de === coach.id && e.em === guarda.id)).toBe(true);
  });
});

describe('Cigarrock', () => {
  it('voa reto por cima da água até a guarita, e a maré não o pega', () => {
    const b = criarBriga('baixa');
    const voador = colocarAliado(b, 'jogador', 'cigarrock', { x: -4, z: 2 })!;
    voador.vida = 99999;
    let naAgua = 0;
    let bateu = false;
    for (let i = 0; i < 8 * 30; i++) {
      if (i === 30) expect(mudarMare(b, 'alta')).toEqual([]);
      bateu ||= avancar(b).some((e) => e.tipo === 'golpe' && e.de === voador.id && guaritasDe(b, 'rival').some((g) => g.id === e.em));
      if (emAgua(voador, b.mare)) naAgua++;
    }
    expect(naAgua).toBeGreaterThan(20);
    expect(bateu).toBe(true);
  });

  it('não para para brigar nem com o Caranguarda', () => {
    const b = criarBriga('baixa');
    const voador = colocarAliado(b, 'jogador', 'cigarrock', { x: 0, z: 0 })!;
    colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -1 });
    avancar(b);
    expect(guaritasDe(b, 'rival').map((g) => g.id)).toContain(voador.alvo);
  });

  it('só apanha de quem alcança o alto', () => {
    const apanha = (carta: CartaId) => {
      const b = criarBriga('baixa');
      const voador = colocarAliado(b, 'jogador', 'cigarrock', { x: 0, z: 0 })!;
      const outro = colocarAliado(b, 'rival', carta, { x: 0, z: -0.8 })!;
      Object.assign(voador, { velocidade: 0, vida: 99999 });
      return rodar(b, 3).some((e) => e.tipo === 'golpe' && e.de === outro.id && e.em === voador.id);
    };
    expect((Object.keys(CONFIG.cartas) as CartaId[]).filter((c) => !CONFIG.cartas[c].magia).filter(apanha).sort()).toEqual(['coachmingo', 'morceco', 'peligancho', 'vagaflash']);
  });
});

describe('Patinhos', () => {
  it('são quatro, e pagam crocma uma vez só', () => {
    const b = criarBriga('baixa');
    colocarAliado(b, 'jogador', 'patinhos', { x: 0, z: 5 }, 7);
    expect(aliadosDe(b, 'jogador').map((l) => [l.tipo, l.carta])).toEqual([['patinho', 7], ['patinho', null], ['patinho', null], ['patinho', null]]);
  });
});

describe('voadores', () => {
  it('o grito do Morceco pega todos em volta do alvo', () => {
    const b = criarBriga('baixa');
    const morceco = colocarAliado(b, 'jogador', 'morceco', { x: 0, z: 0 })!;
    morceco.velocidade = 0;
    colocarAliado(b, 'rival', 'patinhos', { x: 0, z: -1 });
    const patos = aliadosDe(b, 'rival');
    for (const p of patos) p.velocidade = 0;
    const golpes = avancar(b).filter((e) => e.tipo === 'golpe' && e.de === morceco.id);
    expect(golpes.length).toBeGreaterThan(2);
  });

  it('quem leva o flash do Vagaflash erra o próximo golpe, e só ele', () => {
    const b = criarBriga('baixa');
    const vaga = colocarAliado(b, 'jogador', 'vagaflash', { x: 0, z: 0 })!;
    const guarda = colocarAliado(b, 'jogador', 'caranguarda', { x: 0.3, z: 0 })!;
    const lontra = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: -0.8 })!;
    lontra.vida = 99999;
    lontra.recarga = 0.5;
    vaga.recarga = 0;
    const dela = rodar(b, 1.2).filter((e) => e.tipo === 'golpe' && e.de === lontra.id);
    expect(dela[0]).toMatchObject({ em: guarda.id, dano: 0 });
    vaga.vida = 0;
    rodar(b, 1.2);
    expect(rodar(b, 1.2).find((e) => e.tipo === 'golpe' && e.de === lontra.id)).toMatchObject({ dano: lontra.dano });
  });
});

describe('Magia', () => {
  const alvoEm = (b: Briga, carta: CartaId, x: number, z: number) => {
    const l = colocarAliado(b, 'rival', carta, { x: 0, z: 0 })!;
    return Object.assign(l, { x, z, velocidade: 0 });
  };

  it('não vira ninguém na arena, custa crocmas e cai em qualquer lugar', () => {
    const p = criarPartida(1);
    p.jogadores.jogador.mao[0] = { id: 99, tipo: 'choque' };
    p.jogadores.jogador.crocmas = 5;
    expect(jogarCarta(p, 'jogador', 0, { x: 0, z: -4 })).toBeNull();
    expect(p.jogadores.jogador.crocmas).toBe(3);
    expect(aliadosDe(p.briga, 'jogador')).toEqual([]);
    expect(p.briga.magias).toMatchObject([{ onde: { x: 0, z: -4 } }]);
    expect(p.jogadores.jogador.ultima).toBe('choque');
  });

  it('o Choque fere e trava só quem está na área, até no fundo da água', () => {
    const b = criarBriga('baixa');
    for (const g of guaritasDe(b, 'jogador')) g.dano = 0;
    const [perto, longe] = [alvoEm(b, 'caranguarda', 0, 0), alvoEm(b, 'caranguarda', 0, 3)];
    const fami = colocarAliado(b, 'rival', 'famiranha', { x: 2.6, z: -1.5 })!;
    lancarMagia(b, 'jogador', 'choque', perto);
    lancarMagia(b, 'jogador', 'choque', { x: fami.x, z: fami.z });
    rodar(b, 0.3);
    expect([perto, longe].map((l) => l.vidaMaxima - l.vida)).toEqual([50, 0]);
    expect(perto.atordoado).toBeGreaterThan(0.5);
    expect(fami.vida).toBe(fami.vidaMaxima - 50);
  });

  it('a Chuva de Cocos demora: quem sai a tempo escapa', () => {
    const b = criarBriga('baixa');
    for (const g of guaritasDe(b, 'jogador')) g.dano = 0;
    const [fica, sai] = [alvoEm(b, 'caranguarda', 0, 0), alvoEm(b, 'caranguarda', 0.5, 0)];
    lancarMagia(b, 'jogador', 'cocos', { x: 0, z: 0 });
    rodar(b, 0.5);
    expect(fica.vida).toBe(fica.vidaMaxima);
    Object.assign(sai, { x: 0, z: 4 });
    rodar(b, 0.3);
    expect([fica, sai].map((l) => l.vidaMaxima - l.vida)).toEqual([110, 0]);
  });

  it('a Trovoada acerta os 3 com mais vida', () => {
    const b = criarBriga('baixa');
    const quatro = (['caranguarda', 'tatu', 'lontrombadinha', 'vagaflash'] as const).map((c, i) => alvoEm(b, c, i * 0.4 - 0.6, 0));
    const mais = [...quatro].sort((x, y) => y.vida - x.vida).slice(0, 3).map((l) => l.id);
    expect(atingidosPor(b, 'jogador', 'trovoada', { x: 0, z: 0 }).map((l) => l.id).sort()).toEqual(mais.sort());
  });

  it('a Trovoada na água dá choque em todo bicho do mar do rival, e só nele', () => {
    const levou = (onde: { x: number; z: number }) => {
      const b = criarBriga('baixa');
      const longe = colocarAliado(b, 'rival', 'famiranha', { x: -2.6, z: -5 })!;
      const meu = colocarAliado(b, 'jogador', 'famiranha', { x: 2.6, z: 4 })!;
      const noSeco = alvoEm(b, 'caranguarda', 0, -5);
      lancarMagia(b, 'jogador', 'trovoada', onde);
      expect(rodar(b, 0.55).some((e) => e.tipo === 'estourou')).toBe(false);
      const estouro = rodar(b, 0.1).find((e) => e.tipo === 'estourou');
      const em = estouro?.tipo === 'estourou' ? estouro.em : [];
      return [longe, meu, noSeco].map((l) => em.includes(l.id));
    };
    const agua = [1.6, 1.8, 2, 2.2, 2.4].map((x) => ({ x, z: 1 })).find((p) => emAgua(p, 'baixa'))!;
    expect(levou(agua)).toEqual([true, false, false]);
    expect(emAgua({ x: 0, z: 1 }, 'baixa')).toBe(false);
    expect(levou({ x: 0, z: 1 })).toEqual([false, false, false]);
  });

  it('em guarita vale só uma parte', () => {
    const b = criarBriga('baixa');
    const torre = guaritasDe(b, 'rival')[0];
    lancarMagia(b, 'jogador', 'trovoada', torre);
    rodar(b, 0.7);
    expect(torre.vidaMaxima - torre.vida).toBe(120);
  });
});

it('na Fúria, o dano cresce contra guarita e Croc, e nunca entre aliados', () => {
  const b = criarBriga('baixa');
  b.forca = 3;
  const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 0 })!;
  const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -1 })!;
  expect([danoDe(b, tatu, guarda), danoDe(b, tatu, guaritasDe(b, 'rival')[0])]).toEqual([TATU, TATU * 3]);
});

describe('embalo do Tatu', () => {
  const E = CONFIG.cartas.tatu.embalo!;
  const naPonta = () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 5 })!;
    tatu.vida = 99999;
    return { b, tatu };
  };

  it('anda um pouco, roda no lugar e dispara mais rápido', () => {
    const { b, tatu } = naPonta();
    const fases: Record<string, number> = {};
    for (let i = 0; i < 90; i++) {
      const [x, z] = [tatu.x, tatu.z];
      avancar(b);
      const fase = tatu.corrida!.fase;
      fases[fase] = Math.hypot(tatu.x - x, tatu.z - z) * CONFIG.briga.passosPorSegundo;
    }
    expect(Object.keys(fases)).toEqual(['andando', 'girando', 'embalado']);
    expect(fases.andando).toBeCloseTo(tatu.velocidade, 1);
    expect(fases.girando).toBe(0);
    expect(fases.embalado).toBeCloseTo(tatu.velocidade * E.vezes, 1);
  });

  it('travado, perde o embalo e começa de novo', () => {
    const { b, tatu } = naPonta();
    rodar(b, E.anda + E.gira + 0.5);
    expect(tatu.corrida?.fase).toBe('embalado');
    tatu.atordoado = 0.2;
    avancar(b);
    expect(tatu.corrida).toBeNull();
    rodar(b, 0.4);
    expect(tatu.corrida?.fase).toBe('andando');
  });

  it('dá a pancada grande na chegada e depois bate fraco', () => {
    const { b, tatu } = naPonta();
    const golpes = rodar(b, 14).flatMap((e) => (e.tipo === 'golpe' && e.de === tatu.id ? [e.dano] : []));
    expect(golpes.slice(0, 2)).toEqual([TATU + CONFIG.cartas.tatu.trombada, TATU]);
  });
});
