import { CONFIG, type CartaId } from '../config';
import { aliadosDe, crocDe, distancia, miraveisDe, outroLado, type Lado, type Lutador } from './briga';
import { mareAos, segundosAteMudar } from './mare';
import { jogarCarta, motivoParaNaoUsar, segundosDe, usarSkill, type Jogador, type Partida } from './partida';
import { melhorPonto } from './magias';
import { criarSorteio, type Sorteio } from './sorteio';
import type { Ponto } from './terreno';

const B = CONFIG.bot;

/** Tudo que o bot sabe: o que é dele e o que qualquer um vê na arena. A mão, as crocmas e as cargas do outro ficam de fora. */
export interface Visao {
  briga: Partida['briga'];
  lado: Lado;
  relogioDaMare: number;
  eu: Jogador;
  meuCroc: Lutador | undefined;
  /** O Croc e as guaritas do outro lado. */
  construcoes: Lutador[];
  meus: Lutador[];
  /** Quem acabou de cair na arena só aparece quando começa a agir. Quem está escondido na água não aparece. */
  inimigos: Lutador[];
}

export function verArena(p: Partida, lado: Lado): Visao {
  return {
    briga: p.briga,
    lado,
    relogioDaMare: p.relogioDaMare,
    eu: p.jogadores[lado],
    meuCroc: crocDe(p.briga, lado),
    construcoes: p.briga.lutadores.filter((l) => l.fixo && l.lado !== lado),
    meus: aliadosDe(p.briga, lado),
    inimigos: miraveisDe(p.briga, outroLado(lado)).filter((l) => l.entrando <= 0),
  };
}

const para = (lado: Lado) => (lado === 'jogador' ? 1 : -1);
const parte = (l: Lutador) => l.vida / l.vidaMaxima;

/** O inimigo que mais ameaça: o que entrou mais fundo na metade do bot. */
function invasor(v: Visao): Lutador | undefined {
  const s = para(v.lado);
  return v.inimigos.filter((i) => i.z * s > 0).sort((a, b) => b.z * s - a.z * s)[0];
}

/** Com a barra cheia, a Manobra ainda espera alguém brigando, e o Grave, alguém para atordoar. */
function valeAPena(v: Visao): boolean {
  if (v.eu.croc === 'mike') return v.inimigos.length >= B.rivaisParaOGrave;
  if (v.eu.croc !== 'tony') return true;
  // O Croc não sai do trono, então nunca fica perto do outro.
  const meus = [v.meuCroc, ...v.meus];
  const deles = [...v.construcoes, ...v.inimigos];
  return meus.some((m) => deles.some((i) => m && i && distancia(i, m) < B.pertoParaAManobra));
}

/** Quanto cada carta parece boa agora. O sorteio evita que ele jogue sempre igual. */
function gosto(v: Visao, tipo: CartaId, sorteio: Sorteio): number {
  const tem = (t: CartaId) => v.inimigos.some((i) => i.tipo === t);
  if (CONFIG.cartas[tipo].magia) {
    // Magia só com alvo que compense, e nunca o contrário.
    const { valor } = melhorPonto(v.briga, v.lado, tipo, v.inimigos);
    const aproveita = valor / (CONFIG.cartas[tipo].custo * B.danoPorCrocma);
    return aproveita < 1 ? -9 : 1.5 + aproveita + sorteio();
  }
  let nota = 1 + sorteio() * 1.5;
  if (invasor(v)) nota += { caranguarda: 1, patrulha: 0.8, patinhos: 0.6, morceco: 0.6, peligancho: 0.4, lontrombadinha: 0.4 }[tipo as string] ?? 0;
  if (tipo === 'tatu') nota -= tem('caranguarda') ? 2.5 : v.inimigos.length ? B.medoDoTatu : 0;
  if (tipo === 'sanguessuga') nota += v.meus.some((l) => parte(l) < 0.7) ? 0.9 : -0.6;
  if (tipo === 'coachmingo') nota += v.meus.length > 1 ? 0.9 : -0.6;
  if (tipo === 'cigarrock') nota += invasor(v) ? -0.8 : tem('coachmingo') ? -0.4 : 0.4;
  const noAr = v.inimigos.some((i) => i.voa);
  if (noAr && CONFIG.cartas[tipo].miraNoAr) nota += 0.8;
  if (noAr && invasor(v)?.voa && !CONFIG.cartas[tipo].miraNoAr) nota -= 0.8;
  if (tipo === 'patinhos') nota += tem('tatu') ? 1.5 : -0.3;
  if (tipo === 'vagaflash') nota += v.inimigos.length ? 0.2 : -0.4;
  if (tipo === 'peligancho' && tem('famiranha')) nota += 1.5;
  if (tipo === 'famiranha') nota += v.inimigos.length ? 0.3 : -0.3;
  return nota;
}

/** Onde pôr a carta. O jogo ajusta para o chão firme mais perto. */
function lugarPara(v: Visao, tipo: CartaId, sorteio: Sorteio): Ponto {
  if (CONFIG.cartas[tipo].magia) return melhorPonto(v.briga, v.lado, tipo, v.inimigos).onde;
  const s = para(v.lado);
  const croc = CONFIG.arena.posicaoCroc[v.lado];
  const torto = (quanto: number) => (sorteio() - 0.5) * quanto;
  const perigo = tipo === 'caranguarda' || tipo === 'patinhos' ? (v.inimigos.find((i) => i.tipo === 'tatu') ?? invasor(v)) : invasor(v);
  if (perigo && tipo !== 'tatu' && tipo !== 'cigarrock') {
    // Entre quem vem vindo e o Croc.
    const d = Math.max(1e-6, distancia(perigo, croc));
    const passo = Math.min(d * 0.6, 1.3);
    return {
      x: perigo.x + ((croc.x - perigo.x) / d) * passo + torto(0.4),
      z: s * Math.max(0.3, s * (perigo.z + ((croc.z - perigo.z) / d) * passo)),
    };
  }
  // Quem ajuda vai atrás de quem está na frente.
  const frente = v.meus.filter((l) => l.z * s > -1).sort((a, b) => a.z * s - b.z * s)[0];
  if (frente && (tipo === 'sanguessuga' || tipo === 'coachmingo')) {
    return { x: frente.x + torto(0.6), z: s * Math.max(0.6, frente.z * s + 1.1) };
  }
  const daTempo = mareAos(v.relogioDaMare) === 'baixa' && segundosAteMudar(v.relogioDaMare) > B.folgaDaMare;
  if (tipo === 'famiranha') return { x: (sorteio() < 0.5 ? -1 : 1) * 1.7, z: s * (0.5 + sorteio() * 2) };
  if (daTempo && sorteio() < B.chanceDaAreia) return { x: (sorteio() < 0.5 ? -1 : 1) * 3, z: s * (0.4 + sorteio() * 1.2) };
  return { x: torto(1.6), z: s * (B.montaEm + sorteio()) };
}

/** O que muda de uma dificuldade para outra. */
type Jeito = { -readonly [K in keyof typeof B.niveis.dificil]: (typeof B.niveis)['dificil'][K] };

/** O rival. Joga pelas mesmas funções que o jogador, então segue as mesmas regras. */
export function criarBot(lado: Lado, semente: number, jeito: Partial<Jeito> = {}) {
  const J: Jeito = { ...B.niveis.dificil, ...jeito };
  const sorteio = criarSorteio(semente);
  const entre = ([a, b]: number[]) => a + sorteio() * (b - a);
  let proxima = 1 + entre(J.pensa);
  /** Quantas crocmas ele quer antes do próximo ataque. null é no meio de um. Começa atacando. */
  let meta: number | null = null;
  /** Número da carta para a qual ele está guardando crocmas. */
  let guardando: number | null = null;

  /** Qual lugar da mão jogar agora, ou null para esperar. */
  const escolher = (v: Visao): number | null => {
    const mao = v.eu.mao.flatMap((c, lugar) => (c ? [{ ...c, lugar, custo: CONFIG.cartas[c.tipo].custo }] : []));
    if (!mao.length) return null;
    const pode = (c: { custo: number }) => c.custo <= v.eu.crocmas;
    // No descuido, joga a primeira que der, sem pensar.
    if (J.descuido && sorteio() < J.descuido) {
      const qualquer = mao.filter((c) => pode(c) && gosto(v, c.tipo, sorteio) > -5);
      return qualquer[Math.floor(sorteio() * qualquer.length)]?.lugar ?? null;
    }
    const escudo = mao.find((c) => c.tipo === 'caranguarda') ?? mao.find((c) => c.tipo === 'patinhos');
    const jaTem = v.meus.some((l) => l.tipo === 'caranguarda' || l.tipo === 'patinho');
    if (escudo && !jaTem && v.inimigos.some((i) => i.tipo === 'tatu')) {
      guardando = escudo.id;
      return pode(escudo) ? escudo.lugar : null;
    }
    const guardada = mao.find((c) => c.id === guardando);
    if (guardada) return pode(guardada) ? guardada.lugar : v.eu.crocmas < CONFIG.crocmas.maximo ? null : (mao.find(pode)?.lugar ?? null);
    guardando = null;
    if (meta === null && v.eu.crocmas < B.fimDoAtaque) meta = entre(J.juntaPara);
    if (meta !== null && v.eu.crocmas < meta && !invasor(v)) return null;
    meta = null;
    const ordem = mao.map((c) => ({ ...c, nota: gosto(v, c.tipo, sorteio) })).filter((c) => c.nota > -5).sort((a, b) => b.nota - a.nota);
    if (!ordem.length) return null;
    if (!pode(ordem[0]) && sorteio() < B.chanceDeEconomizar) {
      guardando = ordem[0].id;
      return null;
    }
    return ordem.find(pode)?.lugar ?? null;
  };

  /** Chamar antes de cada passo da partida. */
  return (p: Partida) => {
    const agora = segundosDe(p);
    if (p.acabou) return;
    if (agora < proxima) return;
    proxima = agora + entre(J.pensa);
    const v = verArena(p, lado);

    if (!motivoParaNaoUsar(p, lado) && valeAPena(v) && (J.usaASkill === 1 || sorteio() < J.usaASkill)) {
      // A Bocarra pega quem tem mais vida.
      const alvo = [...v.inimigos].sort((a, b) => b.vida - a.vida)[0];
      usarSkill(p, lado, alvo?.id ?? null);
    }
    if (p.acabou) return;

    const lugar = escolher(v);
    const carta = lugar === null ? null : v.eu.mao[lugar];
    if (lugar === null || !carta) return;
    if (jogarCarta(p, lado, lugar, lugarPara(v, carta.tipo, sorteio)) === null) guardando = null;
  };
}
