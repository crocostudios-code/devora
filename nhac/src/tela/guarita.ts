import * as THREE from 'three';
import type { Turma } from '../config';
import type { Lado } from '../logica/briga';
import { fabrica, parte, type Boneco } from './boneco';
import { argola, bloco, casca, disco, espinho, esfera, miudo, olhos, rolo, tinta } from './formas';

const PRETO = 0x241d2b;
/** Altura do piso, onde o guarda fica em pé. */
const PISO = 0.84;
const CORES: Record<Lado, [number, number]> = { jogador: [0x2f8ff0, 0x1553b0], rival: [0xee4a38, 0xa81f16] };

/** Os guardas olham para -z e jogam com a mão direita, a parte que se chama braco. */
const GUARDAS: Record<Turma, () => THREE.Object3D[]> = {
  /** Mico: joga banana. */
  Feira() {
    const pelo = tinta(0x9a5a2c);
    const cara = tinta(0xf6d2a2);
    const corpo = [
      rolo(pelo, [[0, 0.02, 0.02, 0.17, 0.15], [0, 0.18, 0.02, 0.19, 0.17], [0, 0.36, 0, 0.13, 0.12]]),
      esfera(cara, 0.13, [0, 0.18, -0.08], [1, 1.15, 0.8]),
      esfera(pelo, 0.22, [0, 0.54, 0], [1.05, 0.95, 1]),
      esfera(cara, 0.15, [0, 0.5, -0.1], [1.2, 0.9, 0.9]),
      // Topete.
      ...[-0.5, 0, 0.5].map((g) => espinho(tinta(0x6d3b1a), 0.06, 0.2, [g * 0.12, 0.76, 0], [0, 0, -g], 1, 5)),
      // Rabo enrolado.
      rolo(pelo, [[0, 0.08, 0.16, 0.05], [0.12, 0.1, 0.34, 0.045], [0.26, 0.34, 0.36, 0.04], [0.16, 0.52, 0.32, 0.035], [0.08, 0.42, 0.32, 0.03]], { lados: 7 }),
      rolo(pelo, [[-0.16, 0.3, 0, 0.055], [-0.29, 0.16, -0.06, 0.05], [-0.25, 0.04, -0.17, 0.05]], { lados: 7 }),
      ...olhos({ x: 0.075, y: 0.57, z: -0.19, raio: 0.055 }),
      miudo(esfera(tinta(PRETO), 0.03, [0, 0.5, -0.24], [1.4, 0.8, 0.7])),
    ];
    for (const l of [-1, 1]) corpo.push(esfera(pelo, 0.1, [l * 0.25, 0.55, 0.02], [0.7, 1, 0.6]), esfera(cara, 0.07, [l * 0.27, 0.55, -0.02], [0.6, 1, 0.6]));
    const braco = parte('braco', [0.16, 0.32, 0], rolo(pelo, [[0, 0, 0, 0.055], [0.14, 0.12, 0, 0.05], [0.18, 0.28, -0.02, 0.05]], { lados: 7 }), banana(0.2, 0.36));
    return [...corpo, braco];
  },
  /** Corujão de fone: solta o som. */
  Baile() {
    const pena = tinta(0x7b52b9);
    const claro = tinta(0xe2cdf5);
    const fone = tinta(0xff4fa3);
    const corpo = [
      rolo(pena, [[0, 0.02, 0, 0.2, 0.17], [0, 0.22, 0, 0.27, 0.22], [0, 0.46, 0, 0.25, 0.21], [0, 0.6, 0, 0.19, 0.17]]),
      esfera(claro, 0.2, [0, 0.2, -0.1], [0.95, 1.1, 0.75]),
      espinho(tinta(0xffa51f), 0.055, 0.13, [0, 0.46, -0.24], [-Math.PI / 2 - 0.5, 0, 0], 1, 5),
    ];
    for (const l of [-1, 1]) {
      const roda = disco(claro, 0.125, 0.03, [l * 0.11, 0.53, -0.185]);
      roda.rotation.x = Math.PI / 2;
      corpo.push(roda, espinho(pena, 0.07, 0.2, [l * 0.17, 0.74, 0], [0, 0, -l * 0.4], 1, 5));
      const concha = disco(fone, 0.11, 0.09, [l * 0.28, 0.52, 0]);
      concha.rotation.z = Math.PI / 2;
      corpo.push(concha);
    }
    const arco = argola(fone, 0.28, 0.035, [0, 0.54, 0]);
    arco.rotation.x = 0;
    corpo.push(arco, ...olhos({ x: 0.11, y: 0.53, z: -0.2, raio: 0.085, iris: 0xffc21f }));
    corpo.push(rolo(pena, [[-0.24, 0.38, 0, 0.07, 0.1], [-0.33, 0.2, 0.02, 0.05, 0.12], [-0.29, 0.06, 0.04, 0.03, 0.06]], { lados: 8 }));
    return [...corpo, parte('braco', [0.24, 0.38, 0], rolo(pena, [[0, 0, 0, 0.07, 0.1], [0.14, 0.1, 0, 0.05, 0.12], [0.24, 0.24, 0, 0.03, 0.07]], { lados: 8 }))];
  },
  /** Guaxinim de capacete: joga porca de parafuso. */
  Oficina() {
    const cinza = tinta(0x8b95a5);
    const claro = tinta(0xeef0ee);
    const escuro = tinta(0x39404d);
    const corpo = [
      rolo(cinza, [[0, 0.02, 0.02, 0.18, 0.16], [0, 0.18, 0.02, 0.21, 0.18], [0, 0.38, 0, 0.13, 0.12]]),
      bloco(tinta(0xf08a24), [0.27, 0.24, 0.05], [0, 0.18, -0.16], 0.03),
      esfera(cinza, 0.22, [0, 0.54, 0], [1.15, 0.9, 1]),
      esfera(claro, 0.12, [0, 0.47, -0.14], [1.2, 0.8, 1]),
      esfera(escuro, 0.1, [-0.1, 0.55, -0.13], [1.1, 0.75, 0.8]), esfera(escuro, 0.1, [0.1, 0.55, -0.13], [1.1, 0.75, 0.8]),
      esfera(tinta(PRETO), 0.045, [0, 0.49, -0.26], [1.2, 0.85, 0.9]),
      casca(tinta(0xffc22e), 0.25, [0, 0.58, 0.01], 0.45, [0.05, 0, 0], [1.05, 0.9, 1.05]),
      rolo(tinta(0xe89a12), [[0, 0.61, -0.18, 0.17, 0.025], [0, 0.59, -0.3, 0.14, 0.02]]),
      rolo(cinza, [[-0.16, 0.32, 0, 0.055], [-0.29, 0.18, -0.06, 0.05], [-0.25, 0.06, -0.17, 0.05]], { lados: 7 }),
      ...olhos({ x: 0.09, y: 0.56, z: -0.2, raio: 0.05 }),
    ];
    // Rabo listrado.
    for (let i = 0; i < 5; i++) corpo.push(esfera(i % 2 ? escuro : cinza, 0.1 - Math.abs(i - 2) * 0.012, [0.04 + i * 0.05, 0.08 + i * 0.07, 0.2 + Math.sin(i * 0.8) * 0.12]));
    for (const l of [-1, 1]) corpo.push(esfera(escuro, 0.075, [l * 0.23, 0.66, 0.05], [0.9, 1, 0.5]));
    const porca = deFrente(argola(tinta(0xd9e2ea, { metalness: 0.4, roughness: 0.4 }), 0.075, 0.035, [0.2, 0.36, -0.02]));
    return [...corpo, parte('braco', [0.16, 0.34, 0], rolo(cinza, [[0, 0, 0, 0.055], [0.14, 0.1, 0, 0.05], [0.19, 0.25, -0.02, 0.05]], { lados: 7 }), porca)];
  },
  /** Baiacu na tina: cospe água. */
  'Fundo do Rio'() {
    const amarelo = tinta(0xffc531);
    const branco = tinta(0xfff2cf);
    const laranja = tinta(0xf07f1e);
    const madeira = tinta(0x8a5632);
    const corpo: THREE.Object3D[] = [
      rolo(madeira, [[0, 0.02, 0, 0.23], [0, 0.18, 0, 0.27]], { lados: 14, ponta: 0.2 }),
      argola(tinta(0x59636e), 0.262, 0.022, [0, 0.12, 0]),
      disco(tinta(0x59d0e8), 0.25, 0.03, [0, 0.21, 0]),
    ];
    const peixe = parte('braco', [0, 0.46, 0]);
    peixe.add(esfera(amarelo, 0.27, [0, 0, 0], [1.05, 0.95, 1]), esfera(branco, 0.22, [0, -0.08, -0.07], [1.05, 0.8, 0.95]));
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const y = 0.95 - (i / 14) * 1.1;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      if (d.z < -0.6) continue;
      const e = espinho(laranja, 0.032, 0.11, [d.x * 0.3, d.y * 0.27, d.z * 0.29], [0, 0, 0], 1, 5);
      e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      peixe.add(e);
    }
    const boca = deFrente(argola(laranja, 0.055, 0.03, [0, -0.02, -0.27]));
    peixe.add(boca, miudo(esfera(tinta(0x5a1c14), 0.045, [0, -0.02, -0.265], [1, 1, 0.4])), ...olhos({ x: 0.13, y: 0.1, z: -0.19, raio: 0.075 }));
    for (const l of [-1, 1]) peixe.add(rolo(laranja, [[l * 0.25, 0, 0.02, 0.03, 0.08], [l * 0.4, 0.04, 0.05, 0.02, 0.1]], { lados: 8 }));
    peixe.add(espinho(laranja, 0.12, 0.2, [0, 0.02, 0.32], [-Math.PI / 2, 0, 0], 0.35, 6));
    corpo.push(peixe);
    return corpo;
  },
};

function deFrente<T extends THREE.Object3D>(m: T): T {
  m.rotation.x = 0;
  return m;
}

function banana(x: number, y: number) {
  return rolo(tinta(0xffdb33), [[x - 0.1, y + 0.05, -0.03, 0.02], [x - 0.04, y - 0.02, -0.03, 0.045], [x + 0.05, y - 0.02, -0.03, 0.045], [x + 0.12, y + 0.05, -0.03, 0.02]], { lados: 7 });
}

/** Tronco cortado, com um mirante de toras em cima e o pano do time na frente. Já no tamanho da arena. */
function desenhar(cor: number, escura: number, turma: Turma) {
  const g = new THREE.Group();
  const casco = tinta(0x7d4b2a);
  const risco = tinta(0x5d351d);
  const tabua = tinta(0xc48d50);
  const tora = tinta(0xa06a3a);
  const ferro = tinta(0x6a7480, { metalness: 0.3, roughness: 0.5 });
  const pano = tinta(cor);
  const panoEscuro = tinta(escura);

  // Pedras no pé e raízes que seguram o tronco.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    g.add(esfera(tinta(i % 2 ? 0x9a9684 : 0x807d6e), 0.11 + (i % 3) * 0.012, [Math.sin(a) * 0.4, 0.05, Math.cos(a) * 0.4], [1.15, 0.8, 1]));
  }
  g.add(rolo(casco, [[0, 0.02, 0, 0.4], [0, 0.18, 0, 0.325], [0, 0.5, 0, 0.29], [0, PISO - 0.1, 0, 0.34]], { lados: 16, ponta: 0.15 }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.add(miudo(bloco(risco, [0.03, 0.3 + (i % 3) * 0.07, 0.03], [Math.sin(a) * 0.3, 0.38, Math.cos(a) * 0.3], 0.012, [0, a, 0])));
  }
  g.add(argola(ferro, 0.31, 0.026, [0, 0.3, 0]));

  // Mirante: piso de tábua com um anel de tora, e estacas de pontas claras em volta.
  g.add(disco(tabua, 0.45, 0.09, [0, PISO - 0.05, 0]), argola(tora, 0.44, 0.055, [0, PISO - 0.03, 0]));
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * 0.42, Math.cos(a) * 0.42];
    g.add(rolo(i % 2 ? tora : casco, [[x, PISO - 0.06, z, 0.07], [x, PISO + 0.17, z, 0.066]], { lados: 9, ponta: 0.25 }), disco(tabua, 0.05, 0.02, [x, PISO + 0.19, z]));
  }
  g.add(argola(pano, 0.475, 0.032, [0, PISO + 0.07, 0]));

  // Estandarte dos dois lados, para aparecer nas duas pontas do mapa.
  for (const l of [-1, 1]) {
    g.add(bloco(pano, [0.34, 0.4, 0.035], [0, PISO - 0.24, l * 0.43], 0.015, [l * 0.12, 0, 0]));
    g.add(bloco(panoEscuro, [0.34, 0.07, 0.045], [0, PISO - 0.07, l * 0.455], 0.015), espinho(pano, 0.17, 0.16, [0, PISO - 0.5, l * 0.395], [Math.PI, 0, 0], 1, 4));
    // Um dente no meio: o que se ganha por derrubar a torre.
    g.add(miudo(espinho(tinta(0xfff0cf), 0.075, 0.2, [0, PISO - 0.27, l * 0.46], [Math.PI + l * 0.12, 0, 0], 1, 6)));
  }

  const guarda = parte('guarda', [0, PISO, 0]);
  const dono = parte('dono');
  dono.add(...GUARDAS[turma]());
  dono.scale.setScalar(1.12);
  guarda.add(dono);
  g.add(guarda);
  return g;
}

const moldes = new Map<string, () => Boneco>();
/** A torre de um lado, com o guarda da turma pedida. */
export function criarGuarita(lado: Lado, turma: Turma): Boneco {
  const chave = lado + turma;
  let molde = moldes.get(chave);
  if (!molde) {
    molde = fabrica(() => desenhar(...CORES[lado], turma), ({ braco, dono }, tempo, _a, { golpe = 0 }) => {
      const pulo = Math.sin(golpe * Math.PI);
      dono.position.y = Math.abs(Math.sin(tempo * 2.2)) * 0.02 + pulo * 0.08;
      dono.scale.set(1.12 + pulo * 0.08, 1.12 - pulo * 0.07 + Math.sin(tempo * 4.4) * 0.012, 1.12 + pulo * 0.08);
      if (turma === 'Fundo do Rio') braco.scale.setScalar(1 + golpe * 0.28 + Math.sin(tempo * 2.5) * 0.02);
      // Leva a mão para trás e joga.
      else braco.rotation.x = golpe > 0 ? 0.5 - (1 - golpe) * 2.2 : Math.sin(tempo * 2.2) * 0.12;
    }, 0.022);
    moldes.set(chave, molde);
  }
  return molde();
}

/** O que cada guarda joga. */
export function criarProjetil(turma: Turma): THREE.Object3D {
  const cor = (c: number) => new THREE.MeshBasicMaterial({ color: c });
  if (turma === 'Feira') {
    const b = banana(0, 0);
    b.material = cor(0xffdb33);
    return b;
  }
  if (turma === 'Baile') return new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 20), cor(0xff6fc0));
  if (turma === 'Oficina') return new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 6, 6), cor(0xe4edf3));
  return new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), cor(0x7fe6ff));
}

/** O que sobra no chão depois que ela cai. */
export function criarEscombros(lado: Lado) {
  const g = new THREE.Group();
  const madeira = tinta(0x6d4226);
  const pano = tinta(CORES[lado][1]);
  g.add(rolo(madeira, [[0, 0.01, 0, 0.38], [0, 0.16, 0, 0.31]], { lados: 14, ponta: 0.1 }), disco(tinta(0xb98a55), 0.27, 0.03, [0, 0.17, 0]), argola(madeira, 0.15, 0.012, [0, 0.19, 0]));
  for (const [x, z, giro, l] of [[-0.4, 0.16, 0.5, 0.5], [0.42, -0.08, -0.7, 0.42], [0.2, 0.42, 1.5, 0.4], [-0.16, -0.4, 2.4, 0.4]]) {
    g.add(bloco(madeira, [l, 0.09, 0.1], [x, 0.06, z], 0.03, [0.1, giro, 0.12]));
  }
  g.add(bloco(pano, [0.4, 0.04, 0.3], [0.16, 0.2, 0.16], 0.015, [0.25, 0.4, -0.2]));
  return g;
}
