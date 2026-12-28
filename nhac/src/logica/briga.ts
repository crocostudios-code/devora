import { CONFIG, type Alcance, type Andar, type CartaId } from '../config';
import type { Mare } from './mare';
import { andar, empurrar } from './navegacao';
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
}

export type Evento =
  | { tipo: 'golpe'; de: number; em: number; dano: number }
  /** por: quem deu os golpes finais. Pode ser mais de um, porque os golpes valem juntos. */
  | { tipo: 'caiu'; quem: number; lado: Lado; oQue: Lutador['tipo']; por: Pick<Lutador, 'lado' | 'tipo'>[] };

export interface Briga {
  mare: Mare;
  lutadores: Lutador[];
  /** Alvo que cada jogador marcou para o seu Croc. */
  marcados: Record<Lado, number | null>;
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
  };
  briga.lutadores.push(lutador);
  return lutador;
}

export function criarBriga(mare: Mare): Briga {
  const briga: Briga = {
    mare,
    lutadores: [],
    marcados: { jogador: null, rival: null },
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
export function colocarAliado(briga: Briga, lado: Lado, carta: CartaId, p: Ponto): Lutador | null {
  if (briga.fim || aliadosDe(briga, lado).length >= B.maxAliados) return null;
  const ficha = CONFIG.cartas[carta];
  const lutador = criarLutador(briga, lado, carta, pontoDeEntrada(briga, lado, p), ficha, B.raioAliado);
  lutador.diretoNoCroc = ficha.diretoNoCroc;
  lutador.provoca = ficha.provoca;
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
  const inimigos = briga.lutadores.filter((i) => i.lado !== l.lado);
  if (l.tipo === 'croc') {
    const limite = CONFIG.arena.comprimento / 2 - CONFIG.croc.areaDeDefesa;
    const invasores = inimigos.filter((i) => i.z * sinal(l.lado) >= limite);
    return (
      maisProximo(l, invasores.filter((i) => i.provoca && distancia(l, i) <= i.provoca)) ??
      invasores.find((i) => i.id === briga.marcados[l.lado]) ??
      maisProximo(l, invasores)
    );
  }
  const provocador = maisProximo(l, inimigos.filter((i) => i.provoca && distancia(l, i) <= i.provoca));
  if (provocador) return provocador;
  const croc = inimigos.find((i) => i.tipo === 'croc') ?? null;
  if (l.diretoNoCroc) return croc;
  return maisProximo(l, inimigos.filter((i) => distancia(l, i) <= B.visao)) ?? croc;
}

/** Afasta quem está em cima do outro. Crocs não são empurrados. */
function desgrudar(briga: Briga) {
  const fotos = briga.lutadores.map((l) => ({ x: l.x, z: l.z }));
  briga.lutadores.forEach((l, i) => {
    if (l.tipo === 'croc') return;
    let dx = 0;
    let dz = 0;
    briga.lutadores.forEach((o, j) => {
      if (i === j) return;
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

/** Avança a briga um passo fixo. Todos decidem juntos e os golpes valem ao mesmo tempo. */
export function avancar(briga: Briga): Evento[] {
  if (briga.fim) return [];
  const dt = 1 / B.passosPorSegundo;
  const eventos: Evento[] = [];
  const alvos = briga.lutadores.map((l) => escolherAlvo(briga, l));
  const golpes: { de: Lutador; em: Lutador; dano: number }[] = [];
  const destinos: Ponto[] = briga.lutadores.map((l, i) => {
    const alvo = alvos[i];
    l.alvo = alvo?.id ?? null;
    l.recarga = Math.max(0, l.recarga - dt);
    if (alvo && distancia(l, alvo) - alvo.raio <= l.alcance) {
      if (l.recarga <= 1e-9) {
        l.recarga = l.golpeACada;
        golpes.push({ de: l, em: alvo, dano: l.dano });
        eventos.push({ tipo: 'golpe', de: l.id, em: alvo.id, dano: l.dano });
      }
      return l;
    }
    const destino = alvo ?? (l.tipo === 'croc' ? CONFIG.arena.posicaoCroc[l.lado] : l);
    return andar(l, destino, l.velocidade * dt, briga.mare, l.lado === 'rival');
  });
  briga.lutadores.forEach((l, i) => {
    l.x = destinos[i].x;
    l.z = destinos[i].z;
  });
  desgrudar(briga);

  for (const g of golpes) g.em.vida = Math.max(0, g.em.vida - g.dano);
  for (const l of briga.lutadores) {
    if (l.vida > 0) continue;
    const por = golpes.filter((g) => g.em === l).map((g) => ({ lado: g.de.lado, tipo: g.de.tipo }));
    eventos.push({ tipo: 'caiu', quem: l.id, lado: l.lado, oQue: l.tipo, por });
  }
  briga.lutadores = briga.lutadores.filter((l) => l.vida > 0);
  const meu = crocDe(briga, 'jogador');
  const rival = crocDe(briga, 'rival');
  if (!meu || !rival) briga.fim = meu ? 'jogador' : rival ? 'rival' : 'empate';
  return eventos;
}
