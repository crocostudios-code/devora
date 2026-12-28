import { CONFIG, type CartaId, type CrocId } from '../config';
import type { Jogador } from '../logica/partida';

/** O que aparece quando a pessoa segura uma carta ou um botão. Os números vêm sempre da configuração. */
export interface Explicacao {
  titulo: string;
  linhas: string[];
  numeros?: [string, string][];
}

const S = CONFIG.skills;
const seg = (n: number) => `${String(n).replace('.', ',')} s`;

const CARTAS: Record<CartaId, string> = {
  tatu: 'Corre direto para o Croc rival e ignora os outros aliados. Só o Caranguarda consegue pará-lo.',
  caranguarda: `Tanque: aguenta muito golpe. Inimigos a até ${CONFIG.cartas.caranguarda.provoca} passos são obrigados a atacá-lo.`,
  lontrombadinha: `Vai no aliado rival mais perto. Rouba ${CONFIG.cartas.lontrombadinha.roubaCrocmas} crocma do rival a cada inimigo que derruba.`,
};

const DIGESTAO: Record<CartaId, string> = {
  tatu: `rola até o Croc rival e causa ${S.digestao.tatuDano} de dano`,
  caranguarda: `ganha um escudo de ${S.digestao.caranguardaEscudo}`,
  lontrombadinha: `rouba ${S.digestao.lontrombadinhaCrocmas} crocmas do rival`,
};

const SKILLS: Record<CrocId, string> = {
  croc: 'Usa o efeito do último aliado que o Croc devorou. Sem devorar ninguém, fica bloqueada.',
  harry: `Engole um aliado rival à sua escolha, na hora. Na Fúria, engole ${S.bocarra.engoleNaFuria}.`,
  mike: `Atordoa todos os rivais por ${seg(S.grave.segundos)}, até o Croc.`,
  tony: `Por ${seg(S.manobra.segundos)}, o Tony desvia de tudo e bate ${S.manobra.velocidadeDoGolpe} vezes mais rápido.`,
  nina: `A Nina some, surge no Croc rival, dá ${S.bote.mordidas} mordidas de ${CONFIG.croc.dano * S.bote.vezesODano} e volta. Ninguém a acerta no caminho.`,
};

const ANDAR: Record<string, string> = { lento: 'lento', medio: 'médio', rapido: 'rápido' };

export function explicarCarta(id: CartaId): Explicacao {
  const c = CONFIG.cartas[id];
  return {
    titulo: c.nome,
    linhas: [CARTAS[id], `Se for devorado: seu Croc ganha +${c.dano} de dano para sempre e +1 carga de skill.`],
    numeros: [
      ['Custo', `${c.custo}`],
      ['Dano', `${c.dano}`],
      ['Vida', `${c.vida}`],
      ['Golpe', seg(c.golpeACada)],
      ['Andar', ANDAR[c.andar]],
    ],
  };
}

export function explicarSkill(j: Jogador): Explicacao {
  const linhas = [SKILLS[j.croc]];
  if (j.croc === 'croc') {
    const ultimo = j.devorados.at(-1);
    if (ultimo) linhas.push(`Agora (${CONFIG.cartas[ultimo].nome}): ${DIGESTAO[ultimo]}.`);
    else linhas.push(...(Object.keys(DIGESTAO) as CartaId[]).map((id) => `${CONFIG.cartas[id].nome}: ${DIGESTAO[id]}.`));
  }
  linhas.push(`Precisa de ${CONFIG.croc.cargasDaSkill} cargas. Chega 1 a cada ${seg(CONFIG.croc.segundosPorCarga)}, e devorar dá +1.`);
  return { titulo: CONFIG.crocs[j.croc].skill, linhas };
}

export function explicarDevorar(): Explicacao {
  return {
    titulo: 'NHAC!',
    linhas: [
      'Seu Croc come um aliado seu que está na arena.',
      'Ele ganha o dano desse aliado para sempre e +1 carga de skill. Em troca, a carta sai da partida.',
      `Depois, descansa ${seg(CONFIG.partida.segundosEntreDevorados)} antes de comer de novo.`,
    ],
  };
}

export function explicarCrocmas(): Explicacao {
  const c = CONFIG.crocmas;
  return {
    titulo: 'Crocmas',
    linhas: [
      `Pagam as cartas. Chega 1 a cada ${seg(c.segundosPorCrocma)}, e mais rápido na Fúria.`,
      `Quando um aliado cai, seu ou do rival, os dois lados ganham +${c.porQueda} (até ${c.limiteDeBonus} a cada ${c.janelaDoBonus} s).`,
      `Guarda até ${c.maximo}. Barra cheia é crocma perdida: jogue!`,
    ],
  };
}
