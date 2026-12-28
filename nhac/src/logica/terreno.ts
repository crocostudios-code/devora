import { CONFIG } from '../config';
import type { Mare } from './mare';

export interface Ponto {
  x: number;
  z: number;
}

type Ilhota = (typeof CONFIG.arena.ilhotas)[number];
type Caminho = (typeof CONFIG.arena.caminhos)[number];

function dentroDaIlhota(p: Ponto, i: Ilhota): boolean {
  return ((p.x - i.x) / i.raioX) ** 2 + ((p.z - i.z) / i.raioZ) ** 2 <= 1;
}

function distanciaAoTrecho(p: Ponto, a: number[], b: number[]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz);
  const preso = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - a[0] - preso * dx, p.z - a[1] - preso * dz);
}

function dentroDoCaminho(p: Ponto, c: Caminho): boolean {
  for (let i = 1; i < c.pontos.length; i++) {
    if (distanciaAoTrecho(p, c.pontos[i - 1], c.pontos[i]) <= c.largura / 2) return true;
  }
  return false;
}

/** Diz se quem é de terra pode pisar neste ponto com esta maré. */
export function emTerra(p: Ponto, mare: Mare): boolean {
  return (
    CONFIG.arena.ilhotas.some((i) => dentroDaIlhota(p, i)) ||
    CONFIG.arena.caminhos.some((c) => (mare === 'baixa' || !c.lateral) && dentroDoCaminho(p, c))
  );
}

/** Altura do chão em que se pisa: as ilhas e pontes ficam em 0, e a areia, mais baixa. */
export const alturaDoChao = (p: Ponto) => (emTerra(p, 'alta') ? 0 : CONFIG.mare.altura.areia);

/** Diz se quem é de água pode nadar aqui. Passa por baixo das pontes, mas não das ilhotas nem da areia seca. */
export function emAgua(p: Ponto, mare: Mare): boolean {
  const f = CONFIG.salto.folgaDaBeira;
  return (
    Math.abs(p.x) <= CONFIG.arena.larguraDaAgua / 2 &&
    !CONFIG.arena.ilhotas.some((i) => dentroDaIlhota(p, { ...i, raioX: i.raioX + f, raioZ: i.raioZ + f })) &&
    !(mare === 'baixa' && CONFIG.arena.caminhos.some((c) => c.lateral && dentroDoCaminho(p, c)))
  );
}

/** Ponto da borda da elipse mais perto de p, contando do centro da ilhota. */
function bordaMaisProxima(p: Ponto, i: Ilhota, folga: number): Ponto {
  const a = i.raioX - folga;
  const b = i.raioZ - folga;
  const distancia = (t: number) =>
    Math.hypot(i.x + a * Math.cos(t) - p.x, i.z + b * Math.sin(t) - p.z);
  const passos = 32;
  let melhor = 0;
  for (let n = 1; n < passos; n++) {
    const t = (n / passos) * Math.PI * 2;
    if (distancia(t) < distancia(melhor)) melhor = t;
  }
  for (let passo = Math.PI / passos; passo > 1e-4; passo /= 2) {
    if (distancia(melhor + passo) < distancia(melhor)) melhor += passo;
    else if (distancia(melhor - passo) < distancia(melhor)) melhor -= passo;
  }
  return { x: i.x + a * Math.cos(melhor), z: i.z + b * Math.sin(melhor) };
}

/**
 * Para onde vai um aliado de terra quando a maré muda.
 * Quem já está em chão firme não sai do lugar; os outros vão para a ilhota mais próxima.
 */
export function levarParaTerra(p: Ponto, mare: Mare): Ponto {
  if (emTerra(p, mare)) return { ...p };
  let melhor = { ...p };
  let menor = Infinity;
  for (const ilhota of CONFIG.arena.ilhotas) {
    const borda = bordaMaisProxima(p, ilhota, CONFIG.arena.folgaResgate);
    const d = Math.hypot(borda.x - p.x, borda.z - p.z);
    if (d < menor) {
      menor = d;
      melhor = borda;
    }
  }
  return melhor;
}
