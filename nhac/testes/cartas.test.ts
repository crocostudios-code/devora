import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId } from '../src/config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, danoDe, distancia, escondido, guaritasDe, mudarMare, puxar,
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
  it('entra com 3 patinhos, que não dão crocma', () => {
    const p = criarPartida(1);
    p.jogadores.jogador.mao[0] = { id: 99, tipo: 'patrulha' };
    expect(jogarCarta(p, 'jogador', 0, { x: 0, z: 5 })).toBeNull();
    const [, ...patinhos] = aliadosDe(p.briga, 'jogador');
    expect(patinhos.map((l) => [l.tipo, l.dano, l.vida])).toEqual(Array(3).fill(['patinho', 10, 50]));
    expect(patinhos.every((l) => l.entrando > 0)).toBe(true);
    patinhos[0].vida = 0;
    const eventos = avancarPartida(p);
    expect(eventos.some((e) => e.tipo === 'caiu')).toBe(true);
    expect(eventos.some((e) => e.tipo === 'crocmas')).toBe(false);
  });
});

describe('Coachmingo', () => {
  it('dá +10 aos outros aliados enquanto está vivo, menos a ele e ao Croc', () => {
    const b = criarBriga('baixa');
    const coach = colocarAliado(b, 'jogador', 'coachmingo', { x: 0, z: 5 })!;
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 4 })!;
    expect([coach, tatu, crocDe(b, 'jogador')!].map((l) => danoDe(b, l))).toEqual([10, 40, 80]);
    coach.vida = 0;
    avancar(b);
    expect(danoDe(b, tatu)).toBe(30);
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
    expect((Object.keys(CONFIG.cartas) as CartaId[]).filter(apanha).sort()).toEqual(['coachmingo', 'peligancho']);
  });
});
