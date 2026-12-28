import { CONFIG } from '../config';
import type { Mare } from './mare';
import { emTerra, type Ponto } from './terreno';

/**
 * Caminhos por terra, em uma grade de quadradinhos.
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

const mapas = new Map<Mare, Mapa>();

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

function mapaDa(mare: Mare): Mapa {
  let mapa = mapas.get(mare);
  if (!mapa) {
    const livre = Array.from({ length: COLUNAS * LINHAS }, (_, i) => emTerra(centro(i), mare));
    mapa = { livre, vizinhos: livre.map((_, i) => vizinhosLivres(livre, i)), firmes: new Map(), distancias: new Map() };
    mapas.set(mare, mapa);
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
    const celula = celulaDe({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    if (celula < 0 || !mapa.livre[celula]) return false;
  }
  return true;
}

const girar = (p: Ponto, girado: boolean): Ponto => (girado ? { x: -p.x, z: -p.z } : { x: p.x, z: p.z });

/** Anda de p em direção ao destino, sem sair da terra. Devolve a nova posição. */
export function andar(p: Ponto, destino: Ponto, quanto: number, mare: Mare, girado: boolean): Ponto {
  const mapa = mapaDa(mare);
  const daqui = girar(p, girado);
  const ate = girar(destino, girado);
  let rumo = ate;
  if (!linhaLivre(mapa, daqui, ate)) {
    const chegada = celulaFirme(mapa, ate);
    const d = distanciasAte(mapa, chegada);
    let celula = celulaFirme(mapa, daqui);
    rumo = centro(celula);
    for (let i = 0; i < VISTA_A_FRENTE && celula !== chegada; i++) {
      let proxima = celula;
      for (const v of mapa.vizinhos[celula]) if (d[v.celula] < d[proxima]) proxima = v.celula;
      if (proxima === celula) break;
      celula = proxima;
      // Mira no ponto mais distante que dá para ver em linha reta, para não andar em zigue-zague.
      if (linhaLivre(mapa, daqui, centro(celula))) rumo = centro(celula);
    }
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

/** Pontos do caminho até o destino, para mostrar na tela antes de soltar a carta. */
export function rota(p: Ponto, destino: Ponto, passo: number, mare: Mare, girado: boolean): Ponto[] {
  const pontos: Ponto[] = [];
  let atual = p;
  while (Math.hypot(destino.x - atual.x, destino.z - atual.z) > passo && pontos.length < 80) {
    atual = andar(atual, destino, passo, mare, girado);
    pontos.push(atual);
  }
  return pontos;
}
