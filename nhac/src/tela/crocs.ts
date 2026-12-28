import * as THREE from 'three';
import type { CrocId } from '../config';
import type { Boneco } from './aliados';
import { argola, caixa, capsula, disco, esfera, tinta } from './formas';

/** Fileira de bolas que diminui até a ponta e balança. */
function cauda(mat: THREE.Material, bolas: number, raio: number, espaco: number, altura: number) {
  const grupo = new THREE.Group();
  const partes: THREE.Mesh[] = [];
  for (let i = 0; i < bolas; i++) {
    const r = raio * (1 - (i / bolas) * 0.75);
    const bola = esfera(mat, r, [0, Math.max(r, altura - i * 0.07), i * espaco]);
    partes.push(bola);
    grupo.add(bola);
  }
  return {
    grupo,
    animar(tempo: number, forca: number, ritmo: number) {
      partes.forEach((p, i) => {
        p.position.x = Math.sin(tempo * ritmo - i * 0.55) * forca * (i / bolas);
      });
    },
  };
}

function olhos(grupo: THREE.Group, x: number, y: number, z: number, raio: number, globo: number, brilho = 0) {
  const branco = tinta(globo, { emissive: globo, emissiveIntensity: brilho });
  const preto = tinta(0x14100c);
  for (const lado of [-1, 1]) {
    grupo.add(esfera(branco, raio, [lado * x, y, z]));
    grupo.add(esfera(preto, raio * 0.5, [lado * x, y + raio * 0.45, z - raio * 0.65]));
  }
}

/** Croc, o inicial: médio e gordinho, verde, com argola no pescoço. */
function criarCrocInicial(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const verde = tinta(0x5fbf3f);
  const claro = tinta(0xc9e58a);
  const escuro = tinta(0x35852f);
  const dente = tinta(0xfff6e0);

  corpo.add(esfera(verde, 0.72, [0, 0.72, 0.1], [1.05, 0.95, 1.05]));
  corpo.add(esfera(claro, 0.6, [0, 0.62, -0.18], [0.95, 0.9, 0.95]));
  corpo.add(argola(tinta(0xf2b632, { metalness: 0.35, roughness: 0.4 }), 0.5, 0.09, [0, 1.2, -0.12]));
  corpo.add(esfera(verde, 0.5, [0, 1.5, -0.2], [1.05, 0.85, 1]));
  corpo.add(caixa(verde, [0.68, 0.26, 0.72], [0, 1.45, -0.8]));
  corpo.add(caixa(claro, [0.6, 0.12, 0.64], [0, 1.27, -0.78]));
  for (const lado of [-1, 1]) {
    corpo.add(esfera(escuro, 0.07, [lado * 0.18, 1.6, -1.06]));
    for (const z of [-0.6, -0.84, -1.06]) corpo.add(caixa(dente, [0.06, 0.12, 0.08], [lado * 0.35, 1.32, z]));
    const braco = capsula(verde, 0.15, 0.36, [lado * 0.78, 0.8, -0.2]);
    braco.rotation.set(0.7, 0, lado * 0.5);
    corpo.add(braco);
    grupo.add(esfera(escuro, 0.27, [lado * 0.42, 0.16, -0.18], [1, 0.6, 1.4]));
  }
  for (const [y, z] of [[1.9, 0.05], [1.45, 0.38], [1.05, 0.78]]) corpo.add(caixa(escuro, [0.16, 0.2, 0.2], [0, y, z]));
  olhos(corpo, 0.24, 1.86, -0.32, 0.17, 0xfff6e0);

  const rabo = cauda(verde, 7, 0.4, 0.22, 0.45);
  rabo.grupo.position.z = 0.6;
  grupo.add(corpo, rabo.grupo);
  return {
    grupo,
    animar(tempo) {
      corpo.scale.y = 1 + Math.sin(tempo * 2.4) * 0.025;
      rabo.animar(tempo, 0.35, 2.2);
    },
  };
}

/** Nina, a das sombras: alta e magra, preta fosca com linhas prateadas. */
function criarNina(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const preto = tinta(0x17171c, { roughness: 1 });
  const capa = tinta(0x2a2a33, { roughness: 1 });
  const prata = tinta(0xdfe6ee, { emissive: 0xaebccb, emissiveIntensity: 0.55, roughness: 0.3 });

  corpo.add(capsula(preto, 0.34, 1.05, [0, 1.05, 0]));
  corpo.add(esfera(capa, 0.52, [0, 1.5, 0.08], [1, 0.62, 0.95]));
  corpo.add(esfera(preto, 0.37, [0, 2.08, -0.1], [1, 0.9, 1.05]));
  corpo.add(esfera(capa, 0.42, [0, 2.12, 0.08], [1, 0.95, 0.9]));
  corpo.add(caixa(preto, [0.36, 0.18, 0.8], [0, 1.98, -0.7]));
  // Rachaduras de metal: no peito, na capa e no focinho.
  const risco = (medidas: [number, number, number], pos: [number, number, number], giro: number) => {
    const r = caixa(prata, medidas, pos);
    r.rotation.y = giro;
    corpo.add(r);
  };
  risco([0.05, 0.04, 0.6], [0, 2.08, -0.74], 0.12);
  risco([0.05, 0.05, 0.34], [0.05, 2.5, 0.02], 0.55);
  risco([0.05, 0.05, 0.26], [-0.04, 2.51, 0.2], -0.6);
  for (const lado of [-1, 1]) {
    const lasca = caixa(prata, [0.05, 0.5, 0.05], [lado * 0.14, 1.0, -0.32]);
    lasca.rotation.z = lado * 0.4;
    corpo.add(lasca);
    risco([0.05, 0.05, 0.36], [lado * 0.36, 1.76, 0.02], lado * 0.5);
    const braco = capsula(preto, 0.1, 0.62, [lado * 0.47, 1.05, -0.12]);
    braco.rotation.set(0.35, 0, lado * 0.22);
    corpo.add(braco);
    grupo.add(esfera(preto, 0.2, [lado * 0.24, 0.12, -0.12], [1, 0.6, 1.6]));
  }
  olhos(corpo, 0.2, 2.24, -0.36, 0.12, 0xe8eef5, 0.9);

  const rabo = cauda(preto, 14, 0.27, 0.15, 0.55);
  rabo.grupo.position.z = 0.25;
  grupo.add(corpo, rabo.grupo);
  return {
    grupo,
    animar(tempo) {
      corpo.position.y = Math.sin(tempo * 1.6) * 0.03;
      rabo.animar(tempo, 0.75, 1.5);
    },
  };
}

/** Harry, o guloso: enorme e largo, verde-musgo, com a boca sempre aberta. */
function criarHarry(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const musgo = tinta(0x3f6636);
  const barriga = tinta(0xb9b56c);
  const escuro = tinta(0x27421f);
  const dente = tinta(0xfff6e0);

  corpo.add(esfera(musgo, 0.95, [0, 0.85, 0.1], [1.2, 0.88, 1.02]));
  corpo.add(esfera(barriga, 0.82, [0, 0.72, -0.2], [1.12, 0.84, 0.98]));
  corpo.add(esfera(musgo, 0.6, [0, 1.62, -0.16], [1.3, 0.7, 1]));
  // Boca: queixo, língua e a parte de cima levantada.
  corpo.add(caixa(musgo, [1.12, 0.2, 0.85], [0, 1.2, -0.82]));
  corpo.add(caixa(tinta(0xc4473f), [0.9, 0.08, 0.76], [0, 1.33, -0.8]));
  const cima = new THREE.Group();
  cima.position.set(0, 1.62, -0.42);
  cima.rotation.x = 0.42;
  cima.add(caixa(musgo, [1.12, 0.22, 0.85], [0, 0.02, -0.4]));
  corpo.add(cima);
  for (const lado of [-1, 1]) {
    cima.add(esfera(escuro, 0.09, [lado * 0.28, 0.16, -0.68]));
    for (const z of [-0.55, -0.85, -1.14]) corpo.add(caixa(dente, [0.09, 0.2, 0.11], [lado * 0.5, 1.4, z]));
    const braco = capsula(musgo, 0.2, 0.3, [lado * 1.12, 0.85, -0.25]);
    braco.rotation.set(0.6, 0, lado * 0.7);
    corpo.add(braco);
    grupo.add(esfera(escuro, 0.34, [lado * 0.6, 0.18, -0.2], [1.1, 0.6, 1.3]));
  }
  olhos(corpo, 0.42, 1.98, -0.22, 0.18, 0xfff6e0);
  const rabo = cauda(musgo, 5, 0.52, 0.27, 0.5);
  rabo.grupo.position.z = 0.8;
  grupo.add(corpo, rabo.grupo);
  return {
    grupo,
    animar(tempo) {
      corpo.scale.y = 1 + Math.sin(tempo * 1.8) * 0.03;
      cima.rotation.x = 0.42 + Math.sin(tempo * 1.8) * 0.1;
      rabo.animar(tempo, 0.25, 1.6);
    },
  };
}

/** Mike, o DJ: focinho fino e comprido, roxo-escuro, caixas de som nas costas. */
function criarMike(): Boneco {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const roxo = tinta(0x5a3488);
  const claro = tinta(0xa98ad0);
  const caixaDeSom = tinta(0x221a2c);
  const cone = tinta(0xf06fc0, { emissive: 0xf06fc0, emissiveIntensity: 0.35 });

  corpo.add(capsula(roxo, 0.46, 0.55, [0, 0.85, 0]));
  corpo.add(esfera(claro, 0.4, [0, 0.8, -0.16], [0.95, 1.1, 0.9]));
  corpo.add(esfera(roxo, 0.42, [0, 1.62, -0.12]));
  corpo.add(caixa(roxo, [0.26, 0.2, 1.25], [0, 1.52, -0.95]));
  corpo.add(esfera(claro, 0.14, [0, 1.6, -1.55]));
  // Fone de ouvido.
  const arco = argola(caixaDeSom, 0.46, 0.06, [0, 1.66, -0.02]);
  arco.rotation.set(0, 0, 0);
  corpo.add(arco);
  const cones: THREE.Mesh[] = [];
  for (const lado of [-1, 1]) {
    corpo.add(esfera(cone, 0.17, [lado * 0.46, 1.62, -0.02], [0.6, 1, 1]));
    const torre = new THREE.Group();
    torre.position.set(lado * 0.5, 1.02, 0.55);
    torre.rotation.x = -0.5;
    torre.add(caixa(caixaDeSom, [0.66, 0.95, 0.5], [0, 0, 0]));
    for (const [z, r] of [[-0.24, 0.13], [0.18, 0.23]]) {
      // Virado para cima, para aparecer na câmera de cima.
      const c = disco(cone, r, 0.08, [0, 0.49, z * 0.6]);
      c.scale.z = 0.8;
      cones.push(c);
      torre.add(c);
    }
    corpo.add(torre);
    const braco = capsula(roxo, 0.12, 0.45, [lado * 0.56, 0.9, -0.2]);
    braco.rotation.set(0.6, 0, lado * 0.4);
    corpo.add(braco);
    grupo.add(esfera(roxo, 0.22, [lado * 0.28, 0.13, -0.14], [1, 0.6, 1.5]));
  }
  olhos(corpo, 0.2, 1.9, -0.3, 0.14, 0xfff6e0);
  const rabo = cauda(roxo, 8, 0.28, 0.19, 0.35);
  rabo.grupo.position.z = 0.75;
  grupo.add(corpo, rabo.grupo);
  return {
    grupo,
    animar(tempo) {
      const batida = Math.max(0, Math.sin(tempo * 6)) ** 4;
      corpo.position.y = batida * 0.06;
      for (const c of cones) c.scale.x = 1 + batida * 0.2;
      rabo.animar(tempo, 0.35, 3);
    },
  };
}

/** Tony, o skatista: baixinho, laranja queimado, sobre uma prancha. */
function criarTony(): Boneco {
  const grupo = new THREE.Group();
  const laranja = tinta(0xd0652a);
  const claro = tinta(0xf2c08a);
  const touca = tinta(0x1f7a78);
  const prancha = new THREE.Group();
  const corpo = new THREE.Group();
  corpo.position.y = 0.22;

  const madeira = tinta(0xf3d9a4);
  prancha.add(caixa(madeira, [0.72, 0.09, 1.7], [0, 0.22, 0]));
  for (const z of [-0.85, 0.85]) prancha.add(disco(madeira, 0.36, 0.09, [0, 0.22, z]));
  for (const x of [-0.28, 0.28]) for (const z of [-0.6, 0.6]) prancha.add(esfera(tinta(0xf4506a), 0.12, [x, 0.12, z]));

  corpo.add(esfera(laranja, 0.45, [0, 0.45, 0.05], [1.02, 0.9, 1]));
  corpo.add(esfera(claro, 0.37, [0, 0.4, -0.12]));
  corpo.add(esfera(laranja, 0.38, [0, 0.95, -0.1]));
  corpo.add(caixa(laranja, [0.48, 0.2, 0.5], [0, 0.88, -0.52]));
  corpo.add(esfera(touca, 0.4, [0, 1.08, 0.02], [1.02, 0.75, 1.02]));
  corpo.add(esfera(tinta(0xfff3dc), 0.13, [0, 1.42, 0.06]));
  olhos(corpo, 0.2, 1.12, -0.36, 0.13, 0xfff6e0);
  for (const lado of [-1, 1]) {
    const braco = capsula(laranja, 0.1, 0.36, [lado * 0.56, 0.55, 0]);
    braco.rotation.z = lado * 1.15;
    corpo.add(braco);
  }
  const rabo = cauda(laranja, 5, 0.24, 0.17, 0.35);
  rabo.grupo.position.z = 0.4;
  corpo.add(rabo.grupo);
  grupo.add(prancha, corpo);
  return {
    grupo,
    animar(tempo) {
      const gingado = Math.sin(tempo * 2.2);
      corpo.rotation.z = gingado * 0.09;
      prancha.rotation.z = gingado * 0.05;
      rabo.animar(tempo, 0.3, 2.6);
    },
  };
}

export const CRIAR_CROC: Record<CrocId, () => Boneco> = {
  croc: criarCrocInicial,
  harry: criarHarry,
  mike: criarMike,
  tony: criarTony,
  nina: criarNina,
};
