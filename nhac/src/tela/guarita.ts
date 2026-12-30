import * as THREE from 'three';
import type { Lado } from '../logica/briga';
import { fabrica, parte, type Boneco } from './boneco';
import { argola, bloco, disco, espinho, esfera, miudo, rolo, tinta } from './formas';

/** Torre de tábua e sucata: pernas tortas, cesto, telhado na cor do time e um canhão de cano. Já no tamanho da arena. */
function desenhar(cor: number, escura: number) {
  const g = new THREE.Group();
  const madeira = tinta(0x9a6236);
  const clara = tinta(0xc08a4e);
  const ferro = tinta(0x59636e, { metalness: 0.3, roughness: 0.5 });
  const cobre = tinta(0xd0703a, { metalness: 0.25, roughness: 0.5 });
  const pano = tinta(cor);
  const panoEscuro = tinta(escura);

  // Pé de pedra e quatro pernas que fecham para cima, com travessas em xis.
  g.add(disco(tinta(0x8e8a78), 0.36, 0.1, [0, 0.05, 0]));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) g.add(rolo(madeira, [[x * 0.27, 0.08, z * 0.27, 0.055], [x * 0.2, 0.62, z * 0.2, 0.045]], { lados: 8 }));
    g.add(bloco(clara, [0.05, 0.56, 0.035], [x * 0.24, 0.34, 0], 0.012, [0.75, 0, 0]), bloco(clara, [0.05, 0.56, 0.035], [x * 0.24, 0.34, 0], 0.012, [-0.75, 0, 0]));
  }
  for (const giro of [0.75, -0.75]) g.add(bloco(clara, [0.05, 0.56, 0.035], [0, 0.34, 0.25], 0.012, [0, 0, giro]));

  // Cesto: piso, tábuas em volta de alturas diferentes e um aro de ferro.
  g.add(disco(madeira, 0.37, 0.07, [0, 0.64, 0]));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const alto = 0.2 + ((i * 7) % 5) * 0.012;
    g.add(bloco(i % 3 ? clara : madeira, [0.17, alto, 0.05], [Math.sin(a) * 0.34, 0.66 + alto / 2, Math.cos(a) * 0.34], 0.015, [0, a, 0]));
  }
  g.add(argola(ferro, 0.37, 0.022, [0, 0.75, 0]));

  // Telhado: um cone de gomos na cor do time, com beirada escura e ponta de cobre.
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(rolo(madeira, [[x * 0.23, 0.72, z * 0.23, 0.028], [x * 0.21, 1.14, z * 0.21, 0.028]], { lados: 6 }));
  g.add(espinho(pano, 0.47, 0.36, [0, 1.3, 0], [0, 0.2, 0], 1, 8), espinho(panoEscuro, 0.49, 0.1, [0, 1.15, 0], [0, 0.2, 0], 1, 8));
  g.add(esfera(cobre, 0.055, [0, 1.49, 0]));

  // O canhão gira sozinho para o alvo.
  const canhao = parte('canhao', [0, 0.92, 0]);
  const cano = parte('cano');
  cano.add(rolo(cobre, [[0, 0, 0.14, 0.1], [0, 0, -0.1, 0.095], [0, 0.02, -0.46, 0.075]], { lados: 12 }));
  const boca = argola(ferro, 0.085, 0.03, [0, 0.02, -0.48]);
  boca.rotation.x = 0;
  const cinta = argola(ferro, 0.1, 0.02, [0, 0, -0.12]);
  cinta.rotation.x = 0;
  cano.add(boca, cinta, miudo(esfera(tinta(0x14100f), 0.07, [0, 0.02, -0.5], [1, 1, 0.4])));
  canhao.add(cano);
  g.add(canhao);
  return g;
}

const criarDe = (cor: number, escura: number) =>
  fabrica(() => desenhar(cor, escura), ({ cano }, _t, _a, { golpe = 0 }) => {
    // Coice depois do tiro.
    cano.position.z = golpe * 0.16;
  }, 0.022);

export const CRIAR_GUARITA: Record<Lado, () => Boneco> = { jogador: criarDe(0x2f8ff0, 0x1553b0), rival: criarDe(0xee4a38, 0xa81f16) };

/** O que sobra no chão depois que ela cai. */
export function criarEscombros(lado: Lado) {
  const g = new THREE.Group();
  const madeira = tinta(0x7d4e2c);
  const pano = tinta(lado === 'jogador' ? 0x2668b4 : 0xb3352a);
  g.add(disco(tinta(0x77735f), 0.36, 0.1, [0, 0.05, 0]));
  for (const [x, z, giro, l] of [[-0.18, 0.1, 0.5, 0.6], [0.16, -0.08, -0.7, 0.52], [0.05, 0.22, 1.5, 0.5], [-0.06, -0.2, 2.4, 0.42]]) {
    g.add(bloco(madeira, [l, 0.07, 0.1], [x, 0.14, z], 0.015, [0.1, giro, 0.12]));
  }
  g.add(bloco(pano, [0.4, 0.05, 0.3], [0.1, 0.2, 0.05], 0.02, [0.25, 0.4, -0.2]));
  return g;
}
