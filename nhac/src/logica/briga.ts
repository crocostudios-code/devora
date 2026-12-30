import { CONFIG, eCarta, fichaDe, type AliadoId, type Alcance, type Andar, type CartaId } from '../config';
import type { Mare } from './mare';
import { aguaMaisPerto, andar, distanciaAndando, empurrar } from './navegacao';
import { emTerra, levarParaTerra, type Ponto } from './terreno';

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
  /** Segundos de briga desviando de tudo e batendo mais rápido (Manobra). */
  esquiva: number;
  /** Em quem deu a última trombada: é uma por construção. */
  trombou: number | null;
  /** Dano que ainda absorve antes de perder vida. */
  escudo: number;
  /** Só durante o Bote: ninguém consegue mirar nela. */
  bote: { fase: 'indo' | 'mordendo' | 'voltando'; tempo: number; mordidas: number } | null;
}

export type Evento =
  /** dano 0 é golpe desviado. */
  | { tipo: 'golpe'; de: number; em: number; dano: number; trombada?: true }
  | { tipo: 'curou'; de: number; em: number; quanto: number }
  | { tipo: 'puxou'; de: number; quem: number }
  /** Estava na areia quando a maré subiu. */
  | { tipo: 'afogou'; quem: number }
  /** Ficou mais forte porque alguém caiu. */
  | { tipo: 'cresceu'; quem: number; quanto: number }
  /** por: quem deu os golpes finais. Pode ser mais de um, porque os golpes valem juntos. */
  | { tipo: 'caiu'; quem: number; lado: Lado; oQue: Lutador['tipo']; por: Pick<Lutador, 'lado' | 'tipo'>[] };

export interface Briga {
  mare: Mare;
  lutadores: Lutador[];
  /** Alvo que cada jogador marcou para o seu Croc. */
  marcados: Record<Lado, number | null>;
  /** Segundos que ainda valem os bônus de dano do Repeteco, para o Croc e para os aliados. */
  reforco: Record<Lado, { croc: number; aliados: number }>;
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
    esquiva: 0,
    trombou: null,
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

/** Dormindo, o Croc não ataca, e os aliados do outro lado não o atacam. As skills ainda acertam. */
export const crocDorme = (briga: Briga, lado: Lado) => {
  const { lugares, quedasParaAcordar } = CONFIG.guarita;
  return lugares.length - guaritasDe(briga, lado).length < Math.min(lugares.length, quedasParaAcordar);
};

/** Escondido: ninguém consegue mirar nele. */
export const escondido = (l: Lutador) => l.nada && !l.salto;

/** Os aliados deste lado que o outro consegue mirar. */
export const miraveisDe = (briga: Briga, lado: Lado) => aliadosDe(briga, lado).filter((l) => !escondido(l));

/** Onde um aliado entra de verdade: na metade do dono e em chão firme, ou na água se ele nada. */
export function pontoDeEntrada(briga: Briga, lado: Lado, p: Ponto, tipo: AliadoId): Ponto {
  const s = sinal(lado);
  const naMetade = { x: p.x, z: s * Math.max(0, p.z * s) };
  if (fichaDe(tipo).voa) return { x: Math.max(-4.5, Math.min(4.5, naMetade.x)), z: s * Math.min(8.6, naMetade.z * s) };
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
  if (briga.fim) return null;
  const lutador = porAliado(briga, lado, carta, p);
  lutador.carta = idDaCarta;
  chamarPatinhos(briga, lado, CONFIG.cartas[carta].patinhos, lutador);
  return lutador;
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
    if (l.tipo === 'croc' && crocDorme(briga, l.lado)) return null;
    // Do lugar dele, só interessa quem está ao alcance.
    const perto = inimigos.filter((i) => distancia(l, i) - i.raio <= l.alcance);
    return (
      maisProximo(l, perto.filter((i) => i.provoca && distancia(l, i) <= i.provoca)) ??
      perto.find((i) => i.id === briga.marcados[l.lado]) ??
      maisProximo(l, perto)
    );
  }
  const semCroc = crocDorme(briga, outroLado(l.lado));
  const construcoes = inimigos.filter((i) => i.fixo && !(semCroc && i.tipo === 'croc'));
  // Lá de cima ninguém provoca ele: vai na construção mais perto.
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
    outros.filter((i) => i.provoca && distancia(l, i) <= i.provoca && aPe(l, i) <= i.provoca),
  );
  if (provocador) return provocador;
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
      if (i === j || o.bote || o.nada || o.voa !== l.voa) return;
      const minimo = l.raio + o.raio;
      const d = distancia(fotos[i], fotos[j]);
      if (d >= minimo) return;
      if (o.fixo && d > 1e-6) {
        fx += ((fotos[i].x - fotos[j].x) / d) * (minimo - d);
        fz += ((fotos[i].z - fotos[j].z) / d) * (minimo - d);
        return;
      }
      const parte = (minimo - d) * 0.5;
      if (d > 1e-6) {
        dx += ((fotos[i].x - fotos[j].x) / d) * parte;
        dz += ((fotos[i].z - fotos[j].z) / d) * parte;
      } else {
        // Exatamente no mesmo ponto: cada um vai para um lado.
        dx += (l.lado === o.lado ? (i < j ? 1 : -1) : 1) * sinal(l.lado) * parte;
      }
    });
    const freio = Math.min(1, B.velocidadeDoEmpurrao / B.passosPorSegundo / Math.max(1e-6, Math.hypot(dx, dz)));
    const teto = (l.velocidade * briga.ritmo + B.velocidadeDoEmpurrao) / B.passosPorSegundo;
    const parede = Math.min(1, teto / Math.max(1e-6, Math.hypot(fx, fz)));
    [dx, dz] = [dx * freio + fx * parede, dz * freio + fz * parede];
    if (!dx && !dz) return;
    Object.assign(l, l.voa ? { x: l.x + dx, z: l.z + dz } : empurrar(l, dx, dz, briga.mare, l.lado === 'rival'));
  });
}

/** Dano do golpe agora, com os bônus de quem está na arena, do Repeteco e da Fúria. */
export function danoDe(briga: Briga, l: Lutador): number {
  const D = CONFIG.skills.repeteco;
  const reforco = briga.reforco[l.lado];
  let dano = l.dano;
  if (l.tipo === 'croc') dano += reforco.croc > 0 ? D.famiranhaDano : 0;
  else if (eAliado(l)) {
    dano += reforco.aliados > 0 ? D.coachmingoDano : 0;
    for (const o of aliadosDe(briga, l.lado)) if (o !== l) dano += fichaDe(o.tipo).inspira;
  }
  return Math.round(dano * briga.forca);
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
    const quanto = eAliado(l) ? fichaDe(l.tipo).danoPorQueda * quedas : 0;
    if (!quanto) continue;
    l.dano += quanto;
    eventos.push({ tipo: 'cresceu', quem: l.id, quanto });
  }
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
  const golpes: { de: Lutador; em: Lutador; dano: number; trombada?: boolean }[] = [];
  const puxoes: { de: Lutador; quem: Lutador }[] = [];
  const alvos = briga.lutadores.map((l) => (l.atordoado > 0 || l.entrando > 0 || l.arrasto || l.bote || l.salto ? null : escolherAlvo(briga, l)));
  const destinos: Ponto[] = briga.lutadores.map((l, i) => {
    const alvo = alvos[i];
    l.alvo = alvo?.id ?? null;
    if (l.arrasto) {
      const falta = distancia(l, l.arrasto);
      const t = Math.min(1, l.arrasto.velocidade / B.passosPorSegundo / Math.max(1e-6, falta));
      const onde = { x: l.x + (l.arrasto.x - l.x) * t, z: l.z + (l.arrasto.z - l.z) * t };
      if (t >= 1) l.arrasto = null;
      return onde;
    }
    if (l.atordoado > 0 || l.entrando > 0) return { x: l.x, z: l.z };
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
      if (mordido) golpes.push({ de: l, em: mordido, dano: danoDe(briga, l) });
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
      if (l.recarga <= 1e-9) {
        l.recarga = l.golpeACada / pressaDe(briga, l);
        const aqui = { x: l.x, z: l.z };
        if (l.nada) l.salto = { fase: 'indo', tempo: 0, agua: aqui, daqui: aqui, alvo: alvo.id };
        else {
          // Chega embalado: o primeiro golpe no Croc ou na guarita leva a trombada junto.
          const tromba = alvo.fixo && ficha && l.trombou !== alvo.id ? ficha.trombada : 0;
          if (tromba) l.trombou = alvo.id;
          const vezes = alvo.nada && ficha ? ficha.contraPeixe : 1;
          golpes.push({ de: l, em: alvo, dano: danoDe(briga, l) * vezes + Math.round(tromba * briga.forca), trombada: tromba > 0 });
        }
      }
      return { x: l.x, z: l.z };
    }
    if (l.fixo) return { x: l.x, z: l.z };
    // Sem alvo, segue para a ponta do rival.
    const destino = alvo ?? CONFIG.arena.posicaoCroc[outroLado(l.lado)];
    const quanto = l.velocidade * briga.ritmo * dt;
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

  for (const g of golpes) {
    g.dano = ferir(g.em, g.dano);
    eventos.push({ tipo: 'golpe', de: g.de.id, em: g.em.id, dano: g.dano, ...(g.trombada && { trombada: true }) });
  }
  for (const { de } of golpes) {
    const cura = eAliado(de) ? Math.round(fichaDe(de.tipo).cura * briga.forca) : 0;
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
    l.esquiva = Math.max(0, l.esquiva - dt);
  }
  for (const r of Object.values(briga.reforco)) {
    r.croc = Math.max(0, r.croc - dt);
    r.aliados = Math.max(0, r.aliados - dt);
  }
  eventos.push(...recolherCaidos(briga, (l) => golpes.filter((g) => g.em === l && g.dano > 0).map((g) => g.de)));
  return eventos;
}
