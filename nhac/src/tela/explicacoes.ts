import { CONFIG, type CartaId, type CrocId } from '../config';
import type { Jogador } from '../logica/partida';

/** O que aparece quando a pessoa segura uma carta ou um botão. Os números vêm sempre da configuração. */
export interface Explicacao {
  titulo: string;
  /** A turma da carta. */
  etiqueta?: string;
  linhas: string[];
  numeros?: [string, string][];
  /** Carta para abrir em tamanho grande. */
  carta?: CartaId;
  /** Linhas curtas no pé da carta. */
  viradas?: [string, string][];
}

const S = CONFIG.skills;
const numero = (n: number) => String(n).replace('.', ',');
const seg = (n: number) => `${numero(n)} s`;

/** São funções porque o painel de ajuste muda os números com o jogo aberto. */
const CARTAS = (): Record<CartaId, string> => ({
  tatu: `Corre direto na guarita ou no Croc. O primeiro golpe em cada um tem +${CONFIG.cartas.tatu.trombada} de dano. Só o Caranguarda para ele.`,
  caranguarda: `Tanque: aguenta muito golpe. Inimigos a até ${CONFIG.cartas.caranguarda.provoca} passos são obrigados a atacá-lo.`,
  lontrombadinha: `Vai no aliado rival mais perto. Rouba ${CONFIG.cartas.lontrombadinha.roubaCrocmas} crocma do rival a cada inimigo que derruba.`,
  sanguessuga: `Curandeira: cada golpe dela devolve ${CONFIG.cartas.sanguessuga.cura} de vida ao seu aliado mais machucado.`,
  peligancho: `Pescador: a cada ${CONFIG.cartas.peligancho.puxaACada} s fisga um inimigo a até ${CONFIG.cartas.peligancho.alcanceDoPuxao} passos. Tira do fundo quem vive na água e bate nele ${CONFIG.cartas.peligancho.contraPeixe} vezes mais forte.`,
  famiranha: `Vive na água e dá botes em quem chega na beira. Só apanha fora dela. +${CONFIG.cartas.famiranha.danoPorQueda} de dano quando alguém cai.`,
  patrulha: `Entra com ${CONFIG.cartas.patrulha.patinhos} patinhos de ${CONFIG.invocados.patinho.dano} de dano e ${CONFIG.invocados.patinho.vida} de vida cada.`,
  coachmingo: `Bate de longe. Enquanto estiver na arena, seus outros aliados têm +${CONFIG.cartas.coachmingo.inspira} de dano.`,
  cigarrock: 'Voa reto por cima da água até a guarita ou o Croc. Quem luta no chão não a alcança.',
});

/** Quem segura cada carta. */
const CUIDADO: Record<CartaId, string> = {
  tatu: 'o Caranguarda para ele',
  caranguarda: 'é lento: ataque pelo outro lado',
  lontrombadinha: 'perde de frente para tanque',
  sanguessuga: 'sozinha, não cura ninguém',
  peligancho: 'apanha fácil depois de puxar',
  famiranha: 'o Peligancho pesca ela',
  patrulha: 'Tatu e guarita limpam os patinhos',
  coachmingo: 'cai rápido se chegarem perto',
  cigarrock: 'Coachmingo e Peligancho',
};

const REPETECO = (): Record<CartaId, string> => ({
  tatu: `causa ${S.repeteco.tatuDano} de dano no Croc rival`,
  caranguarda: `ganha um escudo de ${S.repeteco.caranguardaEscudo}`,
  lontrombadinha: `rouba ${S.repeteco.lontrombadinhaCrocmas} crocmas do rival`,
  sanguessuga: `suga ${S.repeteco.sanguessugaVida} de vida do Croc rival`,
  peligancho: 'puxa o inimigo mais forte',
  famiranha: `+${S.repeteco.famiranhaDano} de dano no Croc por ${seg(S.repeteco.famiranhaSegundos)}`,
  patrulha: `chama ${S.repeteco.patrulhaPatinhos} patinhos`,
  coachmingo: `+${S.repeteco.coachmingoDano} de dano nos aliados por ${seg(S.repeteco.coachmingoSegundos)}`,
  cigarrock: `${S.repeteco.cigarrockDano} de dano em todos os rivais`,
});

const SKILLS = (): Record<CrocId, string> => ({
  croc: 'Usa o poder do último aliado que você jogou. Escolha bem a carta antes de soltar.',
  harry: `Engole um aliado rival à sua escolha, na hora.${S.bocarra.engoleNaFuria > S.bocarra.engole ? ` Na Fúria, engole ${S.bocarra.engoleNaFuria}.` : ''}`,
  mike: `Atordoa todos os rivais por ${seg(S.grave.segundos)}, até o Croc e as guaritas.`,
  tony: `Por ${seg(S.manobra.segundos)}, o Tony desvia de tudo e bate ${numero(S.manobra.velocidadeDoGolpe)} vezes mais rápido. Os aliados dele também aceleram: ${numero(S.manobra.velocidadeDosAliados)} vezes.`,
  nina: `A Nina some, surge no Croc rival, dá ${S.bote.mordidas} mordidas de ${Math.round(CONFIG.croc.dano * S.bote.vezesODano)} e volta. Ninguém a acerta no caminho.`,
});

const ANDAR: Record<string, string> = { lento: 'lento', medio: 'médio', rapido: 'rápido' };

export function explicarCarta(id: CartaId): Explicacao {
  const c = CONFIG.cartas[id];
  return {
    titulo: c.nome,
    carta: id,
    linhas: [CARTAS()[id]],
    viradas: [
      ['Cuidado', CUIDADO[id]],
      ['Repeteco', REPETECO()[id]],
    ],
    etiqueta: c.turma,
    numeros: [
      ['Dano', `${c.dano}`],
      ['Vida', `${c.vida}`],
      ['Golpe', seg(c.golpeACada)],
      ['Andar', ANDAR[c.andar]],
    ],
  };
}

export function explicarSkill(j: Jogador): Explicacao {
  const linhas = [SKILLS()[j.croc]];
  if (j.croc === 'croc') {
    const ultimo = j.ultima;
    if (ultimo) linhas.push(`Agora (${CONFIG.cartas[ultimo].nome}): ${REPETECO()[ultimo]}.`);
    else linhas.push('Segure uma carta para ver o que ela vira no Repeteco.');
  }
  linhas.push(`Enche sozinha em ${seg(CONFIG.croc.cargasDaSkill * CONFIG.croc.segundosPorCarga)}.`);
  return { titulo: CONFIG.crocs[j.croc].skill, linhas };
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
