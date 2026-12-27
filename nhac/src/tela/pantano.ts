import * as THREE from 'three';
import { CONFIG } from '../config';
import { emTerra } from '../logica/terreno';
import { caixa, capsula, disco, esfera, tinta } from './formas';

const T = CONFIG.tela;
const ALCANCE_AGUA = 70;

/**
 * Trechos retos com as juntas arredondadas. O tampo fica em y = 0 do grupo.
 * Ele é plano e separado das laterais, um pouco mais baixas, para as emendas não aparecerem.
 */
function faixa(pontos: number[][], largura: number, altura: number, tampo: THREE.Material, lado: THREE.Material) {
  const grupo = new THREE.Group();
  const folga = 0.03;
  const meio = -altura / 2 - folga;
  const deitar = (geo: THREE.BufferGeometry, x: number, z: number, giro = 0) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), tampo);
    m.position.set(x, 0, z);
    m.rotation.y = giro;
    m.receiveShadow = true;
    grupo.add(m);
  };
  pontos.forEach(([x, z], i) => {
    grupo.add(disco(lado, largura / 2, altura, [x, meio, z]));
    deitar(new THREE.CircleGeometry(largura / 2, 40), x, z);
    if (i === 0) return;
    const [ax, az] = pontos[i - 1];
    const comprimento = Math.hypot(x - ax, z - az);
    const giro = Math.atan2(x - ax, z - az);
    const trecho = caixa(lado, [largura, altura, comprimento], [(x + ax) / 2, meio, (z + az) / 2]);
    trecho.rotation.y = giro;
    grupo.add(trecho);
    deitar(new THREE.PlaneGeometry(largura, comprimento), (x + ax) / 2, (z + az) / 2, giro);
  });
  return grupo;
}

/** Sorteio com semente fixa: o cenário sai igual em toda partida. */
function sorteador(semente: number) {
  return () => {
    semente = (semente * 16807) % 2147483647;
    return semente / 2147483647;
  };
}

export function criarPantano() {
  const grupo = new THREE.Group();
  const lama = tinta(0x7a5433);
  const capim = tinta(0x9aa83f);
  const trilha = tinta(0xb98a52);
  const areia = tinta(0xe3bd76);
  const beira = tinta(0xb07f45);
  const espuma = new THREE.MeshBasicMaterial({ color: 0xc4ede0, transparent: true, opacity: 0.55 });

  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(ALCANCE_AGUA, ALCANCE_AGUA), tinta(0x1f4c48));
  fundo.rotation.x = -Math.PI / 2;
  fundo.position.y = -0.9;
  grupo.add(fundo);

  // Água em triângulos, mexida ponto a ponto.
  const agua = new THREE.Group();
  const geoAgua = new THREE.PlaneGeometry(ALCANCE_AGUA, ALCANCE_AGUA, 56, 56).rotateX(-Math.PI / 2);
  const lamina = new THREE.Mesh(
    geoAgua,
    new THREE.MeshStandardMaterial({
      color: 0x2f9389, roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.84, flatShading: true,
    }),
  );
  lamina.receiveShadow = true;
  agua.add(lamina);
  grupo.add(agua);

  for (const i of CONFIG.arena.ilhotas) {
    const base = disco(lama, 1, 1.2, [i.x, T.alturaIlhota - 0.66, i.z]);
    base.scale.set(i.raioX, 1, i.raioZ);
    const topo = disco(capim, 1, 0.08, [i.x, T.alturaIlhota - 0.04, i.z]);
    topo.scale.set(i.raioX - 0.12, 1, i.raioZ - 0.12);
    const volta = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), espuma);
    volta.position.set(i.x, 0.07, i.z);
    volta.scale.set(i.raioX + 0.16, 1, i.raioZ + 0.16);
    grupo.add(base, topo);
    agua.add(volta);
  }

  const laterais = new THREE.Group();
  for (const c of CONFIG.arena.caminhos) {
    const f = faixa(c.pontos, c.largura, c.lateral ? 0.6 : 0.9, c.lateral ? areia : trilha, c.lateral ? beira : lama);
    if (c.lateral) laterais.add(f);
    else {
      f.position.y = T.alturaIlhota + 0.04;
      grupo.add(f);
    }
  }
  grupo.add(laterais);

  // Enfeites: vitórias-régias que boiam, juncos e moitas fora da arena.
  const sorte = sorteador(23);
  const folha = tinta(0x4f9d4a);
  const flor = tinta(0xf3a6b8);
  const junco = tinta(0x6d8a35);
  const ponta = tinta(0x6b3d20);
  const longe = (x: number, z: number, folga: number) =>
    [[0, 0], [folga, 0], [-folga, 0], [0, folga], [0, -folga]].every(([a, b]) => !emTerra({ x: x + a, z: z + b }, 'baixa'));
  for (let n = 0, postos = 0; n < 400 && postos < 22; n++) {
    const x = (sorte() - 0.5) * 9.6;
    const z = (sorte() - 0.5) * 18;
    if (!longe(x, z, 0.42)) continue;
    postos++;
    if (postos % 3) {
      const raio = 0.18 + sorte() * 0.14;
      agua.add(disco(folha, raio, 0.04, [x, 0.08, z]));
      if (postos % 4 === 0) agua.add(esfera(flor, 0.09, [x, 0.15, z]));
    } else {
      for (let k = 0; k < 3; k++) {
        const px = x + (k - 1) * 0.13;
        const pz = z + (k % 2) * 0.14;
        const h = 0.7 + sorte() * 0.4;
        grupo.add(capsula(junco, 0.03, h, [px, h / 2 - 0.2, pz]));
        grupo.add(capsula(ponta, 0.055, 0.16, [px, h - 0.1, pz]));
      }
    }
  }
  const moita = tinta(0x2c6b46);
  for (const lado of [-1, 1]) {
    for (let z = -19; z <= 14; z += 1.5) {
      const r = 0.8 + sorte() * 0.6;
      grupo.add(esfera(moita, r, [lado * (6.4 + sorte() * 0.7), 0, z], [1, 0.8, 1]));
    }
  }

  const posicoes = geoAgua.attributes.position as THREE.BufferAttribute;
  const mistura = THREE.MathUtils.lerp;
  return {
    grupo,
    /** cheia: 0 é maré baixa e 1 é maré alta. alerta pisca os caminhos que vão sumir. */
    animar(tempo: number, cheia: number, alerta: boolean) {
      agua.position.y = mistura(T.alturaAgua.baixa, T.alturaAgua.alta, cheia);
      laterais.position.y = mistura(T.alturaCaminhoLateral.baixa, T.alturaCaminhoLateral.alta, cheia);
      areia.emissive.setHex(0xd9632b);
      areia.emissiveIntensity = alerta ? 0.3 + Math.sin(tempo * 4) * 0.25 : 0;
      for (let i = 0; i < posicoes.count; i++) {
        const x = posicoes.getX(i);
        const z = posicoes.getZ(i);
        posicoes.setY(i, Math.sin(x * 1.3 + tempo * 1.1) * 0.03 + Math.sin(z * 1.7 - x * 0.6 + tempo * 0.8) * 0.03);
      }
      posicoes.needsUpdate = true;
    },
  };
}
