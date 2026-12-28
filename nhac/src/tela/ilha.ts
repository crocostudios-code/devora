import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config';
import { CONTORNOS, JUNCOS, type Contorno } from './contorno';
import { ruido, RUIDO_GLSL, sorteador } from './ruido';

const RAIO = CONFIG.tela.raioDaPlataforma;
export type Medidas = [number, number, number];
type Sorte = () => number;

/** Largura da borda de pedra. */
const BORDA = 0.27;

/**
 * Bloco de quinas chanfradas, um pouco torto. As quinas saem mais claras, como pedra gasta,
 * e a parte de baixo mais escura. posicionar leva cada vértice para o lugar dele no mapa.
 */
export function bloco(
  [l, a, p]: Medidas,
  chanfro: number,
  cor: THREE.ColorRepresentation,
  posicionar: (v: THREE.Vector3) => void,
  { torto = 0.02, semente = 0, musgo = 0 } = {},
): THREE.BufferGeometry {
  // Caixa dividida no comprimento, para poder curvar, com uma linha a um chanfro de cada quina.
  const partes = Math.max(3, 2 + Math.round(l / 0.12));
  const cru = new THREE.BoxGeometry(l, a, p, partes, 3, 3);
  const linha = (u: number, inteiro: number, n: number) => {
    const i = Math.round((u / inteiro + 0.5) * n);
    if (i === 0 || i === n) return (Math.sign(u) * inteiro) / 2;
    return -inteiro / 2 + chanfro + ((i - 1) / (n - 2)) * (inteiro - 2 * chanfro);
  };
  const cantos = cru.attributes.position;
  for (let i = 0; i < cantos.count; i++) {
    const q = [linha(cantos.getX(i), l, partes), linha(cantos.getY(i), a, 3), linha(cantos.getZ(i), p, 3)];
    const naPonta = q.map((u, k) => Math.abs(u) > [l, a, p][k] / 2 - 1e-6);
    const quantas = naPonta.filter(Boolean).length;
    const corte = quantas > 2 ? chanfro * 0.55 : quantas > 1 ? chanfro * 0.42 : 0;
    cantos.setXYZ(i, ...(q.map((u, k) => (naPonta[k] ? u - Math.sign(u) * corte : u)) as Medidas));
  }
  cru.deleteAttribute('uv');
  cru.deleteAttribute('normal');
  const geo = mergeVertices(cru, 1e-4);
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const musgos = new Float32Array(pos.count);
  const base = new THREE.Color(cor);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const alto = v.y / a + 0.5;
    const naQuina = Math.abs(v.y) > a / 2 - 1e-3 ? 0 : 1;
    const luz = (0.42 + alto * 0.58) * (naQuina && alto > 0.6 ? 1.3 : 1);
    cores.set([base.r * luz, base.g * luz, base.b * luz], i * 3);
    musgos[i] = musgo * (v.z < 0 ? 1 : 0.62) * (0.4 + alto * 0.6);
    const n = (k: number) => (ruido(v.x * 3 + semente, v.y * 3 + k, v.z * 3) - 0.5) * 2 * torto;
    v.set(v.x + n(1), v.y + n(5), v.z + n(9));
    posicionar(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  geo.setAttribute('musgo', new THREE.BufferAttribute(musgos, 1));
  return toCreasedNormals(geo, 0.6);
}

/** Dobra um bloco reto para acompanhar a beirada da ilha. z negativo é para dentro. */
function seguirBorda({ naBorda }: Contorno, s: number, recuo: number, y: number, giro = 0) {
  return (v: THREE.Vector3) => {
    const b = naBorda(s - v.x);
    const fora = v.z - recuo + v.x * giro;
    v.set(b.x + b.nx * fora, v.y + y, b.z + b.nz * fora);
  };
}

/** Pedra ou metal pintados à mão: manchas, musgo por cima e escorrido nos lados, tudo calculado no desenho. */
export function materialPintado(tipo: 'pedra' | 'metal' | 'madeira') {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: tipo === 'metal' ? 0.62 : 0.95,
    metalness: tipo === 'metal' ? 0.15 : 0,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float musgo;\nvarying float vMusgo;\nvarying vec3 vOnde;\nvarying vec3 vCima;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMusgo = musgo;\nvOnde = position;\nvCima = normal;');
    const pedra = `
      float grande = ruido(vOnde * vec3(2.3, 2.3, 2.3));
      float fino = ruido(vOnde * vec3(9.0, 13.0, 9.0));
      diffuseColor.rgb *= 0.78 + grande * 0.3 + fino * 0.16;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 0.92, 0.72), smoothstep(0.5, 0.8, ruido(vOnde * 1.7 + 7.0)) * 0.7);
      // Rachaduras finas.
      float racha = abs(ruido(vOnde * 4.0 + 20.0) - 0.5);
      diffuseColor.rgb *= 1.0 - smoothstep(0.018, 0.004, racha) * 0.35 * step(0.55, grande) * step(0.1, vMusgo);
      // Musgo em cima, e escorrendo pelos lados.
      float topo = smoothstep(0.35, 0.8, vCima.y);
      // As laterais ficam na sombra, e descem do marrom ao quase preto.
      diffuseColor.rgb *= mix(mix(0.2, 0.66, smoothstep(-0.4, 0.04, vOnde.y)), 1.12, topo);
      float escorre = ruido(vec3(vOnde.x * 7.0, vOnde.y * 1.3, vOnde.z * 7.0));
      float verde = mix(smoothstep(0.52, 0.6, escorre + vOnde.y * 0.9 + 0.12), smoothstep(0.42, 0.56, fino * 0.45 + grande * 0.55), topo) * vMusgo;
      vec3 tomDoMusgo = mix(vec3(0.16, 0.19, 0.025), vec3(0.42, 0.46, 0.05), fino * 0.6 + topo * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, tomDoMusgo, clamp(verde, 0.0, 1.0) * 0.9);`;
    const metal = `
      float grande = ruido(vOnde * 4.2);
      float fino = ruido(vOnde * vec3(16.0, 11.0, 16.0));
      float escorre = ruido(vec3(vOnde.x * 11.0, vOnde.y * 1.6, vOnde.z * 11.0));
      vec3 laranja = mix(vec3(0.33, 0.085, 0.022), vec3(0.68, 0.2, 0.04), fino);
      vec3 marrom = vec3(0.13, 0.045, 0.02);
      vec3 ferrugem = mix(laranja, marrom, smoothstep(0.45, 0.7, grande) * 0.8);
      // Restos de tinta cinza no meio da ferrugem.
      ferrugem = mix(ferrugem, vec3(0.2, 0.17, 0.16), smoothstep(0.52, 0.62, ruido(vOnde * 6.5 + 30.0)) * 0.7);
      // Quanto mais cinza a peça, menos ferrugem ela tem.
      float cinza = 1.0 - smoothstep(0.02, 0.12, diffuseColor.r - diffuseColor.b);
      float onde = mix(1.0, smoothstep(0.55, 0.68, grande * 0.6 + fino * 0.4), cinza);
      float luz = dot(diffuseColor.rgb, vec3(0.333));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.82 + fino * 0.3), ferrugem * (0.45 + luz * 3.2), onde);
      diffuseColor.rgb = mix(diffuseColor.rgb, marrom, smoothstep(0.5, 0.75, escorre) * 0.75 * (1.0 - smoothstep(0.4, 0.8, vCima.y)));`;
    const madeira = `
      float grande = ruido(vOnde * 3.1);
      float fino = ruido(vOnde * 12.0);
      // Veios ao longo da tábua: musgo guarda para que lado ela corre.
      float veio = ruido(vec3(vVeio.x * 1.6, vVeio.y * 24.0, grande * 2.0));
      diffuseColor.rgb *= 0.66 + veio * 0.42 + grande * 0.26;
      diffuseColor.rgb *= 1.0 - smoothstep(0.62, 0.7, ruido(vec3(vVeio.x * 0.9, vVeio.y * 34.0, 4.0))) * 0.4;`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVeio;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 rumo = vec2(cos(musgo), sin(musgo));\nvVeio = vec2(dot(position.xz, rumo), dot(position.xz, vec2(-rumo.y, rumo.x)) + position.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vVeio;\nvarying float vMusgo;\nvarying vec3 vOnde;\nvarying vec3 vCima;\n${RUIDO_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${{ pedra, metal, madeira }[tipo]}
        // Molhado e com limo perto da água.
        float molhado = smoothstep(-0.12, -0.5, vOnde.y + (fino - 0.5) * 0.12);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.46, 0.4), molhado * 0.8);`,
      );
  };
  // Cada tipo tem o seu desenho: sem isto o three usaria um só para os dois.
  m.customProgramCacheKey = () => tipo;
  return m;
}

/** O que muda de uma ilha para a outra. */
export interface Receita {
  id: string;
  semente: number;
  /** Tamanho da pintura do chão, e pontos por unidade. */
  solo: { x: number; z: number; nitidez: number };
  /** Raios da mancha de terra: esquerda, direita, frente e trás. */
  terra: [number, number, number, number];
  chapas: { x: number; frente: boolean; l: number; p: number; aba?: number; grade?: number; miolo?: boolean; y?: number; recuo?: number }[];
  tufos: number[][];
  /** Só a casa de um Croc tem plataforma, bandeiras e lanternas. */
  bandeira?: 'azul' | 'vermelha';
}

/** Perto do caminho do meio não nasce capim, e a borda baixa para a ponte passar. */
function naPonte(x: number, z: number, folga = 0.62) {
  const meio = CONFIG.arena.caminhos.find((c) => !c.lateral)!.pontos;
  return meio.slice(1).some(([bx, bz], n) => {
    const [ax, az] = meio[n];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < folga;
  });
}

/** Pinta a grama e a terra vistas de cima, com pinceladas sorteadas. */
function pintarSolo(sorte: Sorte, { solo: SOLO, terra: raios, bandeira }: Receita, k: Contorno) {
  const { naBorda, volta: VOLTA, distancia: distanciaDaIlha, forma } = k;
  const CASA = { x: forma.x, z: forma.z - 0.1 * Math.sign(forma.z) };
  if (!bandeira) CASA.z = forma.z;
  const minimo = bandeira ? RAIO + 0.1 : 0.45;
  const E = SOLO.nitidez / 200;
  const area = (SOLO.x * SOLO.z) / 30.24;
  const c = document.createElement('canvas');
  c.width = SOLO.x * SOLO.nitidez;
  c.height = SOLO.z * SOLO.nitidez;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const U = SOLO.nitidez;
  const px = (x: number, z: number) => [(x - forma.x + SOLO.x / 2) * U, (z - forma.z + SOLO.z / 2) * U] as const;
  const deVolta = (u: number, v: number) => [u / U - SOLO.x / 2 + forma.x, v / U - SOLO.z / 2 + forma.z] as const;
  const um = (lista: string[]) => lista[Math.floor(sorte() * lista.length)];

  g.fillStyle = '#9fa02f';
  g.fillRect(0, 0, c.width, c.height);
  // Pinceladas largas e depois finas. O tom segue manchas grandes.
  const verdes = [['#6d7d22', '#7b8a25', '#64731e'], ['#9aa42d', '#a5ab31', '#8f9b2a'], ['#c5c13c', '#d3ca48', '#b9ba36']];
  for (const [quantas, tamanho, forca] of [[900, 34, 0.35], [2600, 15, 0.4], [3800, 7, 0.45]]) {
    for (let n = 0; n < quantas * area; n++) {
      const [u, v] = [sorte() * c.width, sorte() * c.height];
      const [x, z] = deVolta(u, v);
      const tom = ruido(x * 1.3 + 5, z * 2.1) * 0.95 + sorte() * 0.26 + Math.min(0.12, -distanciaDaIlha(x, z) * 0.15) - 0.05;
      g.globalAlpha = forca;
      g.fillStyle = um(verdes[tom < 0.42 ? 0 : tom < 0.68 ? 1 : 2]);
      g.beginPath();
      g.ellipse(u, v, E * tamanho * (0.6 + sorte()), E * tamanho * (0.3 + sorte() * 0.3), (sorte() - 0.5) * 1.2, 0, 7);
      g.fill();
    }
  }

  // Terra clara: um losango largo de beirada rasgada, que desce até a frente e sobe até a ponte.
  const terra = (folga: number, semente: number) => {
    g.beginPath();
    for (let n = 0; n <= 260; n++) {
      const a = (n / 260) * Math.PI * 2;
      const [co, se] = [Math.cos(a), Math.sin(a)];
      const [rx, rz] = [co < 0 ? raios[0] : raios[1], se > 0 ? raios[2] : raios[3]];
      const r = 1 / ((Math.abs(co) / rx) ** 1.25 + (Math.abs(se) / rz) ** 1.25) ** (1 / 1.25);
      // Dentes largos na horizontal, como capim avançando sobre a terra.
      const dente = (ruido(co * 3.2 + 9, se * 7 + 4, semente) - 0.5) * 0.7 + (ruido(co * 9, se * 19, semente + 2) - 0.5) * 0.3 + (ruido(co * 24, se * 50, semente + 5) - 0.5) * 0.12;
      const raio = Math.max(minimo, r + dente * (bandeira ? 1 : 0.6) + folga);
      const [u, v] = px(CASA.x + co * raio, CASA.z + se * raio);
      if (n) g.lineTo(u, v);
      else g.moveTo(u, v);
    }
    g.closePath();
    g.fill();
  };
  for (const [folga, cor, forca] of [[0.09, '#8f8a2c', 0.55], [0.05, '#b39a45', 0.8], [0, '#d6ab62', 1], [-0.1, '#e2ba74', 0.8], [-0.34, '#ecc887', 0.75]] as const) {
    g.globalAlpha = forca;
    g.fillStyle = cor;
    terra(folga, folga < -0.1 ? 6 : 2);
  }
  for (let n = 0; n < 900 * area; n++) {
    const a = sorte() * Math.PI * 2;
    const r = bandeira ? RAIO + sorte() * 0.75 : sorte() * 0.7;
    const [u, v] = px(CASA.x + Math.cos(a) * r * 1.15, CASA.z + Math.sin(a) * r * 0.85);
    g.globalAlpha = 0.16;
    g.fillStyle = um(['#f7d294', '#c98f4c', '#d79f58', '#f2c685']);
    g.beginPath();
    g.ellipse(u, v, E * (6 + sorte() * 24), E * (2 + sorte() * 5), (sorte() - 0.5) * 0.5, 0, 7);
    g.fill();
  }

  // Risquinhos de capim e florzinhas claras.
  for (let n = 0; n < 1500 * area; n++) {
    const [u, v] = [sorte() * c.width, sorte() * c.height];
    const p = g.getImageData(u, v, 1, 1).data;
    if (p[0] > 200 && p[1] < p[0] * 0.93) continue;
    g.globalAlpha = 0.5;
    g.strokeStyle = um(['#d8cf55', '#6f7a1f', '#c5be45']);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(u, v);
    g.lineTo(u + (sorte() - 0.5) * 8, v - 6 - sorte() * 9);
    g.stroke();
  }

  // Sombra macia no encontro com a borda e em volta da plataforma.
  g.globalAlpha = 1;
  const contorno = new Path2D();
  for (let s = 0; s < VOLTA; s += 0.05) {
    const b = naBorda(s);
    const [u, v] = px(b.x - b.nx * BORDA, b.z - b.nz * BORDA);
    if (s) contorno.lineTo(u, v);
    else contorno.moveTo(u, v);
  }
  contorno.closePath();
  for (const [grossura, forca] of [[0.42, 0.1], [0.26, 0.14], [0.12, 0.25]]) {
    g.strokeStyle = `rgba(52,58,10,${forca})`;
    g.lineWidth = grossura * U;
    g.stroke(contorno);
  }
  for (const [grossura, forca] of bandeira ? [[0.22, 0.12], [0.1, 0.22]] : []) {
    g.strokeStyle = `rgba(110,62,24,${forca})`;
    g.lineWidth = grossura * U;
    g.beginPath();
    g.arc(...px(CASA.x, CASA.z), RAIO * U, 0, 7);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function criarSolo(sorte: Sorte, receita: Receita, k: Contorno) {
  const { naBorda, volta: VOLTA, forma: F } = k;
  const SOLO = receita.solo;
  const forma = new THREE.Shape();
  for (let s = 0, n = 0; s < VOLTA; s += 0.08, n++) {
    const b = naBorda(s);
    const [x, y] = [b.x - b.nx * 0.12, -(b.z - b.nz * 0.12)];
    if (n) forma.lineTo(x, y);
    else forma.moveTo(x, y);
  }
  const geo = new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, (p.getX(i) - F.x) / SOLO.x + 0.5, 0.5 - (p.getZ(i) - F.z) / SOLO.z);
  }
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: pintarSolo(sorte, receita, k), roughness: 1 }));
}

/** Tufos de capim de folhas curvas, escuras no pé e claras na ponta. */
export class Capim {
  private pos: number[] = [];
  private cor: number[] = [];
  constructor(private sorte: Sorte) {}

  folha(x: number, y: number, z: number, alto: number, grosso: number, giro: number, tomba: number, pe: string, ponta: string) {
    const [c0, c1] = [new THREE.Color(pe), new THREE.Color(ponta)];
    const [cx, cz] = [Math.cos(giro), Math.sin(giro)];
    // A folha fica de frente para a câmera, senão some quando está de lado.
    const partes = [0, 0.35, 0.7, 1].map((t) => {
      const fora = tomba * t * t * alto;
      const meia = (grosso * (1 - t ** 1.6)) / 2;
      const h = y + alto * (t - 0.18 * tomba * t * t);
      return { e: [x + cx * fora - meia, h, z + cz * fora], d: [x + cx * fora + meia, h, z + cz * fora], c: c0.clone().lerp(c1, t) };
    });
    for (let n = 1; n < partes.length; n++) {
      const [a, b] = [partes[n - 1], partes[n]];
      // A frente da folha tem que olhar para a câmera, senão ela escurece.
      const deCostas = (b.e[1] - a.e[1]) * 0.81 < (b.e[2] - a.e[2]) * 0.58;
      const ordem = [[a.e, a.c], [a.d, a.c], [b.d, b.c], [a.e, a.c], [b.d, b.c], [b.e, b.c]] as const;
      for (const [p, c] of deCostas ? [...ordem].reverse() : ordem) {
        this.pos.push(...p);
        this.cor.push(c.r, c.g, c.b);
      }
    }
  }

  tufo(x: number, z: number, tamanho: number, folhas = 9, y = 0) {
    const s = this.sorte;
    for (let n = 0; n < folhas; n++) {
      const giro = (n / folhas) * Math.PI * 2 + s();
      const claro = s() < 0.5;
      this.folha(
        x + (s() - 0.5) * 0.09 * tamanho, y - 0.01, z + (s() - 0.5) * 0.07 * tamanho,
        (0.1 + s() * 0.12) * tamanho, 0.062 * tamanho, giro, 0.4 + s() * 0.8,
        claro ? '#5a6f1a' : '#3a5214', claro ? '#aeb83a' : '#74892a',
      );
    }
  }

  malha() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.cor, 3));
    // Todas olham para cima: a luz fica macia, igual à do chão.
    const cima = new Float32Array(this.pos.length);
    for (let i = 1; i < cima.length; i += 3) cima[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(cima, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.castShadow = true;
    return m;
  }
}

/** Bandeira azul rasgada na ponta, com dobras. A forma e as dobras vêm de um desenho feito aqui. */
function panoDaBandeira(cor: 'azul' | 'vermelha') {
  const [clara, media, escura, dobra, luz, fio] = cor === 'azul'
    ? ['#2f8af0', '#1c6fdc', '#1353b4', '#1557ba', '#4ba0f7', 'rgba(10,46,110,.55)']
    : ['#f0503c', '#dc3323', '#ac2016', '#b8261a', '#f76f58', 'rgba(110,16,8,.55)'];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.beginPath();
  for (const [i, [x, y]] of [
    [0, 4], [70, 22], [140, 40], [205, 50], [256, 54], [222, 66], [236, 76], [196, 78], [168, 92], [206, 100], [186, 110],
    [228, 126], [170, 130], [120, 134], [60, 138], [0, 150],
  ].entries()) {
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.save();
  g.clip();
  const d = g.createLinearGradient(0, 0, 0, 160);
  d.addColorStop(0, clara);
  d.addColorStop(0.55, media);
  d.addColorStop(1, escura);
  g.fillStyle = d;
  g.fillRect(0, 0, 256, 160);
  for (const [x, l, cor] of [[34, 26, dobra], [92, 20, luz], [128, 30, dobra], [186, 22, luz]] as const) {
    g.globalAlpha = 0.55;
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + l, 0);
    g.lineTo(x + l * 0.4 + 24, 160);
    g.lineTo(x + 18, 160);
    g.fill();
  }
  g.restore();
  g.lineWidth = 3;
  g.strokeStyle = fio;
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function halo() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,170,60,.4)');
  d.addColorStop(0.3, 'rgba(255,150,40,.22)');
  d.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Peças do mapa inteiro, juntadas no fim para o celular desenhar tudo de uma vez. */
export interface Pecas {
  pedras: THREE.BufferGeometry[];
  metais: THREE.BufferGeometry[];
  madeiras: THREE.BufferGeometry[];
}

/** Uma ilha inteira: borda de pedras, chapas, chão pintado e capim. A casa do Croc tem ainda plataforma, bandeiras e lanternas. */
export function criarIlha(receita: Receita, { pedras, metais, madeiras: madeira }: Pecas) {
  const k = CONTORNOS[receita.id];
  const { naBorda, bordaEm, volta: VOLTA } = k;
  const CASA = CONFIG.arena.ilhotas.find((i) => i.id === receita.id)!;
  const { bandeira: corDaBandeira } = receita;
  const doJogador = receita.id === 'jogador';
  const grupo = new THREE.Group();
  const sorte = sorteador(receita.semente);
  const capim = new Capim(sorte);

  // Borda: pedras separadas, cada uma com o seu tamanho e a sua altura.
  const tons = ['#98826f', '#8a7362', '#a48f7b', '#7f6a5a', '#917b68', '#9c8a76'];
  for (let s = 0; s < VOLTA - 0.2; ) {
    let l = 0.44 + sorte() * 0.5;
    // Onde a ilha faz curva fechada, as pedras são menores.
    const vira = Math.acos(Math.min(1, naBorda(s).nx * naBorda(s + l).nx + naBorda(s).nz * naBorda(s + l).nz));
    if (vira > 0.42) l = Math.max(0.26, (l * 0.42) / vira);
    if (VOLTA - s - l < 0.4) l = VOLTA - s;
    const pe = naBorda(s + l / 2);
    const topo = naPonte(pe.x, pe.z, 0.66) ? -0.03 : 0.035 + sorte() * 0.055;
    const a = 0.9;
    pedras.push(
      bloco([l - 0.022, a, BORDA + sorte() * 0.05], 0.055, tons[Math.floor(sorte() * tons.length)],
        seguirBorda(k, s + l / 2, BORDA / 2 + sorte() * 0.02, topo - a / 2, (sorte() - 0.5) * 0.05),
        { torto: 0.028, semente: s * 7, musgo: 0.7 + sorte() * 0.7 }),
    );
    s += l;
  }
  // Fundo escuro atrás das juntas.
  const miolo: number[] = [];
  for (let s = 0; s < VOLTA; s += 0.15) {
    const [p, q] = [naBorda(s), naBorda(s + 0.15)].map((b) => [b.x - b.nx * 0.07, b.z - b.nz * 0.07]);
    miolo.push(p[0], -0.01, p[1], q[0], -0.9, q[1], p[0], -0.9, p[1], p[0], -0.01, p[1], q[0], -0.01, q[1], q[0], -0.9, q[1]);
  }
  const geoMiolo = new THREE.BufferGeometry();
  geoMiolo.setAttribute('position', new THREE.Float32BufferAttribute(miolo, 3));
  grupo.add(new THREE.Mesh(geoMiolo, new THREE.MeshBasicMaterial({ color: 0x2a2415, side: THREE.DoubleSide })));

  // Chapas de ferro presas na borda, com rebites.
  const rebite = (v: THREE.Vector3, r = 0.036) => {
    const geo = new THREE.SphereGeometry(r, 8, 5);
    geo.deleteAttribute('uv');
    geo.scale(1, 0.75, 1).translate(v.x, v.y, v.z);
    const n = geo.attributes.position.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.42), 3));
    geo.setAttribute('musgo', new THREE.BufferAttribute(new Float32Array(n), 1));
    metais.push(geo.toNonIndexed());
  };
  const chapa = (s: number, l: number, p: number, { aba = 0, grade = 0, miolo: cinza = true, y = 0.11, recuo = p / 2 - 0.05 } = {}) => {
    const semente = s * 3;
    metais.push(bloco([l, 0.07, p], 0.02, '#a8522a', seguirBorda(k, s, recuo, y), { torto: 0.008, semente }));
    if (cinza) metais.push(bloco([l - 0.13, 0.03, p - 0.12], 0.01, '#80848c', seguirBorda(k, s, recuo, y + 0.036), { torto: 0.006, semente }));
    const fora = p / 2 - recuo;
    if (aba) {
      metais.push(bloco([l, aba, 0.06], 0.018, '#a04c26', seguirBorda(k, s, -fora + 0.025, y - aba / 2 + 0.02), { torto: 0.008, semente }));
      for (let n = 0; n < grade; n++) {
        const lado = (n - (grade - 1) / 2) * (l / (grade + 1.4));
        metais.push(bloco([0.055, aba * 0.52, 0.03], 0.01, '#120805', (v) => {
          v.x += lado;
          seguirBorda(k, s, -fora - 0.012, y - aba * 0.56)(v);
        }, { torto: 0 }));
      }
    }
    for (const x of l < 0.45 ? [0] : [-l / 2 + 0.08, l / 2 - 0.08]) {
      for (const z of p < 0.3 || l < 0.45 ? [0] : [-p / 2 + 0.075, p / 2 - 0.075]) {
        const v = new THREE.Vector3(x, 0, z);
        seguirBorda(k, s, recuo, y + 0.05)(v);
        rebite(v);
      }
      if (aba && !grade) {
        const v = new THREE.Vector3(x, 0, 0);
        seguirBorda(k, s, -fora - 0.01, y - aba * 0.55)(v);
        rebite(v, 0.03);
      }
    }
  };
  for (const { x, frente, l, p, ...resto } of receita.chapas) chapa(bordaEm(CASA.x + x, frente), l, p, resto);

  // Plataforma redonda: um anel de blocos e o miolo liso, baixinhos.
  const quantos = corDaBandeira ? 12 : 0;
  for (let n = 0; n < quantos; n++) {
    const meio = ((n + 0.5) / quantos) * Math.PI * 2;
    const largo = RAIO * 0.2;
    const l = ((Math.PI * 2) / quantos) * RAIO;
    pedras.push(
      bloco([l - 0.028, 0.16, largo], 0.026, ['#c6b299', '#bda88e', '#cfbca4', '#b8a58c'][Math.floor(sorte() * 4)], (v) => {
        const a = meio - v.x / RAIO;
        const r = RAIO - largo / 2 + v.z;
        v.set(CASA.x + Math.cos(a) * r, v.y - 0.035, CASA.z + Math.sin(a) * r);
      }, { torto: 0.007, semente: n * 5 }),
    );
  }
  if (corDaBandeira) pedras.push(
    (() => {
      const cru = new THREE.CylinderGeometry(RAIO * 0.79, RAIO * 0.79, 0.1, 48);
      cru.deleteAttribute('uv');
      const geo = cru.toNonIndexed();
      geo.translate(CASA.x, -0.03, CASA.z);
      const n = geo.attributes.position.count;
      const c = new THREE.Color('#c4a27c');
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
      geo.setAttribute('musgo', new THREE.BufferAttribute(new Float32Array(n), 1));
      return geo;
    })(),
  );

  // Capim: na beira de dentro da borda, no pé dos postes, na frente e nos juncos da água.
  for (let s = 0; s < VOLTA; s += 0.16 + sorte() * 0.3) {
    const b = naBorda(s);
    const d = BORDA + 0.05 + sorte() * 0.16;
    const [x, z] = [b.x - b.nx * d, b.z - b.nz * d];
    if (!naPonte(x, z)) capim.tufo(x, z, 0.55 + sorte() * 0.65);
  }
  for (const [x, z, t] of receita.tufos) {
    capim.tufo(CASA.x + x, CASA.z + z, t, 12);
  }
  for (const [x, z] of doJogador ? JUNCOS : []) {
    for (let n = 0; n < 9; n++) {
      const claro = n % 2;
      capim.folha(x + (sorte() - 0.5) * 0.2, -0.75, z + (sorte() - 0.5) * 0.12, 0.7 + sorte() * 0.75, 0.1, sorte() * 6.3, 0.12 + sorte() * 0.32,
        claro ? '#3e6420' : '#2a481a', claro ? '#9db13c' : '#64832c');
    }
  }

  // Grama que transborda por cima da pedra e cai na frente, em alguns trechos.
  for (let s = 0; s < VOLTA; s += 0.035) {
    if (ruido(s * 1.15, 4) < 0.55) continue;
    const b = naBorda(s);
    const recuo = 0.02 + sorte() * (BORDA + 0.02);
    const [x, z] = [b.x - b.nx * recuo, b.z - b.nz * recuo];
    if (naPonte(x, z)) continue;
    const claro = sorte() < 0.5;
    const cai = recuo < 0.09 && b.nz > 0.1;
    if (cai) for (let n = 0; n < 3; n++) {
      capim.folha(b.x + b.nx * 0.03 + (sorte() - 0.5) * 0.07, 0.07, b.z + b.nz * 0.04, -(0.08 + sorte() ** 2 * 0.24), 0.07, 0, 0, claro ? '#b0b03a' : '#929a30', '#5f6e1e');
    }
    capim.folha(x, 0.06, z, 0.05 + sorte() * 0.07, 0.075, Math.atan2(b.nz, b.nx) + (sorte() - 0.5), 1.3, claro ? '#8b9429' : '#66781f', claro ? '#c3c046' : '#98a031');
  }

  // Mastros, lanternas e bandeiras.
  const cilindro = (lista: THREE.BufferGeometry[], r0: number, r1: number, h: number, cor: string, x: number, y: number, z: number, lados = 10) => {
    const geo = new THREE.CylinderGeometry(r0, r1, h, lados).translate(x, y, z).toNonIndexed();
    geo.deleteAttribute('uv');
    const n = geo.attributes.position.count;
    const c = new THREE.Color(cor);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    geo.setAttribute('musgo', new THREE.BufferAttribute(new Float32Array(n), 1));
    lista.push(geo);
  };
  const texturaDoPano = corDaBandeira ? panoDaBandeira(corDaBandeira) : null;
  const pano = new THREE.MeshStandardMaterial({ map: texturaDoPano, emissiveMap: texturaDoPano, emissive: 0xffffff, emissiveIntensity: 0.38, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9 });
  const bandeiras: { geo: THREE.PlaneGeometry; base: Float32Array; lado: number; fase: number }[] = [];
  const luzes: { luz: THREE.PointLight; brilho: THREE.Sprite; vidro: THREE.MeshBasicMaterial; fase: number }[] = [];
  const texturaDoHalo = halo();
  for (const lado of corDaBandeira ? [-1, 1] : []) {
    const [mx, mz] = [CASA.x + lado * 2.2, CASA.z - 0.52];
    cilindro(madeira, 0.055, 0.068, 1.2, '#7a4a2a', mx, 0.55, mz, 9);
    cilindro(metais, 0.078, 0.078, 0.1, '#5e3a2a', mx, 1.14, mz);
    for (const y of [0.42, 0.98]) cilindro(metais, 0.072, 0.072, 0.035, '#4a5560', mx, y, mz);
    const geo = new THREE.PlaneGeometry(1.02, 0.62, 14, 4).translate(0.51, 0, 0);
    if (lado < 0) geo.scale(-1, 1, 1);
    const bandeira = new THREE.Mesh(geo, pano);
    bandeira.position.set(mx + lado * 0.05, 0.74, mz);
    bandeira.castShadow = true;
    grupo.add(bandeira);
    bandeiras.push({ geo, base: Float32Array.from(geo.attributes.position.array), lado, fase: lado * 1.3 });

    const [lx, lz] = [CASA.x + lado * 1.86, CASA.z - 0.68];
    cilindro(metais, 0.13, 0.155, 0.1, '#a8522a', lx, 0.05, lz, 14);
    cilindro(metais, 0.115, 0.13, 0.04, '#a8522a', lx, 0.115, lz, 14);
    cilindro(metais, 0.125, 0.145, 0.07, '#a8522a', lx, 0.45, lz, 14);
    cilindro(metais, 0.09, 0.12, 0.03, '#a8522a', lx, 0.5, lz, 14);
    for (let n = 0; n < 4; n++) {
      const a = (n / 4) * Math.PI * 2 + 0.3;
      cilindro(metais, 0.013, 0.013, 0.31, '#a8522a', lx + Math.cos(a) * 0.125, 0.28, lz + Math.sin(a) * 0.125, 5);
    }
    const vidro = new THREE.MeshBasicMaterial({ color: 0xff8a10 });
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.3, 16), vidro);
    corpo.position.set(lx, 0.28, lz);
    const chama = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffef9a }));
    chama.position.set(lx, 0.27 + 0.08, lz + 0.11);
    chama.scale.y = 1.5;
    const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDoHalo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    brilho.position.set(lx, 0.3, lz + 0.2);
    brilho.scale.setScalar(0.8);
    brilho.renderOrder = 3;
    const luz = new THREE.PointLight(0xffa04a, 0.75, 2, 1.5);
    luz.position.set(lx, 0.42, lz + 0.05);
    grupo.add(corpo, chama, brilho);
    // Luz de verdade só na sua ilha: cada uma pesa em tudo que aparece na tela.
    if (doJogador) grupo.add(luz);
    luzes.push({ luz, brilho, vidro, fase: lado * 2 + 3 });
  }

  const solo = criarSolo(sorte, receita, k);
  solo.receiveShadow = true;
  grupo.add(solo, capim.malha());

  return {
    grupo,
    animar(tempo: number) {
      for (const { geo, base, lado, fase } of bandeiras) {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const [x, y] = [base[i * 3], base[i * 3 + 1]];
          const longe = Math.abs(x);
          const onda = Math.sin(longe * 6.5 - tempo * 4.2 + fase);
          p.setXYZ(i, x * (1 - longe * 0.05), y + onda * 0.045 * longe - longe * 0.05, onda * 0.13 * longe + longe * 0.12 * lado * -1);
        }
        p.needsUpdate = true;
        geo.computeVertexNormals();
      }
      for (const { luz, brilho, vidro, fase } of luzes) {
        const pisca = 1 + Math.sin(tempo * 5.3 + fase) * 0.06 + Math.sin(tempo * 11.7 + fase * 3) * 0.05;
        luz.intensity = 0.75 * pisca;
        brilho.scale.setScalar(0.8 * pisca);
        vidro.color.setHex(0xff8a10).multiplyScalar(0.94 + pisca * 0.06);
      }
    },
  };
}
