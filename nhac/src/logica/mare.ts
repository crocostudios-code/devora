import { CONFIG } from '../config';

export type Mare = 'baixa' | 'alta';

export function mareDaRodada(rodada: number): Mare {
  return CONFIG.mare.rodadasAltas.includes(rodada) ? 'alta' : 'baixa';
}

/** O que muda na próxima rodada, para a tela avisar uma rodada antes. */
export function avisoDeMare(rodada: number): 'vai subir' | 'vai baixar' | null {
  if (rodada >= CONFIG.partida.rodadas) return null;
  const proxima = mareDaRodada(rodada + 1);
  if (proxima === mareDaRodada(rodada)) return null;
  return proxima === 'alta' ? 'vai subir' : 'vai baixar';
}
