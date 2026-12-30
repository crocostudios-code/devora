import { CONFIG } from '../config';

interface Forma {
  x: number;
  z: number;
  raioX: number;
  raioZ: number;
  /** 2 é uma elipse. Menos que isso, puxa para um losango. */
  bojo: number;
  torto: number;
}

/** A beirada de uma ilha vista de cima. */
export function criarContorno(forma: Forma) {
  const pontos = Array.from({ length: 480 }, (_, n) => {
    const a = (n / 480) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const torto = 1 + 0.012 * Math.sin(a * 5 + 1 + forma.torto) + 0.008 * Math.sin(a * 9 + 2 + forma.torto);
    return [
      forma.x + Math.sign(c) * Math.abs(c) ** (2 / forma.bojo) * forma.raioX * torto,
      forma.z + Math.sign(s) * Math.abs(s) ** (2 / forma.bojo) * forma.raioZ * torto,
    ];
  });
  const somas = [0];
  for (let n = 1; n <= pontos.length; n++) {
    const [a, b] = [pontos[n - 1], pontos[n % pontos.length]];
    somas.push(somas[n - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const volta = somas[pontos.length];

  return {
    forma,
    volta,

    /** Ponto da beirada a s unidades do começo, e para onde ela olha. */
    naBorda(s: number): { x: number; z: number; nx: number; nz: number } {
      const alvo = ((s % volta) + volta) % volta;
      let [de, ate] = [0, pontos.length];
      while (ate - de > 1) {
        const meio = (de + ate) >> 1;
        if (somas[meio] <= alvo) de = meio;
        else ate = meio;
      }
      const p = (n: number) => pontos[(n + pontos.length) % pontos.length];
      const t = (alvo - somas[de]) / (somas[de + 1] - somas[de]);
      const [a, b] = [p(de), p(de + 1)];
      // A direção vem de vizinhos mais longe, para a curva sair lisa.
      const [antes, depois] = [p(de - 5), p(de + 6)];
      const [dx, dz] = [depois[0] - antes[0], depois[1] - antes[1]];
      const d = Math.hypot(dx, dz);
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: dz / d, nz: -dx / d };
    },

    /** Lugar da beirada com este x, na frente (perto da câmera) ou atrás. */
    bordaEm(x: number, frente: boolean): number {
      let melhor = 0;
      let menor = Infinity;
      pontos.forEach(([px, pz], n) => {
        if (pz > forma.z !== frente) return;
        const d = Math.abs(px - x);
        if (d < menor) [menor, melhor] = [d, somas[n]];
      });
      return melhor;
    },

    /** Distância até a beirada: positiva fora da ilha e negativa dentro. */
    distancia(x: number, z: number): number {
      let menor = Infinity;
      let dentro = false;
      for (let n = 0, m = pontos.length - 6; n < pontos.length; m = n, n += 6) {
        const [ax, az] = pontos[m];
        const [bx, bz] = pontos[n];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        menor = Math.min(menor, Math.hypot(x - ax - dx * t, z - az - dz * t));
        if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * dx) dentro = !dentro;
      }
      return dentro ? -menor : menor;
    },
  };
}

export type Contorno = ReturnType<typeof criarContorno>;

/** Uma beirada por ilha. A borda de pedra fica dentro dela, e a área de andar também. */
export const CONTORNOS: Record<string, Contorno> = Object.fromEntries(
  CONFIG.arena.ilhotas.map((i, n) => {
    const casa = i.id === 'jogador' || i.id === 'rival';
    return [
      i.id,
      criarContorno(
        casa
          ? { x: i.x, z: i.z + Math.sign(i.z) * 0.1, raioX: 3.42, raioZ: 1.93, bojo: 1.62, torto: i.id === 'rival' ? Math.PI : 0 }
          : { x: i.x, z: i.z, raioX: i.raioX + 0.12, raioZ: i.raioZ + 0.12, bojo: 1.9, torto: n * 1.7 },
      ),
    ];
  }),
);

/** Altura da areia a uma distância do meio do caminho: um lombo baixo, para a água fechar das beiradas até o meio. */
export function perfilDaAreia(d: number): number {
  const { areia, baixa } = CONFIG.mare.altura;
  const beira = 0.57;
  return areia - (areia - baixa) * Math.min(1, d / beira) ** 1.4 - Math.max(0, d - beira);
}

/** Até onde vai a água de cada lado: o mangue acompanha o que a câmera vê e fecha lá no fundo. */
export function margemEm(z: number, lado: number): number {
  const onda = Math.sin(z * 1.3 + lado * 2) * 0.1 + Math.sin(z * 2.9 + lado) * 0.05;
  const perto = 4.62 - z * 0.042;
  return perto + onda - Math.max(0, -10.5 - z) * 0.55 + Math.max(0, z - 9.6) * 0.8;
}

/** Juncos na água em frente à ilha do jogador. */
export const JUNCOS = [[-2.05, 9.2], [1.5, 9.35]];
/** Outros juncos, vitórias-régias, postes e canos. */
export const TABOAS = [[1.85, -0.9], [-2.05, 4.55], [-3.95, -7.7], [3.95, -7.5], [4.15, -2.4], [-4.1, 1.3]];
export const FOLHAS_DAGUA = [
  [1.05, -4.5, 0.2], [1.42, -4.3, 0.27], [-1.95, -1.95, 0.24], [-1.65, -1.75, 0.16], [-1.95, 2.35, 0.2], [-1.62, 2.2, 0.18], [-1.75, 2.6, 0.22],
  [-1.75, 5.05, 0.22], [-1.4, 4.9, 0.17], [4.1, -0.3, 0.2], [-4.05, 5.9, 0.2],
];
export const POSTES = [[-4.05, 5.15], [-3.8, 4.6], [3.98, 3.1]];
/** Canos: x da boca, z, altura e lado. */
export const CANOS = [[-4.0, -2.35, 0.42, -1], [3.75, -8.2, 0.75, 1], [-3.55, -9.6, 0.75, -1]];
