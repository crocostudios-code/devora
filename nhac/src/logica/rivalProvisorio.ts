import { CONFIG } from '../config';
import { devoraveisDe, miraveisDe, outroLado, type Lado } from './briga';
import { avisoDeMare } from './mare';
import { devorar, jogarCarta, segundosDe, usarSkill, type Partida } from './partida';
import { criarSorteio } from './sorteio';

/** Joga no sorteio, só para haver um rival. O bot de verdade entra na etapa 6. */
export function criarRivalProvisorio(lado: Lado, semente: number) {
  const sorteio = criarSorteio(semente);
  const s = lado === 'jogador' ? 1 : -1;
  const um = <T>(lista: T[]): T | undefined => lista[Math.floor(sorteio() * lista.length)];
  let proxima = 1 + sorteio() * 1.5;
  let querida = Math.floor(sorteio() * CONFIG.partida.cartasNaMao);

  /** Chamar antes de cada passo da partida. */
  return (p: Partida) => {
    if (segundosDe(p) < proxima) return;
    proxima = segundosDe(p) + 0.8 + sorteio() * 1.4;

    usarSkill(p, lado, um(miraveisDe(p.briga, outroLado(lado)))?.id ?? null);
    const fraco = devoraveisDe(p.briga, lado).find((l) => l.vida / l.vidaMaxima < 0.35);
    if (fraco && sorteio() < 0.5) devorar(p, lado, fraco.id);

    // Não joga na areia quando a maré está para subir.
    const largura = avisoDeMare(p.relogioDaMare) === 'vai subir' ? 2 : CONFIG.arena.largura - 2;
    // Escolhe uma carta e espera ter crocmas para ela.
    const onde = { x: (sorteio() - 0.5) * largura, z: s * (0.5 + sorteio() * 5.5) };
    if (jogarCarta(p, lado, querida, onde) !== 'sem crocmas') {
      querida = Math.floor(sorteio() * CONFIG.partida.cartasNaMao);
    }
  };
}
