import { CONFIG } from '../config';

const casa = CONFIG.arena.posicaoCroc.jogador;

/** Forma da ilha do jogador vista de cima: larga, com pontas dos lados. A borda de pedra fica dentro dela. */
const FORMA = { x: casa.x, z: casa.z + 0.1, raioX: 3.42, raioZ: 1.93, bojo: 1.62 };

const PONTOS = Array.from({ length: 480 }, (_, n) => {
  const a = (n / 480) * Math.PI * 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const torto = 1 + 0.012 * Math.sin(a * 5 + 1) + 0.008 * Math.sin(a * 9 + 2);
  return [
    FORMA.x + Math.sign(c) * Math.abs(c) ** (2 / FORMA.bojo) * FORMA.raioX * torto,
    FORMA.z + Math.sign(s) * Math.abs(s) ** (2 / FORMA.bojo) * FORMA.raioZ * torto,
  ];
});

const SOMAS = [0];
for (let n = 1; n <= PONTOS.length; n++) {
  const [a, b] = [PONTOS[n - 1], PONTOS[n % PONTOS.length]];
  SOMAS.push(SOMAS[n - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const VOLTA = SOMAS[PONTOS.length];

/** Ponto da beirada a s unidades do começo, e para onde ela olha. */
export function naBorda(s: number): { x: number; z: number; nx: number; nz: number } {
  const alvo = ((s % VOLTA) + VOLTA) % VOLTA;
  let [de, ate] = [0, PONTOS.length];
  while (ate - de > 1) {
    const meio = (de + ate) >> 1;
    if (SOMAS[meio] <= alvo) de = meio;
    else ate = meio;
  }
  const p = (n: number) => PONTOS[(n + PONTOS.length) % PONTOS.length];
  const t = (alvo - SOMAS[de]) / (SOMAS[de + 1] - SOMAS[de]);
  const [a, b] = [p(de), p(de + 1)];
  // A direção vem de vizinhos mais longe, para a curva sair lisa.
  const [antes, depois] = [p(de - 5), p(de + 6)];
  const [dx, dz] = [depois[0] - antes[0], depois[1] - antes[1]];
  const d = Math.hypot(dx, dz);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: dz / d, nz: -dx / d };
}

/** Lugar da beirada com este x, na frente (perto da câmera) ou atrás. */
export function bordaEm(x: number, frente: boolean): number {
  let melhor = 0;
  let menor = Infinity;
  PONTOS.forEach(([px, pz], n) => {
    if (pz > FORMA.z !== frente) return;
    const d = Math.abs(px - x);
    if (d < menor) [menor, melhor] = [d, SOMAS[n]];
  });
  return melhor;
}

/** Distância até a beirada: positiva fora da ilha e negativa dentro. */
export function distanciaDaIlha(x: number, z: number): number {
  let menor = Infinity;
  let dentro = false;
  for (let n = 0, m = PONTOS.length - 4; n < PONTOS.length; m = n, n += 4) {
    const [ax, az] = PONTOS[m];
    const [bx, bz] = PONTOS[n];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    menor = Math.min(menor, Math.hypot(x - ax - dx * t, z - az - dz * t));
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * dx) dentro = !dentro;
  }
  return dentro ? -menor : menor;
}

/** Altura da areia a uma distância do meio do caminho: plana em cima e caindo dos lados. */
export function perfilDaAreia(d: number): number {
  return CONFIG.mare.altura.areia - Math.max(0, d - 0.42);
}

/** Juncos na água em frente à ilha. */
export const JUNCOS = [[-2.05, 9.2], [1.5, 9.35]];
