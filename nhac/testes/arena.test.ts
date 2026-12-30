import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { adiantarMare, alturaDaAgua, avisoDeMare, mareAos, type Mare } from '../src/logica/mare';
import { emTerra, levarParaTerra } from '../src/logica/terreno';

const { arena } = CONFIG;
const PASSO = 0.1;

/** Anda pela arena em quadradinhos e diz se dá para ir de um Croc ao outro. */
function daParaAtravessar(mare: Mare, semMeio = false): boolean {
  const { jogador, rival } = arena.posicaoCroc;
  const livre = (x: number, z: number) =>
    Math.abs(x) <= arena.largura / 2 &&
    Math.abs(z) <= arena.comprimento / 2 &&
    emTerra({ x, z }, mare) &&
    !(semMeio && Math.abs(z) < 0.2 && Math.abs(x) < 2);
  const inicio = [Math.round(jogador.x / PASSO), Math.round(jogador.z / PASSO)];
  const vistos = new Set([inicio.join()]);
  const fila = [inicio];
  while (fila.length) {
    const [i, j] = fila.pop()!;
    if (Math.hypot(i * PASSO - rival.x, j * PASSO - rival.z) < 0.2) return true;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const chave = `${a},${b}`;
      if (vistos.has(chave) || !livre(a * PASSO, b * PASSO)) continue;
      vistos.add(chave);
      fila.push([a, b]);
    }
  }
  return false;
}

describe('maré', () => {
  const { segundosPorMare: m, avisoAntes } = CONFIG.mare;

  it('sobe e desce sozinha com o tempo', () => {
    expect([0, m - 0.1, m, 2 * m - 0.1, 2 * m + 0.1].map(mareAos)).toEqual(['baixa', 'baixa', 'alta', 'alta', 'baixa']);
  });

  it('faz 3 ciclos completos, e a mesma altura da água abre e fecha a passagem', () => {
    const { altura } = CONFIG.mare;
    const naAreia = { x: 3.15, z: 3.5 };
    const trocas: string[] = [];
    let antes = mareAos(0);
    let anterior = alturaDaAgua(0);
    const extremos = new Set<number>();
    for (let i = 1; i <= 6 * m * 30 + 90; i++) {
      const agora = alturaDaAgua(i / 30);
      // A água nunca dá pulo.
      expect(Math.abs(agora - anterior)).toBeLessThan(0.02);
      const mare = mareAos(i / 30);
      expect(emTerra(naAreia, mare)).toBe(agora < altura.areia - 1e-9);
      if (mare !== antes) trocas.push(mare);
      if (agora === altura.baixa || agora === altura.alta) extremos.add(agora);
      antes = mare;
      anterior = agora;
    }
    expect(trocas).toEqual(['alta', 'baixa', 'alta', 'baixa', 'alta', 'baixa']);
    expect([...extremos].sort()).toEqual([altura.alta, altura.baixa].sort());
  });

  it('o botão de teste adianta a próxima troca, sem pular a água', () => {
    for (const s of [5, m + 11, 2 * m + 11]) {
      const depois = adiantarMare(s);
      expect(depois).toBeGreaterThan(s);
      expect(alturaDaAgua(depois)).toBeCloseTo(alturaDaAgua(s), 9);
      expect(mareAos(depois + CONFIG.mare.segundosDeSubida + 0.1)).not.toBe(mareAos(s));
    }
    expect(adiantarMare(m - 0.5)).toBe(m - 0.5);
    expect(adiantarMare(m + 0.5)).toBe(m + 0.5);
  });

  it('avisa um pouco antes de mudar', () => {
    expect([0, m - avisoAntes - 0.1, m - 1, m, 2 * m - 1].map(avisoDeMare)).toEqual([
      null, null, 'vai subir', null, 'vai baixar',
    ]);
  });
});

describe('Pântano', () => {
  it('é igual para os dois lados', () => {
    for (const mare of ['baixa', 'alta'] as const) {
      for (let x = -4.95; x < 5; x += 0.3) {
        for (let z = -8.95; z < 9; z += 0.3) {
          expect(emTerra({ x, z }, mare)).toBe(emTerra({ x: -x, z: -z }, mare));
        }
      }
    }
  });

  it('cabe em 10 por 18', () => {
    for (let x = -7; x <= 7; x += 0.1) {
      for (let z = -11; z <= 11; z += 0.1) {
        if (Math.abs(x) > 5 || Math.abs(z) > 9) expect(emTerra({ x, z }, 'baixa')).toBe(false);
      }
    }
  });

  it('dá para atravessar pelo meio nas duas marés', () => {
    expect(daParaAtravessar('baixa')).toBe(true);
    expect(daParaAtravessar('alta')).toBe(true);
  });

  it('pelos lados, só dá para atravessar na maré baixa', () => {
    expect(daParaAtravessar('baixa', true)).toBe(true);
    expect(daParaAtravessar('alta', true)).toBe(false);
  });
});

describe('levar para terra', () => {
  it('leva quem está no caminho lateral para a ilhota mais próxima', () => {
    const antes = { x: 3.15, z: 3.5 };
    expect(emTerra(antes, 'baixa')).toBe(true);
    expect(emTerra(antes, 'alta')).toBe(false);
    const depois = levarParaTerra(antes, 'alta');
    const sul = arena.ilhotas.find((i) => i.id === 'sul')!;
    expect(emTerra(depois, 'alta')).toBe(true);
    expect(Math.hypot(depois.x - sul.x, depois.z - sul.z)).toBeLessThan(sul.raioX);
  });

  it('não mexe em quem já está em chão firme', () => {
    expect(levarParaTerra({ x: 0, z: 0 }, 'alta')).toEqual({ x: 0, z: 0 });
  });

  it('todo ponto dos caminhos laterais termina em chão firme', () => {
    for (let x = -5; x <= 5; x += 0.2) {
      for (let z = -9; z <= 9; z += 0.2) {
        if (emTerra({ x, z }, 'baixa')) {
          expect(emTerra(levarParaTerra({ x, z }, 'alta'), 'alta')).toBe(true);
        }
      }
    }
  });
});
