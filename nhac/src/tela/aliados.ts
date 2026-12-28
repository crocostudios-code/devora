import * as THREE from 'three';
import type { CartaId } from '../config';
import { argola, caixa, capsula, esfera, tinta } from './formas';

/** Um boneco desenhado, Croc ou aliado. Olha para -z. */
export interface Boneco {
  grupo: THREE.Group;
  /** andado é a distância percorrida, para as pernas e a bola girarem no ritmo certo. */
  animar(tempo: number, andado: number): void;
}

function olhinhos(grupo: THREE.Object3D, x: number, y: number, z: number, raio: number) {
  const branco = tinta(0xfff6e0);
  const preto = tinta(0x14100c);
  for (const lado of [-1, 1]) {
    grupo.add(esfera(branco, raio, [lado * x, y, z]));
    grupo.add(esfera(preto, raio * 0.55, [lado * x, y + raio * 0.4, z - raio * 0.6]));
  }
}

/** Tatu Rolimã: bola cinza que rola, com cintas e rodinhas de rolimã. */
function criarTatu(): Boneco {
  const grupo = new THREE.Group();
  const bola = new THREE.Group();
  bola.position.y = 0.42;
  bola.add(esfera(tinta(0x9a9ca3), 0.42, [0, 0, 0]));
  const cinta = tinta(0x62656e);
  for (const x of [-0.2, 0, 0.2]) {
    const a = argola(cinta, Math.sqrt(0.42 ** 2 - x ** 2), 0.045, [x, 0, 0]);
    a.rotation.set(0, Math.PI / 2, 0);
    bola.add(a);
  }
  const metal = tinta(0xe9edf2, { metalness: 0.4, roughness: 0.35 });
  for (const lado of [-1, 1]) bola.add(esfera(metal, 0.13, [lado * 0.4, 0, 0], [0.6, 1, 1]));
  grupo.add(bola);
  return {
    grupo,
    animar(_tempo, andado) {
      bola.rotation.x = -andado / 0.42;
    },
  };
}

/** Caranguarda: caixa vermelha larga, com duas pinças. */
function criarCaranguarda(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const vermelho = tinta(0xd63a2f);
  const escuro = tinta(0x8f211c);
  corpo.add(caixa(vermelho, [1.05, 0.5, 0.62], [0, 0.48, 0]));
  corpo.add(caixa(escuro, [1.12, 0.12, 0.68], [0, 0.78, 0]));
  olhinhos(corpo, 0.2, 0.95, -0.2, 0.12);
  const pincas = [-1, 1].map((lado) => {
    const pinca = new THREE.Group();
    pinca.position.set(lado * 0.62, 0.5, -0.35);
    pinca.add(esfera(vermelho, 0.24, [0, 0, 0], [0.9, 0.8, 1.1]));
    for (const d of [-1, 1]) pinca.add(caixa(escuro, [0.09, 0.14, 0.26], [d * 0.1, 0, -0.3]));
    corpo.add(pinca);
    return pinca;
  });
  const pernas = [-0.4, -0.14, 0.14, 0.4].map((x) => caixa(escuro, [0.1, 0.28, 0.5], [x, 0.14, 0.12]));
  grupo.add(corpo, ...pernas);
  return {
    grupo,
    animar(tempo, andado) {
      pernas.forEach((p, i) => (p.position.z = 0.12 + Math.sin(andado * 9 + i * Math.PI) * 0.08));
      pincas.forEach((p, i) => (p.rotation.y = Math.sin(tempo * 3 + i * 2) * 0.15));
    },
  };
}

/** Lontrombadinha: cápsula marrom, com boné virado e rabo chato. */
function criarLontrombadinha(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const marrom = tinta(0xa5673a);
  const creme = tinta(0xe2bd8c);
  const bone = tinta(0xf2c84b);
  corpo.add(capsula(marrom, 0.28, 0.5, [0, 0.62, 0]));
  corpo.add(esfera(creme, 0.2, [0, 0.8, -0.16], [1.05, 0.75, 0.9]));
  corpo.add(esfera(tinta(0x14100c), 0.06, [0, 0.86, -0.34]));
  corpo.add(esfera(bone, 0.27, [0, 1.06, 0.03], [1.02, 0.6, 1.02]));
  corpo.add(caixa(bone, [0.34, 0.05, 0.24], [0, 1.03, 0.32]));
  olhinhos(corpo, 0.13, 0.97, -0.24, 0.075);
  for (const lado of [-1, 1]) corpo.add(esfera(marrom, 0.1, [lado * 0.3, 0.6, -0.14]));
  const rabo = capsula(marrom, 0.12, 0.42, [0, 0.2, 0.42]);
  rabo.rotation.x = Math.PI / 2;
  rabo.scale.set(1.3, 1, 0.6);
  grupo.add(corpo, rabo);
  return {
    grupo,
    animar(tempo, andado) {
      corpo.position.y = Math.abs(Math.sin(andado * 5)) * 0.1;
      corpo.rotation.z = Math.sin(andado * 5) * 0.1;
      rabo.position.x = Math.sin(tempo * 4) * 0.08;
    },
  };
}

export const CRIAR_ALIADO: Record<CartaId, () => Boneco> = {
  tatu: criarTatu,
  caranguarda: criarCaranguarda,
  lontrombadinha: criarLontrombadinha,
};
