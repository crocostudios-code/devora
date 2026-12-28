import { CONFIG } from '../config';

export type Mare = 'baixa' | 'alta';

const { segundosPorMare, avisoAntes } = CONFIG.mare;

export function mareAos(segundos: number): Mare {
  return Math.floor(segundos / segundosPorMare + 1e-6) % 2 ? 'alta' : 'baixa';
}

export const segundosAteMudar = (segundos: number) => segundosPorMare - (segundos % segundosPorMare);

/** O que a maré vai fazer, só quando está perto de mudar. */
export function avisoDeMare(segundos: number): 'vai subir' | 'vai baixar' | null {
  if (segundosAteMudar(segundos) > avisoAntes) return null;
  return mareAos(segundos) === 'baixa' ? 'vai subir' : 'vai baixar';
}
