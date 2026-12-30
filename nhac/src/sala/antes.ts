import * as THREE from 'three';
import { fabrica, parte } from '../tela/boneco';
import { argola, bloco, disco, esfera, miudo, olhos, rolo, tinta } from '../tela/formas';

/** Como os personagens eram antes, só para comparar na sala de teste. Sai daqui quando o novo for aprovado. */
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
  cara.add(rolo(pele, [[0, 0.06, 0.06, 0.24, 0.22], [0, 0.02, -0.16, 0.2, 0.17], [0, -0.05, -0.38, 0.1, 0.09]]), esfera(tinta(0x241d2b), 0.07, [0, -0.03, -0.48]));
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

export const tatuAntigo = fabrica(desenharTatu, (p, tempo, andado) => {
  p.bola.rotation.x = -andado / 0.5;
  p.cara.position.y = 0.46 + Math.sin(tempo * 5) * 0.012;
}, 0.02);
