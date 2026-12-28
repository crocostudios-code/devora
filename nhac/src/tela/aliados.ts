import * as THREE from 'three';
import type { AliadoId } from '../config';
import { argola, caixa, capsula, disco, esfera, tinta } from './formas';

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

/** Cruz de duas caixas, virada para o lado da normal. */
function cruz(mat: THREE.Material, tamanho: number, pos: [number, number, number], deitada = false) {
  const g = new THREE.Group();
  g.add(caixa(mat, [tamanho, tamanho * 0.34, 0.05], [0, 0, 0]), caixa(mat, [tamanho * 0.34, tamanho, 0.05], [0, 0, 0]));
  g.position.set(...pos);
  if (deitada) g.rotation.x = -Math.PI / 2;
  return g;
}

/** Dra. Sanguessuga: cápsula vinho com cruz, chapéu de enfermeira e boca de ventosa. */
function criarSanguessuga(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const vinho = tinta(0x9c2450);
  const branco = tinta(0xfff6e8);
  const vermelho = tinta(0xe5322d);
  corpo.add(capsula(vinho, 0.3, 0.5, [0, 0.62, 0]));
  for (const y of [0.4, 0.58, 0.76]) corpo.add(argola(tinta(0x6e1437), 0.3, 0.03, [0, y, 0]));
  corpo.add(esfera(tinta(0xf08aa6), 0.13, [0, 0.72, -0.27], [1, 1, 0.5]));
  corpo.add(esfera(tinta(0x3d0a1e), 0.07, [0, 0.72, -0.33], [1, 1, 0.5]));
  corpo.add(caixa(branco, [0.5, 0.2, 0.34], [0, 1.16, 0.02]));
  corpo.add(cruz(vermelho, 0.24, [0, 1.27, 0.02], true), cruz(vermelho, 0.17, [0, 1.16, -0.16]));
  corpo.add(cruz(branco, 0.3, [0, 0.62, 0.31]));
  olhinhos(corpo, 0.13, 0.96, -0.24, 0.08);
  grupo.add(corpo);
  return {
    grupo,
    animar(tempo, andado) {
      const estica = Math.sin(andado * 6 + tempo * 1.5) * 0.06;
      corpo.scale.set(1 - estica, 1 + estica, 1 - estica);
    },
  };
}

/** Peligancho: cápsula branca com bico amarelo enorme, em forma de gancho. */
function criarPeligancho(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const branco = tinta(0xfdf7ea);
  const amarelo = tinta(0xffb21f);
  const preto = tinta(0x2c2a33);
  corpo.add(capsula(branco, 0.3, 0.42, [0, 0.62, 0.05]));
  corpo.add(esfera(branco, 0.22, [0, 1.1, -0.08]));
  const bico = new THREE.Group();
  bico.position.set(0, 1.04, -0.22);
  bico.add(caixa(amarelo, [0.2, 0.09, 0.72], [0, 0, -0.34]), caixa(amarelo, [0.14, 0.24, 0.1], [0, -0.1, -0.68]));
  bico.add(esfera(tinta(0xff8c3a), 0.19, [0, -0.13, -0.26], [0.7, 0.8, 1.5]));
  corpo.add(bico);
  olhinhos(corpo, 0.15, 1.18, -0.2, 0.075);
  const asas = [-1, 1].map((lado) => {
    const asa = new THREE.Group();
    asa.position.set(lado * 0.3, 0.75, 0.08);
    asa.add(esfera(branco, 0.24, [lado * 0.06, -0.08, 0], [0.35, 1, 1.1]), esfera(preto, 0.17, [lado * 0.08, -0.22, 0.14], [0.35, 1, 1]));
    corpo.add(asa);
    return asa;
  });
  for (const lado of [-1, 1]) grupo.add(caixa(amarelo, [0.14, 0.06, 0.24], [lado * 0.14, 0.05, -0.04]));
  grupo.add(corpo);
  return {
    grupo,
    animar(tempo, andado) {
      corpo.rotation.z = Math.sin(andado * 5) * 0.12;
      bico.rotation.x = Math.sin(tempo * 3) * 0.07;
      asas.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.12 + Math.abs(Math.sin(andado * 5)) * 0.35)));
    },
  };
}

/** Famiranha: cunha vermelha com dentes. */
function criarFamiranha(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  corpo.position.y = 0.45;
  const vermelho = tinta(0xe23b35);
  const escuro = tinta(0x8d1a22);
  const dente = tinta(0xfffbea);
  const cunha = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 24).rotateX(Math.PI / 2), vermelho);
  cunha.position.z = 0.12;
  cunha.scale.set(0.85, 1, 1);
  cunha.castShadow = true;
  corpo.add(cunha, esfera(vermelho, 0.42, [0, 0, -0.33], [0.86, 1, 0.5]));
  corpo.add(esfera(escuro, 0.3, [0, -0.1, -0.45], [0.95, 0.45, 0.5]));
  for (let i = 0; i < 5; i++) {
    for (const lado of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 6), dente);
      d.position.set((i - 2) * 0.105, lado * 0.09 - 0.1, -0.6 + Math.abs(i - 2) * 0.03);
      d.rotation.x = lado > 0 ? Math.PI : 0;
      corpo.add(d);
    }
  }
  const barbatana = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), escuro);
  barbatana.position.set(0, 0.46, 0.02);
  barbatana.rotation.x = 0.45;
  barbatana.scale.x = 0.3;
  const rabo = new THREE.Group();
  rabo.position.z = 0.55;
  for (const lado of [-1, 1]) {
    const r = caixa(escuro, [0.07, 0.36, 0.18], [0, lado * 0.15, 0.1]);
    r.rotation.x = -lado * 0.6;
    rabo.add(r);
  }
  corpo.add(barbatana, rabo);
  olhinhos(corpo, 0.25, 0.2, -0.4, 0.1);
  grupo.add(corpo);
  return {
    grupo,
    animar(tempo, andado) {
      const onda = Math.sin(tempo * 7 + andado * 5);
      rabo.rotation.y = onda * 0.6;
      corpo.rotation.y = onda * 0.1;
    },
  };
}

function criarPato(tamanho: number, quepe: boolean): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const amarelo = tinta(quepe ? 0xffcf2e : 0xffe169);
  const laranja = tinta(0xf5821f);
  corpo.add(esfera(amarelo, 0.38, [0, 0.42, 0.06], [1, 0.85, 1.1]), esfera(amarelo, 0.27, [0, 0.88, -0.14]));
  corpo.add(esfera(laranja, 0.14, [0, 0.83, -0.42], [1.1, 0.42, 1]), esfera(amarelo, 0.13, [0, 0.56, 0.46], [1, 0.8, 1]));
  olhinhos(corpo, 0.13, 0.96, -0.33, 0.07);
  if (quepe) {
    const azul = tinta(0x2456b8);
    corpo.add(disco(azul, 0.29, 0.14, [0, 1.15, -0.1]), disco(azul, 0.34, 0.06, [0, 1.25, -0.08]));
    corpo.add(caixa(tinta(0x14204a), [0.4, 0.04, 0.2], [0, 1.09, -0.38]), esfera(tinta(0xffe27a), 0.06, [0, 1.18, -0.39]));
  }
  const asas = [-1, 1].map((lado) => esfera(amarelo, 0.2, [lado * 0.37, 0.45, 0.08], [0.35, 0.7, 1.1]));
  corpo.add(...asas);
  const pes = [-1, 1].map((lado) => caixa(laranja, [0.16, 0.06, 0.24], [lado * 0.15, 0.04, -0.04]));
  const tudo = new THREE.Group();
  tudo.add(corpo, ...pes);
  tudo.scale.setScalar(tamanho);
  grupo.add(tudo);
  return {
    grupo,
    animar(_tempo, andado) {
      corpo.rotation.z = Math.sin(andado * 6) * 0.16;
      pes.forEach((p, i) => (p.position.z = -0.04 + Math.sin(andado * 6 + i * Math.PI) * 0.12));
      asas.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(andado * 6)) * 0.4));
    },
  };
}

/** Coachmingo: cápsula rosa alta, com faixa na testa, apito e pescoço comprido. */
function criarCoachmingo(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const rosa = tinta(0xff7fb0);
  const forte = tinta(0xe84c8b);
  const preto = tinta(0x2a1c24);
  corpo.add(esfera(rosa, 0.34, [0, 0.72, 0.1], [0.95, 0.8, 1.15]), esfera(forte, 0.2, [0, 0.76, 0.44], [0.8, 0.7, 1]));
  const pescoco = new THREE.Group();
  pescoco.position.set(0, 0.85, -0.12);
  pescoco.add(capsula(rosa, 0.11, 0.55, [0, 0.32, 0]), esfera(rosa, 0.19, [0, 0.72, -0.05]));
  pescoco.add(argola(tinta(0x3fd8c6), 0.185, 0.045, [0, 0.79, -0.05]));
  pescoco.add(esfera(tinta(0xffd9a8), 0.1, [0, 0.68, -0.25], [0.8, 0.7, 1.2]), esfera(preto, 0.08, [0, 0.62, -0.35], [0.8, 1, 0.8]));
  pescoco.add(argola(tinta(0xffd23f), 0.15, 0.03, [0, 0.16, 0]), esfera(tinta(0xffd23f), 0.07, [0, 0.1, -0.17]));
  olhinhos(pescoco, 0.1, 0.79, -0.18, 0.065);
  corpo.add(pescoco);
  for (const lado of [-1, 1]) corpo.add(esfera(forte, 0.22, [lado * 0.31, 0.74, 0.12], [0.3, 0.75, 1.2]));
  const pernas = [-1, 1].map((lado) => capsula(forte, 0.045, 0.45, [lado * 0.13, 0.28, 0.08]));
  grupo.add(corpo, ...pernas);
  return {
    grupo,
    animar(tempo, andado) {
      corpo.position.y = Math.abs(Math.sin(andado * 4)) * 0.07;
      pescoco.rotation.x = Math.sin(tempo * 4) * 0.08;
      pernas.forEach((p, i) => (p.rotation.x = Math.sin(andado * 4 + i * Math.PI) * 0.45));
    },
  };
}

export const CRIAR_ALIADO: Record<AliadoId, () => Boneco> = {
  tatu: criarTatu,
  caranguarda: criarCaranguarda,
  lontrombadinha: criarLontrombadinha,
  sanguessuga: criarSanguessuga,
  peligancho: criarPeligancho,
  famiranha: criarFamiranha,
  patrulha: () => criarPato(1, true),
  patinho: () => criarPato(0.58, false),
  coachmingo: criarCoachmingo,
};
