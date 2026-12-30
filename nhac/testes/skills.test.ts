import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId, type CrocId } from '../src/config';
import { aliadosDe, colocarAliado, crocDe, danoDe, distancia } from '../src/logica/briga';
import { avancarPartida, criarPartida, usarSkill, type EventoDePartida, type Partida } from '../src/logica/partida';

const VIDA = CONFIG.croc.vida;
const R = CONFIG.skills.repeteco;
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

describe('trombada', () => {
  it('o Tatu tromba uma vez em cada construção', () => {
    const p = nova('mike');
    const croc = crocDe(p.briga, 'rival')!;
    croc.vida = croc.vidaMaxima = 99999;
    for (const g of p.briga.lutadores) if (g.tipo === 'guarita') g.vida = 400;
    const tatu = meu(p, 'tatu');
    tatu.vida = 99999;
    const golpes = passos(p, 400).flatMap((e) => (e.tipo === 'golpe' && e.de === tatu.id ? [e] : []));
    const noCroc = golpes.filter((g) => g.em === croc.id);
    expect(golpes[0]).toMatchObject({ dano: 415, trombada: true });
    expect(golpes[0].em).not.toBe(croc.id);
    expect(noCroc[0]).toMatchObject({ dano: 415, trombada: true });
    expect(noCroc[1].dano).toBe(CONFIG.cartas.tatu.dano);
    expect(noCroc[1].trombada).toBeUndefined();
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
  it('Repeteco espera a primeira carta e usa o poder da última que você jogou', () => {
    const p = nova('croc');
    expect(usarSkill(p, 'jogador')).toBe('sem jogada');
    p.jogadores.jogador.ultima = 'tatu';
    expect(usarSkill(p, 'jogador')).toBeNull();
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - R.tatuDano);
  });

  it('Repeteco do Caranguarda dá escudo, e o da Lontrombadinha rouba 2 crocmas', () => {
    const p = nova('croc');
    p.jogadores.jogador.ultima = 'caranguarda';
    usarSkill(p, 'jogador');
    expect(crocDe(p.briga, 'jogador')!.escudo).toBe(R.caranguardaEscudo);
    const q = nova('croc');
    q.jogadores.jogador.ultima = 'lontrombadinha';
    usarSkill(q, 'jogador');
    expect([q.jogadores.jogador.crocmas, q.jogadores.rival.crocmas]).toEqual([6, 2]);
  });

  const digerir = (carta: CartaId, antes: (p: Partida) => void = () => {}) => {
    const p = nova('croc');
    p.jogadores.jogador.ultima = carta;
    antes(p);
    return { p, recusa: usarSkill(p, 'jogador') };
  };

  it('Repeteco da Dra. Sanguessuga passa vida do Croc rival para o seu', () => {
    const { p } = digerir('sanguessuga', (q) => (crocDe(q.briga, 'jogador')!.vida = 600));
    expect([crocDe(p.briga, 'jogador')!.vida, crocDe(p.briga, 'rival')!.vida]).toEqual([600 + R.sanguessugaVida, VIDA - R.sanguessugaVida]);
  });

  it('Repeteco do Peligancho traz o inimigo mais forte para perto', () => {
    expect(digerir('peligancho').recusa).toBe('sem alvo');
    const { p } = digerir('peligancho', (q) => { dele(q, 'caranguarda'); dele(q, 'lontrombadinha'); });
    passos(p, 30);
    const [guarda, lontra] = aliadosDe(p.briga, 'rival');
    const croc = crocDe(p.briga, 'jogador')!;
    expect(distancia(lontra, croc)).toBeLessThan(2);
    expect(distancia(guarda, croc)).toBeGreaterThan(5);
  });

  it('Repeteco da Famiranha e do Coachmingo dão dano por um tempo', () => {
    for (const [carta, quem, normal, forte, segundos] of [
      ['famiranha', 'croc', CONFIG.croc.dano, CONFIG.croc.dano + CONFIG.skills.repeteco.famiranhaDano, CONFIG.skills.repeteco.famiranhaSegundos],
      ['coachmingo', 'caranguarda', 20, 25, CONFIG.skills.repeteco.coachmingoSegundos],
    ] as const) {
      const { p } = digerir(carta, (q) => meu(q, 'caranguarda'));
      const l = p.briga.lutadores.find((x) => x.lado === 'jogador' && x.tipo === quem)!;
      expect(danoDe(p.briga, l)).toBe(forte);
      passos(p, segundos * 30 + 1);
      expect(danoDe(p.briga, l)).toBe(normal);
    }
  });

  it('Repeteco do Cigarrock fere todos os rivais à vista', () => {
    const { p } = digerir('cigarrock', (q) => { dele(q, 'caranguarda'); dele(q, 'tatu', 1); });
    expect(aliadosDe(p.briga, 'rival').map((l) => l.vidaMaxima - l.vida)).toEqual([R.cigarrockDano, R.cigarrockDano]);
  });

  it('Repeteco da Patrulha chama 5 patinhos', () => {
    const { p } = digerir('patrulha');
    expect(aliadosDe(p.briga, 'jogador').map((l) => l.tipo)).toEqual(Array(5).fill('patinho'));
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
    expect(intervalo(true, 'jogador')).toBe(42 / CONFIG.skills.manobra.velocidadeDosAliados);
    expect(intervalo(true, 'rival')).toBe(42);
  });

  it('no Bote, quem a atacava anda perdido e não bate em ninguém', () => {
    const p = nova('nina');
    p.briga.lutadores = p.briga.lutadores.filter((l) => l.tipo !== 'guarita');
    const nina = crocDe(p.briga, 'jogador')!;
    const guarda = dele(p, 'caranguarda');
    Object.assign(guarda, { x: nina.x, z: nina.z - 1.2 });
    passos(p, 3);
    expect(guarda.alvo).toBe(nina.id);
    usarSkill(p, 'jogador');
    const golpes = passos(p, Math.floor(CONFIG.skills.bote.desnorteia * 30) - 2).filter((e) => e.tipo === 'golpe' && e.de === guarda.id);
    expect(golpes).toEqual([]);
    expect(nina.vida).toBe(VIDA);
    expect(nina.bote).toBeNull();
    // Passou: ele enxerga de novo.
    expect(passos(p, 60).some((e) => e.tipo === 'golpe' && e.de === guarda.id && e.em === nina.id)).toBe(true);
  });

  it('no Bote, ela aparece atrás do Croc rival sem passar pelo meio', () => {
    const p = nova('nina');
    usarSkill(p, 'jogador');
    const [nina, rival] = [crocDe(p.briga, 'jogador')!, crocDe(p.briga, 'rival')!];
    const lugares = new Set<number>();
    for (let i = 0; i < 90; i++) {
      avancarPartida(p);
      lugares.add(Math.round(nina.z * 10));
      if (nina.bote?.fase === 'mordendo') expect(nina.z).toBeLessThan(rival.z);
    }
    expect(lugares.size).toBe(2);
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
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - 3 * Math.round(CONFIG.croc.dano * CONFIG.skills.bote.vezesODano));
    expect(nina.bote).toBeNull();
    expect(distancia(nina, CONFIG.arena.posicaoCroc.jogador)).toBe(0);
  });

  it('a skill pode derrubar o Croc rival e acabar a partida', () => {
    const p = nova('croc');
    p.jogadores.jogador.ultima = 'tatu';
    crocDe(p.briga, 'rival')!.vida = 100;
    usarSkill(p, 'jogador');
    expect([p.acabou, p.resultado]).toEqual([true, 'jogador']);
  });

  it('na Fúria, os poderes crescem', () => {
    const p = nova('croc');
    p.briga.forca = 2;
    p.jogadores.jogador.ultima = 'tatu';
    usarSkill(p, 'jogador');
    expect(crocDe(p.briga, 'rival')!.vida).toBe(VIDA - R.tatuDano * 2);
  });
});
