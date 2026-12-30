import * as THREE from 'three';
import { fabrica, parte } from '../tela/boneco';
import { argola, bloco, casca, disco, esfera, miudo, olhos, rolo, tinta } from '../tela/formas';

/** Como os personagens eram antes, só para comparar na sala de teste. Sai daqui quando o novo for aprovado. */
const PRETO = 0x241d2b;
const G = 0.02;
const bate = (golpe = 0) => Math.sin(golpe * Math.PI);

/** Lontrombadinha: boné virado, moletom, corrente e um saco de crocmas nas costas. */
function desenharLontrombadinha() {
  const marrom = tinta(0xa9683a);
  const creme = tinta(0xf3d3a4);
  const bone = tinta(0xffc22e);
  const moletom = tinta(0x2f7fd1);
  const manga = tinta(0x1f5fa8);
  const preto = tinta(PRETO);
  const ouro = tinta(0xffd23f, { metalness: 0.35, roughness: 0.4 });
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(moletom, [[0, 0.24, 0, 0.26, 0.24], [0, 0.45, 0.01, 0.31, 0.28], [0, 0.7, 0, 0.23, 0.21]]), argola(manga, 0.2, 0.07, [0, 0.74, 0.02]));
  corpo.add(bloco(manga, [0.3, 0.13, 0.06], [0, 0.37, -0.27], 0.03));
  corpo.add(argola(ouro, 0.17, 0.028, [0, 0.67, -0.1]), miudo(esfera(ouro, 0.065, [0, 0.6, -0.27], [1, 1, 0.5])));
  const cab = parte('cabeca', [0, 0.95, -0.03]);
  cab.add(esfera(marrom, 0.28, [0, 0, 0], [1.08, 0.92, 1]), esfera(creme, 0.17, [0, -0.07, -0.2], [1.25, 0.8, 0.9]), esfera(preto, 0.06, [0, 0.01, -0.36], [1.3, 0.85, 1]));
  for (const l of [-1, 1]) {
    cab.add(esfera(marrom, 0.085, [l * 0.27, 0.06, 0.04]));
    cab.add(miudo(bloco(tinta(0xffffff), [0.05, 0.08, 0.03], [l * 0.028, -0.17, -0.335], 0.01)));
  }
  cab.add(...olhos({ x: 0.13, y: 0.09, z: -0.21, raio: 0.085, palpebra: marrom, bravo: 0.3 }));
  // Aba para trás.
  cab.add(casca(bone, 0.295, [0, 0.07, 0.03], 0.46, [0.2, 0, 0], [1.06, 0.95, 1.02]), rolo(tinta(0xe89a12), [[0, 0.06, 0.26, 0.2, 0.03], [0, 0, 0.5, 0.17, 0.025]]), miudo(esfera(tinta(0xe89a12), 0.045, [0, 0.36, 0])));
  corpo.add(cab);
  for (const [nome, l] of [['bracoE', -1], ['bracoD', 1]] as const) {
    corpo.add(parte(nome, [l * 0.24, 0.62, 0], rolo(manga, [[0, 0, 0, 0.09], [l * 0.12, -0.16, -0.06, 0.09], [l * 0.1, -0.24, -0.2, 0.08]], { lados: 9 }), esfera(marrom, 0.085, [l * 0.09, -0.25, -0.27])));
  }
  // Saco do roubo.
  corpo.add(esfera(tinta(0xcdb489), 0.25, [0.16, 0.5, 0.34], [1, 1.1, 0.9]), esfera(tinta(0xa98f62), 0.09, [0.16, 0.78, 0.32]), miudo(disco(ouro, 0.1, 0.04, [0.18, 0.56, 0.56])));
  (corpo.children.at(-1) as THREE.Mesh).rotation.x = Math.PI / 2 - 0.25;
  const rabo = parte('cauda', [-0.05, 0.2, 0.22], rolo(tinta(0x7d4a28), [[0, 0, 0, 0.11, 0.09], [0, -0.05, 0.28, 0.15, 0.06], [0, -0.08, 0.52, 0.09, 0.04]]));
  g.add(corpo, rabo);
  for (const l of [-1, 1]) g.add(parte(l < 0 ? 'peE' : 'peD', [l * 0.14, 0.09, -0.04], esfera(tinta(0xf4f1ea), 0.13, [0, 0, -0.03], [0.85, 0.65, 1.35]), bloco(tinta(0xe5382c), [0.2, 0.05, 0.32], [0, -0.06, -0.03], 0.02)));
  return g;
}

export const lontrombadinhaAntiga = fabrica(desenharLontrombadinha, (p, tempo, andado, { golpe }) => {
    const passo = Math.sin(andado * 7);
    p.corpo.position.y = Math.abs(passo) * 0.05;
    p.corpo.rotation.z = passo * 0.08;
    p.peE.rotation.x = passo * 0.5;
    p.peD.rotation.x = -passo * 0.5;
    p.bracoE.rotation.x = -passo * 0.4;
    p.bracoD.rotation.x = passo * 0.4 + bate(golpe) * 1.5;
    p.cauda.rotation.y = Math.sin(tempo * 4) * 0.2;
  }, G);
