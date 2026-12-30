import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG, type CartaId } from '../src/config';
import { CRIAR_ALIADO } from '../src/tela/aliados';
import { Movimento, pisar, type Jeito } from '../src/tela/movimento';

const JEITO: Jeito = { curva: 11, tomba: 1, embalo: 0.7, preparo: 0.3, tranco: 0.2, queda: 0.8 };
const LOGICA = 1 / CONFIG.briga.passosPorSegundo;

/** Roda a tela e a lógica juntas, cada uma no seu ritmo. onde diz o lugar do lutador em cada segundo. */
function rodar(fps: number, segundos: number, onde: (t: number) => [number, number], aCada: (m: Movimento, t: number) => void, olhar = 0) {
  const m = new Movimento(JEITO, ...onde(0), 0, 0.5);
  let [sobra, passos] = [0, 0];
  for (let q = 1; q <= fps * segundos; q++) {
    sobra += 1 / fps;
    while (sobra >= LOGICA - 1e-9) {
      sobra -= LOGICA;
      m.passo(...onde(++passos * LOGICA));
    }
    m.quadro(1 / fps, Math.max(0, sobra / LOGICA), { velocidade: 1.25, olhar });
    aCada(m, q / fps);
  }
  return m;
}

describe('andar', () => {
  it.each([30, 60, 90, 120])('é liso a %i quadros por segundo', (fps) => {
    let antes = 0;
    const v: number[] = [];
    rodar(fps, 3, (t) => [0, -1.25 * t], (m, t) => {
      if (t > 1.5) v.push(Math.abs(m.z - antes) * fps);
      antes = m.z;
    });
    expect(Math.min(...v)).toBeGreaterThan(1.24);
    expect(Math.max(...v)).toBeLessThan(1.26);
  });

  it('fica colado no lugar que a lógica diz', () => {
    let pior = 0;
    rodar(60, 3, (t) => [0, -1.25 * t], (m, t) => (pior = Math.max(pior, Math.abs(m.z + 1.25 * t))));
    expect(pior).toBeLessThan(0.15);
  });

  it('faz a quina sem apontar de uma vez nem passar do ponto', () => {
    let [antes, maior, passou] = [0, 0, 0];
    const m = rodar(60, 4, (t) => (t < 2 ? [0, -1.25 * t] : [-1.25 * (t - 2), -2.5]), (x) => {
      maior = Math.max(maior, Math.abs(x.rumo - antes));
      antes = x.rumo;
      passou = Math.max(passou, x.rumo);
    });
    expect(m.rumo).toBeCloseTo(Math.PI / 2, 1);
    expect(maior).toBeLessThan(0.19);
    expect(passou).toBeLessThan(Math.PI / 2 + 0.05);
  });

  it('o pé que pisa não sai do lugar', () => {
    for (const vez of [0, 0.5] as const) {
      let preso: number | null = null;
      for (let d = 0; d < 5; d += 0.01) {
        const pe = pisar(d, 1.3, 0.42, vez);
        // O corpo anda para -z: no chão, o pé fica em -d + z.
        const noMundo = pe.z - d;
        if (!pe.noChao) preso = null;
        else {
          preso ??= noMundo;
          expect(noMundo).toBeCloseTo(preso, 6);
          expect(pe.y).toBe(0);
        }
      }
    }
  });
});

describe('golpe', () => {
  it('arma antes, bate na hora e volta', () => {
    const m = new Movimento(JEITO, 0, 0, 0, 0.5);
    const golpe: number[] = [];
    for (let t = 0.7; t > 0; t -= 1 / 60) {
      m.quadro(1 / 60, 1, { batidaEm: t });
      golpe.push(m.corpo.golpe);
    }
    expect(golpe[10]).toBeCloseTo(0, 2);
    expect(Math.min(...golpe)).toBeLessThan(-0.85);
    // No último quadro antes da batida já está indo para a frente.
    expect(golpe.at(-1)).toBeGreaterThan(0.1);
    m.bateu();
    for (let i = 0; i < 3; i++) m.quadro(1 / 60, 1, {});
    expect(m.corpo.golpe).toBeGreaterThan(0.9);
    for (let i = 0; i < 40; i++) m.quadro(1 / 60, 1, {});
    expect(Math.abs(m.corpo.golpe)).toBeLessThan(0.1);
  });
});

describe('pancada, entrada e queda', () => {
  it('joga para longe de quem bateu e volta ao lugar, mesmo com muitos batendo', () => {
    const m = new Movimento(JEITO, 0, 0, 0, 0.5);
    let longe = 0;
    for (let i = 0; i < 60; i++) {
      if (i < 20) m.apanhou(1, 0, 1.5);
      m.quadro(1 / 60, 1, {});
      if (i === 3) expect(m.empurrao.x).toBeGreaterThan(0);
      longe = Math.max(longe, m.empurrao.x);
    }
    expect(longe).toBeLessThan(0.3);
    for (let i = 0; i < 60; i++) m.quadro(1 / 60, 1, {});
    expect(Math.abs(m.empurrao.x)).toBeLessThan(0.01);
  });

  it('cai cada vez mais rápido e pousa uma vez só, antes de começar a agir', () => {
    const m = new Movimento(JEITO, 0, 0, 0, 0.5);
    m.entrou();
    const alturas = [m.corpo.caindoDoCeu];
    let pousos = 0;
    for (let t = 0; t < CONFIG.partida.segundosDeEntrada; t += 1 / 60) {
      if (m.quadro(1 / 60, 1, {})) pousos++;
      alturas.push(m.corpo.caindoDoCeu);
    }
    expect(pousos).toBe(1);
    expect(alturas[1] - alturas[2]).toBeLessThan(alturas[15] - alturas[16]);
    expect(alturas.at(-1)).toBe(0);
  });

  it('aguenta o celular engasgar', () => {
    const m = new Movimento(JEITO, 0, 0, 0, 0.5);
    m.entrou();
    for (let i = 0; i < 100; i++) {
      m.apanhou(1, 1);
      m.passo(i * 0.1, 0);
      m.quadro(i % 7 ? 0.1 : 0.9, 1, { batidaEm: 0.1, tonto: i % 2 > 0 });
      for (const v of [m.x, m.z, m.rumo, m.corpo.golpe, m.corpo.tombo, m.corpo.amasso, m.empurrao.x]) expect(Number.isFinite(v) && Math.abs(v) < 20).toBe(true);
    }
  });
});

describe('bonecos com a base nova', () => {
  const vivos = (Object.keys(CONFIG.cartas) as CartaId[]).filter((id) => CRIAR_ALIADO[id]().jeito);

  it('só quem já foi refeito', () => expect(vivos).toEqual(['tatu', 'caranguarda', 'lontrombadinha']));

  it.each(vivos)('%s nunca atravessa o chão nem perde uma parte', (id) => {
    const b = CRIAR_ALIADO[id]();
    const m = new Movimento(b.jeito!, 0, 0, 0, 0.5);
    m.entrou();
    let maisBaixo = 0;
    for (let i = 0; i < 600; i++) {
      const andando = (i > 60 && i < 260) || i > 420;
      if (i === 320) m.bateu();
      if (i === 380) m.apanhou(1, -0.5);
      m.passo(0, andando ? m.z - 0.08 : m.z);
      m.quadro(1 / 60, 1, { velocidade: 1.25, batidaEm: i > 300 && i < 320 ? (320 - i) / 60 : null });
      b.animar(i / 60, 0, { corpo: m.corpo });
      if (i % 4) continue;
      b.grupo.updateMatrixWorld(true);
      b.grupo.traverseVisible((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const caixa = new THREE.Box3().setFromObject(o, true);
        expect(Number.isFinite(caixa.min.y)).toBe(true);
        maisBaixo = Math.min(maisBaixo, caixa.min.y);
      });
    }
    expect(maisBaixo).toBeGreaterThan(-0.12);
  });
});
