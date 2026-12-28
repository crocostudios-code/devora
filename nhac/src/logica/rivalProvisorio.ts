import { CONFIG } from '../config';
import type { Lado } from './briga';
import { crocmasLivres, ficarPronto, planejarAliado, type Partida } from './partida';
import { embaralhar } from './sorteio';

/** Joga no sorteio, só para haver um rival. O bot de verdade entra na etapa 6. */
export function jogarNoSorteio(p: Partida, lado: Lado) {
  const j = p.jogadores[lado];
  const s = lado === 'jogador' ? 1 : -1;
  for (const carta of embaralhar(j.mao, p.sorteio)) {
    if (CONFIG.cartas[carta.tipo].custo > crocmasLivres(j)) continue;
    if (p.sorteio() < 0.15) break;
    const x = (p.sorteio() - 0.5) * (CONFIG.arena.largura - 2);
    const z = s * (0.5 + p.sorteio() * 5.5);
    planejarAliado(p, lado, carta.id, { x, z });
  }
  ficarPronto(p, lado);
}
