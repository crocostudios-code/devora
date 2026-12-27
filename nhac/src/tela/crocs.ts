import * as THREE from 'three';
import { argola, caixa, capsula, esfera, tinta } from './formas';

/** Um Croc desenhado. Olha para -z, ou seja, para o lado do rival. */
export interface CrocNaTela {
  grupo: THREE.Group;
  animar(tempo: number): void;
}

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
export function criarCrocInicial(): CrocNaTela {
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
export function criarNina(): CrocNaTela {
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
