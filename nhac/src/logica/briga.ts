import { CONFIG, type Alcance, type Andar, type CartaId } from '../config';
import type { Mare } from './mare';
import { andar, distanciaAndando, empurrar } from './navegacao';
import { levarParaTerra, type Ponto } from './terreno';

export type Lado = 'jogador' | 'rival';

export interface Lutador extends Ponto {
  id: number;
  lado: Lado;
  tipo: 'croc' | CartaId;
  vida: number;
  vidaMaxima: number;
  dano: number;
  golpeACada: number;
  velocidade: number;
  alcance: number;
  raio: number;
  diretoNoCroc: boolean;
  /** Distância em que obriga inimigos a atacá-lo. Zero é não provoca. */
  provoca: number;
  /** Segundos até poder bater de novo. */
  recarga: number;
  alvo: number | null;
  /** Número da carta que virou este aliado. */
  carta: number | null;
  /** Segundos até começar a agir, logo depois de cair na arena. */
  entrando: number;
  /** Segundos de briga sem poder agir. */
  atordoado: number;
  /** Segundos de briga desviando de tudo e batendo mais rápido (Manobra). */
  esquiva: number;
  /** Dano que ainda absorve antes de perder vida. */
  escudo: number;
  /** Só durante o Bote: ninguém consegue mirar nela. */
  bote: { fase: 'indo' | 'mordendo' | 'voltando'; tempo: number; mordidas: number } | null;
}

export type Evento =
  /** dano 0 é golpe desviado. */
  | { tipo: 'golpe'; de: number; em: number; dano: number }
  /** por: quem deu os golpes finais. Pode ser mais de um, porque os golpes valem juntos. */
  | { tipo: 'caiu'; quem: number; lado: Lado; oQue: Lutador['tipo']; por: Pick<Lutador, 'lado' | 'tipo'>[] };

export interface Briga {
  mare: Mare;
  lutadores: Lutador[];
  /** Alvo que cada jogador marcou para o seu Croc. */
  marcados: Record<Lado, number | null>;
  /** Multiplica o dano e os poderes. Sobe na Fúria. */
  forca: number;
  /** Multiplica a velocidade de andar e de bater. Também sobe na Fúria. */
  ritmo: number;
  proximoId: number;
  fim: Lado | 'empate' | null;
}

const B = CONFIG.briga;

export const outroLado = (lado: Lado): Lado => (lado === 'jogador' ? 'rival' : 'jogador');
export const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.z - b.z);
/** +1 embaixo (jogador) e -1 em cima (rival). */
const sinal = (lado: Lado) => (lado === 'jogador' ? 1 : -1);

function criarLutador(
  briga: Briga,
  lado: Lado,
  tipo: Lutador['tipo'],
  p: Ponto,
  ficha: { vida: number; dano: number; golpeACada: number; andar: string; alcance: string },
  raio: number,
): Lutador {
  const lutador: Lutador = {
    id: briga.proximoId++,
    lado,
    tipo,
    x: p.x,
    z: p.z,
    vida: ficha.vida,
    vidaMaxima: ficha.vida,
    dano: ficha.dano,
    golpeACada: ficha.golpeACada,
    velocidade: B.velocidade[ficha.andar as Andar],
    alcance: B.alcance[ficha.alcance as Alcance],
    raio,
    diretoNoCroc: false,
    provoca: 0,
    recarga: 0,
    alvo: null,
    carta: null,
    entrando: 0,
    atordoado: 0,
    esquiva: 0,
    escudo: 0,
    bote: null,
  };
  briga.lutadores.push(lutador);
  return lutador;
}

export function criarBriga(mare: Mare): Briga {
  const briga: Briga = {
    mare,
    lutadores: [],
    marcados: { jogador: null, rival: null },
    forca: 1,
    ritmo: 1,
    proximoId: 1,
    fim: null,
  };
  for (const lado of ['jogador', 'rival'] as const) {
    criarLutador(briga, lado, 'croc', CONFIG.arena.posicaoCroc[lado], CONFIG.croc, CONFIG.croc.raio);
  }
  return briga;
}

export const crocDe = (briga: Briga, lado: Lado) =>
  briga.lutadores.find((l) => l.tipo === 'croc' && l.lado === lado);

export const aliadosDe = (briga: Briga, lado: Lado) =>
  briga.lutadores.filter((l) => l.tipo !== 'croc' && l.lado === lado);

/** Onde um aliado entra de verdade: na metade do dono e em chão firme. */
export function pontoDeEntrada(briga: Briga, lado: Lado, p: Ponto): Ponto {
  const s = sinal(lado);
  return levarParaTerra({ x: p.x, z: s * Math.max(0, p.z * s) }, briga.mare);
}

/** Põe um aliado na metade do seu dono. Devolve null se o lado já está cheio. */
export function colocarAliado(briga: Briga, lado: Lado, carta: CartaId, p: Ponto, idDaCarta: number | null = null): Lutador | null {
  if (briga.fim || aliadosDe(briga, lado).length >= B.maxAliados) return null;
  const ficha = CONFIG.cartas[carta];
  const lutador = criarLutador(briga, lado, carta, pontoDeEntrada(briga, lado, p), ficha, B.raioAliado);
  lutador.diretoNoCroc = ficha.diretoNoCroc;
  lutador.provoca = ficha.provoca;
  lutador.carta = idDaCarta;
  return lutador;
}

/** Muda a maré e leva para a ilhota mais próxima quem ficou na água. */
export function mudarMare(briga: Briga, mare: Mare) {
  briga.mare = mare;
  for (const l of briga.lutadores) if (l.tipo !== 'croc') Object.assign(l, levarParaTerra(l, mare));
}

function maisProximo(de: Ponto, lista: Lutador[]): Lutador | null {
  let melhor: Lutador | null = null;
  for (const l of lista) if (!melhor || distancia(de, l) < distancia(de, melhor) - 1e-9) melhor = l;
  return melhor;
}

function escolherAlvo(briga: Briga, l: Lutador): Lutador | null {
  const inimigos = briga.lutadores.filter((i) => i.lado !== l.lado && !i.bote);
  if (l.tipo === 'croc') {
    const limite = CONFIG.arena.comprimento / 2 - CONFIG.croc.areaDeDefesa;
    const invasores = inimigos.filter((i) => i.z * sinal(l.lado) >= limite);
    return (
      maisProximo(l, invasores.filter((i) => i.provoca && distancia(l, i) <= i.provoca)) ??
      invasores.find((i) => i.id === briga.marcados[l.lado]) ??
      maisProximo(l, invasores)
    );
  }
  const aPe = (de: Ponto, ate: Ponto) => distanciaAndando(de, ate, briga.mare, l.lado === 'rival');
  // Provocação conta a pé: quem está em outro caminho, do outro lado da água, não é puxado.
  const provocador = maisProximo(
    l,
    inimigos.filter((i) => i.provoca && distancia(l, i) <= i.provoca && aPe(l, i) <= i.provoca),
  );
  if (provocador) return provocador;
  const croc = inimigos.find((i) => i.tipo === 'croc') ?? null;
  if (l.diretoNoCroc) return croc;
  const chegada = CONFIG.arena.posicaoCroc[outroLado(l.lado)];
  const noCaminho = (i: Lutador) => {
    const d = distancia(l, i);
    // Quem já está ao alcance apanha, mesmo que esteja atrás.
    if (d - i.raio <= l.alcance) return true;
    return d <= B.visao && aPe(l, i) + aPe(i, chegada) - aPe(l, chegada) <= B.desvioMaximo;
  };
  return maisProximo(l, inimigos.filter(noCaminho)) ?? croc;
}

/** Afasta quem está em cima do outro. Crocs não são empurrados. */
function desgrudar(briga: Briga) {
  const fotos = briga.lutadores.map((l) => ({ x: l.x, z: l.z }));
  briga.lutadores.forEach((l, i) => {
    if (l.tipo === 'croc') return;
    let dx = 0;
    let dz = 0;
    briga.lutadores.forEach((o, j) => {
      if (i === j || o.bote) return;
      const minimo = l.raio + o.raio;
      const d = distancia(fotos[i], fotos[j]);
      if (d >= minimo) return;
      const parte = (minimo - d) * (o.tipo === 'croc' ? 1 : 0.5);
      if (d > 1e-6) {
        dx += ((fotos[i].x - fotos[j].x) / d) * parte;
        dz += ((fotos[i].z - fotos[j].z) / d) * parte;
      } else {
        // Exatamente no mesmo ponto: cada um vai para um lado.
        dx += (l.lado === o.lado ? (i < j ? 1 : -1) : 1) * sinal(l.lado) * parte;
      }
    });
    if (dx || dz) Object.assign(l, empurrar(l, dx, dz, briga.mare, l.lado === 'rival'));
  });
}

export const danoDe = (briga: Briga, l: Lutador) => Math.round(l.dano * briga.forca);

/** Tira vida, contando desvio e escudo. Devolve o dano que valeu, com o que o escudo segurou. */
export function ferir(l: Lutador, dano: number): number {
  if (l.esquiva > 0) return 0;
  const noEscudo = Math.min(l.escudo, dano);
  l.escudo -= noEscudo;
  l.vida = Math.max(0, l.vida - (dano - noEscudo));
  return dano;
}

/** Tira os caídos da arena e vê se a partida acabou. */
export function recolherCaidos(briga: Briga, autores: (l: Lutador) => Lutador[] = () => []): Evento[] {
  const eventos: Evento[] = [];
  for (const l of briga.lutadores) {
    if (l.vida > 0) continue;
    const por = autores(l).map(({ lado, tipo }) => ({ lado, tipo }));
    eventos.push({ tipo: 'caiu', quem: l.id, lado: l.lado, oQue: l.tipo, por });
  }
  if (!eventos.length) return eventos;
  briga.lutadores = briga.lutadores.filter((l) => l.vida > 0);
  const meu = crocDe(briga, 'jogador');
  const rival = crocDe(briga, 'rival');
  if (!meu || !rival) briga.fim = meu ? 'jogador' : rival ? 'rival' : 'empate';
  return eventos;
}

/** Um passo do Bote: vai por baixo da água, morde e volta. Devolve onde ela está e se mordeu. */
function passoDoBote(l: Lutador, alvo: Lutador | undefined, dt: number): { onde: Ponto; mordeu: boolean } {
  const bote = l.bote!;
  const B2 = CONFIG.skills.bote;
  const casa = CONFIG.arena.posicaoCroc[l.lado];
  const presa = alvo && !alvo.bote ? alvo : CONFIG.arena.posicaoCroc[outroLado(l.lado)];
  const ataque = { x: presa.x, z: presa.z + sinal(l.lado) * 1.4 };
  const entre = (a: Ponto, b: Ponto, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  bote.tempo += dt;
  if (bote.fase === 'indo') {
    if (bote.tempo >= B2.ida) Object.assign(bote, { fase: 'mordendo', tempo: 0 });
    return { onde: entre(casa, ataque, Math.min(1, bote.tempo / B2.ida)), mordeu: false };
  }
  if (bote.fase === 'mordendo') {
    const mordeu = bote.tempo >= B2.entreMordidas;
    if (mordeu) {
      bote.tempo = 0;
      if (++bote.mordidas >= B2.mordidas) bote.fase = 'voltando';
    }
    return { onde: ataque, mordeu };
  }
  const t = Math.min(1, bote.tempo / B2.volta);
  if (t >= 1) l.bote = null;
  return { onde: t >= 1 ? { ...casa } : entre(ataque, casa, t), mordeu: false };
}

/** Avança a briga um passo fixo. Todos decidem juntos e os golpes valem ao mesmo tempo. */
export function avancar(briga: Briga): Evento[] {
  if (briga.fim) return [];
  const dt = 1 / B.passosPorSegundo;
  const eventos: Evento[] = [];
  const golpes: { de: Lutador; em: Lutador; dano: number }[] = [];
  const alvos = briga.lutadores.map((l) => (l.atordoado > 0 || l.entrando > 0 || l.bote ? null : escolherAlvo(briga, l)));
  const destinos: Ponto[] = briga.lutadores.map((l, i) => {
    const alvo = alvos[i];
    l.alvo = alvo?.id ?? null;
    if (l.atordoado > 0 || l.entrando > 0) return { x: l.x, z: l.z };
    if (l.bote) {
      const presa = crocDe(briga, outroLado(l.lado));
      const { onde, mordeu } = passoDoBote(l, presa, dt * briga.ritmo);
      if (mordeu && presa) golpes.push({ de: l, em: presa, dano: Math.round(CONFIG.croc.dano * CONFIG.skills.bote.vezesODano * briga.forca) });
      return onde;
    }
    l.recarga = Math.max(0, l.recarga - dt * briga.ritmo);
    if (alvo && distancia(l, alvo) - alvo.raio <= l.alcance) {
      if (l.recarga <= 1e-9) {
        l.recarga = l.golpeACada / (l.esquiva > 0 ? CONFIG.skills.manobra.velocidadeDoGolpe : 1);
        golpes.push({ de: l, em: alvo, dano: danoDe(briga, l) });
      }
      return { x: l.x, z: l.z };
    }
    // Sem alvo, o Croc volta para o lugar e o aliado segue para a ponta do rival.
    const destino = alvo ?? CONFIG.arena.posicaoCroc[l.tipo === 'croc' ? l.lado : outroLado(l.lado)];
    return andar(l, destino, l.velocidade * briga.ritmo * dt, briga.mare, l.lado === 'rival');
  });
  briga.lutadores.forEach((l, i) => {
    l.x = destinos[i].x;
    l.z = destinos[i].z;
  });
  desgrudar(briga);

  for (const g of golpes) {
    g.dano = ferir(g.em, g.dano);
    eventos.push({ tipo: 'golpe', de: g.de.id, em: g.em.id, dano: g.dano });
  }
  for (const l of briga.lutadores) {
    l.entrando = Math.max(0, l.entrando - dt);
    l.atordoado = Math.max(0, l.atordoado - dt);
    l.esquiva = Math.max(0, l.esquiva - dt);
  }
  eventos.push(...recolherCaidos(briga, (l) => golpes.filter((g) => g.em === l && g.dano > 0).map((g) => g.de)));
  return eventos;
}
