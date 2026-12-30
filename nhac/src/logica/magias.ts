import { CONFIG, type CartaId } from '../config';
import { atingidosPor, distancia, guaritasDe, miraveisDe, outroLado, type Briga, type Lado, type Lutador } from './briga';
import type { Ponto } from './terreno';

/** Onde a magia pega melhor: em cima ou entre os rivais à vista. valor é o dano que ela aproveita. */
export function melhorPonto(briga: Briga, lado: Lado, tipo: CartaId, alvos: Lutador[] = miraveisDe(briga, outroLado(lado))): { onde: Ponto; valor: number } {
  const m = CONFIG.cartas[tipo].magia!;
  const visiveis = new Set(alvos);
  const meios = alvos.flatMap((a) => alvos.filter((b) => b.id > a.id && distancia(a, b) < m.raio * 2).map((b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })));
  const torre = guaritasDe(briga, outroLado(lado))[0] ?? CONFIG.arena.posicaoCroc[outroLado(lado)];
  let melhor = { onde: { x: torre.x, z: torre.z }, valor: 0 };
  for (const p of [...alvos, ...meios]) {
    const valor = atingidosPor(briga, lado, tipo, p).reduce((soma, l) => soma + (visiveis.has(l) ? Math.min(l.vida, m.dano) : l.fixo ? m.dano * m.naConstrucao * 0.5 : 0), 0);
    if (valor > melhor.valor) melhor = { onde: { x: p.x, z: p.z }, valor };
  }
  return melhor;
}
