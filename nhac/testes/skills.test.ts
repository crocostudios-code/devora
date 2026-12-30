import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { aliadosDe, colocarAliado, crocDe, danoDe, distancia } from '../src/logica/briga';
import {
  avancarPartida, cartasDe, criarPartida, devorar, premioDe, usarSkill, type EventoDePartida, type Partida,
} from '../src/logica/partida';

const VIDA = CONFIG.croc.vida;
function nova(jogador: CrocId, cargas = 3): Partida {
  const p = criarPartida(1, { jogador, rival: 'croc' });
  p.jogadores.jogador.cargas = cargas;
  return p;
}
function passos(p: Partida, n: number): EventoDePartida[] {
  return Array.from({ length: n }, () => avancarPartida(p)).flat();
}
const meu = (p: Partida, carta: CartaId, z = 5) => colocarAliado(p.briga, 'jogador', carta, { x: 2, z })!;
const dele = (p: Partida, carta: CartaId, x = 0) => colocarAliado(p.briga, 'rival', carta, { x, z: -1 })!;

describe('devorar', () => {
  it('quase morto dá só o dano base, para sempre, +1 carga, e a carta sai da partida', () => {
    const p = nova('mike', 1);
    const j = p.jogadores.jogador;
    const comido = meu(p, 'lontrombadinha');
    comido.carta = j.deck[3].id;
    comido.vida = 1;
    expect(devorar(p, 'jogador', comido.id)).toBeNull();
    expect(aliadosDe(p.briga, 'jogador')).toHaveLength(0);
    expect(crocDe(p.briga, 'jogador')!.dano).toBe(80);
    expect(j.cargas).toBe(2);
    expect(j.mao.length + j.deck.length).toBe(7);
  });

  it('inteiro dá o triplo do dano e devolve a vida dele ao Croc, sem passar do máximo', () => {
    const p = nova('mike');
    const croc = crocDe(p.briga, 'jogador')!;
    croc.vida = 600;
    const guarda = meu(p, 'caranguarda');
    expect(premioDe(p, guarda)).toEqual({ ganhou: 60, curou: 300 });
    devorar(p, 'jogador', guarda.id);
    expect([croc.dano, croc.vida]).toEqual([110, 900]);
    croc.vida = croc.vidaMaxima - 40;
    expect(premioDe(p, meu(p, 'caranguarda')).curou).toBe(40);
  });

  it('não deixa devorar as últimas 4 cartas', () => {
    const p = nova('mike');
    const j = p.jogadores.jogador;
    for (let i = 0; i < 4; i++) {
      const l = meu(p, 'tatu');
      l.carta = (j.deck[0] ?? j.mao[0]!).id;
      expect(devorar(p, 'jogador', l.id)).toBeNull();
      j.descanso = 0;
    }
    expect(cartasDe(j)).toBe(4);
    expect(devorar(p, 'jogador', meu(p, 'tatu').id)).toBe('sem cartas');
  });

  it('o Tatu tromba uma vez em cada construção', () => {
    const p = nova('mike');
    const croc = crocDe(p.briga, 'rival')!;
    croc.vida = croc.vidaMaxima = 99999;
    const tatu = meu(p, 'tatu');
    tatu.vida = 99999;
    const golpes = passos(p, 400).flatMap((e) => (e.tipo === 'golpe' && e.de === tatu.id ? [e] : []));
    const noCroc = golpes.filter((g) => g.em === croc.id);
    expect(golpes[0]).toMatchObject({ dano: 380, trombada: true });
    expect(golpes[0].em).not.toBe(croc.id);
    expect(noCroc[0]).toMatchObject({ dano: 380, trombada: true });
    expect(noCroc[1].dano).toBe(30);
    expect(noCroc[1].trombada).toBeUndefined();
  });

  it('se a carta já voltou para a mão, a próxima do deck entra no lugar', () => {
    const p = nova('mike');
    const j = p.jogadores.jogador;
    const comido = meu(p, j.mao[1]!.tipo);
    comido.carta = j.mao[1]!.id;
    const proxima = j.deck[0];
    devorar(p, 'jogador', comido.id);
    expect(j.mao[1]).toBe(proxima);
  });

  it('precisa descansar entre um e outro', () => {
    const p = nova('mike');
    const [a, b] = [meu(p, 'caranguarda'), meu(p, 'caranguarda', 6)];
    devorar(p, 'jogador', a.id);
    expect(devorar(p, 'jogador', b.id)).toBe('descansando');
    passos(p, CONFIG.partida.segundosEntreDevorados * 30 + 1);
    expect(devorar(p, 'jogador', b.id)).toBeNull();
  });
});

describe('barra', () => {
  it('enche sozinha com o tempo e zera ao usar', () => {
    const p = nova('mike', 0);
    const inteira = CONFIG.croc.segundosPorCarga * CONFIG.croc.cargasDaSkill * 30;
    passos(p, inteira - 5);
    expect(usarSkill(p, 'jogador')).toBe('sem carga');
    passos(p, 10);
    expect(usarSkill(p, 'jogador')).toBeNull();
    expect(p.jogadores.jogador.cargas).toBe(0);
  });
});

describe('skills', () => {
  it('Digestão fica bloqueada sem devorar e usa o último devorado', () => {
    const p = nova('croc');
    expect(usarSkill(p, 'jogador')).toBe('sem devorado');
    p.jogadores.jogador.devorados = ['caranguarda', 'tatu'];
    expect(usarSkill(p, 'jogador')).toBeNull();
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - 150);
  });

  it('Digestão do Caranguarda dá escudo, e a da Lontrombadinha rouba 2 crocmas', () => {
    const p = nova('croc');
    p.jogadores.jogador.devorados = ['caranguarda'];
    usarSkill(p, 'jogador');
    expect(crocDe(p.briga, 'jogador')!.escudo).toBe(300);
    const q = nova('croc');
    q.jogadores.jogador.devorados = ['lontrombadinha'];
    usarSkill(q, 'jogador');
    expect([q.jogadores.jogador.crocmas, q.jogadores.rival.crocmas]).toEqual([6, 2]);
  });

  const digerir = (carta: CartaId, antes: (p: Partida) => void = () => {}) => {
    const p = nova('croc');
    p.jogadores.jogador.devorados = [carta];
    antes(p);
    return { p, recusa: usarSkill(p, 'jogador') };
  };

  it('Digestão da Dra. Sanguessuga passa vida do Croc rival para o seu', () => {
    const { p } = digerir('sanguessuga', (q) => (crocDe(q.briga, 'jogador')!.vida = 600));
    expect([crocDe(p.briga, 'jogador')!.vida, crocDe(p.briga, 'rival')!.vida]).toEqual([750, VIDA - 150]);
  });

  it('Digestão do Peligancho traz o inimigo mais forte para perto', () => {
    expect(digerir('peligancho').recusa).toBe('sem alvo');
    const { p } = digerir('peligancho', (q) => { dele(q, 'caranguarda'); dele(q, 'lontrombadinha'); });
    const [guarda, lontra] = aliadosDe(p.briga, 'rival');
    const croc = crocDe(p.briga, 'jogador')!;
    expect(distancia(lontra, croc)).toBeLessThan(2);
    expect(distancia(guarda, croc)).toBeGreaterThan(5);
  });

  it('Digestão da Famiranha e do Coachmingo dão dano por um tempo', () => {
    for (const [carta, quem, normal, forte, segundos] of [
      ['famiranha', 'croc', 50, 70, CONFIG.skills.digestao.famiranhaSegundos],
      ['coachmingo', 'caranguarda', 20, 30, CONFIG.skills.digestao.coachmingoSegundos],
    ] as const) {
      const { p } = digerir(carta, (q) => meu(q, 'caranguarda'));
      const l = p.briga.lutadores.find((x) => x.lado === 'jogador' && x.tipo === quem)!;
      expect(danoDe(p.briga, l)).toBe(forte);
      passos(p, segundos * 30 + 1);
      expect(danoDe(p.briga, l)).toBe(normal);
    }
  });

  it('Digestão da Patrulha chama 3 patinhos', () => {
    const { p } = digerir('patrulha');
    expect(aliadosDe(p.briga, 'jogador').map((l) => l.tipo)).toEqual(['patinho', 'patinho', 'patinho']);
  });

  it('Bocarra não alcança quem está escondido', () => {
    const p = nova('harry');
    const fami = dele(p, 'famiranha');
    expect(usarSkill(p, 'jogador', fami.id)).toBe('sem alvo');
    fami.salto = { fase: 'encalhado', tempo: 0, agua: { x: 0, z: 0 }, daqui: { x: 0, z: 0 }, alvo: null };
    expect(usarSkill(p, 'jogador', fami.id)).toBeNull();
  });

  it('Bocarra engole o aliado escolhido, sem bônus de crocma', () => {
    const p = nova('harry');
    expect(usarSkill(p, 'jogador')).toBe('sem alvo');
    const alvo = dele(p, 'tatu', 0);
    const outro = dele(p, 'caranguarda', 2);
    expect(usarSkill(p, 'jogador')).toBe('sem alvo');
    expect(usarSkill(p, 'jogador', alvo.id)).toBeNull();
    expect(aliadosDe(p.briga, 'rival').map((l) => l.id)).toEqual([outro.id]);
    expect(p.eventos.some((e) => e.tipo === 'crocmas')).toBe(false);
  });

  it('Grave para todos os rivais por 3,5 segundos, até o Croc', () => {
    const p = nova('mike');
    const lontra = dele(p, 'lontrombadinha');
    usarSkill(p, 'jogador');
    expect(crocDe(p.briga, 'rival')!.atordoado).toBe(3.5);
    const antes = { x: lontra.x, z: lontra.z };
    passos(p, 104);
    expect(distancia(antes, lontra)).toBeLessThan(0.01);
    passos(p, 10);
    expect(distancia(antes, lontra)).toBeGreaterThan(0.1);
  });

  it('Manobra desvia de tudo por 5 segundos e dobra a velocidade do golpe', () => {
    const p = nova('tony');
    usarSkill(p, 'jogador');
    const tony = crocDe(p.briga, 'jogador')!;
    // Sem as guaritas, o rival bate direto nele.
    p.briga.lutadores = p.briga.lutadores.filter((l) => l.tipo !== 'guarita');
    const alvo = dele(p, 'caranguarda');
    alvo.vida = 99999;
    Object.assign(alvo, { x: tony.x, z: tony.z - 1.1 });
    const golpes: number[] = [];
    for (let i = 0; i < 145; i++) {
      if (avancarPartida(p).some((e) => e.tipo === 'golpe' && e.de === tony.id)) golpes.push(i);
    }
    expect(tony.vida).toBe(VIDA);
    expect(golpes[1] - golpes[0]).toBe((CONFIG.croc.golpeACada * 30) / 2);
    passos(p, 60);
    expect(tony.vida).toBeLessThan(VIDA);
  });

  it('Manobra apressa também os aliados do Tony, só enquanto dura, e nunca os do rival', () => {
    const intervalo = (ligar: boolean, lado: 'jogador' | 'rival') => {
      const p = nova('tony');
      const a = colocarAliado(p.briga, 'jogador', 'caranguarda', { x: 0, z: 0.3 })!;
      const b = colocarAliado(p.briga, 'rival', 'caranguarda', { x: 0, z: -0.3 })!;
      a.vida = b.vida = 99999;
      if (ligar) usarSkill(p, 'jogador');
      const de = lado === 'jogador' ? a : b;
      const golpes: number[] = [];
      for (let i = 0; i < 140; i++) if (avancarPartida(p).some((e) => e.tipo === 'golpe' && e.de === de.id)) golpes.push(i);
      return golpes[1] - golpes[0];
    };
    expect(intervalo(false, 'jogador')).toBe(42);
    expect(intervalo(true, 'jogador')).toBe(24);
    expect(intervalo(true, 'rival')).toBe(42);
  });

  it('Bote dá 3 mordidas, ninguém mira nela e ela volta para o lugar', () => {
    const p = nova('nina');
    usarSkill(p, 'jogador');
    const nina = crocDe(p.briga, 'jogador')!;
    const tatu = dele(p, 'tatu');
    tatu.vida = 99999;
    avancarPartida(p);
    expect(tatu.alvo).not.toBe(nina.id);
    passos(p, 120);
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - 3 * 65);
    expect(nina.bote).toBeNull();
    expect(distancia(nina, CONFIG.arena.posicaoCroc.jogador)).toBe(0);
  });

  it('a skill pode derrubar o Croc rival e acabar a partida', () => {
    const p = nova('croc');
    p.jogadores.jogador.devorados = ['tatu'];
    crocDe(p.briga, 'rival')!.vida = 100;
    usarSkill(p, 'jogador');
    expect([p.acabou, p.resultado]).toEqual([true, 'jogador']);
  });

  it('na Fúria, os poderes crescem', () => {
    const p = nova('croc');
    p.briga.forca = 2;
    p.jogadores.jogador.devorados = ['tatu'];
    usarSkill(p, 'jogador');
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - 300);
  });
});
