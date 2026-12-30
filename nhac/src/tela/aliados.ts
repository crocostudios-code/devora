import * as THREE from 'three';
import type { AliadoId } from '../config';
import { fabrica, parte, type Boneco } from './boneco';
import { argola, bloco, casca, disco, esfera, espinho, miudo, olhos, rolo, tinta } from './formas';

const PRETO = 0x241d2b;
const CREME = 0xfff4dc;

/** Vira um disco ou uma argola de pé, de frente para x. */
const deLado = <T extends THREE.Object3D>(m: T, x: number, y: number) => {
  m.rotation.set(x, y, 0);
  return m;
};

/** Tatu Rolimã: a carapaça é uma roda que gira de verdade, com a cara de óculos na frente. */
function desenharTatu() {
  const cinza = tinta(0xa9b0bd);
  const placa = tinta(0x6f7787);
  const pele = tinta(0xd8a98a);
  const metal = tinta(0xf1f5fa, { metalness: 0.4, roughness: 0.35 });
  const amarelo = tinta(0xffc22e);
  const g = new THREE.Group();
  const bola = parte('bola', [0, 0.5, 0.08]);
  bola.add(esfera(cinza, 0.44, [0, 0, 0], [0.92, 1, 1]));
  for (const x of [-0.24, -0.08, 0.08, 0.24]) bola.add(deLado(argola(placa, Math.sqrt(0.46 ** 2 - x ** 2) - 0.02, 0.06, [x, 0, 0]), 0, Math.PI / 2));
  // Placas salientes, para dar para ver que ele rola.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bola.add(bloco(i % 2 ? amarelo : cinza, [0.56, 0.1, 0.16], [0, Math.cos(a) * 0.46, Math.sin(a) * 0.46], 0.04, [a, 0, 0]));
  }
  // Rolimãs: roda de metal com bolinhas.
  for (const l of [-1, 1]) {
    const roda = disco(metal, 0.27, 0.12, [l * 0.44, 0, 0]);
    roda.rotation.z = Math.PI / 2;
    const miolo = disco(tinta(0xf4506a), 0.13, 0.15, [l * 0.45, 0, 0]);
    miolo.rotation.z = Math.PI / 2;
    bola.add(roda, miolo);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      bola.add(miudo(esfera(placa, 0.045, [l * 0.5, Math.cos(a) * 0.2, Math.sin(a) * 0.2])));
    }
  }
  const cara = parte('cara', [0, 0.46, -0.42]);
  cara.add(rolo(pele, [[0, 0.06, 0.06, 0.24, 0.22], [0, 0.02, -0.16, 0.2, 0.17], [0, -0.05, -0.38, 0.1, 0.09]]), esfera(tinta(PRETO), 0.07, [0, -0.03, -0.48]));
  for (const l of [-1, 1]) {
    cara.add(rolo(pele, [[l * 0.13, 0.2, 0.04, 0.05, 0.03], [l * 0.2, 0.42, 0.08, 0.08, 0.03]], { lados: 8 }));
    const lente = argola(amarelo, 0.105, 0.035, [l * 0.11, 0.17, -0.16]);
    lente.rotation.x = 0.55;
    cara.add(lente);
  }
  cara.add(...olhos({ x: 0.11, y: 0.15, z: -0.14, raio: 0.095 }));
  g.add(bola, cara);
  return g;
}

/** Caranguarda: segurança de baile. Carapaça larga, pinças enormes, óculos escuros e gravata. */
function desenharCaranguarda() {
  const vermelho = tinta(0xe5382c);
  const escuro = tinta(0x9c1f22);
  const claro = tinta(0xffb48a);
  const preto = tinta(PRETO);
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, 0.48, 0]);
  corpo.add(rolo(vermelho, [[-0.5, 0, 0, 0.24, 0.22], [-0.25, 0.05, 0, 0.36, 0.32], [0.25, 0.05, 0, 0.36, 0.32], [0.5, 0, 0, 0.24, 0.22]], { lados: 14 }));
  corpo.add(rolo(claro, [[-0.4, -0.1, -0.06, 0.24, 0.2], [0.4, -0.1, -0.06, 0.24, 0.2]]));
  for (const x of [-0.45, -0.22, 0, 0.22, 0.45]) corpo.add(espinho(escuro, 0.09, 0.2, [x, 0.33 - Math.abs(x) * 0.25, 0.14], [0.6, 0, -x * 0.7]));
  for (const l of [-1, 1]) {
    corpo.add(rolo(vermelho, [[l * 0.16, 0.25, -0.12, 0.07], [l * 0.18, 0.46, -0.16, 0.07]], { lados: 8 }));
    corpo.add(bloco(preto, [0.27, 0.19, 0.1], [l * 0.17, 0.5, -0.26], 0.05, [-0.35, 0, l * -0.08]), miudo(bloco(tinta(0x8fd8ff), [0.1, 0.035, 0.03], [l * 0.17 - 0.03, 0.55, -0.325], 0.012, [-0.35, 0, 0.5])));
    // Gravata-borboleta.
    corpo.add(espinho(preto, 0.1, 0.16, [l * 0.08, 0.02, -0.39], [0, 0, l * Math.PI / 2], 1, 4));
  }
  corpo.add(bloco(preto, [0.12, 0.05, 0.07], [0, 0.52, -0.28], 0.02), esfera(tinta(0xffc22e), 0.05, [0, 0.02, -0.42]));
  for (const [nome, l, t] of [['pincaE', -1, 1.15], ['pincaD', 1, 0.95]] as const) {
    const p = parte(nome, [l * 0.52, 0.02, -0.14]);
    p.add(rolo(escuro, [[0, 0, 0, 0.09], [l * 0.18, 0.05, -0.12, 0.1]], { lados: 8 }));
    p.add(esfera(vermelho, 0.25 * t, [l * 0.22, 0.08, -0.3], [0.85, 0.85, 1.15]));
    for (const d of [-1, 1]) p.add(rolo(d > 0 ? escuro : vermelho, [[l * 0.22 + d * 0.12, 0.08, -0.48, 0.11 * t], [l * 0.22 + d * 0.16, 0.08, -0.66, 0.08 * t], [l * 0.22 + d * 0.05, 0.08, -0.82, 0.03 * t]], { lados: 8 }));
    corpo.add(p);
  }
  g.add(corpo);
  [-0.42, -0.16, 0.16, 0.42].forEach((x, i) => {
    const l = Math.sign(x);
    g.add(parte(`perna${i}`, [x, 0.36, 0.14], rolo(escuro, [[0, 0, 0, 0.07], [l * 0.16, -0.06, 0.1, 0.065], [l * 0.22, -0.34, 0.12, 0.035]], { lados: 7 })));
  });
  return g;
}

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

/** Cruz de duas barras. */
function cruz(mat: THREE.Material, t: number, pos: [number, number, number], giro: [number, number, number] = [0, 0, 0]) {
  return [[t, t * 0.34], [t * 0.34, t]].map(([l, a]) => miudo(bloco(mat, [l, a, 0.05], pos, 0.012, giro)));
}

/** Dra. Sanguessuga: corpo de gomos, jaleco, chapéu com cruz, boca de ventosa e uma seringa. */
function desenharSanguessuga() {
  const vinho = tinta(0xb02a5e);
  const escuro = tinta(0x7a1743);
  const rosa = tinta(0xff9dba);
  const branco = tinta(0xfffaf0);
  const sombra = tinta(0xd9d6e4);
  const vermelho = tinta(0xe5322d);
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(branco, [[0, 0.16, 0.02, 0.33, 0.31], [0, 0.4, 0.01, 0.3, 0.28], [0, 0.62, 0, 0.24, 0.22]]), rolo(escuro, [[0, 0.12, 0.05, 0.27, 0.25], [0, 0.08, 0.34, 0.2, 0.12], [0, 0.07, 0.6, 0.1, 0.07]]));
  corpo.add(bloco(sombra, [0.04, 0.42, 0.04], [0, 0.36, -0.3], 0.015, [0.12, 0, 0]));
  for (const l of [-1, 1]) corpo.add(bloco(sombra, [0.13, 0.22, 0.05], [l * 0.1, 0.56, -0.24], 0.02, [0.2, 0, l * 0.5]));
  corpo.add(...cruz(vermelho, 0.26, [0, 0.42, 0.29], [-0.12, 0, 0]));
  const cab = parte('cabeca', [0, 0.84, -0.02]);
  cab.add(esfera(vinho, 0.28, [0, 0, 0], [1.05, 0.98, 1]));
  for (const y of [-0.13, 0.02]) cab.add(argola(escuro, Math.sqrt(0.29 ** 2 - y * y), 0.028, [0, y, 0.02]));
  const labio = argola(rosa, 0.12, 0.05, [0, -0.06, -0.27]);
  labio.rotation.x = -0.15;
  cab.add(labio, miudo(esfera(tinta(0x3d0a1e), 0.11, [0, -0.06, -0.26], [1, 1, 0.4])));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cab.add(miudo(espinho(tinta(CREME), 0.025, 0.07, [Math.cos(a) * 0.075, -0.06 + Math.sin(a) * 0.075, -0.31], [0, 0, a + Math.PI / 2])));
  }
  cab.add(...olhos({ x: 0.14, y: 0.13, z: -0.2, raio: 0.09, iris: 0x7a1743, palpebra: escuro }));
  cab.add(rolo(branco, [[0, 0.22, 0.02, 0.21, 0.17], [0, 0.4, 0.05, 0.27, 0.2]], { lados: 14, ponta: 0.2 }), ...cruz(vermelho, 0.24, [0, 0.46, 0.06], [-Math.PI / 2, 0, 0]), ...cruz(vermelho, 0.15, [0, 0.33, -0.17], [0.15, 0, 0]));
  corpo.add(cab);
  const seringa = parte('bracoD', [0.27, 0.52, -0.02], rolo(branco, [[0, 0, 0, 0.08], [0.12, -0.12, -0.12, 0.075]], { lados: 9 }), esfera(vinho, 0.08, [0.14, -0.13, -0.18]));
  const tubo = disco(tinta(0x9fe6ff), 0.065, 0.3, [0.14, -0.06, -0.3]);
  const liquido = disco(vermelho, 0.07, 0.12, [0.14, -0.045, -0.36]);
  const embolo = disco(sombra, 0.09, 0.04, [0.14, -0.09, -0.12]);
  for (const m of [tubo, liquido, embolo]) m.rotation.x = -Math.PI / 2 + 0.2;
  seringa.add(tubo, liquido, embolo, miudo(espinho(sombra, 0.02, 0.2, [0.14, -0.015, -0.54], [-Math.PI / 2 + 0.2, 0, 0])));
  corpo.add(seringa, parte('bracoE', [-0.27, 0.52, -0.02], rolo(branco, [[0, 0, 0, 0.08], [-0.13, -0.16, -0.05, 0.075]], { lados: 9 }), esfera(vinho, 0.08, [-0.14, -0.2, -0.09])));
  g.add(corpo);
  return g;
}

/** Peligancho: pelicano de capacete, papo laranja e um gancho de ferro na ponta do bico. */
function desenharPeligancho() {
  const branco = tinta(0xfffaf0);
  const ponta = tinta(0x55607a);
  const bicoCor = tinta(0xffb21f);
  const papo = tinta(0xff8136);
  const ferro = tinta(0xc8d2de, { metalness: 0.4, roughness: 0.35 });
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(branco, [[0, 0.34, 0.3, 0.16, 0.14], [0, 0.42, 0.1, 0.32, 0.29], [0, 0.52, -0.1, 0.26, 0.25]]), rolo(ponta, [[0, 0.38, 0.32, 0.13, 0.05], [0, 0.42, 0.56, 0.17, 0.03]]));
  corpo.add(rolo(branco, [[0, 0.56, -0.06, 0.17], [0, 0.78, -0.02, 0.12], [0, 0.96, -0.08, 0.14]]), esfera(branco, 0.23, [0, 1.02, -0.1]));
  const bico = parte('bico', [0, 0.98, -0.24]);
  bico.add(rolo(bicoCor, [[0, 0.02, 0.04, 0.13, 0.07], [0, 0, -0.35, 0.12, 0.05], [0, -0.02, -0.7, 0.08, 0.05]], { lados: 10 }));
  bico.add(rolo(papo, [[0, -0.07, 0.02, 0.1, 0.07], [0, -0.17, -0.2, 0.13, 0.17], [0, -0.1, -0.46, 0.09, 0.08], [0, -0.05, -0.64, 0.05, 0.03]], { lados: 10 }));
  bico.add(rolo(ferro, [[0, 0.0, -0.66, 0.055], [0, -0.01, -0.84, 0.055], [0, -0.14, -0.93, 0.05], [0, -0.27, -0.84, 0.045], [0, -0.26, -0.7, 0.02]], { lados: 8, passos: 4 }), argola(ferro, 0.09, 0.035, [0, 0, -0.64]));
  (bico.children.at(-1) as THREE.Mesh).rotation.x = 0;
  corpo.add(bico, ...olhos({ x: 0.15, y: 1.09, z: -0.23, raio: 0.09, palpebra: branco }));
  // Capacete de obra.
  corpo.add(casca(papo, 0.25, [0, 1.1, -0.05], 0.48, [0.12, 0, 0]), disco(papo, 0.29, 0.035, [0, 1.12, -0.07]), bloco(bicoCor, [0.09, 0.06, 0.42], [0, 1.33, -0.04], 0.03));
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) {
    corpo.add(parte(nome, [l * 0.27, 0.62, 0.02], rolo(branco, [[0, 0, -0.06, 0.07, 0.13], [l * 0.06, -0.08, 0.16, 0.06, 0.16], [l * 0.05, -0.12, 0.34, 0.04, 0.1]], { lados: 9 }), rolo(ponta, [[l * 0.06, -0.15, 0.28, 0.05, 0.1], [l * 0.05, -0.16, 0.5, 0.03, 0.05]], { lados: 8 })));
  }
  g.add(corpo);
  for (const l of [-1, 1]) g.add(parte(l < 0 ? 'peE' : 'peD', [l * 0.13, 0.26, 0.06], rolo(bicoCor, [[0, 0, 0, 0.045], [0, -0.2, 0, 0.04]], { lados: 7 }), esfera(bicoCor, 0.12, [0, -0.22, -0.07], [0.95, 0.3, 1.3])));
  return g;
}

/** Famiranha: quase só boca. Queixo para a frente, dentes enormes, olhar bravo e barbatanas. */
function desenharFamiranha() {
  const vermelho = tinta(0xf0412f);
  const escuro = tinta(0x8d1a2e);
  const barriga = tinta(0xffc27a);
  const dente = tinta(CREME);
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, 0.48, 0]);
  corpo.add(rolo(vermelho, [[0, 0, 0.5, 0.07, 0.14], [0, 0.02, 0.26, 0.22, 0.31], [0, 0.04, -0.04, 0.33, 0.42], [0, 0.08, -0.3, 0.32, 0.3], [0, 0.1, -0.46, 0.24, 0.16]], { lados: 14 }));
  corpo.add(rolo(barriga, [[0, -0.16, 0.24, 0.14, 0.15], [0, -0.17, -0.05, 0.25, 0.22], [0, -0.14, -0.24, 0.25, 0.14]]));
  for (const [x, y, z] of [[0.29, 0.02, 0.12], [0.25, 0.16, 0.24], [0.24, -0.04, 0.3]]) for (const l of [-1, 1]) corpo.add(miudo(esfera(escuro, 0.045, [l * x, y, z], [0.4, 1, 1])));
  const queixo = parte('queixo', [0, -0.12, -0.12]);
  queixo.add(rolo(escuro, [[0, -0.02, 0, 0.28, 0.13], [0, -0.03, -0.26, 0.3, 0.12], [0, 0.0, -0.44, 0.24, 0.09]]));
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.25;
    queixo.add(miudo(espinho(dente, 0.065, i % 2 ? 0.26 : 0.2, [Math.sin(a) * 0.26, 0.13, -0.24 - Math.cos(a) * 0.24], [-0.1, 0, Math.sin(a) * -0.1])));
  }
  corpo.add(queixo);
  for (let i = 0; i < 6; i++) {
    const a = ((i - 2.5) / 2.5) * 1.15;
    corpo.add(miudo(espinho(dente, 0.055, 0.17, [Math.sin(a) * 0.23, -0.04, -0.28 - Math.cos(a) * 0.22], [Math.PI, 0, 0])));
  }
  corpo.add(...olhos({ x: 0.24, y: 0.28, z: -0.24, raio: 0.12, iris: 0xffc22e, palpebra: escuro, bravo: 0.9 }));
  corpo.add(rolo(escuro, [[0, 0.36, -0.14, 0.035, 0.08], [0, 0.56, 0.08, 0.035, 0.13], [0, 0.5, 0.3, 0.025, 0.08]], { lados: 8 }));
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) corpo.add(parte(nome, [l * 0.3, -0.08, 0], rolo(escuro, [[0, 0, 0, 0.05, 0.06], [l * 0.2, -0.04, 0.12, 0.13, 0.03], [l * 0.32, -0.08, 0.24, 0.07, 0.02]], { lados: 8 })));
  const cauda = parte('cauda', [0, 0, 0.5]);
  for (const l of [-1, 1]) cauda.add(rolo(escuro, [[0, 0, 0, 0.05, 0.08], [0, l * 0.17, 0.16, 0.04, 0.09], [0, l * 0.3, 0.32, 0.025, 0.05]], { lados: 8 }));
  corpo.add(cauda);
  g.add(corpo);
  return g;
}

/** Pato. O chefe da patrulha tem quepe, distintivo e cassetete. */
const desenharPato = (chefe: boolean) => () => {
  const amarelo = tinta(chefe ? 0xffcd2b : 0xffe36e);
  const sombra = tinta(chefe ? 0xf0a91c : 0xf7c945);
  const laranja = tinta(0xff8420);
  const azul = tinta(0x2a5fd0);
  const marinho = tinta(0x18295e);
  const ouro = tinta(0xffe27a, { metalness: 0.35, roughness: 0.4 });
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(amarelo, [[0, 0.5, 0.42, 0.1, 0.09], [0, 0.4, 0.22, 0.3, 0.26], [0, 0.4, -0.06, 0.34, 0.3], [0, 0.46, -0.2, 0.24, 0.24]]), espinho(sombra, 0.12, 0.26, [0, 0.6, 0.48], [0.9, 0, 0], 1.2));
  const cab = parte('cabeca', [0, 0.84, -0.14]);
  cab.add(esfera(amarelo, 0.29, [0, 0, 0], [1.02, 0.95, 1]));
  cab.add(rolo(laranja, [[0, -0.04, -0.22, 0.15, 0.06], [0, -0.05, -0.38, 0.17, 0.045], [0, -0.02, -0.5, 0.12, 0.03]], { lados: 12 }), rolo(tinta(0xd95f12), [[0, -0.12, -0.2, 0.12, 0.035], [0, -0.13, -0.42, 0.12, 0.025]], { lados: 10 }));
  cab.add(...olhos({ x: 0.14, y: 0.1, z: -0.21, raio: 0.09, palpebra: sombra, bravo: chefe ? 0.6 : 0 }));
  if (chefe) {
    cab.add(rolo(azul, [[0, 0.2, 0.02, 0.27, 0.26], [0, 0.32, 0.04, 0.36, 0.34], [0, 0.38, 0.05, 0.3, 0.28]], { lados: 16, ponta: 0.3 }), argola(marinho, 0.26, 0.05, [0, 0.2, 0.02]));
    cab.add(rolo(marinho, [[0, 0.18, -0.24, 0.2, 0.03], [0, 0.12, -0.4, 0.16, 0.02]], { lados: 10 }), miudo(esfera(ouro, 0.075, [0, 0.31, -0.3], [1, 1.1, 0.5])));
    corpo.add(rolo(azul, [[0, 0.26, 0.08, 0.35, 0.36], [0, 0.4, 0.03, 0.39, 0.4], [0, 0.55, -0.06, 0.3, 0.33]], { lados: 16, ponta: 0.25 }), miudo(esfera(ouro, 0.07, [0.14, 0.52, -0.375], [1, 1.1, 0.5])), argola(marinho, 0.37, 0.05, [0, 0.27, 0.07]));
  } else {
    cab.add(rolo(sombra, [[0, 0.24, 0, 0.04], [0.03, 0.38, 0.06, 0.03]], { lados: 6 }));
  }
  corpo.add(cab);
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) {
    const asa = parte(nome, [l * 0.33, 0.5, 0.02], rolo(chefe ? azul : sombra, [[0, 0, -0.08, 0.06, 0.12], [l * 0.05, -0.05, 0.12, 0.06, 0.13], [l * 0.05, -0.02, 0.32, 0.03, 0.06]], { lados: 9 }));
    if (chefe && l > 0) asa.add(rolo(marinho, [[0.1, -0.05, -0.02, 0.045], [0.12, 0.02, -0.44, 0.05]], { lados: 8 }));
    corpo.add(asa);
  }
  g.add(corpo);
  for (const l of [-1, 1]) g.add(parte(l < 0 ? 'peE' : 'peD', [l * 0.15, 0.05, -0.03], esfera(laranja, 0.13, [0, 0, -0.05], [0.9, 0.35, 1.3])));
  return g;
};

/** Coachmingo: flamingo personal. Faixa na testa, agasalho aberto, apito e cronômetro. */
function desenharCoachmingo() {
  const rosa = tinta(0xff86b8);
  const forte = tinta(0xf0508f);
  const preto = tinta(PRETO);
  const verde = tinta(0x23c4b0);
  const branco = tinta(0xfffaf0);
  const ouro = tinta(0xffd23f, { metalness: 0.35, roughness: 0.4 });
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(rosa, [[0, 0.78, 0.38, 0.13, 0.12], [0, 0.72, 0.16, 0.29, 0.26], [0, 0.74, -0.08, 0.25, 0.24]]), espinho(forte, 0.17, 0.42, [0, 0.82, 0.5], [1.1, 0, 0], 1.3));
  // Agasalho.
  corpo.add(rolo(verde, [[0, 0.73, 0.22, 0.315, 0.29], [0, 0.75, -0.06, 0.285, 0.275]], { lados: 14, ponta: 0.25 }), bloco(branco, [0.05, 0.03, 0.42], [-0.17, 0.98, 0.09], 0.012), bloco(branco, [0.05, 0.03, 0.42], [0.17, 0.98, 0.09], 0.012));
  const p = parte('pescoco', [0, 0.84, -0.16]);
  p.add(rolo(rosa, [[0, -0.06, 0.02, 0.13], [0, 0.14, -0.1, 0.095], [0, 0.36, -0.04, 0.085], [0, 0.56, -0.02, 0.1]], { lados: 10, passos: 4 }), esfera(rosa, 0.19, [0, 0.66, -0.06], [1, 0.95, 1.08]));
  p.add(rolo(tinta(0xffe3c4), [[0, 0.63, -0.2, 0.09, 0.08], [0, 0.6, -0.34, 0.075, 0.07]], { lados: 9 }), rolo(preto, [[0, 0.58, -0.37, 0.07, 0.07], [0, 0.47, -0.45, 0.045, 0.045]], { lados: 9 }));
  p.add(argola(verde, 0.185, 0.05, [0, 0.74, -0.05]), rolo(verde, [[0.05, 0.73, 0.14, 0.05, 0.02], [0.12, 0.62, 0.28, 0.05, 0.015]], { lados: 7 }));
  for (const [x, z, a] of [[0, 0.02, 0.1], [-0.05, 0.05, 0.35], [0.05, 0.05, -0.35]]) p.add(espinho(forte, 0.05, 0.2, [x, 0.9, z], [0.4, 0, a]));
  p.add(argola(ouro, 0.15, 0.026, [0, 0.06, -0.06]), miudo(esfera(ouro, 0.075, [0, -0.04, -0.2])), miudo(bloco(ouro, [0.06, 0.05, 0.12], [0, -0.01, -0.28], 0.02)));
  p.add(...olhos({ x: 0.115, y: 0.72, z: -0.17, raio: 0.075, palpebra: forte, bravo: 0.4 }));
  corpo.add(p);
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) {
    corpo.add(parte(nome, [l * 0.28, 0.82, 0], rolo(verde, [[0, 0, 0, 0.075, 0.1], [l * 0.08, -0.12, 0.1, 0.07, 0.11]], { lados: 9 }), rolo(forte, [[l * 0.08, -0.14, 0.12, 0.05, 0.12], [l * 0.08, -0.16, 0.36, 0.03, 0.06]], { lados: 8 })));
  }
  g.add(corpo);
  for (const l of [-1, 1]) {
    g.add(parte(l < 0 ? 'peE' : 'peD', [l * 0.12, 0.54, 0.08], rolo(forte, [[0, 0, 0, 0.05], [0, -0.24, 0.05, 0.045], [0, -0.46, 0, 0.04]], { lados: 7 }), esfera(branco, 0.1, [0, -0.47, -0.05], [0.85, 0.6, 1.4]), argola(verde, 0.05, 0.022, [0, -0.36, 0.02])));
  }
  return g;
}

/** Cigarrock: cigarra roqueira. Moicano rosa, asas de vitral e uma guitarra menor que o ego dela. */
function desenharCigarrock() {
  const verde = tinta(0x58c94d);
  const escuro = tinta(0x24803f);
  const claro = tinta(0xd6f09a);
  const preto = tinta(PRETO);
  const rosa = tinta(0xff3f97);
  const vidro = tinta(0x9df3ff, { emissive: 0x3fc6e8, emissiveIntensity: 0.35 });
  const nervura = tinta(0x2b8fb8);
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, 0.5, 0]);
  corpo.add(rolo(verde, [[0, 0.1, 0, 0.24, 0.21], [0, -0.06, 0.12, 0.23, 0.2], [0, -0.24, 0.3, 0.17, 0.15], [0, -0.36, 0.46, 0.08, 0.07]]));
  for (const [y, z, r] of [[-0.04, 0.13, 0.225], [-0.16, 0.24, 0.19], [-0.27, 0.35, 0.14]]) {
    const anel = argola(escuro, r, 0.03, [0, y, z]);
    anel.rotation.x = 0.85;
    corpo.add(anel);
  }
  // Colete de couro com tachas.
  corpo.add(casca(preto, 0.265, [0, 0.13, 0.02], 0.55, [0, 0, 0], [1, 0.95, 0.95]));
  for (const l of [-1, 1]) for (const y of [0.12, 0.22]) corpo.add(miudo(esfera(tinta(0xf1f5fa), 0.028, [l * 0.19, y, -0.17])));
  const cab = parte('cabeca', [0, 0.38, -0.06]);
  cab.add(esfera(verde, 0.24, [0, 0, 0], [1.25, 0.88, 0.95]), esfera(claro, 0.13, [0, -0.08, -0.15], [1.2, 0.7, 0.8]));
  // Olhos nas pontas da cabeça, como os de cigarra.
  for (const l of [-1, 1]) cab.add(esfera(tinta(0xd3242f), 0.125, [l * 0.27, 0.06, -0.06]), miudo(esfera(tinta(0xffffff), 0.035, [l * 0.29, 0.12, -0.16])));
  cab.add(miudo(rolo(preto, [[-0.09, -0.09, -0.25, 0.018], [0, -0.13, -0.27, 0.022], [0.1, -0.06, -0.25, 0.018]], { lados: 6 })));
  cab.add(bloco(preto, [0.34, 0.075, 0.04], [0, 0.03, -0.215], 0.02));
  for (let i = 0; i < 5; i++) cab.add(espinho(i % 2 ? rosa : tinta(0xff79b9), 0.075, 0.32 - Math.abs(i - 1.5) * 0.04, [0, 0.27 - Math.max(0, i - 2) * 0.05, -0.14 + i * 0.085], [-0.35 + i * 0.28, 0, 0], 0.6, 5));
  corpo.add(cab);
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) {
    const asa = parte(nome, [l * 0.12, 0.2, 0.14]);
    asa.add(rolo(vidro, [[0, 0, 0, 0.05, 0.018], [l * 0.26, 0.05, 0.12, 0.17, 0.016], [l * 0.52, 0.06, 0.24, 0.19, 0.014], [l * 0.74, 0.03, 0.34, 0.09, 0.012]], { lados: 10 }));
    asa.add(rolo(vidro, [[0, -0.05, 0.04, 0.04, 0.016], [l * 0.2, -0.06, 0.26, 0.13, 0.014], [l * 0.36, -0.08, 0.46, 0.08, 0.012]], { lados: 10 }));
    asa.add(miudo(rolo(nervura, [[0, 0.01, -0.02, 0.03], [l * 0.3, 0.08, 0.0, 0.025], [l * 0.74, 0.05, 0.28, 0.015]], { lados: 6 })), miudo(rolo(nervura, [[0, 0.01, 0, 0.02], [l * 0.34, 0.08, 0.15, 0.016], [l * 0.66, 0.06, 0.32, 0.01]], { lados: 6 })));
    corpo.add(asa);
  }
  const guitarra = parte('guitarra', [0.02, 0.02, -0.3]);
  guitarra.add(esfera(rosa, 0.15, [-0.13, 0, 0], [1.05, 1, 0.45]), esfera(rosa, 0.12, [0.03, 0.06, 0], [1, 1, 0.5]), espinho(rosa, 0.09, 0.2, [-0.26, 0.12, 0], [0, 0, 0.9], 1, 5));
  guitarra.add(miudo(esfera(preto, 0.05, [-0.08, 0.02, -0.06], [1, 1, 0.4])), bloco(tinta(0x5b3520), [0.36, 0.05, 0.04], [0.26, 0.14, 0], 0.015, [0, 0, 0.38]), bloco(tinta(0xffc22e), [0.11, 0.09, 0.045], [0.46, 0.22, 0], 0.02, [0, 0, 0.38]));
  corpo.add(guitarra);
  for (const [nome, l] of [['bracoE', -1], ['bracoD', 1]] as const) corpo.add(parte(nome, [l * 0.21, 0.12, -0.06], rolo(escuro, [[0, 0, 0, 0.045], [l * 0.08, -0.08, -0.12, 0.04], [l * -0.02, l > 0 ? 0.02 : -0.1, -0.29, 0.045]], { lados: 7 })));
  for (const l of [-1, 1]) corpo.add(rolo(escuro, [[l * 0.12, -0.12, 0.06, 0.045], [l * 0.17, -0.3, 0, 0.035], [l * 0.13, -0.4, 0.08, 0.03]], { lados: 7 }));
  g.add(corpo);
  return g;
}

/** Peça chapada com beiras macias, a partir de um contorno em x e y. */
function chapa(mat: THREE.Material, pontos: [number, number][], fundo: number, pos: [number, number, number] = [0, 0, 0]) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pontos.map(([x, y]) => new THREE.Vector2(x, y))), { depth: fundo, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  const m = new THREE.Mesh(geo.translate(0, 0, -fundo / 2), mat);
  m.position.set(...pos);
  m.castShadow = true;
  return m;
}

/** Morceco: morcego redondo e peludo, orelhas enormes e um grito que derruba bando. */
function desenharMorceco() {
  const pelo = tinta(0x7a4fb8);
  const escuro = tinta(0x4a2c7c);
  const claro = tinta(0xc9a4ee);
  const pele = tinta(0xff8fb0);
  const couro = tinta(0xb04f9a);
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, 0.55, 0]);
  corpo.add(esfera(pelo, 0.36, [0, 0, 0], [1.02, 1, 0.95]), esfera(claro, 0.25, [0, -0.1, -0.16], [1, 1, 0.75]));
  // Gola de pelo.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    corpo.add(espinho(claro, 0.08, 0.17, [Math.sin(a) * 0.3, 0.12, Math.cos(a) * 0.26 - 0.03], [Math.cos(a) * 1.9, 0, -Math.sin(a) * 1.9], 1, 5));
  }
  const cab = parte('cabeca', [0, 0.3, -0.1]);
  cab.add(esfera(pelo, 0.27, [0, 0, 0], [1.1, 0.92, 0.95]));
  for (const l of [-1, 1]) {
    cab.add(espinho(pelo, 0.17, 0.5, [l * 0.23, 0.33, 0.03], [0, 0, l * -0.38], 1, 10), espinho(pele, 0.1, 0.36, [l * 0.23, 0.3, -0.07], [0.1, 0, l * -0.38], 1, 8));
  }
  cab.add(...olhos({ x: 0.13, y: 0.07, z: -0.19, raio: 0.1, iris: 0xffc22e, palpebra: escuro, bravo: 0.25 }));
  cab.add(esfera(pele, 0.055, [0, 0, -0.27], [1.3, 0.8, 0.8]));
  const boca = parte('boca', [0, -0.11, -0.2]);
  boca.add(esfera(tinta(0x7a2048), 0.1, [0, 0, 0], [1.15, 0.85, 0.6]), miudo(esfera(tinta(0xff6f8f), 0.06, [0, -0.045, -0.035], [1.1, 0.5, 0.7])));
  for (const l of [-1, 1]) boca.add(miudo(espinho(tinta(CREME), 0.022, 0.075, [l * 0.055, 0.04, -0.062], [Math.PI, 0, 0])));
  cab.add(boca);
  corpo.add(cab);
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) {
    const asa = parte(nome, [l * 0.28, 0.1, 0.06]);
    const x = (n: number) => n * l * 0.72;
    asa.add(chapa(couro, [[0, 0.08], [x(0.28), 0.36], [x(0.66), 0.34], [x(0.92), 0.06], [x(0.76), 0.02], [x(0.68), -0.2], [x(0.5), -0.09], [x(0.36), -0.3], [x(0.2), -0.12], [0, -0.16]], 0.03));
    for (const [px, py] of [[0.92, 0.06], [0.68, -0.2], [0.36, -0.3]]) asa.add(rolo(escuro, [[x(0.28), 0.34, 0, 0.035], [x(px), py, 0, 0.018]], { lados: 6, passos: 1 }));
    asa.add(rolo(escuro, [[0, 0.02, 0, 0.055], [x(0.28), 0.36, 0, 0.045]], { lados: 7, passos: 1 }), espinho(tinta(CREME), 0.035, 0.12, [x(0.28), 0.45, 0], [0, 0, 0], 1, 6));
    corpo.add(asa);
  }
  for (const l of [-1, 1]) corpo.add(rolo(escuro, [[l * 0.12, -0.3, 0, 0.05], [l * 0.13, -0.43, -0.05, 0.055]], { lados: 7 }));
  g.add(corpo);
  return g;
}

/** Vagaflash: vaga-lume fotógrafo. A luz do rabo dispara como flash. */
function desenharVagaflash() {
  const casco = tinta(0xc8452e);
  const preto = tinta(PRETO);
  const pele = tinta(0x5a4a68);
  const luz = tinta(0xfff07a, { emissive: 0xffdf3a, emissiveIntensity: 0.9 });
  const vidro = tinta(0xcdf6ff, { emissive: 0x6fd8ee, emissiveIntensity: 0.25 });
  const metal = tinta(0xe8edf2, { metalness: 0.4, roughness: 0.35 });
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, 0.5, 0]);
  corpo.add(rolo(pele, [[0, 0.06, -0.08, 0.17], [0, 0, 0.1, 0.2, 0.19], [0, -0.06, 0.26, 0.17]]));
  const farol = parte('farol', [0, -0.12, 0.42]);
  farol.add(esfera(luz, 0.25, [0, 0, 0], [1, 0.95, 1.1]), miudo(argola(preto, 0.2, 0.025, [0, 0.08, -0.1])));
  corpo.add(farol);
  for (const l of [-1, 1]) corpo.add(rolo(casco, [[l * 0.08, 0.18, -0.1, 0.08, 0.05], [l * 0.18, 0.2, 0.1, 0.11, 0.05], [l * 0.24, 0.12, 0.32, 0.07, 0.03]], { lados: 9 }));
  const cab = parte('cabeca', [0, 0.24, -0.2]);
  cab.add(esfera(pele, 0.24, [0, 0, 0], [1.1, 0.95, 0.95]));
  // Boina e antenas acesas.
  cab.add(rolo(casco, [[0, 0.17, 0.02, 0.23, 0.22], [0.02, 0.23, 0.03, 0.27, 0.25], [0.02, 0.27, 0.03, 0.18, 0.17]], { lados: 14, ponta: 0.3 }));
  for (const l of [-1, 1]) cab.add(rolo(preto, [[l * 0.1, 0.22, -0.1, 0.022], [l * 0.2, 0.42, -0.2, 0.016]], { lados: 6 }), miudo(esfera(luz, 0.05, [l * 0.2, 0.44, -0.21])));
  cab.add(...olhos({ x: 0.115, y: 0.03, z: -0.17, raio: 0.095, iris: 0x2a7a5a }));
  corpo.add(cab);
  // Câmera nas mãos.
  const camera = parte('camera', [0, 0, -0.36]);
  camera.add(bloco(preto, [0.32, 0.2, 0.13], [0, 0, 0], 0.03), bloco(metal, [0.12, 0.07, 0.1], [-0.06, 0.13, 0], 0.02));
  const lente = disco(metal, 0.085, 0.1, [0, 0, -0.09]);
  lente.rotation.x = Math.PI / 2;
  camera.add(lente, miudo(esfera(vidro, 0.065, [0, 0, -0.14], [1, 1, 0.5])));
  corpo.add(camera);
  for (const l of [-1, 1]) corpo.add(rolo(preto, [[l * 0.16, 0, -0.08, 0.04], [l * 0.22, -0.05, -0.22, 0.035], [l * 0.15, -0.02, -0.34, 0.04]], { lados: 7 }), rolo(preto, [[l * 0.12, -0.16, 0.08, 0.035], [l * 0.18, -0.32, 0.04, 0.03]], { lados: 6 }));
  for (const [nome, l] of [['asaE', -1], ['asaD', 1]] as const) corpo.add(parte(nome, [l * 0.1, 0.2, 0.06], rolo(vidro, [[0, 0, 0, 0.05, 0.015], [l * 0.3, 0.12, 0.1, 0.16, 0.014], [l * 0.6, 0.16, 0.2, 0.09, 0.012]], { lados: 9 })));
  g.add(corpo);
  return g;
}

/** Bando: quatro patinhos em fila torta. */
function desenharBando() {
  const g = new THREE.Group();
  for (const [x, z, giro, e] of [[0, -0.35, 0.1, 1], [-0.6, 0.12, 0.35, 0.92], [0.6, 0.08, -0.3, 0.95], [0.02, 0.5, 0, 0.88]]) {
    const pato = desenharPato(false)();
    pato.position.set(x, 0, z);
    pato.rotation.y = giro;
    pato.scale.setScalar(e);
    // Os nomes se repetiriam: aqui eles se mexem inteiros.
    pato.traverse((o) => (o.name = ''));
    pato.name = `pato${g.children.length}`;
    g.add(pato);
  }
  return g;
}

/** Contorno de um raio gordo de desenho animado, da ponta de cima até a de baixo. */
const RAIO: [number, number][] = [[-0.1, 0.9], [-0.42, 0.02], [-0.1, 0.02], [-0.34, -0.9], [0.46, 0.2], [0.12, 0.2], [0.46, 0.9]];
/** Raio com o miolo mais claro saltando para a frente. */
function raioDe(cor: THREE.Material, miolo: THREE.Material, tamanho: number, pos: [number, number, number], giro = 0) {
  const g = new THREE.Group();
  const forma = (k: number, dx: number, dy: number): [number, number][] => RAIO.map(([x, y]) => [(x * k + dx) * tamanho, (y * k + dy) * tamanho]);
  g.add(chapa(cor, RAIO.map(([x, y]) => [x * tamanho, y * tamanho]), 0.26 * tamanho), miudo(chapa(miolo, forma(0.56, 0.02, 0.06), 0.34 * tamanho)));
  g.position.set(...pos);
  g.rotation.z = giro;
  return g;
}
/** Estrela de pontas, para estouro e faísca. */
const estrela = (mat: THREE.Material, pontas: number, fora: number, dentro: number, fundo: number, pos: [number, number, number]) =>
  chapa(mat, Array.from({ length: pontas * 2 }, (_, i) => {
    const r = i % 2 ? dentro : fora * (i % 4 ? 0.82 : 1);
    return [Math.sin((i / pontas) * Math.PI) * r, Math.cos((i / pontas) * Math.PI) * r] as [number, number];
  }), fundo, pos);

/** Choque: um raio azul gordo na frente de um estouro. */
function desenharChoque() {
  const azul = tinta(0x1fb4ff, { emissive: 0x0a7ae0, emissiveIntensity: 0.45 });
  const claro = tinta(0xe2fbff, { emissive: 0x8fefff, emissiveIntensity: 0.75 });
  const luz = tinta(0xfff3a6, { emissive: 0xffd23f, emissiveIntensity: 0.6 });
  const g = new THREE.Group();
  g.add(estrela(tinta(0x2b57e0, { emissive: 0x1a2fc0, emissiveIntensity: 0.5 }), 10, 1, 0.66, 0.08, [0, 0.95, 0.24]));
  g.add(miudo(estrela(claro, 10, 0.74, 0.5, 0.08, [0, 0.95, 0.14])));
  g.add(raioDe(azul, claro, 1.02, [0, 0.95, -0.16], -0.12));
  for (const [x, y, r] of [[-0.86, 1.62, 0.2], [0.9, 1.5, 0.15], [0.84, 0.3, 0.22]]) g.add(estrela(luz, 4, r, r * 0.4, 0.06, [x, y, -0.2]));
  return g;
}

/** Fibra solta da casca do coco. */
const fiapos = (mat: THREE.Material, quantos: number) => Array.from({ length: quantos }, (_, i) => {
  const [a, b] = [i * 2.4, Math.acos(1 - (2 * (i + 0.5)) / quantos)];
  return espinho(mat, 0.09, 0.26, [Math.sin(b) * Math.cos(a) * 0.98, Math.cos(b) * 0.98, Math.sin(b) * Math.sin(a) * 0.98], [Math.sin(a) * b + 0.5, 0, -Math.cos(a) * b], 0.5, 4);
});

/** Coco inteiro, de raio 1: casca peluda e os três furinhos, que parecem uma cara. */
function desenharCoco() {
  const casca = tinta(0x8a5128);
  const escura = tinta(0x5a3018);
  const g = new THREE.Group();
  g.add(esfera(casca, 1, [0, 0, 0], [1, 1.06, 1]), ...fiapos(escura, 16).map((f) => miudo(f)));
  g.add(miudo(esfera(tinta(0xa96a38), 0.62, [0, 0.12, -0.5], [1, 0.95, 0.9])));
  for (const [x, y, r] of [[-0.25, 0.3, 0.15], [0.25, 0.3, 0.15], [0, -0.08, 0.18]]) g.add(miudo(esfera(tinta(0x24120c), r, [x, y, -1.02 + Math.abs(x) * 0.12], [1, 1.1, 0.4])));
  return g;
}

/** Metade de um coco, de boca para cima: casca, polpa branca e o oco no meio. */
function desenharMeioCoco() {
  const g = new THREE.Group();
  const casca = tinta(0x8a5128);
  const meia = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), casca);
  meia.castShadow = true;
  g.add(meia, argola(tinta(0x5a3018), 0.95, 0.09, [0, 0, 0]), miudo(disco(tinta(0xffffff), 0.93, 0.08, [0, 0, 0])), miudo(disco(tinta(0xd9e6e2), 0.56, 0.06, [0, 0.03, 0])));
  return g;
}

/** Chuva de Cocos: três caindo e um já rachado no chão. */
function desenharCocos() {
  const g = new THREE.Group();
  const por = (o: THREE.Group, x: number, y: number, z: number, e: number, giro: [number, number, number]) => {
    o.position.set(x, y, z);
    o.scale.setScalar(e);
    o.rotation.set(...giro);
    g.add(o);
  };
  por(desenharCoco(), 0.1, 1.08, -0.1, 0.5, [-0.1, 0.1, 0.2]);
  por(desenharCoco(), -0.78, 1.46, 0.35, 0.3, [0.3, 0.5, -0.4]);
  por(desenharCoco(), 0.92, 1.5, 0.4, 0.27, [0.2, -0.5, 0.5]);
  por(desenharMeioCoco(), -0.52, 0.32, -0.45, 0.4, [-0.75, 0, 0.3]);
  por(desenharMeioCoco(), 0.62, 0.3, -0.4, 0.36, [-0.7, 0, -0.35]);
  for (const [x, y] of [[-0.98, 0.72], [0.02, 0.36], [1.05, 0.66]]) g.add(miudo(bloco(tinta(0xffffff), [0.12, 0.1, 0.09], [x, y, -0.6], 0.03, [0.4, 0.3, x])));
  return g;
}

/** Trovoada: nuvem brava, um raio enorme e a água espirrando onde ele bate. */
function desenharTrovoada() {
  const nuvem = tinta(0x565d92);
  const clara = tinta(0x7f88c0);
  const escura = tinta(0x363b68);
  const luz = tinta(0xffc81e, { emissive: 0xffa200, emissiveIntensity: 0.45 });
  const miolo = tinta(0xfffbd6, { emissive: 0xfff09a, emissiveIntensity: 0.7 });
  const agua = tinta(0x3fd2e6, { emissive: 0x1290b8, emissiveIntensity: 0.4 });
  const espuma = tinta(0xf2ffff, { emissive: 0xbff4ff, emissiveIntensity: 0.4 });
  const g = new THREE.Group();
  for (const [x, y, z, r] of [[0, 1.62, 0, 0.5], [-0.55, 1.5, 0.03, 0.38], [0.57, 1.52, 0.03, 0.38], [-0.9, 1.38, 0.05, 0.25], [0.92, 1.4, 0.05, 0.25]]) g.add(esfera(nuvem, r, [x, y, z]));
  for (const [x, y, r] of [[-0.28, 1.95, 0.33], [0.3, 1.92, 0.31]]) g.add(esfera(clara, r, [x, y, 0.08]));
  g.add(rolo(escura, [[-0.88, 1.24, 0.02, 0.17], [0, 1.2, -0.02, 0.25], [0.9, 1.25, 0.02, 0.17]]));
  g.add(...olhos({ x: 0.21, y: 1.62, z: -0.46, raio: 0.14, iris: 0xffc22e, palpebra: escura, bravo: 1 }));
  // Boca de quem está rosnando, com dentes.
  g.add(miudo(bloco(tinta(PRETO), [0.36, 0.13, 0.08], [0, 1.37, -0.46], 0.04)));
  for (const x of [-0.1, 0, 0.1]) g.add(miudo(bloco(tinta(CREME), [0.075, 0.07, 0.05], [x, 1.385, -0.5], 0.015)));
  g.add(raioDe(luz, miolo, 0.62, [0.02, 0.62, -0.3], -0.06));
  // Coroa de água.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const [x, z, alto] = [Math.sin(a), Math.cos(a), 0.4 + (i % 2) * 0.2];
    // Língua de água que abre para fora e termina em gota.
    g.add(rolo(agua, [[x * 0.42, 0, z * 0.3 - 0.1, 0.15], [x * 0.5, alto * 0.55, z * 0.36 - 0.1, 0.095], [x * 0.68, alto, z * 0.5 - 0.1, 0.075]], { lados: 9 }), esfera(espuma, 0.085, [x * 0.69, alto + 0.02, z * 0.5 - 0.1]));
  }
  g.add(argola(espuma, 0.62, 0.07, [0, 0.04, -0.1]), miudo(argola(espuma, 0.92, 0.04, [0, 0.02, -0.1])));
  for (const [x, y] of [[-0.78, 0.52], [0.8, 0.6], [0.62, 0.86]]) g.add(esfera(agua, 0.075, [x, y, -0.25], [1, 1.3, 1]));
  return g;
}

const G = 0.02;
const bate = (golpe = 0) => Math.sin(golpe * Math.PI);
export const CRIAR_ALIADO: Record<AliadoId, () => Boneco> = {
  tatu: fabrica(desenharTatu, (p, tempo, andado) => {
    p.bola.rotation.x = -andado / 0.5;
    p.cara.position.y = 0.46 + Math.sin(tempo * 5) * 0.012;
  }, G),
  caranguarda: fabrica(desenharCaranguarda, (p, tempo, andado, { golpe }) => {
    p.corpo.position.y = 0.48 + Math.abs(Math.sin(andado * 9)) * 0.03;
    for (let i = 0; i < 4; i++) p[`perna${i}`].rotation.x = Math.sin(andado * 9 + i * Math.PI) * 0.35;
    p.pincaE.rotation.set(bate(golpe) * 0.7, Math.sin(tempo * 3) * 0.12, 0);
    p.pincaD.rotation.set(bate(golpe) * 0.7, Math.sin(tempo * 3 + 2) * 0.12, 0);
  }, G),
  lontrombadinha: fabrica(desenharLontrombadinha, (p, tempo, andado, { golpe }) => {
    const passo = Math.sin(andado * 7);
    p.corpo.position.y = Math.abs(passo) * 0.05;
    p.corpo.rotation.z = passo * 0.08;
    p.peE.rotation.x = passo * 0.5;
    p.peD.rotation.x = -passo * 0.5;
    p.bracoE.rotation.x = -passo * 0.4;
    p.bracoD.rotation.x = passo * 0.4 + bate(golpe) * 1.5;
    p.cauda.rotation.y = Math.sin(tempo * 4) * 0.2;
  }, G),
  sanguessuga: fabrica(desenharSanguessuga, (p, tempo, andado, { golpe }) => {
    const estica = Math.sin(andado * 6 + tempo * 1.5) * 0.05;
    p.corpo.scale.set(1 - estica, 1 + estica, 1 - estica);
    p.cabeca.rotation.z = Math.sin(tempo * 2) * 0.05;
    p.bracoD.position.z = -0.02 - bate(golpe) * 0.25;
  }, G),
  peligancho: fabrica(desenharPeligancho, (p, tempo, andado, { golpe }) => {
    const passo = Math.sin(andado * 7);
    p.corpo.rotation.z = passo * 0.09;
    p.peE.rotation.x = passo * 0.6;
    p.peD.rotation.x = -passo * 0.6;
    p.bico.rotation.x = Math.sin(tempo * 3) * 0.05 - bate(golpe) * 0.6;
    p.asaE.rotation.z = -Math.abs(passo) * 0.4;
    p.asaD.rotation.z = Math.abs(passo) * 0.4;
  }, G),
  famiranha: fabrica(desenharFamiranha, (p, tempo, andado, { golpe }) => {
    const onda = Math.sin(tempo * 7 + andado * 5);
    p.cauda.rotation.y = onda * 0.6;
    p.corpo.rotation.y = onda * 0.08;
    p.asaE.rotation.z = -onda * 0.3;
    p.asaD.rotation.z = onda * 0.3;
    p.queixo.rotation.x = -Math.max(0, Math.sin(tempo * 5)) * 0.18 - bate(golpe) * 0.5;
  }, G),
  patrulha: fabrica(desenharPato(true), moverPato, G),
  patinho: fabrica(desenharPato(false), moverPato, 0.03),
  cigarrock: fabrica(desenharCigarrock, (p, tempo, _andado, { golpe }) => {
    // As asas batem rápido, e o golpe é um acorde com o corpo todo.
    const asa = 0.45 + Math.sin(tempo * 42 + 3.6) * 0.55;
    p.asaE.rotation.z = -asa;
    p.asaD.rotation.z = asa;
    p.corpo.rotation.x = -0.12 - bate(golpe) * 0.3;
    p.cabeca.rotation.x = Math.sin(tempo * 9) * 0.1 - bate(golpe) * 0.35;
    p.bracoE.rotation.x = Math.sin(tempo * 18) * 0.18 - bate(golpe) * 0.7;
    p.guitarra.rotation.z = Math.sin(tempo * 9) * 0.05 + bate(golpe) * 0.35;
  }, G),
  patinhos: fabrica(desenharBando, (p, tempo, andado) => {
    for (let i = 0; i < 4; i++) {
      p[`pato${i}`].position.y = Math.abs(Math.sin(andado * 7 + tempo * 3 + i * 1.7)) * 0.07;
      p[`pato${i}`].rotation.z = Math.sin(andado * 7 + i * 2) * 0.12;
    }
  }, 0.026),
  vagaflash: fabrica(desenharVagaflash, (p, tempo, _andado, { golpe }) => {
    const asa = 0.3 + Math.sin(tempo * 38) * 0.6;
    p.asaE.rotation.z = -asa;
    p.asaD.rotation.z = asa;
    p.farol.scale.setScalar(1 + Math.sin(tempo * 5) * 0.06 + bate(golpe) * 0.35);
    p.camera.position.z = -0.36 - bate(golpe) * 0.12;
    p.cabeca.rotation.z = Math.sin(tempo * 2.4) * 0.09;
  }, G),
  morceco: fabrica(desenharMorceco, (p, tempo, _andado, { golpe }) => {
    const asa = Math.sin(tempo * 9) * 0.5;
    p.asaE.rotation.z = -asa;
    p.asaD.rotation.z = asa;
    p.corpo.position.y = 0.55 - Math.sin(tempo * 9) * 0.04;
    p.cabeca.rotation.x = -bate(golpe) * 0.3;
    p.boca.scale.setScalar(1 + bate(golpe) * 0.9);
  }, G),
  choque: fabrica(desenharChoque, () => {}, G),
  cocos: fabrica(desenharCocos, () => {}, G),
  trovoada: fabrica(desenharTrovoada, () => {}, G),
  coachmingo: fabrica(desenharCoachmingo, (p, tempo, andado, { golpe }) => {
    const passo = Math.sin(andado * 5);
    p.corpo.position.y = Math.abs(passo) * 0.05;
    p.pescoco.rotation.x = Math.sin(tempo * 4) * 0.05 - bate(golpe) * 0.35;
    p.peE.rotation.x = passo * 0.5;
    p.peD.rotation.x = -passo * 0.5;
    p.asaD.rotation.z = Math.max(0, Math.sin(tempo * 4)) * 0.35;
  }, G),
};

function moverPato(p: Record<string, THREE.Group>, tempo: number, andado: number, { golpe }: { golpe?: number }) {
  const passo = Math.sin(andado * 7);
  p.corpo.rotation.z = passo * 0.14;
  p.cabeca.rotation.x = Math.sin(tempo * 2.5) * 0.04 - bate(golpe) * 0.3;
  p.peE.position.z = -0.03 + passo * 0.1;
  p.peD.position.z = -0.03 - passo * 0.1;
  p.asaE.rotation.z = -Math.abs(passo) * 0.35;
  p.asaD.rotation.z = Math.abs(passo) * 0.35;
  p.asaD.rotation.x = bate(golpe) * -0.9;
}

/** Coco solto e meio coco, para a chuva deles na arena. */
export const criarCoco = fabrica(desenharCoco, () => {}, 0.08);
export const criarMeioCoco = fabrica(desenharMeioCoco, () => {}, 0.08);
