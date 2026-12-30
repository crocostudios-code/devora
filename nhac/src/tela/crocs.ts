import * as THREE from 'three';
import type { CrocId } from '../config';
import { fabrica, parte, type Boneco, type Mover } from './boneco';
import { argola, bloco, casca, disco, esfera, espinho, miudo, olhos, rolo, tinta, type Estacao } from './formas';

const DENTE = 0xfff4d6;

interface Cabeca {
  pele: THREE.Material;
  claro: THREE.Material;
  escuro: THREE.Material;
  pos: [number, number, number];
  /** Meia largura do crânio. As outras medidas saem dela. */
  largo: number;
  /** Do crânio até a ponta do focinho. */
  comprido: number;
  /** Grossura do focinho em relação ao crânio. */
  grosso?: number;
  dentes?: number;
  iris?: number;
  globo?: number;
  olho?: number;
  brilho?: number;
  bravo?: number;
}

/** Cabeça de crocodilo: crânio, focinho com narinas, dentes, olhos saltados e um queixo que abre. */
function cabeca({ pele, claro, escuro, pos, largo: l, comprido: c, grosso = 0.72, dentes = 4, iris, globo, brilho, olho = 0.34, bravo = 0 }: Cabeca) {
  const dente = tinta(DENTE);
  const g = l * grosso;
  const cab = parte('cabeca', pos);
  cab.add(rolo(pele, [
    [0, 0.02, l * 0.62, l * 0.6, l * 0.5],
    [0, 0.08, l * 0.1, l * 1.02, l * 0.72],
    [0, 0.02, -l * 0.5, l * 0.86, l * 0.52],
    [0, -0.02, -l * 0.5 - c * 0.45, g * 0.82, l * 0.3],
    [0, 0, -l * 0.5 - c * 0.85, g * 0.98, l * 0.32],
  ], { lados: 18, ponta: 0.75 }));
  const ponta = -l * 0.5 - c * 0.92;
  for (const lado of [-1, 1]) {
    cab.add(esfera(pele, l * 0.17, [lado * g * 0.42, l * 0.28, ponta + l * 0.06], [1, 0.8, 1.15]));
    cab.add(miudo(esfera(tinta(0x1b1512), l * 0.075, [lado * g * 0.42, l * 0.4, ponta - l * 0.02], [1, 0.6, 1.2])));
    // Os olhos ficam em cima de dois morros.
    cab.add(esfera(pele, l * (olho + 0.1), [lado * l * 0.52, l * 0.6, -l * 0.02], [1, 0.95, 1.1]));
    for (let i = 0; i < dentes; i++) {
      const t = i / Math.max(1, dentes - 1);
      const z = -l * 0.62 - c * (0.12 + t * 0.7);
      const x = g * (0.8 + Math.abs(t - 0.45) * 0.2);
      cab.add(miudo(espinho(dente, l * 0.12, l * (i % 2 ? 0.26 : 0.36), [lado * x, -l * 0.23, z], [Math.PI, 0, lado * -0.1])));
    }
  }
  cab.add(...olhos({ x: l * 0.52, y: l * 0.8, z: -l * 0.16, raio: l * olho, iris, globo, brilho, palpebra: escuro, bravo }));
  // Óculos escuros de quando está de folga: a parte aparece e some.
  const folga = parte('folga', [0, l * 0.8, -l * 0.16]);
  const lente = tinta(0x15131d, { roughness: 0.25 });
  for (const lado of [-1, 1]) {
    folga.add(bloco(lente, [l * olho * 2.3, l * olho * 1.55, l * 0.16], [lado * l * 0.52, l * 0.02, -l * olho * 1.15], l * 0.07, [-0.25, lado * -0.12, 0]));
    folga.add(miudo(bloco(tinta(0xffffff), [l * 0.24, l * 0.05, l * 0.02], [lado * l * 0.52 - l * 0.1, l * 0.14, -l * olho * 1.15 - l * 0.1], l * 0.01, [-0.25, 0, 0.5])));
    folga.add(rolo(lente, [[lado * l * 0.9, l * 0.05, -l * olho, l * 0.05], [lado * l * 0.95, 0, l * 0.45, l * 0.05]], { lados: 6, passos: 1 }));
  }
  folga.add(rolo(lente, [[-l * 0.3, l * 0.06, -l * olho * 1.2, l * 0.06], [l * 0.3, l * 0.06, -l * olho * 1.2, l * 0.06]], { lados: 6, passos: 1 }));
  cab.add(folga);
  const queixo = parte('queixo', [0, -l * 0.3, l * 0.1]);
  queixo.add(rolo(claro, [
    [0, -0.02, 0, l * 0.74, l * 0.22],
    [0, -0.02, -l * 0.6, l * 0.72, l * 0.2],
    [0, 0, -l * 0.6 - c * 0.45, g * 0.76, l * 0.15],
    [0, 0.02, -l * 0.6 - c * 0.8, g * 0.84, l * 0.14],
  ], { lados: 14, ponta: 0.6 }));
  queixo.add(rolo(tinta(0xe0566a), [[0, l * 0.13, -l * 0.3, l * 0.5, l * 0.06], [0, l * 0.14, -l * 0.5 - c * 0.5, g * 0.55, l * 0.06]], { lados: 10 }));
  cab.add(queixo);
  return cab;
}

/** Rabo inteiriço com escamas em cima. Começa no quadril e ondula. */
function rabo(pele: THREE.Material, escama: THREE.Material, pos: [number, number, number], comprido: number, grosso: number, forca: number, ritmo: number, escamas = 5) {
  const r = parte('rabo', pos);
  Object.assign(r.userData, { forca, ritmo });
  const desce = pos[1] - 0.12;
  r.add(rolo(pele, [
    [0, 0, -0.1, grosso, grosso * 0.95],
    [0, -desce * 0.45, comprido * 0.3, grosso * 0.72, grosso * 0.7],
    [0, -desce * 0.85, comprido * 0.65, grosso * 0.42, grosso * 0.42],
    [0, -desce * 0.95, comprido, grosso * 0.1, grosso * 0.12],
  ], { lados: 10, passos: 4 }));
  for (let i = 0; i < escamas; i++) {
    const t = (i + 0.6) / escamas;
    const k = 1 - t * 0.7;
    r.add(espinho(escama, grosso * 0.4 * k, grosso * 0.85 * k, [0, -desce * Math.min(0.95, t * 1.25) + grosso * 1.05 * k, comprido * t * 0.92], [0.35, 0, 0], 0.5, 5));
  }
  return r;
}

/** Pata com três garras. */
function pe(pele: THREE.Material, garra: THREE.Material, x: number, tamanho: number, z = -0.1) {
  const pecas: THREE.Object3D[] = [rolo(pele, [[x, tamanho * 1.7, z + 0.1, tamanho * 0.85], [x, tamanho * 0.6, z + 0.04, tamanho * 0.85, tamanho * 0.95]]), esfera(pele, tamanho, [x, tamanho * 0.5, z - tamanho * 0.4], [1.05, 0.52, 1.45])];
  for (const d of [-1, 0, 1]) pecas.push(miudo(espinho(garra, tamanho * 0.2, tamanho * 0.5, [x + d * tamanho * 0.55, tamanho * 0.28, z - tamanho * (1.75 - Math.abs(d) * 0.2)], [-Math.PI / 2, 0, 0])));
  return pecas;
}

/** Braço que sai do ombro, com mão e garras. dobra leva a mão para a frente. */
function braco(nome: string, pele: THREE.Material, garra: THREE.Material, lado: number, ombro: [number, number, number], comprido: number, grosso: number, abre = 0.5) {
  const mao: [number, number, number] = [lado * comprido * abre, -comprido * 0.72, -comprido * 0.55];
  const b = parte(nome, [lado * ombro[0], ombro[1], ombro[2]]);
  b.add(rolo(pele, [[0, 0, 0, grosso * 1.1], [lado * comprido * abre * 0.85, -comprido * 0.45, -comprido * 0.05, grosso * 0.9], [...mao, grosso * 0.95]], { lados: 10 }));
  b.add(esfera(pele, grosso * 1.25, mao, [1, 0.9, 1.1]));
  for (const d of [-1, 0, 1]) b.add(miudo(espinho(garra, grosso * 0.3, grosso * 0.8, [mao[0] + d * grosso * 0.7, mao[1] - grosso * 0.3, mao[2] - grosso * 1.25], [-Math.PI / 2 - 0.4, 0, 0])));
  return b;
}

/** Fileira de escamas pelas costas. */
const escamas = (mat: THREE.Material, pontos: Estacao[]) =>
  pontos.map(([x, y, z, t, giro = 0.5]) => espinho(mat, t * 0.8, t * 1.5, [x, y, z], [giro, 0, 0], 0.6, 5));

/** Boca, respiração e braços, iguais para todos. Cada Croc soma o seu jeito. */
const viver = (aberta: number, folego: number, jeito: Mover = () => {}): Mover => (p, tempo, andado, agora) => {
  const morde = Math.max(Math.sin((agora.golpe ?? 0) * Math.PI), Math.abs(Math.sin((agora.mastigada ?? 0) * Math.PI * 3)) * (agora.mastigada ?? 0));
  p.queixo.rotation.x = -(aberta + Math.max(0, Math.sin(tempo * 0.9)) ** 8 * 0.12 + morde * 0.55);
  p.cabeca.rotation.x = morde * 0.22 + aberta * 0.5;
  p.cabeca.rotation.set(p.cabeca.rotation.x, 0, Math.sin(tempo * 1.1) * 0.03);
  p.corpo.scale.y = 1 + Math.sin(tempo * folego) * 0.022;
  p.bracoE.rotation.x = Math.sin(tempo * folego) * 0.08 + morde * 0.9;
  p.bracoD.rotation.x = -Math.sin(tempo * folego) * 0.08 + morde * 0.9;
  jeito(p, tempo, andado, agora);
  const folga = agora.folga ?? 0;
  p.folga.visible = folga > 0.5;
  if (!folga) return;
  // De boa: mãos para trás, balanço devagar e uma olhada para cada lado.
  p.bracoE.rotation.x += (-0.75 - p.bracoE.rotation.x) * folga;
  p.bracoD.rotation.x += (-0.75 - p.bracoD.rotation.x) * folga;
  p.cabeca.rotation.y = Math.sin(tempo * 0.7) * 0.42 * folga;
  p.cabeca.rotation.x += (0.1 + Math.sin(tempo * 1.9) * 0.07 - p.cabeca.rotation.x) * folga;
};

/** Croc, o inicial: médio e gordinho, verde, com argola no pescoço. */
function desenharCroc() {
  const verde = tinta(0x63c63a);
  const claro = tinta(0xe3ee9a);
  const escuro = tinta(0x2f8a34);
  const ouro = tinta(0xffc22e, { metalness: 0.35, roughness: 0.4 });
  const garra = tinta(DENTE);
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(verde, [[0, 0.32, 0.04, 0.5, 0.5], [0, 0.62, 0.06, 0.7, 0.66], [0, 0.95, 0.04, 0.58, 0.54], [0, 1.2, -0.02, 0.4, 0.38]], { lados: 18 }));
  corpo.add(esfera(claro, 0.58, [0, 0.66, -0.2], [0.92, 1, 0.92]));
  const colar = argola(ouro, 0.47, 0.095, [0, 1.17, -0.06]);
  colar.rotation.x = Math.PI / 2 - 0.12;
  corpo.add(colar, disco(ouro, 0.15, 0.07, [0, 1.0, -0.56]));
  (corpo.children.at(-1) as THREE.Mesh).rotation.x = Math.PI / 2 - 0.25;
  corpo.add(...escamas(escuro, [[0, 1.16, 0.56, 0.26, 0.9], [0, 0.84, 0.8, 0.3, 1.2]]));
  const cab = cabeca({ pele: verde, claro, escuro, pos: [0, 1.52, -0.08], largo: 0.5, comprido: 0.62, grosso: 0.8, iris: 0xe08a1c });
  cab.add(...escamas(escuro, [[0, 0.5, 0.1, 0.2, 0.3], [0, 0.38, 0.36, 0.24, 0.8]]));
  corpo.add(cab, braco('bracoE', verde, garra, -1, [0.56, 1.0, -0.06], 0.52, 0.135), braco('bracoD', verde, garra, 1, [0.56, 1.0, -0.06], 0.52, 0.135));
  g.add(corpo, rabo(verde, escuro, [0, 0.5, 0.5], 1.35, 0.38, 0.5, 2.2));
  for (const l of [-1, 1]) g.add(...pe(verde, garra, l * 0.4, 0.24));
  return g;
}

/** Harry, o guloso: enorme e largo, verde-musgo, boca aberta, guardanapo no pescoço. */
function desenharHarry() {
  const musgo = tinta(0x4d7d35);
  const claro = tinta(0xd8cf86);
  const escuro = tinta(0x2b4a22);
  const garra = tinta(DENTE);
  const pano = tinta(0xf5efe2);
  const xadrez = tinta(0xd8433a);
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(musgo, [[0, 0.3, 0.08, 0.82, 0.74], [0, 0.72, 0.08, 1.16, 0.98], [0, 1.15, 0.04, 0.95, 0.8], [0, 1.42, 0, 0.62, 0.55]], { lados: 20 }));
  corpo.add(esfera(claro, 0.95, [0, 0.72, -0.24], [0.98, 0.88, 0.92]));
  corpo.add(esfera(tinta(0xa89c55), 0.05, [0, 0.62, -1.1], [1, 1, 0.5]));
  // Guardanapo amarrado, pronto para comer.
  corpo.add(argola(xadrez, 0.68, 0.085, [0, 1.36, -0.02]));
  corpo.add(bloco(pano, [0.8, 0.62, 0.07], [0, 0.98, -1.1], 0.03, [0.2, 0, 0]));
  for (const x of [-0.2, 0.2]) corpo.add(bloco(xadrez, [0.1, 0.62, 0.075], [x, 0.98, -1.108], 0.02, [0.2, 0, 0]));
  for (const l of [-1, 1]) corpo.add(rolo(xadrez, [[l * 0.06, 1.4, 0.66, 0.08], [l * 0.3, 1.5, 0.82, 0.14, 0.05]], { lados: 8 }));
  corpo.add(...escamas(escuro, [[-0.42, 1.22, 0.76, 0.24, 1], [0.42, 1.22, 0.76, 0.24, 1], [-0.52, 0.84, 1.0, 0.28, 1.3], [0.52, 0.84, 1.0, 0.28, 1.3], [0, 1.0, 1.08, 0.3, 1.2]]));
  const cab = cabeca({ pele: musgo, claro, escuro, pos: [0, 1.76, -0.16], largo: 0.68, comprido: 0.62, grosso: 0.98, dentes: 5, iris: 0xc9a11d, olho: 0.27 });
  cab.add(...escamas(escuro, [[0, 0.62, 0.16, 0.26, 0.4], [0, 0.44, 0.48, 0.26, 0.9]]));
  corpo.add(cab, braco('bracoE', musgo, garra, -1, [0.95, 1.12, -0.05], 0.55, 0.2), braco('bracoD', musgo, garra, 1, [0.95, 1.12, -0.05], 0.55, 0.2));
  g.add(corpo, rabo(musgo, escuro, [0, 0.55, 0.85], 1.2, 0.5, 0.4, 1.6, 4));
  for (const l of [-1, 1]) g.add(...pe(musgo, garra, l * 0.58, 0.31, -0.16));
  return g;
}

/** Mike, o DJ: focinho fino e comprido, roxo-escuro, óculos, fone e caixas de som nas costas. */
function desenharMike() {
  const roxo = tinta(0x6d3fb0);
  const claro = tinta(0xc9a7ee);
  const escuro = tinta(0x40226f);
  const preto = tinta(0x221a2e);
  const cinza = tinta(0x4a3f5c);
  const neon = tinta(0xff5fc4, { emissive: 0xff3fb4, emissiveIntensity: 0.5 });
  const ciano = tinta(0x4be8ff, { emissive: 0x18bfe0, emissiveIntensity: 0.5 });
  const garra = tinta(DENTE);
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(roxo, [[0, 0.34, 0, 0.38, 0.36], [0, 0.7, 0.02, 0.48, 0.44], [0, 1.1, 0, 0.4, 0.36], [0, 1.35, -0.02, 0.27, 0.26]], { lados: 16 }));
  corpo.add(esfera(claro, 0.4, [0, 0.72, -0.14], [0.88, 1.15, 0.88]));
  // Colete aberto.
  for (const l of [-1, 1]) corpo.add(rolo(preto, [[l * 0.36, 1.18, -0.1, 0.12, 0.26], [l * 0.42, 0.82, -0.12, 0.12, 0.32], [l * 0.4, 0.52, -0.1, 0.11, 0.3]], { lados: 10 }));
  corpo.add(disco(ciano, 0.09, 0.05, [0, 1.02, -0.4]));
  (corpo.children.at(-1) as THREE.Mesh).rotation.x = Math.PI / 2;
  const cab = cabeca({ pele: roxo, claro, escuro, pos: [0, 1.66, -0.08], largo: 0.4, comprido: 1.12, grosso: 0.56, dentes: 6, iris: 0xff5fc4, olho: 0.3 });
  // Óculos de sol levantados e fone de ouvido.
  cab.add(rolo(preto, [[-0.5, 0.05, 0.12, 0.06, 0.08], [-0.42, 0.42, 0.16, 0.06, 0.08], [0, 0.6, 0.18, 0.07, 0.09], [0.42, 0.42, 0.16, 0.06, 0.08], [0.5, 0.05, 0.12, 0.06, 0.08]], { lados: 8 }));
  for (const l of [-1, 1]) {
    cab.add(esfera(preto, 0.21, [l * 0.44, 0.04, 0.1], [0.62, 1, 1]), esfera(neon, 0.15, [l * 0.52, 0.04, 0.1], [0.5, 1, 1]));
  }
  corpo.add(cab, braco('bracoE', roxo, garra, -1, [0.42, 1.1, -0.05], 0.58, 0.105, 0.6), braco('bracoD', roxo, garra, 1, [0.42, 1.1, -0.05], 0.58, 0.105, 0.6));
  // Duas caixas de som em leque, viradas para cima, para aparecer de cima.
  for (const l of [-1, 1]) {
    const torre = parte(l < 0 ? 'somE' : 'somD', [l * 0.42, 1.12, 0.52]);
    torre.rotation.set(-0.75, l * -0.12, l * -0.2);
    torre.add(bloco(preto, [0.66, 0.4, 1.02], [0, 0, 0], 0.07), bloco(cinza, [0.56, 0.05, 0.92], [0, 0.2, 0], 0.02));
    torre.add(disco(preto, 0.24, 0.05, [0, 0.235, 0.18]), argola(neon, 0.235, 0.035, [0, 0.265, 0.18]), casca(cinza, 0.15, [0, 0.2, 0.18], 0.5), argola(ciano, 0.125, 0.028, [0, 0.245, -0.27]), casca(cinza, 0.08, [0, 0.2, -0.27], 0.5));
    corpo.add(torre);
  }
  g.add(corpo, rabo(roxo, escuro, [0, 0.48, 0.38], 1.35, 0.27, 0.5, 3));
  for (const l of [-1, 1]) g.add(...pe(roxo, garra, l * 0.27, 0.19));
  return g;
}

/** Tony, o skatista: baixinho, laranja queimado, touca e joelheira, sobre uma prancha. */
function desenharTony() {
  const laranja = tinta(0xe8712a);
  const claro = tinta(0xffdca6);
  const escuro = tinta(0xa8431a);
  const touca = tinta(0x14898a);
  const barra = tinta(0x0d5f68);
  const garra = tinta(DENTE);
  const g = new THREE.Group();
  const prancha = parte('prancha', [0, 0.2, 0]);
  const lixa = tinta(0x2d2a38);
  const madeira = tinta(0xf0b04a);
  prancha.add(rolo(madeira, [[0, 0.16, -1.02, 0.24, 0.05], [0, 0.05, -0.78, 0.36, 0.055], [0, 0, -0.4, 0.38, 0.055], [0, 0, 0.4, 0.38, 0.055], [0, 0.05, 0.78, 0.36, 0.055], [0, 0.16, 1.02, 0.24, 0.05]], { lados: 14 }));
  prancha.add(bloco(lixa, [0.62, 0.03, 1.3], [0, 0.06, 0], 0.014), bloco(tinta(0xff4d6d), [0.62, 0.034, 0.12], [0, 0.061, 0.36], 0.014), bloco(tinta(0xffd23f), [0.62, 0.034, 0.12], [0, 0.061, 0.52], 0.014));
  for (const z of [-0.52, 0.52]) for (const x of [-0.3, 0.3]) {
    const roda = disco(tinta(0xff4d6d), 0.12, 0.12, [x, -0.1, z]);
    roda.rotation.z = Math.PI / 2;
    prancha.add(roda);
  }
  const corpo = parte('corpo', [0, 0.27, 0]);
  corpo.add(rolo(laranja, [[0, 0.22, 0.04, 0.32, 0.32], [0, 0.42, 0.05, 0.42, 0.4], [0, 0.66, 0.02, 0.33, 0.31]], { lados: 16 }), esfera(claro, 0.35, [0, 0.42, -0.1], [0.9, 1, 0.92]));
  const cab = cabeca({ pele: laranja, claro, escuro, pos: [0, 0.98, -0.04], largo: 0.42, comprido: 0.4, grosso: 0.8, dentes: 3, iris: 0x1f9d8f, olho: 0.36 });
  // Touca puxada para trás, com barra e pompom.
  cab.add(casca(touca, 0.47, [0, 0.12, 0.14], 0.5, [0.55, 0, 0], [1, 1.12, 1]));
  const dobra = argola(barra, 0.44, 0.075, [0, 0.13, 0.14]);
  dobra.rotation.x = Math.PI / 2 + 0.55;
  cab.add(dobra, esfera(tinta(0xfff3dc), 0.15, [0, 0.62, 0.44]));
  corpo.add(cab, braco('bracoE', laranja, garra, -1, [0.32, 0.64, 0], 0.42, 0.095, 1.1), braco('bracoD', laranja, garra, 1, [0.32, 0.64, 0], 0.42, 0.095, 1.1));
  for (const l of [-1, 1]) {
    corpo.add(rolo(laranja, [[l * 0.2, 0.26, 0, 0.14], [l * 0.24, 0.08, l * 0.2, 0.12]], { lados: 10 }), esfera(tinta(0xfff3dc), 0.17, [l * 0.24, 0.05, l * 0.26 - 0.05], [0.9, 0.6, 1.4]), bloco(barra, [0.26, 0.05, 0.4], [l * 0.24, 0, l * 0.26 - 0.05], 0.02));
  }
  corpo.add(rabo(laranja, escuro, [0, 0.3, 0.32], 0.85, 0.22, 0.7, 2.6, 4));
  g.add(prancha, corpo);
  return g;
}

/** Nina, a das sombras: alta e magra, preta fosca, capa com capuz e rachaduras de prata que acendem. */
function desenharNina() {
  const preto = tinta(0x24242c, { roughness: 0.95 });
  const barriga = tinta(0x3a3b47, { roughness: 0.95 });
  const capa = tinta(0x30303d, { roughness: 0.95 });
  const forro = tinta(0x17171d, { roughness: 0.95 });
  const prata = tinta(0xe9f1fa, { emissive: 0xbcd2ea, emissiveIntensity: 0.55, roughness: 0.3 });
  const garra = tinta(0xc9d3de);
  const g = new THREE.Group();
  const corpo = parte('corpo');
  corpo.add(rolo(preto, [[0, 0.5, 0.02, 0.24, 0.23], [0, 0.82, 0.03, 0.31, 0.28], [0, 1.2, 0, 0.27, 0.25], [0, 1.62, -0.02, 0.24, 0.22], [0, 1.9, -0.06, 0.18, 0.18]], { lados: 16 }), esfera(barriga, 0.26, [0, 0.98, -0.1], [0.85, 1.7, 0.85]));
  // Rachaduras: linhas quebradas que correm pelo corpo.
  const racha = (pontos: [number, number, number][], r = 0.022) => {
    for (let i = 0; i < pontos.length - 1; i++) corpo.add(miudo(rolo(prata, [[...pontos[i], r * (1.2 - i * 0.2)], [...pontos[i + 1], r * (1 - i * 0.2)]], { lados: 5, passos: 1 })));
  };
  racha([[0.02, 1.46, -0.27], [-0.09, 1.24, -0.31], [0.05, 1.08, -0.335], [-0.04, 0.84, -0.33]], 0.028);
  racha([[-0.09, 1.24, -0.31], [-0.2, 1.14, -0.25]]);
  racha([[0.05, 1.08, -0.335], [0.18, 0.98, -0.28]]);
  // Capa curta, aberta na frente, caindo dos ombros até o meio das costas.
  corpo.add(rolo(capa, [[0, 1.74, 0.02, 0.3, 0.28], [0, 1.55, 0.07, 0.47, 0.4], [0, 1.22, 0.16, 0.56, 0.44], [0, 1.08, 0.19, 0.6, 0.46]], { lados: 18, ponta: 0.12 }));
  corpo.add(argola(forro, 0.3, 0.075, [0, 1.76, 0]));
  racha([[-0.12, 1.66, 0.43], [0.04, 1.5, 0.52], [-0.08, 1.34, 0.6], [0.06, 1.14, 0.655]], 0.03);
  racha([[0.04, 1.5, 0.52], [0.22, 1.42, 0.53], [0.3, 1.26, 0.55]], 0.026);
  const cab = cabeca({ pele: preto, claro: barriga, escuro: forro, pos: [0, 2.12, -0.12], largo: 0.38, comprido: 0.86, grosso: 0.6, dentes: 5, iris: 0xbfe0ff, globo: 0xdfeaf5, brilho: 0.7, olho: 0.32, bravo: 0.3 });
  // Capuz com bico atrás.
  cab.add(casca(capa, 0.52, [0, 0.06, 0.22], 0.54, [1.15, 0, 0], [1, 1.05, 1.05]), espinho(capa, 0.26, 0.5, [0, 0.12, 0.72], [Math.PI / 2 + 0.25, 0, 0], 1, 12));
  for (const l of [-1, 1]) cab.add(rolo(prata, [[l * 0.05, 0.16, -0.5, 0.016], [l * -0.03, 0.13, -0.72, 0.02], [l * 0.07, 0.13, -0.92, 0.012]], { lados: 5, passos: 1 }));
  cab.add(rolo(prata, [[0.05, 0.62, 0.05, 0.02], [-0.07, 0.62, 0.24, 0.026], [0.06, 0.5, 0.46, 0.022]], { lados: 5, passos: 1 }));
  corpo.add(cab, braco('bracoE', preto, garra, -1, [0.3, 1.55, -0.02], 0.72, 0.085, 0.45), braco('bracoD', preto, garra, 1, [0.3, 1.55, -0.02], 0.72, 0.085, 0.45));
  const cauda = rabo(preto, prata, [0, 0.62, 0.22], 2.1, 0.22, 0.42, 1.5, 7);
  g.add(corpo, cauda);
  for (const l of [-1, 1]) {
    g.add(rolo(preto, [[l * 0.16, 0.62, 0.02, 0.15], [l * 0.2, 0.36, -0.04, 0.12], [l * 0.2, 0.16, 0.02, 0.1]], { lados: 10 }), ...pe(preto, garra, l * 0.2, 0.15));
  }
  return g;
}

const G = 0.028;
export const CRIAR_CROC: Record<CrocId, () => Boneco> = {
  croc: fabrica(desenharCroc, viver(0.08, 2.4), G),
  harry: fabrica(desenharHarry, viver(0.42, 1.8), G),
  mike: fabrica(desenharMike, viver(0.05, 3, (p, tempo) => {
    const batida = Math.max(0, Math.sin(tempo * 6)) ** 4;
    p.corpo.position.y = batida * 0.05;
    p.cabeca.rotation.x += batida * 0.12;
    p.somE.scale.setScalar(1 + batida * 0.07);
    p.somD.scale.setScalar(1 + batida * 0.07);
  }), G),
  tony: fabrica(desenharTony, viver(0.06, 2.6, (p, tempo) => {
    const ginga = Math.sin(tempo * 2.2);
    p.corpo.rotation.z = ginga * 0.09;
    p.prancha.rotation.z = ginga * 0.06;
    p.bracoE.rotation.z = ginga * 0.25;
    p.bracoD.rotation.z = ginga * 0.25;
  }), G),
  nina: fabrica(desenharNina, viver(0.03, 1.6, (p, tempo) => {
    p.corpo.position.y = Math.sin(tempo * 1.6) * 0.03;
  }), G),
};
