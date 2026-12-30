import * as THREE from 'three';
import { fabrica, parte } from '../tela/boneco';
import { bloco, esfera, espinho, miudo, rolo, tinta } from '../tela/formas';

/** Como os personagens eram antes, só para comparar na sala de teste. Sai daqui quando o novo for aprovado. */
const PRETO = 0x241d2b;
const G = 0.02;
const bate = (golpe = 0) => Math.sin(golpe * Math.PI);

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

export const caranguardaAntigo = fabrica(desenharCaranguarda, (p, tempo, andado, { golpe }) => {
    p.corpo.position.y = 0.48 + Math.abs(Math.sin(andado * 9)) * 0.03;
    for (let i = 0; i < 4; i++) p[`perna${i}`].rotation.x = Math.sin(andado * 9 + i * Math.PI) * 0.35;
    p.pincaE.rotation.set(bate(golpe) * 0.7, Math.sin(tempo * 3) * 0.12, 0);
    p.pincaD.rotation.set(bate(golpe) * 0.7, Math.sin(tempo * 3 + 2) * 0.12, 0);
  }, G);
