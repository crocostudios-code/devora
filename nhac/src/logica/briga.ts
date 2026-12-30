import { CONFIG, eCarta, fichaDe, type AliadoId, type Alcance, type Andar, type CartaId } from '../config';
import type { Mare } from './mare';
import { aguaMaisPerto, andar, distanciaAndando, empurrar } from './navegacao';
import { emAgua, emTerra, levarParaTerra, type Ponto } from './terreno';

export type Lado = 'jogador' | 'rival';

export interface Lutador extends Ponto {
  id: number;
  lado: Lado;
  tipo: 'croc' | 'guarita' | AliadoId;
  vida: number;
  vidaMaxima: number;
  dano: number;
  golpeACada: number;
  velocidade: number;
  alcance: number;
  raio: number;
  /** Croc e guaritas: não andam nem são empurrados. */
  fixo: boolean;
  /** Só ataca construção: a guarita ou o Croc. */
  diretoNoCroc: boolean;
  /** Distância em que obriga inimigos a atacá-lo. Zero é não provoca. */
  provoca: number;
  voa: boolean;
  miraNoAr: boolean;
  /** Para onde o gancho está arrastando. Enquanto isso, não age. */
  arrasto: (Ponto & { velocidade: number }) | null;
  /** Aliado de água: nada escondido e sai em botes. */
  nada: boolean;
  /** Fora da água: indo morder, voltando ou encalhado depois de um puxão. Só para quem nada. */
  salto: { fase: 'indo' | 'voltando' | 'encalhado'; tempo: number; agua: Ponto; daqui: Ponto; alvo: number | null } | null;
  /** Segundos até poder puxar de novo. */
  recargaDoPuxao: number;
  /** Segundos até poder bater de novo. */
  recarga: number;
  alvo: number | null;
  /** Número da carta que virou este aliado. */
  carta: number | null;
  /** Segundos até começar a agir, logo depois de cair na arena. */
  entrando: number;
  /** Segundos de briga sem poder agir. */
  atordoado: number;
  /** Segundos andando perdido, sem ver ninguém: a Nina sumiu na frente dele. */
  perdido: number;
  /** Ofuscado: o próximo golpe erra. */
  ofuscado: boolean;
  /** Quem ele escolta, e o lugar dele na formação. */
  lider: { id: number; vaga: number } | null;
  /** Segundos de briga desviando de tudo e batendo mais rápido (Manobra). */
  esquiva: number;
  /** Em quem deu a última trombada: é uma por construção. */
  trombou: number | null;
  /** Em que ponto do embalo está. null é sem embalo nenhum. */
  corrida: { fase: 'andando' | 'girando' | 'embalado'; tempo: number } | null;
  /** Dano que ainda absorve antes de perder vida. */
  escudo: number;
  /** Só durante o Bote: ninguém consegue mirar nela. */
  bote: { fase: 'indo' | 'mordendo' | 'voltando'; tempo: number; mordidas: number } | null;
}

export type Evento =
  /** dano 0 é golpe desviado. */
  | { tipo: 'golpe'; de: number; em: number; dano: number; trombada?: true; respingo?: true }
  | { tipo: 'curou'; de: number; em: number; quanto: number }
  | { tipo: 'puxou'; de: number; quem: number }
  /** Uma magia foi jogada, e cai daqui a pouco. */
  | { tipo: 'lancou'; lado: Lado; magia: CartaId; onde: Ponto }
  | { tipo: 'estourou'; lado: Lado; magia: CartaId; onde: Ponto; em: number[] }
  /** Vai errar o próximo golpe. */
  | { tipo: 'ofuscou'; em: number }
  /** Estava na areia quando a maré subiu. */
  | { tipo: 'afogou'; quem: number }
  /** Ficou mais forte porque alguém caiu. */
  | { tipo: 'cresceu'; quem: number; quanto: number }
  /** por: quem deu os golpes finais. Pode ser mais de um, porque os golpes valem juntos. */
  | { tipo: 'caiu'; quem: number; lado: Lado; oQue: Lutador['tipo']; por: Pick<Lutador, 'lado' | 'tipo'>[] };

export interface Briga {
  mare: Mare;
  lutadores: Lutador[];
  /** Magias jogadas que ainda não caíram. */
  magias: { lado: Lado; tipo: CartaId; onde: Ponto; falta: number }[];
  /** Alvo que cada jogador marcou para o seu Croc. */
  marcados: Record<Lado, number | null>;
  /** Segundos que ainda valem os bônus de dano do Repeteco, para o Croc e para os aliados. */
  reforco: Record<Lado, { croc: number; aliados: number }>;
  /** Multiplica o dano nas guaritas e nos Crocs e os poderes contra eles. Sobe na Fúria. */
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
    fixo: tipo === 'croc' || tipo === 'guarita',
    diretoNoCroc: false,
    provoca: 0,
    voa: false,
    miraNoAr: tipo === 'croc' || tipo === 'guarita',
    arrasto: null,
    nada: false,
    salto: null,
    recargaDoPuxao: 0,
    recarga: 0,
    alvo: null,
    carta: null,
    entrando: 0,
    atordoado: 0,
    perdido: 0,
    ofuscado: false,
    lider: null,
    esquiva: 0,
    trombou: null,
    corrida: null,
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
    magias: [],
    marcados: { jogador: null, rival: null },
    reforco: { jogador: { croc: 0, aliados: 0 }, rival: { croc: 0, aliados: 0 } },
    forca: 1,
    ritmo: 1,
    proximoId: 1,
    fim: null,
  };
  for (const lado of ['jogador', 'rival'] as const) {
    criarLutador(briga, lado, 'croc', CONFIG.arena.posicaoCroc[lado], CONFIG.croc, CONFIG.croc.raio);
    for (const { x, z } of CONFIG.guarita.lugares) {
      criarLutador(briga, lado, 'guarita', { x: x * sinal(lado), z: z * sinal(lado) }, CONFIG.guarita, CONFIG.guarita.raio);
    }
  }
  return briga;
}

export const crocDe = (briga: Briga, lado: Lado) =>
  briga.lutadores.find((l) => l.tipo === 'croc' && l.lado === lado);

/** Quem está na arena por carta, sem contar o que é fixo. */
export type Aliado = Lutador & { tipo: AliadoId };
const eAliado = (l: Lutador): l is Aliado => l.tipo !== 'croc' && l.tipo !== 'guarita';
export const aliadosDe = (briga: Briga, lado: Lado) => briga.lutadores.filter(eAliado).filter((l) => l.lado === lado);

export const guaritasDe = (briga: Briga, lado: Lado) => briga.lutadores.filter((l) => l.tipo === 'guarita' && l.lado === lado);

/** De folga, o Croc não ataca, e os aliados do outro lado não o atacam. As skills ainda acertam. */
export const crocDeFolga = (briga: Briga, lado: Lado) => {
  const { lugares, quedasParaEntrar } = CONFIG.guarita;
  return lugares.length - guaritasDe(briga, lado).length < Math.min(lugares.length, quedasParaEntrar);
};

/** Escondido: ninguém consegue mirar nele. */
export const escondido = (l: Lutador) => l.nada && !l.salto;

/** Quem estava indo pegar este Croc perde ele de vista e anda perdido. */
export function desnortear(briga: Briga, croc: Lutador, segundos: number) {
  for (const l of briga.lutadores) if (l.alvo === croc.id && !l.fixo) l.perdido = segundos;
}

/** Os aliados deste lado que o outro consegue mirar. */
export const miraveisDe = (briga: Briga, lado: Lado) => aliadosDe(briga, lado).filter((l) => !escondido(l));

/** Até onde um voador pode entrar, contando do meio do mapa. */
const LIMITE_DO_VOO = { x: 4.5, z: 8.6 };

/** Onde um aliado entra de verdade: na metade do dono e em chão firme, ou na água se ele nada. */
export function pontoDeEntrada(briga: Briga, lado: Lado, p: Ponto, tipo: AliadoId): Ponto {
  const s = sinal(lado);
  const naMetade = { x: p.x, z: s * Math.max(0, p.z * s) };
  if (fichaDe(tipo).voa) return { x: Math.max(-LIMITE_DO_VOO.x, Math.min(LIMITE_DO_VOO.x, naMetade.x)), z: s * Math.min(LIMITE_DO_VOO.z, naMetade.z * s) };
  if (fichaDe(tipo).nada) return aguaMaisPerto(naMetade, briga.mare, lado === 'rival');
  // Quem cai em cima de uma construção começa já do lado dela.
  for (const o of briga.lutadores) {
    const falta = o.fixo ? o.raio + B.raioAliado - distancia(o, naMetade) : 0;
    if (falta <= 0) continue;
    const d = distancia(o, naMetade);
    const [ux, uz] = d > 1e-6 ? [(naMetade.x - o.x) / d, (naMetade.z - o.z) / d] : [0, -s];
    naMetade.x += ux * falta;
    naMetade.z += uz * falta;
  }
  return levarParaTerra(naMetade, briga.mare);
}

/** Diz se a carta entra exatamente neste ponto do mapa. Fora daqui, ela vai para o lugar certo mais perto. */
export function podeEntrar(lado: Lado, p: Ponto, tipo: AliadoId, mare: Mare): boolean {
  const z = p.z * sinal(lado);
  if (z < 0) return false;
  if (fichaDe(tipo).voa) return Math.abs(p.x) <= LIMITE_DO_VOO.x && z <= LIMITE_DO_VOO.z;
  if (!fichaDe(tipo).nada) return emTerra(p, mare);
  return emAgua(p, mare) && distancia(aguaMaisPerto(p, mare, lado === 'rival'), p) < 0.3;
}

function porAliado(briga: Briga, lado: Lado, tipo: AliadoId, p: Ponto): Lutador {
  const ficha = fichaDe(tipo);
  const lutador = criarLutador(briga, lado, tipo, pontoDeEntrada(briga, lado, p, tipo), ficha, B.raioAliado);
  lutador.diretoNoCroc = ficha.diretoNoCroc;
  lutador.provoca = ficha.provoca;
  lutador.nada = ficha.nada;
  lutador.voa = ficha.voa;
  lutador.miraNoAr = ficha.miraNoAr;
  return lutador;
}

/** Chama patinhos em volta de um ponto. */
export function chamarPatinhos(briga: Briga, lado: Lado, quantos: number, p: Ponto): Lutador[] {
  const s = sinal(lado);
  return Array.from({ length: quantos }, (_, i) => {
    const giro = ((i + 0.5) / quantos) * Math.PI * 2;
    return porAliado(briga, lado, 'patinho', { x: p.x + s * Math.cos(giro) * 0.75, z: p.z + s * Math.sin(giro) * 0.75 });
  });
}

/** Põe um aliado na metade do seu dono, com quem vier junto. Devolve null se a briga já acabou. */
export function colocarAliado(briga: Briga, lado: Lado, carta: CartaId, p: Ponto, idDaCarta: number | null = null): Lutador | null {
  const ficha = CONFIG.cartas[carta];
  if (briga.fim || ficha.magia) return null;
  if (carta === 'patinhos') {
    const bando = chamarPatinhos(briga, lado, ficha.patinhos, p);
    bando[0].carta = idDaCarta;
    return bando[0];
  }
  const lutador = porAliado(briga, lado, carta, p);
  lutador.carta = idDaCarta;
  const patinhos = chamarPatinhos(briga, lado, ficha.patinhos, lutador);
  if (ficha.escolta) patinhos.forEach((l, vaga) => (l.lider = { id: lutador.id, vaga }));
  return lutador;
}

/** Joga uma magia em qualquer lugar da arena. Ela cai depois da espera. */
export function lancarMagia(briga: Briga, lado: Lado, tipo: CartaId, onde: Ponto): Evento {
  briga.magias.push({ lado, tipo, onde: { x: onde.x, z: onde.z }, falta: CONFIG.cartas[tipo].magia!.espera });
  return { tipo: 'lancou', lado, magia: tipo, onde: { x: onde.x, z: onde.z } };
}

/** Em quem a magia pegaria se caísse aqui agora. */
export function atingidosPor(briga: Briga, lado: Lado, tipo: CartaId, onde: Ponto): Lutador[] {
  const m = CONFIG.cartas[tipo].magia!;
  const dentro = briga.lutadores.filter((l) => l.lado !== lado && !l.bote && (m.noFundo || !escondido(l)) && distancia(l, onde) - l.raio <= m.raio);
  if (m.quantos) dentro.sort((a, b) => b.vida - a.vida || a.id - b.id).splice(m.quantos);
  if (!m.eletrizaAgua || !emAgua(onde, briga.mare)) return dentro;
  // A água conduz: todo bicho do mar leva, menos o que está encalhado no seco.
  const noMar = briga.lutadores.filter((l) => l.lado !== lado && l.nada && l.salto?.fase !== 'encalhado' && !dentro.includes(l));
  return [...dentro, ...noMar];
}

function cairMagias(briga: Briga, dt: number): Evento[] {
  const eventos: Evento[] = [];
  for (const g of briga.magias) {
    g.falta -= dt;
    if (g.falta > 1e-9) continue;
    const m = CONFIG.cartas[g.tipo].magia!;
    const em = atingidosPor(briga, g.lado, g.tipo, g.onde);
    for (const l of em) {
      const passou = ferir(l, Math.round(l.fixo ? m.dano * m.naConstrucao * briga.forca : m.dano));
      if (passou) l.atordoado = Math.max(l.atordoado, m.atordoa);
    }
    eventos.push({ tipo: 'estourou', lado: g.lado, magia: g.tipo, onde: g.onde, em: em.map((l) => l.id) });
  }
  briga.magias = briga.magias.filter((g) => g.falta > 1e-9);
  return eventos;
}

/** Muda a maré. Quem estava na areia quando ela subiu se afoga. */
export function mudarMare(briga: Briga, mare: Mare): Evento[] {
  briga.mare = mare;
  const eventos: Evento[] = [];
  const r = B.raioAliado;
  for (const l of briga.lutadores) {
    if (l.fixo || l.voa) continue;
    if (l.nada) {
      const agua = aguaMaisPerto(l.salto?.agua ?? l, mare, l.lado === 'rival');
      if (l.salto) l.salto.agua = agua;
      else if (distancia(l, agua) > 1e-6) l.arrasto = { ...agua, velocidade: B.velocidade.rapido };
      continue;
    }
    // Quem está com um pé na ilhota ou na ponte se salva.
    const seSalva = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([x, z]) => emTerra({ x: l.x + x, z: l.z + z }, mare));
    if (seSalva) {
      const firme = levarParaTerra(l.arrasto ?? l, mare);
      if (distancia(l, firme) > 1e-6) l.arrasto = { ...firme, velocidade: l.arrasto?.velocidade ?? B.velocidade.rapido };
    } else {
      l.vida = 0;
      eventos.push({ tipo: 'afogou', quem: l.id });
    }
  }
  return [...eventos, ...recolherCaidos(briga)];
}

function maisProximo(de: Ponto, lista: Lutador[]): Lutador | null {
  let melhor: Lutador | null = null;
  for (const l of lista) if (!melhor || distancia(de, l) < distancia(de, melhor) - 1e-9) melhor = l;
  return melhor;
}

function escolherAlvo(briga: Briga, l: Lutador): Lutador | null {
  const inimigos = briga.lutadores.filter((i) => i.lado !== l.lado && !i.bote && !escondido(i) && (!i.voa || l.miraNoAr));
  if (l.fixo) {
    if (l.tipo === 'croc' && crocDeFolga(briga, l.lado)) return null;
    // Do lugar dele, só interessa quem está ao alcance.
    const perto = inimigos.filter((i) => distancia(l, i) - i.raio <= l.alcance);
    return (
      maisProximo(l, perto.filter((i) => i.provoca && distancia(l, i) <= i.provoca)) ??
      perto.find((i) => i.id === briga.marcados[l.lado]) ??
      maisProximo(l, perto)
    );
  }
  const lider = l.lider && briga.lutadores.find((o) => o.id === l.lider!.id);
  if (lider) {
    // De escolta: ataca quem chega perto do líder, ou no que ele estiver batendo.
    const { alcance } = CONFIG.escolta;
    const perto = inimigos.filter((i) => !i.fixo && distancia(lider, i) <= alcance && distanciaAndando(l, i, briga.mare, l.lado === 'rival') <= alcance * 2);
    const doLider = inimigos.find((i) => i.id === lider.alvo && distancia(lider, i) - i.raio <= lider.alcance + 0.3);
    return maisProximo(l, perto) ?? doLider ?? null;
  }
  const semCroc = crocDeFolga(briga, outroLado(l.lado));
  const construcoes = inimigos.filter((i) => i.fixo && !(semCroc && i.tipo === 'croc'));
  // Lá de cima ninguém provoca ele, e em bola não se enxerga nada: vai na construção mais perto.
  if (l.voa && l.diretoNoCroc) return maisProximo(l, construcoes);
  const outros = inimigos.filter((i) => !i.fixo);
  if (l.nada) {
    // Só interessa quem dá para morder sem sair de perto da água.
    const aoAlcance = (i: Lutador) => distancia(aguaMaisPerto(i, briga.mare, l.lado === 'rival'), i) - i.raio <= l.alcance;
    const perto = outros.filter((i) => distancia(l, i) <= B.perseguicao && aoAlcance(i));
    return (
      maisProximo(l, perto.filter((i) => i.provoca && distancia(l, i) <= i.provoca)) ??
      maisProximo(l, perto) ??
      maisProximo(l, construcoes.filter(aoAlcance))
    );
  }
  const aPe = (de: Ponto, ate: Ponto) => l.voa ? distancia(de, ate) : distanciaAndando(de, ate, briga.mare, l.lado === 'rival');
  // Provocação conta a pé: quem está em outro caminho, do outro lado da água, não é puxado.
  const provocador = maisProximo(
    l,
    outros.filter((i) => {
      return i.provoca > 0 && distancia(l, i) <= i.provoca && aPe(l, i) <= i.provoca;
    }),
  );
  if (provocador && !embaloDe(l)) return provocador;
  let melhor: Lutador | null = null;
  let menor = Infinity;
  for (const i of construcoes) {
    const d = aPe(l, i) - i.raio;
    if (d < menor - 1e-6) {
      menor = d;
      melhor = i;
    }
  }
  if (l.diretoNoCroc) return melhor;
  // Vai no aliado rival mais perto. Sem nenhum por perto, segue para a construção.
  menor = B.perseguicao;
  for (const i of outros) {
    if (distancia(l, i) > menor) continue;
    const d = aPe(l, i);
    if (d < menor - 1e-6) {
      menor = d;
      melhor = i;
    }
  }
  return melhor;
}

const embaloDe = (l: Lutador) => (eAliado(l) ? fichaDe(l.tipo).embalo : null);
const embalado = (l: Lutador) => l.corrida?.fase === 'embalado';

/** A que velocidade vai agora, contando o embalo. */
export const velocidadeAgora = (l: Lutador) =>
  l.corrida?.fase === 'girando' ? 0 : l.velocidade * (embalado(l) ? embaloDe(l)!.vezes : 1);

/** Dá um passo no embalo de quem tem, e devolve a velocidade. Quem pega embalo muda de fase conforme o tempo passa. falta é a distância até o alvo. */
export function pegarEmbalo(l: Lutador, falta: number, dt: number): number {
  const e = embaloDe(l);
  if (!e || (falta < e.minimo && !l.corrida)) return l.velocidade;
  l.corrida ??= { fase: 'andando', tempo: 0 };
  const c = l.corrida;
  c.tempo += dt;
  if (c.fase === 'andando' && c.tempo >= e.anda) {
    // Já está quase lá: bate sem rodar.
    if (falta < e.minimo) return l.velocidade;
    Object.assign(c, { fase: 'girando', tempo: 0 });
  } else if (c.fase === 'girando' && c.tempo >= e.gira) Object.assign(c, { fase: 'embalado', tempo: 0 });
  return velocidadeAgora(l);
}

/** Afasta aos poucos quem está em cima do outro. Crocs e guaritas não são empurrados, e quem voa só esbarra em quem voa. */
function desgrudar(briga: Briga) {
  const fotos = briga.lutadores.map((l) => ({ x: l.x, z: l.z }));
  briga.lutadores.forEach((l, i) => {
    if (l.fixo || l.nada || l.arrasto) return;
    let dx = 0;
    let dz = 0;
    // A torre não cede: contra ela, a volta desconta também o passo que a pessoa deu.
    let [fx, fz] = [0, 0];
    briga.lutadores.forEach((o, j) => {
      // Quem escolta abre caminho para o líder: se o empurrasse, travaria os dois na ponte.
      if (i === j || o.bote || o.nada || o.voa !== l.voa || o.lider?.id === l.id) return;
      const minimo = l.raio + o.raio;
      const d = distancia(fotos[i], fotos[j]);
      if (d >= minimo) return;
      if (o.fixo && d > 1e-6) {
        fx += ((fotos[i].x - fotos[j].x) / d) * (minimo - d);
        fz += ((fotos[i].z - fotos[j].z) / d) * (minimo - d);
        return;
      }
      // Em bola, ninguém o desvia: os outros é que saem da frente.
      if (embalado(l) && !embalado(o)) return;
      const parte = (minimo - d) * (embalado(o) && !embalado(l) ? 1 : 0.5);
      if (d > 1e-6) {
        dx += ((fotos[i].x - fotos[j].x) / d) * parte;
        dz += ((fotos[i].z - fotos[j].z) / d) * parte;
      } else {
        // Exatamente no mesmo ponto: cada um vai para um lado.
        dx += (l.lado === o.lado ? (i < j ? 1 : -1) : 1) * sinal(l.lado) * parte;
      }
    });
    const freio = Math.min(1, B.velocidadeDoEmpurrao / B.passosPorSegundo / Math.max(1e-6, Math.hypot(dx, dz)));
    const teto = (velocidadeAgora(l) * briga.ritmo + B.velocidadeDoEmpurrao) / B.passosPorSegundo;
    const parede = Math.min(1, teto / Math.max(1e-6, Math.hypot(fx, fz)));
    [dx, dz] = [dx * freio + fx * parede, dz * freio + fz * parede];
    if (!dx && !dz) return;
    Object.assign(l, l.voa ? { x: l.x + dx, z: l.z + dz } : empurrar(l, dx, dz, briga.mare, l.lado === 'rival'));
  });
}

/** Dano do golpe agora, com os bônus de quem está na arena e do Repeteco. A Fúria só pesa contra guarita e Croc. */
export function danoDe(briga: Briga, l: Lutador, em?: Lutador): number {
  const D = CONFIG.skills.repeteco;
  const reforco = briga.reforco[l.lado];
  let dano = l.dano;
  if (l.tipo === 'croc') dano += reforco.croc > 0 ? D.famiranhaDano : 0;
  else if (eAliado(l)) {
    dano += reforco.aliados > 0 ? D.coachmingoDano : 0;
    // Dois Coachmingos não somam: vale o melhor.
    dano += Math.max(0, ...aliadosDe(briga, l.lado).map((o) => (o === l ? 0 : fichaDe(o.tipo).inspira)));
  }
  return Math.round(dano * (em?.fixo ? briga.forca : 1));
}

/** Quantas vezes mais rápido bate agora. A Manobra apressa o Croc e também os aliados e as guaritas dele. */
function pressaDe(briga: Briga, l: Lutador): number {
  const { velocidadeDoGolpe, velocidadeDosAliados } = CONFIG.skills.manobra;
  if (l.tipo === 'croc') return l.esquiva > 0 ? velocidadeDoGolpe : 1;
  return (crocDe(briga, l.lado)?.esquiva ?? 0) > 0 ? velocidadeDosAliados : 1;
}

/** Começa a arrastar alguém para perto de um ponto. Quem nada fica encalhado no seco. */
export function puxar(briga: Briga, quem: Lutador, ate: Ponto, folga: number) {
  const d = distancia(quem, ate);
  if (d > folga) {
    const p = { x: ate.x + ((quem.x - ate.x) / d) * folga, z: ate.z + ((quem.z - ate.z) / d) * folga };
    quem.arrasto = { ...(quem.nada || quem.voa ? p : levarParaTerra(p, briga.mare)), velocidade: B.velocidadeDoPuxao };
  }
  if (quem.nada) quem.salto = { fase: 'encalhado', tempo: 0, agua: { ...ate }, daqui: { ...ate }, alvo: null };
}

/** O Peligancho é pescador: fisga primeiro quem vive na água, mesmo escondido. Sem peixe, puxa o mais longe ao alcance. */
function escolherPuxado(briga: Briga, l: Lutador, alcance: number): Lutador | null {
  let melhor: Lutador | null = null;
  let maior = l.alcance + B.raioAliado;
  for (const i of aliadosDe(briga, outroLado(l.lado))) {
    const d = distancia(l, i);
    // Peixe vale mais que qualquer distância.
    const nota = d + (i.nada ? 100 : 0);
    if (d <= alcance && !i.arrasto && d > l.alcance + B.raioAliado && nota > maior + 1e-6) {
      maior = nota;
      melhor = i;
    }
  }
  return melhor;
}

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
  const quedas = eventos.filter((e) => e.tipo === 'caiu' && eCarta(e.oQue)).length;
  for (const l of quedas ? briga.lutadores : []) {
    if (!eAliado(l)) continue;
    const ficha = fichaDe(l.tipo);
    const quanto = Math.min(ficha.danoPorQueda * quedas, ficha.dano + ficha.tetoPorQueda - l.dano);
    if (quanto <= 0) continue;
    l.dano += quanto;
    eventos.push({ tipo: 'cresceu', quem: l.id, quanto });
  }
  const meu = crocDe(briga, 'jogador');
  const rival = crocDe(briga, 'rival');
  if (!meu || !rival) briga.fim = meu ? 'jogador' : rival ? 'rival' : 'empate';
  return eventos;
}

/** Um passo do Bote: some, aparece atrás do outro Croc, morde, some e volta. Devolve onde ela está e se mordeu. */
function passoDoBote(l: Lutador, alvo: Lutador | undefined, dt: number): { onde: Ponto; mordeu: boolean } {
  const bote = l.bote!;
  const { ida, volta, entreMordidas, mordidas } = CONFIG.skills.bote;
  const casa = { ...CONFIG.arena.posicaoCroc[l.lado] };
  const s = sinal(l.lado);
  const presa = alvo ?? CONFIG.arena.posicaoCroc[outroLado(l.lado)];
  // Atrás e um pouco de lado, para dar para ver.
  const atras = { x: presa.x + s * 0.85, z: presa.z - s * 0.45 };
  bote.tempo += dt;
  if (bote.fase === 'indo') {
    if (bote.tempo < ida) return { onde: casa, mordeu: false };
    Object.assign(bote, { fase: 'mordendo', tempo: 0 });
    return { onde: atras, mordeu: false };
  }
  if (bote.fase === 'mordendo') {
    const mordeu = bote.tempo >= entreMordidas;
    if (mordeu) {
      bote.tempo = 0;
      if (++bote.mordidas >= mordidas) bote.fase = 'voltando';
    }
    return { onde: atras, mordeu };
  }
  if (bote.tempo < volta) return { onde: atras, mordeu: false };
  l.bote = null;
  return { onde: casa, mordeu: false };
}

/** Um passo do bote de quem nada: sai da água, morde e volta. Devolve onde está e quem mordeu. */
function passoDoSalto(briga: Briga, l: Lutador, dt: number): { onde: Ponto; mordido: Lutador | null } {
  const s = l.salto!;
  const { ida, volta, encalhado } = CONFIG.salto;
  const aqui = { x: l.x, z: l.z };
  const voltar = () => Object.assign(s, { fase: 'voltando', tempo: 0, daqui: aqui });
  const entre = (a: Ponto, b: Ponto, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  s.tempo += dt;
  if (s.fase === 'encalhado') {
    if (s.tempo >= encalhado) {
      s.agua = aguaMaisPerto(l, briga.mare, l.lado === 'rival');
      voltar();
    }
    return { onde: aqui, mordido: null };
  }
  if (s.fase === 'indo') {
    const alvo = briga.lutadores.find((i) => i.id === s.alvo && !i.bote);
    if (!alvo) {
      voltar();
      return { onde: aqui, mordido: null };
    }
    const d = Math.max(1e-6, distancia(s.agua, alvo));
    const junto = entre(alvo, s.agua, Math.min(1, (alvo.raio + l.raio) / d));
    const t = Math.min(1, s.tempo / ida);
    const onde = entre(s.agua, junto, t);
    if (t < 1) return { onde, mordido: null };
    Object.assign(s, { fase: 'voltando', tempo: 0, daqui: onde });
    return { onde, mordido: alvo };
  }
  const t = Math.min(1, s.tempo / volta);
  const onde = entre(s.daqui, s.agua, t);
  if (t >= 1) l.salto = null;
  return { onde, mordido: null };
}

/** Avança a briga um passo fixo. Todos decidem juntos e os golpes valem ao mesmo tempo. */
export function avancar(briga: Briga): Evento[] {
  if (briga.fim) return [];
  const dt = 1 / B.passosPorSegundo;
  const eventos: Evento[] = [];
  const golpes: { de: Lutador; em: Lutador; dano: number; trombada?: boolean; respingo?: boolean }[] = [];
  const puxoes: { de: Lutador; quem: Lutador }[] = [];
  const alvos = briga.lutadores.map((l) => (l.atordoado > 0 || l.perdido > 0 || l.entrando > 0 || l.arrasto || l.bote || l.salto ? null : escolherAlvo(briga, l)));
  const destinos: Ponto[] = briga.lutadores.map((l, i) => {
    const alvo = alvos[i];
    l.alvo = alvo?.id ?? null;
    // Quem é travado, puxado ou perde o alvo perde o embalo e começa de novo.
    if (l.atordoado > 0 || l.perdido > 0 || l.arrasto) l.corrida = null;
    if (l.arrasto) {
      const falta = distancia(l, l.arrasto);
      const t = Math.min(1, l.arrasto.velocidade / B.passosPorSegundo / Math.max(1e-6, falta));
      const onde = { x: l.x + (l.arrasto.x - l.x) * t, z: l.z + (l.arrasto.z - l.z) * t };
      if (t >= 1) l.arrasto = null;
      return onde;
    }
    if (l.atordoado > 0 || l.entrando > 0) return { x: l.x, z: l.z };
    if (l.perdido > 0 && !l.bote) {
      if (l.fixo || l.salto) return { x: l.x, z: l.z };
      // Roda sem rumo, procurando quem sumiu.
      const giro = l.perdido * 3 + l.id * 2;
      const rumo = { x: l.x + Math.cos(giro), z: l.z + Math.sin(giro) };
      const pouco = l.velocidade * 0.4 * dt;
      if (l.voa) return { x: l.x + Math.cos(giro) * pouco, z: l.z + Math.sin(giro) * pouco };
      return andar(l, rumo, pouco, briga.mare, l.lado === 'rival', l.nada ? 'agua' : 'terra');
    }
    if (l.bote) {
      const presa = crocDe(briga, outroLado(l.lado));
      const { onde, mordeu } = passoDoBote(l, presa, dt * briga.ritmo);
      if (mordeu && presa) golpes.push({ de: l, em: presa, dano: Math.round(CONFIG.croc.dano * CONFIG.skills.bote.vezesODano * briga.forca) });
      return onde;
    }
    l.recarga = Math.max(0, l.recarga - dt * briga.ritmo);
    if (l.salto) {
      l.alvo = l.salto.alvo;
      const { onde, mordido } = passoDoSalto(briga, l, dt * briga.ritmo);
      if (mordido) golpes.push({ de: l, em: mordido, dano: danoDe(briga, l, mordido) });
      return onde;
    }
    const ficha = eAliado(l) ? fichaDe(l.tipo) : null;
    if (ficha?.puxaACada) {
      l.recargaDoPuxao = Math.max(0, l.recargaDoPuxao - dt * briga.ritmo);
      const quem = l.recargaDoPuxao <= 1e-9 ? escolherPuxado(briga, l, ficha.alcanceDoPuxao) : null;
      if (quem) {
        l.recargaDoPuxao = ficha.puxaACada;
        puxoes.push({ de: l, quem });
      }
    }
    if (alvo && distancia(l, alvo) - alvo.raio <= l.alcance) {
      l.corrida = null;
      if (l.recarga <= 1e-9) {
        l.recarga = l.golpeACada / pressaDe(briga, l);
        const aqui = { x: l.x, z: l.z };
        if (l.nada) l.salto = { fase: 'indo', tempo: 0, agua: aqui, daqui: aqui, alvo: alvo.id };
        else {
          // Chega embalado: o primeiro golpe no Croc ou na guarita leva a trombada junto.
          const tromba = alvo.fixo && ficha && l.trombou !== alvo.id ? ficha.trombada : 0;
          if (tromba) l.trombou = alvo.id;
          const vezes = alvo.nada && ficha ? ficha.contraPeixe : 1;
          golpes.push({ de: l, em: alvo, dano: danoDe(briga, l, alvo) * vezes + Math.round(tromba * briga.forca), trombada: tromba > 0 });
          if (ficha?.area) {
            for (const o of briga.lutadores) {
              if (o === alvo || o.lado === l.lado || o.bote || escondido(o) || (o.fixo && crocDeFolga(briga, o.lado) && o.tipo === 'croc')) continue;
              if (distancia(o, alvo) - o.raio <= ficha.area) golpes.push({ de: l, em: o, dano: danoDe(briga, l, o), respingo: true });
            }
          }
        }
      }
      return { x: l.x, z: l.z };
    }
    if (l.fixo) return { x: l.x, z: l.z };
    // Sem alvo, quem escolta volta para a formação, e os outros seguem para a ponta do rival.
    const lider = l.lider && !alvo ? briga.lutadores.find((o) => o.id === l.lider!.id) : null;
    if (lider) {
      const [x, z] = CONFIG.escolta.lugares[l.lider!.vaga % CONFIG.escolta.lugares.length];
      const s = sinal(l.lado);
      const vaga = { x: lider.x + x * s, z: lider.z + z * s };
      const d = distancia(l, vaga);
      // Já está no lugar: acompanha no passo do líder.
      return d < 0.03 ? { x: l.x, z: l.z } : andar(l, vaga, Math.min(d, l.velocidade * briga.ritmo * dt), briga.mare, l.lado === 'rival');
    }
    const destino = alvo ?? CONFIG.arena.posicaoCroc[outroLado(l.lado)];
    const quanto = pegarEmbalo(l, alvo ? distancia(l, alvo) - alvo.raio - l.alcance : Infinity, dt * briga.ritmo) * briga.ritmo * dt;
    if (l.voa) {
      const d = Math.max(1e-6, distancia(l, destino));
      return { x: l.x + ((destino.x - l.x) / d) * Math.min(d, quanto), z: l.z + ((destino.z - l.z) / d) * Math.min(d, quanto) };
    }
    return andar(l, destino, quanto, briga.mare, l.lado === 'rival', l.nada ? 'agua' : 'terra');
  });
  briga.lutadores.forEach((l, i) => {
    l.x = destinos[i].x;
    l.z = destinos[i].z;
  });
  // Os dois lados puxam ao mesmo tempo, cada um para onde o outro estava.
  for (const [i, ate] of puxoes.map(({ de }) => ({ x: de.x, z: de.z })).entries()) {
    const { de, quem } = puxoes[i];
    puxar(briga, quem, ate, B.raioAliado * 2 + 0.1);
    eventos.push({ tipo: 'puxou', de: de.id, quem: quem.id });
  }
  desgrudar(briga);

  // Quem está ofuscado erra tudo que bateu neste passo, e a vista volta.
  const cegos = new Set(golpes.filter((g) => g.de.ofuscado).map((g) => g.de));
  for (const l of cegos) l.ofuscado = false;
  for (const g of golpes) {
    g.dano = cegos.has(g.de) ? 0 : ferir(g.em, g.dano);
    if (g.dano && eAliado(g.de) && fichaDe(g.de.tipo).ofusca && g.em.tipo !== 'croc' && !g.em.ofuscado) {
      g.em.ofuscado = true;
      eventos.push({ tipo: 'ofuscou', em: g.em.id });
    }
    eventos.push({ tipo: 'golpe', de: g.de.id, em: g.em.id, dano: g.dano, ...(g.trombada && { trombada: true }), ...(g.respingo && { respingo: true }) });
  }
  for (const { de, dano } of golpes) {
    const cura = dano && eAliado(de) ? fichaDe(de.tipo).cura : 0;
    if (!cura) continue;
    const machucados = aliadosDe(briga, de.lado).filter((l) => l.vida > 0 && l.vida < l.vidaMaxima);
    const parte = (l: Lutador) => l.vida / l.vidaMaxima;
    const pior = machucados.sort((a, b) => parte(a) - parte(b) || a.id - b.id)[0];
    if (!pior) continue;
    const quanto = Math.min(cura, pior.vidaMaxima - pior.vida);
    pior.vida += quanto;
    eventos.push({ tipo: 'curou', de: de.id, em: pior.id, quanto });
  }
  for (const l of briga.lutadores) {
    l.entrando = Math.max(0, l.entrando - dt);
    l.atordoado = Math.max(0, l.atordoado - dt);
    l.perdido = Math.max(0, l.perdido - dt);
    l.esquiva = Math.max(0, l.esquiva - dt);
  }
  for (const r of Object.values(briga.reforco)) {
    r.croc = Math.max(0, r.croc - dt);
    r.aliados = Math.max(0, r.aliados - dt);
  }
  eventos.push(...cairMagias(briga, dt));
  eventos.push(...recolherCaidos(briga, (l) => golpes.filter((g) => g.em === l && g.dano > 0).map((g) => g.de)));
  return eventos;
}
