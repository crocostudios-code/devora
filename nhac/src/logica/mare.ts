import { CONFIG } from '../config';

export type Mare = 'baixa' | 'alta';

const { segundosPorMare: M, avisoAntes, segundosDeSubida: S, altura: H } = CONFIG.mare;

/**
 * Altura da água neste momento do relógio da maré. É ela que manda em tudo:
 * a tela desenha a água nesta altura, e a areia só dá passagem quando está acima dela.
 * A água cruza a areia bem no meio da subida (e da descida), a cada segundosPorMare.
 */
export function alturaDaAgua(relogio: number): number {
  const noCiclo = relogio % (2 * M);
  // Segundos desde a troca mais perto: a subida fica em M, e a descida em 2M (ou 0).
  const daSubida = noCiclo - M;
  const daDescida = noCiclo < M ? noCiclo : noCiclo - 2 * M;
  let cheia: number;
  if (relogio < S / 2) cheia = 0;
  else if (Math.abs(daSubida) < S / 2) cheia = daSubida / S + 0.5;
  else if (Math.abs(daDescida) < S / 2) cheia = 0.5 - daDescida / S;
  else cheia = noCiclo > M ? 1 : 0;
  const entre = (a: number, b: number, t: number) => a * (1 - t) + b * t;
  // Ritmo igual do começo ao fim, para dar para ver a areia estreitando.
  return cheia < 0.5 ? entre(H.baixa, H.areia, cheia * 2) : entre(H.areia, H.alta, cheia * 2 - 1);
}

/** Maré alta é a água acima da areia. */
export const mareAos = (relogio: number): Mare => (alturaDaAgua(relogio) > H.areia - 1e-9 ? 'alta' : 'baixa');

export const segundosAteMudar = (relogio: number) => M - (relogio % M);

/** O que a maré vai fazer, só quando está perto de mudar. */
export function avisoDeMare(relogio: number): 'vai subir' | 'vai baixar' | null {
  if (segundosAteMudar(relogio) > avisoAntes) return null;
  return mareAos(relogio) === 'baixa' ? 'vai subir' : 'vai baixar';
}

/** Botão de teste: pula para pouco antes da próxima troca. Não faz nada se ela já está perto. */
export function adiantarMare(relogio: number): number {
  const falta = segundosAteMudar(relogio);
  const acabouDeMudar = M - falta < S / 2 && relogio >= M;
  return acabouDeMudar || falta <= S / 2 ? relogio : relogio + falta - S / 2;
}
