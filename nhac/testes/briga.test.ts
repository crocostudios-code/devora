import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId } from '../src/config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, distancia, mudarMare, type Briga, type Evento,
} from '../src/logica/briga';
import { emTerra } from '../src/logica/terreno';

const CARTAS = Object.keys(CONFIG.cartas) as CartaId[];

function rodar(briga: Briga, segundos: number, aCadaPasso?: (e: Evento[], tempo: number) => void) {
  const passos = Math.round(segundos * CONFIG.briga.passosPorSegundo);
  for (let i = 1; i <= passos; i++) {
    const eventos = avancar(briga);
    aCadaPasso?.(eventos, i / CONFIG.briga.passosPorSegundo);
  }
}

describe('andar', () => {
  it('todos chegam ao Croc rival sem pisar na água, nas duas marés', () => {
    for (const mare of ['baixa', 'alta'] as const) {
      for (const carta of CARTAS) {
        for (const x of [-4, 0, 4]) {
          const b = criarBriga(mare);
          const a = colocarAliado(b, 'jogador', carta, { x, z: 5 })!;
          a.vida = 99999;
          let bateu = false;
          rodar(b, 25, (ev) => {
            // Meio quadradinho de tolerância na beirada.
            const perto = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]];
            expect(perto.some(([dx, dz]) => emTerra({ x: a.x + dx, z: a.z + dz }, mare))).toBe(true);
            bateu ||= ev.some((e) => e.tipo === 'golpe' && e.de === a.id);
          });
          expect(bateu, `${carta} x=${x} maré ${mare}`).toBe(true);
        }
      }
    }
  });

  it('anda na velocidade da ficha', () => {
    const b = criarBriga('baixa');
    const a = colocarAliado(b, 'jogador', 'caranguarda', { x: 0, z: 0 })!;
    const antes = { x: a.x, z: a.z };
    rodar(b, 1);
    expect(distancia(antes, a)).toBeGreaterThan(0.9);
    expect(distancia(antes, a)).toBeLessThanOrEqual(1.001);
  });
});

describe('seguir reto', () => {
  it('quem está no caminho lateral não larga o caminho por alguém na ilhota do meio', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 3.8, z: 1.5 })!;
    for (const carta of ['lontrombadinha', 'caranguarda'] as const) {
      const inimigo = colocarAliado(b, 'rival', carta, { x: 1.4, z: -0.2 })!;
      inimigo.velocidade = 0;
    }
    rodar(b, 4, () => {
      expect(lontra.alvo).toBe(crocDe(b, 'rival')!.id);
      expect(lontra.x).toBeGreaterThan(2.9);
    });
    expect(lontra.z).toBeLessThan(-3);
  });

  it('para e briga com quem está na frente, no mesmo caminho', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 3.8, z: 1.5 })!;
    const inimigo = colocarAliado(b, 'rival', 'lontrombadinha', { x: 3.8, z: -1.5 })!;
    avancar(b);
    expect(lontra.alvo).toBe(inimigo.id);
  });

  it('não volta atrás de quem já passou', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 0, z: 0 })!;
    const inimigo = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: 0 })!;
    Object.assign(inimigo, { x: 1.3, z: 2.8 });
    avancar(b);
    expect(lontra.alvo).toBe(crocDe(b, 'rival')!.id);
  });
});

describe('alvo', () => {
  it('Tatu Rolimã ignora a Lontrombadinha e vai direto no Croc', () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 1 })!;
    colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: -1 });
    avancar(b);
    expect(tatu.alvo).toBe(crocDe(b, 'rival')!.id);
  });

  it('Caranguarda segura o Tatu Rolimã', () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 1 })!;
    const guarda = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: -1 })!;
    avancar(b);
    expect(tatu.alvo).toBe(guarda.id);
  });

  it('Croc só ataca quem entra na sua ponta, volta para o lugar e respeita o alvo marcado', () => {
    const b = criarBriga('baixa');
    const croc = crocDe(b, 'jogador')!;
    const tatu = colocarAliado(b, 'rival', 'tatu', { x: 0, z: 0 })!;
    avancar(b);
    expect(croc.alvo).toBeNull();
    Object.assign(tatu, { x: 0, z: 5.5 });
    const lontra = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: 0 })!;
    Object.assign(lontra, { x: 3, z: 6 });
    avancar(b);
    expect(croc.alvo).toBe(tatu.id);
    b.marcados.jogador = lontra.id;
    avancar(b);
    expect(croc.alvo).toBe(lontra.id);
    b.lutadores = b.lutadores.filter((l) => l.tipo === 'croc');
    rodar(b, 5);
    expect(distancia(croc, CONFIG.arena.posicaoCroc.jogador)).toBeLessThan(0.01);
  });
});

describe('golpes', () => {
  it('respeitam o tempo entre um e outro', () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 0 })!;
    tatu.vida = 99999;
    const tempos: number[] = [];
    rodar(b, 12, (ev, t) => {
      if (ev.some((e) => e.tipo === 'golpe' && e.de === tatu.id)) tempos.push(t);
    });
    expect(tempos.length).toBeGreaterThan(5);
    for (let i = 1; i < tempos.length; i++) expect(tempos[i] - tempos[i - 1]).toBeCloseTo(0.7, 1);
  });

  it('jogadas espelhadas dão resultado espelhado', () => {
    for (const mare of ['baixa', 'alta'] as const) {
      const b = criarBriga(mare);
      for (const [carta, x, z] of [['tatu', 2, 5], ['caranguarda', 0, 1], ['lontrombadinha', -3, 6], ['lontrombadinha', 1, 3]] as const) {
        colocarAliado(b, 'jogador', carta, { x, z });
        colocarAliado(b, 'rival', carta, { x: -x, z: -z });
      }
      rodar(b, 60);
      expect(crocDe(b, 'jogador')?.vida).toBe(crocDe(b, 'rival')?.vida);
      expect(aliadosDe(b, 'jogador').length).toBe(aliadosDe(b, 'rival').length);
    }
  });

  it('a briga acaba quando um Croc cai', () => {
    const b = criarBriga('baixa');
    crocDe(b, 'rival')!.vida = 30;
    colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 0 });
    rodar(b, 10);
    expect(b.fim).toBe('jogador');
  });
});

describe('colocar', () => {
  it('aceita no máximo 4 aliados por lado, sempre na própria metade', () => {
    const b = criarBriga('baixa');
    for (let i = 0; i < 4; i++) expect(colocarAliado(b, 'jogador', 'tatu', { x: i - 2, z: -5 })!.z).toBeGreaterThanOrEqual(-0.01);
    expect(colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 5 })).toBeNull();
    expect(colocarAliado(b, 'rival', 'tatu', { x: 0, z: -5 })).not.toBeNull();
  });

  it('a maré alta tira os aliados dos caminhos laterais', () => {
    const b = criarBriga('baixa');
    const a = colocarAliado(b, 'jogador', 'tatu', { x: 4.1, z: 3.5 })!;
    expect(emTerra(a, 'alta')).toBe(false);
    mudarMare(b, 'alta');
    expect(emTerra(a, 'alta')).toBe(true);
  });
});
