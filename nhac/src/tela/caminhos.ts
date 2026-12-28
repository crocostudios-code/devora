import * as THREE from 'three';
import { CONTORNOS, perfilDaAreia } from './contorno';
import { bloco, type Medidas, type Pecas } from './ilha';
import { ruido } from './ruido';

type Sorte = () => number;
const ilhas = Object.values(CONTORNOS);

/** Pinta a peça inteira de uma cor. extra é o musgo da pedra, ou o rumo dos veios da madeira. */
export function pintada(geo: THREE.BufferGeometry, cor: THREE.ColorRepresentation, extra = 0): THREE.BufferGeometry {
  const pronta = geo.index ? geo.toNonIndexed() : geo;
  pronta.deleteAttribute('uv');
  const n = pronta.attributes.position.count;
  const c = new THREE.Color(cor);
  pronta.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  pronta.setAttribute('musgo', new THREE.BufferAttribute(new Float32Array(n).fill(extra), 1));
  return pronta;
}

const trocarExtra = (geo: THREE.BufferGeometry, extra: number) => {
  (geo.attributes.musgo.array as Float32Array).fill(extra);
  return geo;
};

/** Pontes de tábuas tortas, com chapas de ferrugem e parafusos nas pontas. */
export function porPontes({ madeiras, metais }: Pecas, pontos: number[][], sorte: Sorte) {
  const dentro = (x: number, z: number) => ilhas.some((k) => k.distancia(x, z) < -0.3);
  // Cada trecho fora das ilhas é uma ponte, reta de uma ponta à outra.
  const passos: number[][] = [];
  for (let n = 1; n < pontos.length; n++) {
    for (let t = 0; t < 1; t += 0.02) passos.push([0, 1].map((k) => pontos[n - 1][k] + (pontos[n][k] - pontos[n - 1][k]) * t));
  }
  const pontes: number[][][] = [];
  let atual: number[][] = [];
  for (const p of passos) {
    if (!dentro(p[0], p[1])) atual.push(p);
    else if (atual.length) {
      pontes.push([atual[0], atual[atual.length - 1]]);
      atual = [];
    }
  }
  for (const [de, ate] of pontes) {
    const [dx, dz] = [ate[0] - de[0], ate[1] - de[1]];
    const tamanho = Math.hypot(dx, dz);
    const giro = Math.atan2(dx, dz);
    const [cos, sen] = [Math.cos(giro), Math.sin(giro)];
    /** lado atravessa a ponte, e longe vai de uma ponta à outra. */
    const por = (lado: number, y: number, longe: number, torto = 0) => (v: THREE.Vector3) => {
      const [a, b] = [Math.cos(torto), Math.sin(torto)];
      const [l, f] = [v.x * a + v.z * b + lado, -v.x * b + v.z * a + longe];
      v.set(de[0] + l * cos + f * sen, v.y + y, de[1] - l * sen + f * cos);
    };
    const quantas = Math.max(4, Math.round(tamanho / 0.25));
    const passo = tamanho / quantas;
    const cores = ['#a5673c', '#93582f', '#b27548', '#8a5230'];
    for (let n = 0; n < quantas; n++) {
      const g = bloco([1.24 + sorte() * 0.1, 0.075, passo - 0.022], 0.016, cores[Math.floor(sorte() * 4)],
        por((sorte() - 0.5) * 0.04, 0.012 + sorte() * 0.012, (n + 0.5) * passo, (sorte() - 0.5) * 0.05), { torto: 0.012, semente: n * 3 + de[1] });
      madeiras.push(trocarExtra(g, -giro));
    }
    for (const lado of [-1, 1]) {
      madeiras.push(trocarExtra(bloco([0.12, 0.14, tamanho], 0.02, '#5e3a22', por(lado * 0.5, -0.09, tamanho / 2)), Math.PI / 2 - giro));
      for (const longe of quantas > 5 ? [0.15, tamanho / 2, tamanho - 0.15] : [0.15, tamanho - 0.15]) {
        const torto = (sorte() - 0.5) * 0.16;
        metais.push(bloco([0.25, 0.045, 0.25], 0.014, '#c9602c', por(lado * 0.5, 0.062, longe, torto), { torto: 0.008, semente: longe * 9 + lado }));
        const parafuso = new THREE.SphereGeometry(0.034, 8, 5).scale(1, 0.7, 1);
        const v = new THREE.Vector3();
        por(lado * 0.5 + (sorte() - 0.5) * 0.06, 0.09, longe)(v);
        metais.push(pintada(parafuso.translate(v.x, v.y, v.z), '#8b8f96'));
      }
    }
  }
}

const LARGO = 1.3;

/** Pinta a areia: clara no meio, úmida na beira, com ondinhas e musgo aqui e ali. */
function pintarAreia(sorte: Sorte, comprimento: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const faixa = g.createLinearGradient(0, 0, 256, 0);
  for (const [t, cor] of [[0, '#5f6a45'], [0.2, '#8d8050'], [0.28, '#bb9a5e'], [0.36, '#dcb470'], [0.5, '#e8c07c'], [0.64, '#dcb470'], [0.72, '#bb9a5e'], [0.8, '#8d8050'], [1, '#5f6a45']] as const) {
    faixa.addColorStop(t, cor);
  }
  g.fillStyle = faixa;
  g.fillRect(0, 0, 256, 1024);
  const V = 1024 / comprimento;
  const U = 256 / (LARGO * 2);
  for (let n = 0; n < 2600; n++) {
    const [x, y] = [sorte() * 256, sorte() * 1024];
    const doMeio = Math.abs(x / 128 - 1);
    const mancha = ruido((x / U) * 1.4, (y / V) * 0.9, 5);
    const beira = doMeio + (mancha - 0.5) * 0.35;
    const tom = beira > 0.47 ? ['#7c8038', '#8b8a45', '#9a8650'] : beira > 0.33 ? ['#c9a263', '#b98f55', '#d2ab69'] : mancha > 0.55 ? ['#f2cf8e', '#eec684'] : ['#dcae6a', '#e4b974'];
    g.globalAlpha = 0.3;
    g.fillStyle = tom[Math.floor(sorte() * tom.length)];
    g.beginPath();
    g.ellipse(x, y, (0.05 + sorte() * 0.13) * U, (0.03 + sorte() * 0.06) * V, (sorte() - 0.5) * 0.6, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Banco de areia com lajes meio enterradas. Usa o mesmo perfil que a água usa para saber onde é raso. */
export function criarAreia({ pedras }: Pecas, pontos: number[][], sorte: Sorte) {
  const curva = new THREE.CatmullRomCurve3(pontos.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const colunas = [-LARGO, -0.95, -0.7, -0.55, -0.42, -0.2, 0, 0.2, 0.42, 0.55, 0.7, 0.95, LARGO];
  const linhas = 80;
  const pos: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  const lugar = (t: number, d: number) => {
    const p = curva.getPointAt(t);
    const rumo = curva.getTangentAt(t);
    return [p.x - rumo.z * d, p.z + rumo.x * d];
  };
  for (let n = 0; n <= linhas; n++) {
    for (const d of colunas) {
      const [x, z] = lugar(n / linhas, d);
      pos.push(x, perfilDaAreia(Math.abs(d)) - ruido(x * 3, z * 3) * 0.014, z);
      uv.push(d / LARGO / 2 + 0.5, n / linhas);
    }
  }
  const L = colunas.length;
  for (let n = 0; n < linhas; n++) {
    for (let i = 0; i < L - 1; i++) faces.push(n * L + i, n * L + i + 1, (n + 1) * L + i, n * L + i + 1, (n + 1) * L + i + 1, (n + 1) * L + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const tinta = new THREE.MeshLambertMaterial({ map: pintarAreia(sorte, curva.getLength()), side: THREE.DoubleSide, emissive: 0xd9632b, emissiveIntensity: 0 });
  const malha = new THREE.Mesh(geo, tinta);
  malha.receiveShadow = true;

  const fora = ilhas.map((k) => k.distancia);
  for (let n = 0; n < 24; n++) {
    const t = (n + 0.2 + sorte() * 0.6) / 24;
    const lado = sorte() < 0.5 ? -1 : 1;
    const d = lado * (n % 3 ? 0.42 + sorte() * 0.16 : sorte() * 0.25);
    const [x, z] = lugar(t, d);
    if (fora.some((f) => f(x, z) < 0.12)) continue;
    pedras.push(laje(x, perfilDaAreia(Math.abs(d)) - 0.008, z, 0.12 + sorte() * 0.16, sorte, 0.05));
  }
  return { malha, tinta };
}

/** Pedra chata de contorno torto. */
export function laje(x: number, y: number, z: number, r: number, sorte: Sorte, alta = 0.07): THREE.BufferGeometry {
  const lados = 12;
  const semente = sorte() * 50;
  const giro = sorte() * 6;
  const geo = new THREE.CylinderGeometry(r * 0.84, r, alta, lados, 1).toNonIndexed();
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const torto = 0.72 + ruido(Math.cos(a) * 1.6 + semente, Math.sin(a) * 1.6) * 0.62;
    const [px, pz] = [p.getX(i) * torto * 1.15, p.getZ(i) * torto];
    p.setXYZ(i, x + px * Math.cos(giro) - pz * Math.sin(giro), y + p.getY(i), z + px * Math.sin(giro) + pz * Math.cos(giro));
  }
  geo.computeVertexNormals();
  return pintada(geo, ['#c4b498', '#b3a68f', '#cdbd9f', '#a89c88'][Math.floor(sorte() * 4)], sorte() < 0.5 ? 0.9 : 0.2);
}

/** Bloco reto em qualquer lugar, com giro. */
export const deitado = (x: number, y: number, z: number, giro: Medidas) => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro)).setPosition(x, y, z);
  return (v: THREE.Vector3) => void v.applyMatrix4(m);
};
