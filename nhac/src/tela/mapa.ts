import * as THREE from 'three';
import { CONFIG } from '../config';
import { criarAgua } from './agua';
import { perfilDaAreia } from './contorno';
import { criarIlhaModelo } from './ilha';
import { Massa } from './massa';
import { sorteador } from './ruido';

type Sorte = () => number;

/** Ilhota simples, só para marcar o lugar enquanto a ilha modelo não é aprovada. */
function porIlhota(m: Massa, i: (typeof CONFIG.arena.ilhotas)[number]) {
  const lados = 44;
  const anel = (folga: number, y: number) =>
    Array.from({ length: lados }, (_, n) => {
      const a = (n / lados) * Math.PI * 2;
      return [i.x + Math.cos(a) * (i.raioX + folga), y, i.z + Math.sin(a) * (i.raioZ + folga)];
    });
  const aneis: [number[][], string][] = [
    [anel(-0.75, 0), '#d9ab63'],
    [anel(-0.18, 0), '#a5a733'],
    [anel(-0.15, 0.05), '#a3927c'],
    [anel(0.05, 0.05), '#a3927c'],
    [anel(0.08, -0.03), '#8b7b68'],
    [anel(0.1, -0.95), '#6b5c4a'],
  ];
  for (let n = 0; n < lados; n++) {
    const o = (n + 1) % lados;
    m.triangulo([i.x, 0, i.z], aneis[0][0][o], aneis[0][0][n], aneis[0][1], 0);
    for (let k = 1; k < aneis.length; k++) m.quadra(aneis[k - 1][0][n], aneis[k - 1][0][o], aneis[k][0][o], aneis[k][0][n], aneis[k][1], 0.02);
  }
}

/** Banco de areia que segue o caminho, com o mesmo perfil que a água usa para saber onde é raso. */
function porBancoDeAreia(m: Massa, pontos: number[][], sorte: Sorte) {
  const curva = new THREE.CatmullRomCurve3(pontos.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const perfil = [-1.3, -0.85, -0.62, -0.42, -0.2, 0, 0.2, 0.42, 0.62, 0.85, 1.3];
  const linhas = curva.getSpacedPoints(70).map((p, n) => {
    const rumo = curva.getTangentAt(n / 70);
    return perfil.map((d) => {
      const y = perfilDaAreia(Math.abs(d)) - (Math.abs(d) < 0.5 ? sorte() * 0.012 : 0);
      return [p.x - rumo.z * d, y, p.z + rumo.x * d];
    });
  });
  const tons = ['#8d7440', '#b8935a', '#d8b072', '#e9c283', '#efca8c', '#efca8c', '#e9c283', '#d8b072', '#b8935a', '#8d7440'];
  for (let n = 1; n < linhas.length; n++) {
    tons.forEach((tom, k) => m.quadra(linhas[n - 1][k], linhas[n - 1][k + 1], linhas[n][k + 1], linhas[n][k], tom, 0.025));
  }
}

/** Ponte simples de tábuas entre as ilhotas do meio. */
function porPontes(m: Massa, pontos: number[][], sorte: Sorte) {
  const naIlhota = (x: number, z: number) =>
    CONFIG.arena.ilhotas.some((i) => ((x - i.x) / (i.raioX - 0.2)) ** 2 + ((z - i.z) / (i.raioZ - 0.2)) ** 2 <= 1);
  const madeiras = ['#a06a3c', '#8f5d34', '#ab7544'];
  for (let n = 1; n < pontos.length; n++) {
    const [ax, az] = pontos[n - 1];
    const [dx, dz] = [pontos[n][0] - ax, pontos[n][1] - az];
    const tamanho = Math.hypot(dx, dz);
    const passo = 0.24;
    for (let d = 0; d < tamanho; d += passo) {
      const [x, z] = [ax + (dx / tamanho) * d, az + (dz / tamanho) * d];
      if (naIlhota(x, z)) continue;
      m.forma(new THREE.BoxGeometry(1.2 + sorte() * 0.08, 0.08, passo - 0.035), madeiras[Math.floor(sorte() * 3)], [x, 0.05, z], {
        giro: [0, Math.atan2(dx, dz) + (sorte() - 0.5) * 0.05, 0],
      });
    }
  }
}

/** O mapa inteiro em 3D. Só a ilha do jogador tem acabamento final; o resto é marcação. */
export function criarMapa() {
  const grupo = new THREE.Group();
  const sorte = sorteador(23);
  const chao = new Massa(sorte, 0.03);
  const areia = new Massa(sorte, 0.03);

  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x0f4f4a }));
  fundo.position.y = -1.15;
  grupo.add(fundo);

  for (const i of CONFIG.arena.ilhotas) if (i.id !== 'jogador') porIlhota(chao, i);
  for (const c of CONFIG.arena.caminhos) {
    if (c.lateral) porBancoDeAreia(areia, c.pontos, sorte);
    else porPontes(chao, c.pontos, sorte);
  }
  const ilha = criarIlhaModelo();
  const agua = criarAgua(sorte);
  const malhaDaAreia = areia.malha({}, false);
  const tinta = malhaDaAreia.material as THREE.MeshLambertMaterial;
  tinta.emissive.setHex(0xd9632b);
  grupo.add(chao.malha(), malhaDaAreia, ilha.grupo, agua.malha);

  return {
    grupo,
    /** altura vem da lógica da maré. alerta pisca a areia que vai sumir. */
    animar(tempo: number, altura: number, alerta: boolean) {
      agua.animar(tempo, altura);
      ilha.animar(tempo);
      tinta.emissiveIntensity = alerta ? 0.25 + Math.sin(tempo * 4) * 0.2 : 0;
    },
  };
}
