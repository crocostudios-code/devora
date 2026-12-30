import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId } from '../src/config';
import {
  aliadosDe, avancar, colocarAliado, criarBriga, crocDe, crocDeFolga, distancia, guaritasDe, mudarMare, type Briga, type Evento,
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
      for (const carta of CARTAS.filter((c) => !CONFIG.cartas[c].nada && !CONFIG.cartas[c].voa && !CONFIG.cartas[c].magia)) {
        for (const x of [-4, 0, 4]) {
          const b = criarBriga(mare);
          const a = colocarAliado(b, 'jogador', carta, { x, z: 5 })!;
          a.vida = 99999;
          let bateu = false;
          rodar(b, 45, (ev) => {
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

  it('ninguém dá pulo: todo passo cabe na velocidade de quem anda', () => {
    const { passosPorSegundo, velocidadeDoEmpurrao } = CONFIG.briga;
    const b = criarBriga('baixa');
    for (let i = 0; i < 6; i++) for (const lado of ['jogador', 'rival'] as const) {
      const s = lado === 'jogador' ? 1 : -1;
      for (const carta of ['tatu', 'lontrombadinha', 'caranguarda'] as const) colocarAliado(b, lado, carta, { x: s * (i - 2.5) * 0.2, z: s * (i % 3) * 0.4 });
    }
    let antes = new Map(b.lutadores.map((l) => [l.id, { x: l.x, z: l.z }]));
    rodar(b, 20, () => {
      for (const l of b.lutadores) expect(distancia(l, antes.get(l.id)!)).toBeLessThanOrEqual((2 * (l.velocidade + velocidadeDoEmpurrao)) / passosPorSegundo + 1e-6);
      antes = new Map(b.lutadores.map((l) => [l.id, { x: l.x, z: l.z }]));
    });
  });

  it('anda na velocidade da ficha', () => {
    const b = criarBriga('baixa');
    const a = colocarAliado(b, 'jogador', 'caranguarda', { x: 0, z: 0 })!;
    const antes = { x: a.x, z: a.z };
    rodar(b, 1);
    expect(distancia(antes, a)).toBeGreaterThan(a.velocidade * 0.9);
    expect(distancia(antes, a)).toBeLessThanOrEqual(a.velocidade + 0.001);
  });
});

describe('perseguir', () => {
  it('vai no aliado rival mais perto, mesmo com o Croc ao lado', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 0, z: 0 })!;
    const longe = colocarAliado(b, 'rival', 'lontrombadinha', { x: -3, z: -7 })!;
    const perto = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0.5, z: -7 })!;
    Object.assign(lontra, { x: 0, z: -5.9 });
    avancar(b);
    expect(lontra.alvo).toBe(perto.id);
    perto.vida = 0;
    avancar(b);
    avancar(b);
    expect(lontra.alvo).toBe(longe.id);
  });

  it('volta para pegar quem acabou de passar', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 0, z: 0 })!;
    const inimigo = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: 0 })!;
    Object.assign(inimigo, { x: 1.3, z: 2.8 });
    avancar(b);
    expect(lontra.alvo).toBe(inimigo.id);
  });

  it('não larga o caminho lateral por alguém do outro lado da água', () => {
    const b = criarBriga('baixa');
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 3, z: 1.5 })!;
    for (const carta of ['lontrombadinha', 'caranguarda'] as const) {
      colocarAliado(b, 'rival', carta, { x: 1.3, z: -0.2 })!.velocidade = 0;
    }
    rodar(b, 2, () => {
      expect(guaritasDe(b, 'rival').map((g) => g.id)).toContain(lontra.alvo);
      expect(lontra.x).toBeGreaterThan(2.7);
    });
  });
});

describe('alvo', () => {
  it('Tatu Rolimã ignora a Lontrombadinha e vai direto na guarita', () => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 1 })!;
    colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: -1 });
    avancar(b);
    expect(guaritasDe(b, 'rival').map((g) => g.id)).toContain(tatu.alvo);
  });

  it.each(['caranguarda', 'patinhos'] as const)('em bola, o Tatu Rolimã não enxerga %s e passa', (carta) => {
    const b = criarBriga('baixa');
    const tatu = colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 1 })!;
    colocarAliado(b, 'rival', carta, { x: 0, z: -2 });
    tatu.vida = 99999;
    const golpes: Evento[] = [];
    rodar(b, 9, (ev) => golpes.push(...ev.filter((e) => e.tipo === 'golpe' && e.de === tatu.id)));
    expect(golpes[0]).toMatchObject({ trombada: true });
  });

  it('Croc na briga fica no trono, só morde quem chega perto e respeita o alvo marcado', () => {
    const b = criarBriga('baixa');
    b.lutadores = b.lutadores.filter((l) => l.tipo !== 'guarita');
    const croc = crocDe(b, 'jogador')!;
    const casa = CONFIG.arena.posicaoCroc.jogador;
    const tatu = colocarAliado(b, 'rival', 'tatu', { x: 0, z: 0 })!;
    const lontra = colocarAliado(b, 'rival', 'lontrombadinha', { x: 0, z: 0 })!;
    tatu.vida = lontra.vida = 99999;
    tatu.velocidade = lontra.velocidade = 0;
    Object.assign(tatu, { x: 0, z: 4 });
    avancar(b);
    expect(croc.alvo).toBeNull();
    Object.assign(tatu, { x: 0, z: 6.8 });
    Object.assign(lontra, { x: 1.4, z: 7.8 });
    avancar(b);
    expect(croc.alvo).toBe(tatu.id);
    b.marcados.jogador = lontra.id;
    avancar(b);
    expect(croc.alvo).toBe(lontra.id);
    rodar(b, 10);
    expect({ x: croc.x, z: croc.z }).toEqual(casa);
  });
});

describe('guaritas', () => {
  it('o Croc fica de folga até as duas caírem: não morde nem é atacado, e depois entra na briga', () => {
    const b = criarBriga('baixa');
    const croc = crocDe(b, 'rival')!;
    const lontra = colocarAliado(b, 'jogador', 'lontrombadinha', { x: 0, z: 1 })!;
    lontra.vida = 999999;
    lontra.dano = 90;
    let [quedas, mordeu] = [0, false];
    rodar(b, 90, (ev) => {
      const morde = ev.some((e) => e.tipo === 'golpe' && e.de === croc.id);
      quedas += ev.filter((e) => e.tipo === 'caiu' && e.oQue === 'guarita').length;
      if (quedas < 2) expect([crocDeFolga(b, 'rival') || quedas === 2, croc.vida, morde]).toEqual([true, CONFIG.croc.vida, false]);
      mordeu ||= morde;
    });
    expect([quedas, mordeu, crocDeFolga(b, 'rival'), crocDeFolga(b, 'jogador')]).toEqual([2, true, false, true]);
    expect(croc.vida).toBeLessThan(CONFIG.croc.vida);
  });

  it('atiram só em quem chega perto e não atrapalham quem sai de casa', () => {
    const b = criarBriga('baixa');
    const guarita = guaritasDe(b, 'jogador')[0];
    const inimigo = colocarAliado(b, 'rival', 'caranguarda', { x: 0, z: 0 })!;
    inimigo.velocidade = 0;
    Object.assign(inimigo, { x: guarita.x, z: guarita.z - 4.5 });
    avancar(b);
    expect(guarita.alvo).toBeNull();
    Object.assign(inimigo, { x: guarita.x, z: guarita.z - 3 });
    const antes = inimigo.vida;
    rodar(b, 1);
    expect(inimigo.vida).toBeLessThan(antes);
    inimigo.vida = 0;
    // Do lado do trono, sai pela areia sem ficar preso na torre.
    const meu = colocarAliado(b, 'jogador', 'caranguarda', { x: 2.3, z: 7 })!;
    rodar(b, 4);
    expect(meu.z).toBeLessThan(5);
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
      for (const [carta, x, z] of [['tatu', 2, 5], ['caranguarda', 0, 1], ['lontrombadinha', -3, 6], ['lontrombadinha', 1, 3],
        ['peligancho', 2, 2], ['famiranha', -4, 2], ['patrulha', 1, 6], ['coachmingo', 0, 5], ['sanguessuga', -1, 4], ['cigarrock', 3, 5]] as const) {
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
    b.lutadores = b.lutadores.filter((l) => l.tipo !== 'guarita');
    crocDe(b, 'rival')!.vida = 30;
    colocarAliado(b, 'jogador', 'tatu', { x: 0, z: 0 });
    rodar(b, 10);
    expect(b.fim).toBe('jogador');
  });
});

describe('colocar', () => {
  it('o aliado entra sempre na própria metade', () => {
    const b = criarBriga('baixa');
    for (let i = 0; i < 4; i++) {
      expect(colocarAliado(b, 'jogador', 'tatu', { x: i - 2, z: -5 })!.z).toBeGreaterThanOrEqual(-0.01);
    }
  });

  it('quem está na areia quando a maré sobe morre, e quem está na ilhota ou na ponte não', () => {
    const b = criarBriga('baixa');
    const naAreia = colocarAliado(b, 'jogador', 'caranguarda', { x: 3.15, z: 3.5 })!;
    const rival = colocarAliado(b, 'rival', 'tatu', { x: -3.15, z: -3.5 })!;
    const aSalvo = [[0, 0], [0.68, 3.36], [0.35, 1.7]].map(([x, z]) => colocarAliado(b, 'jogador', 'tatu', { x, z })!);
    expect(mudarMare(b, 'alta').filter((e) => e.tipo === 'afogou')).toEqual(
      [naAreia, rival].map((l) => ({ tipo: 'afogou', quem: l.id })),
    );
    expect(b.lutadores.filter((l) => !l.fixo)).toEqual(aSalvo);
    expect(guaritasDe(b, 'rival')).toHaveLength(2);
    expect(mudarMare(b, 'baixa')).toEqual([]);
  });
});
