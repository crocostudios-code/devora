import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { criarBot, verArena } from '../src/logica/bot';
import { aliadosDe, colocarAliado, crocDe } from '../src/logica/briga';
import { avancarPartida, criarPartida, segundosDe, type EventoDePartida, type Partida } from '../src/logica/partida';

const correr = (p: Partida, segundos: number, bot: (p: Partida) => void) => {
  const eventos: EventoDePartida[] = [];
  for (const ate = segundosDe(p) + segundos; segundosDe(p) < ate - 1e-6 && !p.acabou; ) {
    bot(p);
    eventos.push(...avancarPartida(p));
  }
  return eventos;
};
const darMao = (p: Partida, mao: CartaId[]) => {
  p.jogadores.rival.mao = mao.map((tipo, i) => ({ id: 100 + i, tipo }));
};

describe('bot', () => {
  it('não muda nada por causa da mão, das crocmas ou das cargas do jogador', () => {
    const jogar = (mexer: boolean) => {
      const p = criarPartida(5, { jogador: 'mike', rival: 'harry' });
      const bot = criarBot('rival', 9);
      const historia: string[] = [];
      for (let i = 0; i < 40 * CONFIG.briga.passosPorSegundo && !p.acabou; i++) {
        if (mexer) Object.assign(p.jogadores.jogador, { crocmas: i % 10, cargas: i % 3, mao: [null, null, null, null], deck: [] });
        if (i % 200 === 0) colocarAliado(p.briga, 'jogador', 'lontrombadinha', { x: 0, z: 2 });
        bot(p);
        // Roubo de crocmas depende das crocmas do jogador, então fica de fora da comparação.
        p.jogadores.rival.crocmas = Math.max(p.jogadores.rival.crocmas, 4);
        for (const e of avancarPartida(p)) if (e.tipo === 'entrou') historia.push(`${i} ${JSON.stringify(e)}`);
      }
      return historia;
    };
    const normal = jogar(false);
    expect(normal.length).toBeGreaterThan(5);
    expect(jogar(true)).toEqual(normal);
  });

  it('não enxerga quem está escondido na água nem quem acabou de cair', () => {
    const p = criarPartida(1);
    const tatu = colocarAliado(p.briga, 'jogador', 'tatu', { x: 0, z: 1 })!;
    colocarAliado(p.briga, 'jogador', 'famiranha', { x: 1.8, z: 2 });
    tatu.entrando = 0.5;
    expect(verArena(p, 'rival').inimigos).toEqual([]);
    tatu.entrando = 0;
    expect(verArena(p, 'rival').inimigos).toEqual([tatu]);
  });

  it('põe o Caranguarda entre o Tatu e o Croc dele', () => {
    for (let semente = 0; semente < 12; semente++) {
      const p = criarPartida(semente);
      darMao(p, ['patrulha', 'caranguarda', 'tatu', 'coachmingo']);
      const tatu = colocarAliado(p.briga, 'jogador', 'tatu', { x: 0, z: 0 })!;
      const bot = criarBot('rival', semente);
      let posto;
      for (let i = 0; i < 200 && !posto; i++) {
        bot(p);
        posto = aliadosDe(p.briga, 'rival')[0];
        if (!posto) avancarPartida(p);
      }
      expect(posto?.tipo).toBe('caranguarda');
      const croc = crocDe(p.briga, 'rival')!;
      expect(posto!.z).toBeGreaterThan(croc.z - CONFIG.croc.raio);
      expect(posto!.z).toBeLessThan(tatu.z);
    }
  });

  it('usa a skill quando a barra enche', () => {
    for (const croc of ['mike', 'tony', 'nina', 'harry'] as CrocId[]) {
      const p = criarPartida(1, { jogador: 'croc', rival: croc });
      colocarAliado(p.briga, 'jogador', 'caranguarda', { x: 0, z: 1 });
      p.jogadores.rival.cargas = CONFIG.croc.cargasDaSkill;
      expect(correr(p, 4, criarBot('rival', 3)).some((e) => e.tipo === 'skill' && e.lado === 'rival')).toBe(true);
    }
  });

  it('junta crocmas e ataca com mais de um aliado', () => {
    const p = criarPartida(3);
    const eventos: { aos: number }[] = [];
    const bot = criarBot('rival', 4);
    for (let i = 0; i < 40 * CONFIG.briga.passosPorSegundo && !p.acabou; i++) {
      const antes = p.jogadores.rival.crocmas;
      bot(p);
      if (p.jogadores.rival.crocmas < antes) eventos.push({ aos: segundosDe(p) });
      avancarPartida(p);
    }
    const esperas = eventos.slice(1).map((e, i) => e.aos - eventos[i].aos);
    expect(Math.min(...esperas)).toBeLessThan(3);
    expect(Math.max(...esperas)).toBeGreaterThan(6);
  });
});

describe('dificuldade', () => {
  it('o rival recebe menos crocmas e cargas no fácil, e o jogador recebe sempre o mesmo', () => {
    const { facil, normal, dificil } = CONFIG.bot.niveis;
    expect(facil.ritmo).toBeLessThan(normal.ritmo);
    expect(normal.ritmo).toBeLessThan(dificil.ritmo);
    expect(dificil.ritmo).toBe(1);
    const p = criarPartida(1);
    p.jogadores.rival.ritmo = facil.ritmo;
    for (let i = 0; i < 300; i++) avancarPartida(p);
    const { jogador, rival } = p.jogadores;
    expect((rival.crocmas - CONFIG.crocmas.inicio) / (jogador.crocmas - CONFIG.crocmas.inicio)).toBeCloseTo(facil.ritmo);
    expect(rival.cargas / jogador.cargas).toBeCloseTo(facil.ritmo);
  });

  it('o fácil perde quase sempre para o difícil', { timeout: 30000 }, () => {
    let vitorias = 0;
    for (let n = 0; n < 16; n++) {
      const p = criarPartida(n);
      p.jogadores.rival.ritmo = CONFIG.bot.niveis.facil.ritmo;
      const bots = [criarBot('jogador', n * 2), criarBot('rival', n * 2 + 1, CONFIG.bot.niveis.facil)];
      while (!p.acabou) {
        for (const b of bots) b(p);
        avancarPartida(p);
      }
      if (p.resultado === 'rival') vitorias++;
    }
    expect(vitorias).toBeLessThan(4);
  });
});

describe('bot com magia', () => {
  it('só gasta quando pega bastante gente, e mira no bando', () => {
    const jogar = (comBando: boolean) => {
      const p = criarPartida(2);
      darMao(p, ['espinhos', 'choque', 'espinhos', 'choque']);
      p.jogadores.rival.deck = [];
      p.jogadores.rival.crocmas = 9;
      if (comBando) for (const x of [-0.3, 0, 0.3]) Object.assign(colocarAliado(p.briga, 'jogador', 'lontrombadinha', { x: 0, z: 1 })!, { x, z: -1, velocidade: 0, vida: 200, dano: 0 });
      return correr(p, 5, criarBot('rival', 3)).find((e) => e.tipo === 'lancou' && e.lado === 'rival');
    };
    expect(jogar(false)).toBeUndefined();
    const magia = jogar(true);
    expect(magia?.tipo === 'lancou' && Math.hypot(magia.onde.x, magia.onde.z + 1)).toBeLessThan(1);
  });

  it('todo deck tem 2 magias', () => {
    for (let semente = 0; semente < 20; semente++) {
      const { mao, deck } = criarPartida(semente).jogadores.jogador;
      const tipos = [...mao, ...deck].map((c) => c!.tipo);
      expect(new Set(tipos).size).toBe(CONFIG.partida.cartasNoDeck);
      expect(tipos.filter((t) => CONFIG.cartas[t].magia).length).toBe(2);
    }
  });
});
