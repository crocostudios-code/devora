import { CONFIG } from '../config';

export type Mare = 'baixa' | 'alta';

export function mareDaRodada(rodada: number): Mare {
  return Math.floor((rodada - 1) / CONFIG.mare.rodadasPorMare) % 2 ? 'alta' : 'baixa';
}

/** O que muda na próxima rodada, para a tela avisar uma rodada antes. */
export function avisoDeMare(rodada: number): 'vai subir' | 'vai baixar' | null {
  if (rodada >= CONFIG.partida.rodadaLimite) return null;
  const proxima = mareDaRodada(rodada + 1);
  if (proxima === mareDaRodada(rodada)) return null;
  return proxima === 'alta' ? 'vai subir' : 'vai baixar';
}
