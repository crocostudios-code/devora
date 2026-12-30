import { CONFIG, type CartaId, type CrocId, type Tipo } from '../config';
import type { Jogador } from '../logica/partida';

/** O que aparece quando a pessoa segura uma carta ou um botão. Os números vêm sempre da configuração. */
export interface Explicacao {
  titulo: string;
  /** Onde ela luta: terra, ar, mar ou magia. */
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
  tatu: `Vira bola, pega embalo e dispara na guarita ou no Croc, sem ver mais ninguém. A trombada dá +${CONFIG.cartas.tatu.trombada} de dano, uma vez em cada um.`,
  caranguarda: `Tanque: aguenta muito golpe. Inimigos a até ${CONFIG.cartas.caranguarda.provoca} passos são obrigados a atacá-lo.`,
  lontrombadinha: `Vai no aliado rival mais perto. Rouba ${CONFIG.cartas.lontrombadinha.roubaCrocmas} crocma do rival a cada inimigo que derruba.`,
  sanguessuga: `Curandeira: cada golpe dela devolve ${CONFIG.cartas.sanguessuga.cura} de vida ao seu aliado mais machucado.`,
  peligancho: `Pescador: a cada ${CONFIG.cartas.peligancho.puxaACada} s fisga um inimigo a até ${CONFIG.cartas.peligancho.alcanceDoPuxao} passos. Tira do fundo quem vive na água e bate nele ${CONFIG.cartas.peligancho.contraPeixe} vezes mais forte.`,
  famiranha: `Vive na água e dá botes em quem chega na beira. Só apanha fora dela. +${CONFIG.cartas.famiranha.danoPorQueda} de dano quando alguém cai, até +${CONFIG.cartas.famiranha.tetoPorQueda}.`,
  patrulha: `Marcha com ${CONFIG.cartas.patrulha.patinhos} patinhos em volta. Eles atacam quem chega perto (${CONFIG.invocados.patinho.dano} de dano cada).`,
  coachmingo: `Bate de longe. Enquanto estiver na arena, seus outros aliados têm +${CONFIG.cartas.coachmingo.inspira} de dano.`,
  cigarrock: 'Voa reto por cima da água até a guarita ou o Croc. Quem luta no chão não a alcança.',
  patinhos: `Um bando de ${CONFIG.cartas.patinhos.patinhos} patinhos. Baratinho: serve para distrair os grandões.`,
  vagaflash: 'Voa e cega com o flash: quem leva o golpe dele erra o próximo ataque. Também alcança quem voa.',
  morceco: 'Voa e grita: o som acerta todos em volta do alvo, no chão e no ar. Bom contra bando.',
  choque: `Raio rápido em qualquer lugar da arena. Trava quem pegar por ${seg(CONFIG.cartas.choque.magia.atordoa)}, até quem está no fundo da água.`,
  cocos: `Chove coco numa área grande, em qualquer lugar da arena. Limpa bando. Demora ${seg(CONFIG.cartas.cocos.magia.espera)} para cair.`,
  trovoada: `Raio nos ${CONFIG.cartas.trovoada.magia.quantos} rivais com mais vida da área. Se cair na água, dá choque em todos os bichos do mar do rival.`,
});

/** Quem segura cada carta. */
const CUIDADO: Record<CartaId, string> = {
  tatu: 'travado ou puxado, perde o embalo',
  caranguarda: 'é lento: ataque pelo outro lado',
  lontrombadinha: 'perde de frente para tanque',
  sanguessuga: 'sozinha, não cura ninguém',
  peligancho: 'apanha fácil depois de puxar',
  famiranha: 'o Peligancho pesca ela',
  patrulha: 'a Chuva de Cocos limpa os patos',
  coachmingo: 'cai rápido se chegarem perto',
  cigarrock: 'cai com quem alcança o alto',
  patinhos: 'golpe em área limpa todos',
  vagaflash: 'tem bem pouca vida',
  morceco: 'Peligancho puxa ele do céu',
  choque: 'sozinho, derruba pouca coisa',
  cocos: 'quem é rápido escapa dela',
  trovoada: 'cara: desperdício em patinho',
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
  patinhos: `chama ${S.repeteco.patrulhaPatinhos} patinhos`,
  vagaflash: `trava todos os rivais por ${seg(S.repeteco.vagaflashSegundos)}`,
  morceco: `${S.repeteco.morcecoDano} de dano em quem invadiu`,
  choque: 'solta outro onde tem mais rival',
  cocos: 'solta outra onde tem mais rival',
  trovoada: 'solta outra onde tem mais rival',
});

const SKILLS = (): Record<CrocId, string> => ({
  croc: 'Usa o poder da última carta que você jogou. Escolha bem a carta antes de soltar.',
  harry: `Engole um aliado rival à sua escolha, na hora.${S.bocarra.engoleNaFuria > S.bocarra.engole ? ` Na Fúria, engole ${S.bocarra.engoleNaFuria}.` : ''}`,
  mike: `Atordoa todos os rivais por ${seg(S.grave.segundos)}, até o Croc e as guaritas.`,
  tony: `Por ${seg(S.manobra.segundos)}, o Tony desvia de tudo e bate ${numero(S.manobra.velocidadeDoGolpe)} vezes mais rápido. Os aliados dele também aceleram: ${numero(S.manobra.velocidadeDosAliados)} vezes.`,
  nina: `A Nina vira fantasma, aparece atrás do Croc rival, dá ${S.bote.mordidas} mordidas de ${Math.round(CONFIG.croc.dano * S.bote.vezesODano)} e volta. Quem a atacava fica perdido por ${seg(S.bote.desnorteia)}.`,
});

const TIPOS: Record<Tipo, string> = { Terra: 'Bicho da terra', Ar: 'Bicho do ar', Mar: 'Bicho do mar', Magia: 'Magia' };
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
    etiqueta: TIPOS[c.tipo as Tipo],
    numeros: c.magia ? [
      ['Dano', `${c.magia.dano}`],
      ['Raio', `${numero(c.magia.raio)}`],
      ['Na torre', `${Math.round(c.magia.dano * c.magia.naConstrucao)}`],
    ] : [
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
