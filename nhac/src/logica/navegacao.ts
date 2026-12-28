import { CONFIG } from '../config';
import type { Mare } from './mare';
import { emAgua, emTerra, type Ponto } from './terreno';

/**
 * Caminhos por terra ou por água, em uma grade de quadradinhos.
 * Para cada destino, guarda a distância andando de todos os quadradinhos até ele.
 *
 * O mapa gira 180° sobre si mesmo. Quem é do rival consulta o mapa girado, e assim
 * os dois lados andam exatamente do mesmo jeito.
 */
const TAMANHO = 0.25;
const COLUNAS = Math.round(CONFIG.arena.largura / TAMANHO);
const LINHAS = Math.round(CONFIG.arena.comprimento / TAMANHO);
const VISTA_A_FRENTE = 14;

const VIZINHOS = [-1, 0, 1].flatMap((dl) =>
  [-1, 0, 1].filter((dc) => dl || dc).map((dc) => ({ dl, dc, custo: Math.hypot(dl, dc) })),
);

interface Mapa {
  livre: boolean[];
  vizinhos: { celula: number; custo: number }[][];
  /** Para cada quadradinho, o firme mais perto dele. Calculado quando alguém precisa. */
  firmes: Map<number, number>;
  distancias: Map<number, Float32Array>;
}

export type Meio = 'terra' | 'agua';

const mapas: Record<Meio, Partial<Record<Mare, Mapa>>> = { terra: {}, agua: {} };

function centro(celula: number): Ponto {
  return {
    x: ((celula % COLUNAS) + 0.5 - COLUNAS / 2) * TAMANHO,
    z: (Math.floor(celula / COLUNAS) + 0.5 - LINHAS / 2) * TAMANHO,
  };
}

function celulaDe(p: Ponto): number {
  const c = Math.floor(p.x / TAMANHO + COLUNAS / 2);
  const l = Math.floor(p.z / TAMANHO + LINHAS / 2);
  return c < 0 || l < 0 || c >= COLUNAS || l >= LINHAS ? -1 : l * COLUNAS + c;
}

/** Só o maior pedaço de água: na maré baixa, a areia separa as beiradas, e de lá não se chega a ninguém. */
function maiorPedaco(livre: boolean[]): boolean[] {
  let maior: number[] = [];
  const visto = new Set<number>();
  livre.forEach((ok, inicio) => {
    if (!ok || visto.has(inicio)) return;
    const pedaco = [inicio];
    visto.add(inicio);
    for (let i = 0; i < pedaco.length; i++) {
      for (const { celula } of vizinhosLivres(livre, pedaco[i])) {
        if (visto.has(celula)) continue;
        visto.add(celula);
        pedaco.push(celula);
      }
    }
    if (pedaco.length > maior.length) maior = pedaco;
  });
  const dentro = new Set(maior);
  return livre.map((_, i) => dentro.has(i));
}

function mapaDa(mare: Mare, meio: Meio = 'terra'): Mapa {
  let mapa = mapas[meio][mare];
  if (!mapa) {
    const serve = meio === 'agua' ? emAgua : emTerra;
    const bruto = Array.from({ length: COLUNAS * LINHAS }, (_, i) => serve(centro(i), mare));
    const livre = meio === 'agua' ? maiorPedaco(bruto) : bruto;
    mapa = { livre, vizinhos: livre.map((_, i) => vizinhosLivres(livre, i)), firmes: new Map(), distancias: new Map() };
    mapas[meio][mare] = mapa;
  }
  return mapa;
}

function vizinhosLivres(livre: boolean[], celula: number) {
  const c = celula % COLUNAS;
  const l = Math.floor(celula / COLUNAS);
  const serve = (cc: number, ll: number) =>
    cc >= 0 && ll >= 0 && cc < COLUNAS && ll < LINHAS && livre[ll * COLUNAS + cc];
  // Na diagonal, os dois lados precisam estar livres, para ninguém cortar pela água.
  return VIZINHOS.filter(({ dl, dc }) => serve(c + dc, l + dl) && serve(c + dc, l) && serve(c, l + dl)).map(
    ({ dl, dc, custo }) => ({ celula: celula + dl * COLUNAS + dc, custo }),
  );
}

function distanciasAte(mapa: Mapa, destino: number): Float32Array {
  const pronta = mapa.distancias.get(destino);
  if (pronta) return pronta;
  const d = new Float32Array(mapa.livre.length).fill(Infinity);
  d[destino] = 0;
  const fila = [destino];
  // A fila pode rever um quadradinho quando acha um caminho mais curto até ele.
  for (let i = 0; i < fila.length; i++) {
    const atual = fila[i];
    for (const v of mapa.vizinhos[atual]) {
      const nova = d[atual] + v.custo;
      if (nova < d[v.celula] - 1e-4) {
        d[v.celula] = nova;
        fila.push(v.celula);
      }
    }
  }
  mapa.distancias.set(destino, d);
  return d;
}

/** Quadradinho firme mais perto de p. */
function celulaFirme(mapa: Mapa, p: Ponto): number {
  const direta = celulaDe(p);
  if (direta >= 0 && mapa.livre[direta]) return direta;
  const guardada = mapa.firmes.get(direta);
  if (guardada !== undefined) return guardada;
  const origem = direta < 0 ? p : centro(direta);
  let melhor = -1;
  let menor = Infinity;
  mapa.livre.forEach((livre, i) => {
    if (!livre) return;
    const c = centro(i);
    const d = Math.hypot(c.x - origem.x, c.z - origem.z);
    if (d < menor) {
      menor = d;
      melhor = i;
    }
  });
  if (direta >= 0) mapa.firmes.set(direta, melhor);
  return melhor;
}

function linhaLivre(mapa: Mapa, a: Ponto, b: Ponto): boolean {
  const passos = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (TAMANHO / 2));
  for (let i = 1; i <= passos; i++) {
    const t = i / passos;
    // A mesma conta de celulaDe, sem criar um ponto a cada passo: isto roda o tempo todo.
    const c = Math.floor((a.x + (b.x - a.x) * t) / TAMANHO + COLUNAS / 2);
    const l = Math.floor((a.z + (b.z - a.z) * t) / TAMANHO + LINHAS / 2);
    if (c < 0 || l < 0 || c >= COLUNAS || l >= LINHAS || !mapa.livre[l * COLUNAS + c]) return false;
  }
  return true;
}

const girar = (p: Ponto, girado: boolean): Ponto => (girado ? { x: -p.x, z: -p.z } : { x: p.x, z: p.z });

/** O ponto de água mais perto, para onde quem nada pode ir. */
export function aguaMaisPerto(p: Ponto, mare: Mare, girado: boolean): Ponto {
  const mapa = mapaDa(mare, 'agua');
  const daqui = girar(p, girado);
  const celula = celulaDe(daqui);
  if (celula >= 0 && mapa.livre[celula]) return { x: p.x, z: p.z };
  return girar(centro(celulaFirme(mapa, daqui)), girado);
}

/** Anda de p em direção ao destino, sem sair da terra (ou da água). Devolve a nova posição. */
export function andar(p: Ponto, destino: Ponto, quanto: number, mare: Mare, girado: boolean, meio: Meio = 'terra'): Ponto {
  const mapa = mapaDa(mare, meio);
  const daqui = girar(p, girado);
  const ate = girar(destino, girado);
  let rumo = ate;
  if (!linhaLivre(mapa, daqui, ate)) {
    const chegada = celulaFirme(mapa, ate);
    const d = distanciasAte(mapa, chegada);
    let celula = celulaFirme(mapa, daqui);
    const trilha = [celula];
    for (let i = 0; i < VISTA_A_FRENTE && celula !== chegada; i++) {
      let proxima = celula;
      for (const v of mapa.vizinhos[celula]) if (d[v.celula] < d[proxima]) proxima = v.celula;
      if (proxima === celula) break;
      celula = proxima;
      trilha.push(celula);
    }
    // Mira no ponto mais distante que dá para ver em linha reta, para não andar em zigue-zague.
    let i = trilha.length - 1;
    while (i > 0 && !linhaLivre(mapa, daqui, centro(trilha[i]))) i--;
    rumo = centro(trilha[i]);
  }
  const dx = rumo.x - daqui.x;
  const dz = rumo.z - daqui.z;
  const falta = Math.hypot(dx, dz);
  if (falta < 1e-6) return { ...p };
  const t = Math.min(1, quanto / falta);
  return girar({ x: daqui.x + dx * t, z: daqui.z + dz * t }, girado);
}

/** Desloca p se o ponto novo for firme; senão, tenta só um dos eixos. */
export function empurrar(p: Ponto, dx: number, dz: number, mare: Mare, girado: boolean): Ponto {
  const mapa = mapaDa(mare);
  for (const [ex, ez] of [[dx, dz], [dx, 0], [0, dz]]) {
    const novo = { x: p.x + ex, z: p.z + ez };
    const celula = celulaDe(girar(novo, girado));
    if (celula >= 0 && mapa.livre[celula]) return novo;
  }
  return p;
}

/** Distância a pé entre dois pontos, contornando a água. */
export function distanciaAndando(p: Ponto, destino: Ponto, mare: Mare, girado: boolean): number {
  const mapa = mapaDa(mare);
  const daqui = girar(p, girado);
  const ate = girar(destino, girado);
  if (linhaLivre(mapa, daqui, ate)) return Math.hypot(ate.x - daqui.x, ate.z - daqui.z);
  return distanciasAte(mapa, celulaFirme(mapa, ate))[celulaFirme(mapa, daqui)] * TAMANHO;
}
