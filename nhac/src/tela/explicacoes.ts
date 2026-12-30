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
}

const S = CONFIG.skills;
const P = CONFIG.partida;
const numero = (n: number) => String(n).replace('.', ',');
const seg = (n: number) => `${numero(n)} s`;

/** São funções porque o painel de ajuste muda os números com o jogo aberto. */
const CARTAS = (): Record<CartaId, string> => ({
  tatu: `Corre direto para o Croc rival e ignora os outros aliados. Chega trombando: o primeiro golpe no Croc tem +${CONFIG.cartas.tatu.trombada} de dano. Só o Caranguarda desvia ele do caminho.`,
  caranguarda: `Tanque: aguenta muito golpe. Inimigos a até ${CONFIG.cartas.caranguarda.provoca} passos são obrigados a atacá-lo.`,
  lontrombadinha: `Vai no aliado rival mais perto. Rouba ${CONFIG.cartas.lontrombadinha.roubaCrocmas} crocma do rival a cada inimigo que derruba.`,
  sanguessuga: `Curandeira: cada golpe dela devolve ${CONFIG.cartas.sanguessuga.cura} de vida ao seu aliado mais machucado.`,
  peligancho: `A cada ${CONFIG.cartas.peligancho.puxaACada} s, puxa para perto um inimigo a até ${CONFIG.cartas.peligancho.alcanceDoPuxao} passos, mesmo escondido na água.`,
  famiranha: `Vive na água e ataca quem está perto da beira, dando botes. Só dá para acertá-la fora da água. Ganha +${CONFIG.cartas.famiranha.danoPorQueda} de dano sempre que alguém cai.`,
  patrulha: `Entra com ${CONFIG.cartas.patrulha.patinhos} patinhos de ${CONFIG.invocados.patinho.dano} de dano e ${CONFIG.invocados.patinho.vida} de vida, que não podem ser devorados.`,
  coachmingo: `Bate de longe. Enquanto estiver na arena, seus outros aliados têm +${CONFIG.cartas.coachmingo.inspira} de dano.`,
});

const DIGESTAO = (): Record<CartaId, string> => ({
  tatu: `rola até o Croc rival e causa ${S.digestao.tatuDano} de dano`,
  caranguarda: `ganha um escudo de ${S.digestao.caranguardaEscudo}`,
  lontrombadinha: `rouba ${S.digestao.lontrombadinhaCrocmas} crocmas do rival`,
  sanguessuga: `suga ${S.digestao.sanguessugaVida} de vida do Croc rival`,
  peligancho: 'puxa o inimigo mais forte para perto',
  famiranha: `+${S.digestao.famiranhaDano} de dano no Croc por ${seg(S.digestao.famiranhaSegundos)}`,
  patrulha: `chama ${S.digestao.patrulhaPatinhos} patinhos`,
  coachmingo: `+${S.digestao.coachmingoDano} de dano nos aliados por ${seg(S.digestao.coachmingoSegundos)}`,
});

const SKILLS = (): Record<CrocId, string> => ({
  croc: 'Usa o efeito do último aliado que o Croc devorou. Sem devorar ninguém, fica bloqueada.',
  harry: `Engole um aliado rival à sua escolha, na hora.${S.bocarra.engoleNaFuria > S.bocarra.engole ? ` Na Fúria, engole ${S.bocarra.engoleNaFuria}.` : ''}`,
  mike: `Atordoa todos os rivais por ${seg(S.grave.segundos)}, até o Croc.`,
  tony: `Por ${seg(S.manobra.segundos)}, o Tony desvia de tudo e bate ${numero(S.manobra.velocidadeDoGolpe)} vezes mais rápido. Os aliados dele também aceleram: ${numero(S.manobra.velocidadeDosAliados)} vezes.`,
  nina: `A Nina some, surge no Croc rival, dá ${S.bote.mordidas} mordidas de ${Math.round(CONFIG.croc.dano * S.bote.vezesODano)} e volta. Ninguém a acerta no caminho.`,
});

const ANDAR: Record<string, string> = { lento: 'lento', medio: 'médio', rapido: 'rápido' };

export function explicarCarta(id: CartaId): Explicacao {
  const c = CONFIG.cartas[id];
  return {
    titulo: c.nome,
    carta: id,
    linhas: [
      CARTAS()[id],
      `Se o Croc devorar: de +${c.dano} a +${Math.round(c.dano * (1 + P.danoPorEstarInteiro))} de dano e até +${Math.round(c.vida * P.curaDoDevorado)} de vida. Inteiro vale mais.`,
      `Digestão do Croc: ${DIGESTAO()[id]}.`,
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
    const ultimo = j.devorados.at(-1);
    if (ultimo) linhas.push(`Agora (${CONFIG.cartas[ultimo].nome}): ${DIGESTAO()[ultimo]}.`);
    else linhas.push('Segure uma carta para ver o que ela vira na Digestão.');
  }
  linhas.push(`Precisa de ${CONFIG.croc.cargasDaSkill} cargas. Chega 1 a cada ${seg(CONFIG.croc.segundosPorCarga)}, e devorar dá +1.`);
  return { titulo: CONFIG.crocs[j.croc].skill, linhas };
}

export function explicarDevorar(): Explicacao {
  return {
    titulo: 'NHAC!',
    linhas: [
      'Seu Croc come um aliado seu que está na arena.',
      'Ele ganha dano para sempre, recupera vida e +1 carga de skill. Em troca, a carta sai da partida.',
      'Quanto mais inteiro o aliado, maior o prêmio.',
      `Depois, descansa ${seg(P.segundosEntreDevorados)}. Suas últimas ${P.cartasMinimas} cartas não podem ser devoradas.`,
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
