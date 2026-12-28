import { CONFIG } from '../config';
import { aliadosDe, outroLado, type Lado } from './briga';
import { armarSkill, crocmasLivres, escolherDevorado, ficarPronto, planejarAliado, type Partida } from './partida';
import { embaralhar } from './sorteio';

/** Joga no sorteio, só para haver um rival. O bot de verdade entra na etapa 6. */
export function jogarNoSorteio(p: Partida, lado: Lado) {
  const j = p.jogadores[lado];
  const s = lado === 'jogador' ? 1 : -1;
  const meus = [...aliadosDe(p.briga, lado)].sort((a, b) => a.vida / a.vidaMaxima - b.vida / b.vidaMaxima);
  if (meus.length && p.sorteio() < 0.4) escolherDevorado(p, lado, meus[0].id);
  const deles = aliadosDe(p.briga, outroLado(lado));
  armarSkill(p, lado, deles.length ? deles[Math.floor(p.sorteio() * deles.length)].id : null);
  for (const carta of embaralhar(j.mao, p.sorteio)) {
    if (CONFIG.cartas[carta.tipo].custo > crocmasLivres(j)) continue;
    if (p.sorteio() < 0.15) break;
    const x = (p.sorteio() - 0.5) * (CONFIG.arena.largura - 2);
    const z = s * (0.5 + p.sorteio() * 5.5);
    planejarAliado(p, lado, carta.id, { x, z });
  }
  ficarPronto(p, lado);
}
