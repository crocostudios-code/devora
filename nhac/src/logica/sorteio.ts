/** Sorteio com semente: a mesma semente repete a mesma partida. */
export type Sorteio = () => number;

export function criarSorteio(semente: number): Sorteio {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar<T>(lista: readonly T[], sorteio: Sorteio): T[] {
  const nova = [...lista];
  for (let i = nova.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [nova[i], nova[j]] = [nova[j], nova[i]];
  }
  return nova;
}
