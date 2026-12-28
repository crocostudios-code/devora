import * as THREE from 'three';
import { CONFIG } from '../config';
import { emTerra } from '../logica/terreno';
import { criarAgua } from './agua';
import { Massa } from './massa';

const T = CONFIG.tela;
const TOPO = T.alturaIlhota;
type Sorte = () => number;
type Vetor = [number, number, number];

/** Sorteio com semente fixa: o cenário sai igual em toda partida. */
function sorteador(semente: number): Sorte {
  return () => {
    semente = (semente * 16807) % 2147483647;
    return semente / 2147483647;
  };
}

/**
 * Ilhota de contorno torto, feita de anéis: grama em cima, barranco de terra e fundo de lodo.
 * O contorno só cresce para fora, para ninguém andar no ar.
 */
function porIlhota(m: Massa, i: (typeof CONFIG.arena.ilhotas)[number], sorte: Sorte) {
  const lados = 44;
  const fases = [sorte() * 6, sorte() * 6, sorte() * 6];
  const torto = Array.from({ length: lados }, (_, n) => {
    const a = (n / lados) * Math.PI * 2;
    return 0.05 + 0.04 * Math.sin(a * 3 + fases[0]) + 0.03 * Math.sin(a * 5 + fases[1]) + 0.02 * Math.sin(a * 11 + fases[2]);
  });
  const anel = (escala: number, folga: number, y: number) =>
    torto.map((t, n) => {
      const a = (n / lados) * Math.PI * 2;
      const fora = (Math.max(0, t) + folga) * 1.6;
      return [
        i.x + Math.cos(a) * (i.raioX * escala + (escala === 1 ? fora : 0)),
        y,
        i.z + Math.sin(a) * (i.raioZ * escala + (escala === 1 ? fora : 0)),
      ];
    });
  const aneis: [number[][], string][] = [
    [anel(0.35, 0, TOPO), '#a9c04a'],
    [anel(0.7, 0, TOPO), '#9ab842'],
    [anel(1, -0.02, TOPO), '#86a83a'],
    [anel(1, 0.03, TOPO - 0.1), '#5f8430'],
    [anel(1, 0.0, TOPO - 0.16), '#8a5c37'],
    [anel(1, 0.05, 0.02), '#6d452b'],
    [anel(1, 0.22, -0.35), '#4d3a28'],
    [anel(1, 0.45, -1), '#2c3a2e'],
  ];
  for (let n = 0; n < lados; n++) {
    const o = (n + 1) % lados;
    m.triangulo([i.x, TOPO, i.z], aneis[0][0][o], aneis[0][0][n], aneis[0][1]);
    for (let k = 1; k < aneis.length; k++) {
      const [dentro] = aneis[k - 1];
      const [fora, tom] = aneis[k];
      m.quadra(dentro[n], dentro[o], fora[o], fora[n], tom);
    }
  }
}

/** Banco de areia baixinho, de beirada torta, que segue o caminho. Tampo em y = 0. */
function porBancoDeAreia(m: Massa, pontos: number[][], largura: number, sorte: Sorte) {
  const linhas: number[][][] = [];
  const perfil = [[-1.75, -0.75], [-1.1, -0.1], [-0.75, 0], [0, 0.015], [0.75, 0], [1.1, -0.1], [1.75, -0.75]];
  const trechos = 9;
  for (let n = 1; n < pontos.length; n++) {
    const [a, b] = [pontos[n - 1], pontos[n]];
    for (let k = n === 1 ? 0 : 1; k <= trechos; k++) {
      const t = k / trechos;
      // Perto da curva, a direção é a média dos dois trechos.
      const seguinte = pontos[n + 1];
      const anterior = pontos[n - 2];
      const rumo = (p: number[], q: number[]) => new THREE.Vector2(q[0] - p[0], q[1] - p[1]).normalize();
      const aqui = rumo(a, b);
      if (k === trechos && seguinte) aqui.add(rumo(b, seguinte)).normalize();
      if (k === 0 && anterior) aqui.add(rumo(anterior, a)).normalize();
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const [e, d] = [sorte() * 0.14, sorte() * 0.14];
      linhas.push(
        perfil.map(([lado, y]) => {
          const fora = (lado * largura) / 2 + (lado < -1 ? -e : lado > 1 ? d : 0);
          return [x - aqui.y * fora, y, z + aqui.x * fora];
        }),
      );
    }
  }
  const tons = ['#a5834f', '#d3a964', '#ecca86', '#ecca86', '#d3a964', '#a5834f'];
  for (let n = 1; n < linhas.length; n++) {
    tons.forEach((tom, k) => m.quadra(linhas[n - 1][k], linhas[n - 1][k + 1], linhas[n][k + 1], linhas[n][k], tom, 0.045));
  }
}

/** Ponte de tábuas entre as ilhotas do meio, e trilha de terra em cima delas. */
function porPonte(m: Massa, pontos: number[][], largura: number, sorte: Sorte) {
  const naIlhota = (x: number, z: number, folga: number) =>
    CONFIG.arena.ilhotas.some((i) => ((x - i.x) / (i.raioX - folga)) ** 2 + ((z - i.z) / (i.raioZ - folga)) ** 2 <= 1);
  const madeiras = ['#b07a45', '#9c6838', '#c08a52', '#8f5d34'];
  for (let n = 1; n < pontos.length; n++) {
    const [ax, az] = pontos[n - 1];
    const [dx, dz] = [pontos[n][0] - ax, pontos[n][1] - az];
    const tamanho = Math.hypot(dx, dz);
    const giro = Math.atan2(dx, dz);
    const [ux, uz] = [dx / tamanho, dz / tamanho];
    const passo = 0.29;
    let poste = 0;
    for (let d = 0; d < tamanho; d += passo) {
      const [x, z] = [ax + ux * d, az + uz * d];
      if (naIlhota(x, z, 0.12)) continue;
      const comprimento = largura + 0.14 + sorte() * 0.16;
      m.forma(new THREE.BoxGeometry(comprimento, 0.1, passo - 0.045), madeiras[Math.floor(sorte() * 4)], [x, TOPO - 0.02, z], {
        giro: [0, giro + (sorte() - 0.5) * 0.07, 0],
      });
      for (const lado of [-1, 1]) {
        const [px, pz] = [x + uz * lado * (largura / 2 - 0.12), z - ux * lado * (largura / 2 - 0.12)];
        m.forma(new THREE.BoxGeometry(0.14, 0.14, passo + 0.02), '#5f3f26', [px, TOPO - 0.14, pz], { giro: [0, giro, 0] });
        if (poste % 3 === 1) {
          const [ex, ez] = [x + uz * lado * (largura / 2 + 0.08), z - ux * lado * (largura / 2 + 0.08)];
          m.forma(new THREE.CylinderGeometry(0.075, 0.09, 1.3, 7), '#6f4a2c', [ex, TOPO - 0.42, ez]);
          m.forma(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 7), '#d9632b', [ex, TOPO + 0.13, ez]);
        }
      }
      poste++;
    }
  }
}

/** Manchas de terra batida, em uma cor só para as emendas não aparecerem. */
function porTrilha(m: Massa, pontos: number[][], largura: number, sorte: Sorte) {
  for (let n = 1; n < pontos.length; n++) {
    const [ax, az] = pontos[n - 1];
    const [dx, dz] = [pontos[n][0] - ax, pontos[n][1] - az];
    const passos = Math.ceil(Math.hypot(dx, dz) / 0.3);
    for (let k = 0; k <= passos; k++) {
      const [x, z] = [ax + (dx * k) / passos, az + (dz * k) / passos];
      const dentro = CONFIG.arena.ilhotas.some(
        (i) => ((x - i.x) / (i.raioX - 0.45)) ** 2 + ((z - i.z) / (i.raioZ - 0.45)) ** 2 <= 1,
      );
      if (!dentro) continue;
      const raio = largura / 2 - 0.12 + sorte() * 0.12;
      const lados = 10;
      const giro = sorte() * 3;
      const ponto = (i: number) => {
        const a = giro + (i / lados) * Math.PI * 2;
        return [x + Math.cos(a) * raio, TOPO + 0.012, z + Math.sin(a) * raio];
      };
      for (let i = 0; i < lados; i++) m.triangulo([x, TOPO + 0.012, z], ponto(i + 1), ponto(i), '#b98d55', 0);
    }
  }
}

function porArvore(m: Massa, x: number, z: number, tamanho: number, sorte: Sorte) {
  const y = 0.1;
  // Raízes de mangue abertas para fora.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + sorte();
    m.forma(new THREE.CylinderGeometry(0.05, 0.08, 1.1, 5), '#5a4030', [x + Math.cos(a) * 0.32 * tamanho, y + 0.2, z + Math.sin(a) * 0.32 * tamanho], {
      giro: [Math.sin(a) * -0.6, 0, Math.cos(a) * 0.6],
      escala: [tamanho, tamanho, tamanho],
    });
  }
  m.forma(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 7), '#6b4b36', [x, y + 0.9 * tamanho, z], { escala: [tamanho, tamanho, tamanho] });
  const verdes = ['#2f7a45', '#3b8d4a', '#4fa150', '#27693f'];
  const copa: Vetor[] = [[0, 1.9, 0], [0.55, 1.6, 0.25], [-0.55, 1.65, 0.15], [0.1, 1.55, -0.55], [-0.1, 1.5, 0.6]];
  copa.forEach(([cx, cy, cz], i) => {
    const r = (i ? 0.55 : 0.72) * tamanho * (0.9 + sorte() * 0.25);
    m.forma(new THREE.IcosahedronGeometry(r, 1), verdes[Math.floor(sorte() * 4)], [x + cx * tamanho, y + cy * tamanho, z + cz * tamanho], {
      escala: [1, 0.78, 1],
      giro: [sorte() * 3, sorte() * 3, 0],
    });
  });
}

function porPedra(m: Massa, x: number, y: number, z: number, r: number, sorte: Sorte) {
  m.forma(new THREE.DodecahedronGeometry(r, 0), sorte() < 0.5 ? '#8a8f86' : '#747a75', [x, y, z], {
    escala: [1, 0.65, 0.85],
    giro: [sorte() * 3, sorte() * 3, sorte() * 3],
  });
}

function porBarril(m: Massa, p: Vetor, giro: Vetor) {
  const eixo = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...giro));
  m.forma(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 12), '#b5552a', p, { giro });
  for (const d of [-0.44, -0.15, 0.15, 0.44]) {
    m.forma(new THREE.CylinderGeometry(0.375, 0.375, 0.07, 12), '#7f3519', [p[0] + eixo.x * d, p[1] + eixo.y * d, p[2] + eixo.z * d], { giro });
  }
}

export function criarPantano() {
  const grupo = new THREE.Group();
  const sorte = sorteador(23);
  const chao = new Massa(sorte, 0.045);
  const enfeite = new Massa(sorte, 0.08);
  const boia = new Massa(sorte, 0.07);
  const areia = new Massa(sorte, 0.045);

  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x143c3a }));
  fundo.position.y = -1;
  grupo.add(fundo);

  for (const i of CONFIG.arena.ilhotas) porIlhota(chao, i, sorte);
  for (const c of CONFIG.arena.caminhos) {
    if (c.lateral) porBancoDeAreia(areia, c.pontos, c.largura, sorte);
    else {
      porTrilha(chao, c.pontos, c.largura, sorte);
      porPonte(enfeite, c.pontos, c.largura, sorte);
    }
  }

  // Na beirada das ilhotas, longe de onde a briga passa: capim, flores, pedras e cogumelos.
  const noCaminho = (x: number, z: number) =>
    CONFIG.arena.caminhos.some((c) =>
      c.pontos.slice(1).some(([bx, bz], n) => {
        const [ax, az] = c.pontos[n];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - ax - dx * t, z - az - dz * t) < c.largura / 2 + 0.12;
      }),
    );
  for (const i of CONFIG.arena.ilhotas) {
    const quantos = i.raioX > 3 ? 46 : 20;
    for (let n = 0; n < quantos; n++) {
      const a = sorte() * Math.PI * 2;
      const fora = 0.8 + sorte() * 0.19;
      const [x, z] = [i.x + Math.cos(a) * i.raioX * fora, i.z + Math.sin(a) * i.raioZ * fora];
      if (noCaminho(x, z)) continue;
      const tipo = sorte();
      if (tipo < 0.66) {
        for (let k = 0; k < 4; k++) {
          porCapim(enfeite, x + (sorte() - 0.5) * 0.2, z + (sorte() - 0.5) * 0.2, sorte);
        }
      } else if (tipo < 0.84) {
        const tom = ['#ffd23f', '#ff8fb1', '#fff3dc'][Math.floor(sorte() * 3)];
        enfeite.forma(new THREE.ConeGeometry(0.025, 0.2, 4), '#4d8a38', [x, TOPO + 0.09, z]);
        enfeite.forma(new THREE.IcosahedronGeometry(0.085, 0), tom, [x, TOPO + 0.22, z], { escala: [1, 0.6, 1] });
      } else if (tipo < 0.94) porPedra(enfeite, x, TOPO + 0.05, z, 0.12 + sorte() * 0.12, sorte);
      else {
        enfeite.forma(new THREE.CylinderGeometry(0.04, 0.05, 0.18, 6), '#f3e3c4', [x, TOPO + 0.08, z]);
        enfeite.forma(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#e0482f', [x, TOPO + 0.15, z]);
      }
    }
  }

  // A casa de cada Croc: um ninho de galhos e duas bandeiras com a cor do lado.
  for (const [s, tom] of [[1, '#3fd0ff'], [-1, '#ff5a3c']] as const) {
    const casa = CONFIG.arena.posicaoCroc[s > 0 ? 'jogador' : 'rival'];
    for (let n = 0; n < 22; n++) {
      const a = (n / 22) * Math.PI * 2;
      enfeite.forma(new THREE.CylinderGeometry(0.05, 0.06, 0.62, 5), n % 2 ? '#8b6239' : '#6e4a2b', [casa.x + Math.cos(a) * 1.12, TOPO + 0.05, casa.z + Math.sin(a) * 1.12], {
        giro: [Math.PI / 2, 0, a + (sorte() - 0.5) * 0.7],
      });
    }
    for (const lado of [-1, 1]) {
      const [x, z] = [lado * 2.75, s * 8.15];
      enfeite.forma(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 6), '#6f4a2c', [x, TOPO + 0.8, z]);
      enfeite.triangulo([x, TOPO + 1.62, z], [x, TOPO + 1.1, z + 0.5], [x + lado * 0.85, TOPO + 1.36, z + 0.25], tom);
    }
  }

  // Na água: vitórias-régias, juncos, pedras e o ferro-velho que dá nome à Maré de Ferrugem.
  const livre = (x: number, z: number, folga: number) =>
    [0, 1, 2, 3, 4, 5, 6, 7].every((n) => {
      const a = (n / 8) * Math.PI * 2;
      return !emTerra({ x: x + Math.cos(a) * folga, z: z + Math.sin(a) * folga }, 'baixa');
    }) && !emTerra({ x, z }, 'baixa');
  const ocupados: number[][] = [];
  const posto = (x: number, z: number, folga: number) => {
    if (!livre(x, z, folga) || ocupados.some(([ox, oz, of]) => Math.hypot(x - ox, z - oz) < of + folga)) return false;
    ocupados.push([x, z, folga]);
    return true;
  };
  for (const [x, z, giro] of [[2.5, 0.75, 0.5], [-2.55, -0.9, 2.2], [-1.9, 4.6, 1.2], [1.95, -4.65, -0.6]]) {
    if (posto(x, z, 0.4)) porBarril(boia, [x, 0.12, z], [1.25, giro, 0.2]);
  }
  for (let n = 0; n < 700 && ocupados.length < 44; n++) {
    const x = (sorte() - 0.5) * 10.4;
    const z = (sorte() - 0.5) * 19;
    const tipo = sorte();
    if (tipo < 0.55) {
      const r = 0.2 + sorte() * 0.2;
      if (!posto(x, z, r + 0.08)) continue;
      const giro = sorte() * 6;
      const corte = Math.PI * 2 * 0.88;
      boia.forma(new THREE.CylinderGeometry(r, r * 0.92, 0.05, 14, 1, false, 0, corte), sorte() < 0.5 ? '#5fae4b' : '#4b9a48', [x, 0.06, z], { giro: [0, giro, 0] });
      if (sorte() < 0.32) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          boia.forma(new THREE.ConeGeometry(0.055, 0.2, 4), '#ff9dbd', [x + Math.cos(a) * 0.07, 0.17, z + Math.sin(a) * 0.07], { giro: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6] });
        }
        boia.forma(new THREE.IcosahedronGeometry(0.05, 0), '#ffd23f', [x, 0.2, z]);
      }
    } else if (tipo < 0.8) {
      if (!posto(x, z, 0.3)) continue;
      for (let k = 0; k < 5; k++) {
        const [px, pz] = [x + (sorte() - 0.5) * 0.4, z + (sorte() - 0.5) * 0.4];
        const h = 0.75 + sorte() * 0.5;
        enfeite.forma(new THREE.ConeGeometry(0.04, h, 4), '#7f9c3c', [px, h / 2 - 0.15, pz], { giro: [(sorte() - 0.5) * 0.25, 0, (sorte() - 0.5) * 0.25] });
        if (k < 2) enfeite.forma(new THREE.CapsuleGeometry(0.055, 0.17, 2, 6), '#7a4423', [px, h - 0.15, pz]);
      }
    } else if (posto(x, z, 0.28)) porPedra(enfeite, x, 0.02, z, 0.18 + sorte() * 0.14, sorte);
  }

  // As margens: barranco com mangue, moitas e sucata.
  for (const lado of [-1, 1]) {
    const beira = Array.from({ length: 50 }, (_, n) => {
      const z = -29 + n * 1.1;
      return [lado * (5.75 + Math.sin(n * 0.9 + lado) * 0.22 + sorte() * 0.25), z];
    });
    for (let n = 1; n < beira.length; n++) {
      const [[ax, az], [bx, bz]] = [beira[n - 1], beira[n]];
      const perfil: [number, number, string][] = [[-0.5, -1, ''], [0, 0.02, '#4a3a27'], [0.12, 0.3, '#75502f'], [0.45, 0.42, '#6f9a3a'], [30, 0.6, '#5a8636']];
      for (let k = 1; k < perfil.length; k++) {
        const [d0, y0] = perfil[k - 1];
        const [d1, y1, tom] = perfil[k];
        const [a, b, c, d] = [
          [ax + lado * d0, y0, az], [bx + lado * d0, y0, bz], [bx + lado * d1, y1, bz], [ax + lado * d1, y1, az],
        ];
        if (lado > 0) chao.quadra(a, b, c, d, tom);
        else chao.quadra(d, c, b, a, tom);
      }
      const z = az;
      if (n % 2) porArvore(enfeite, lado * (7.15 + sorte() * 0.5), z, 0.85 + sorte() * 0.35, sorte);
      else {
        const r = 0.42 + sorte() * 0.25;
        enfeite.forma(new THREE.IcosahedronGeometry(r, 1), sorte() < 0.5 ? '#4b9447' : '#397d43', [lado * (6.45 + sorte() * 0.25), 0.55, z], { escala: [1, 0.8, 1] });
      }
      if (sorte() < 0.5) porPedra(enfeite, lado * (5.8 + sorte() * 0.3), 0.15, z + 0.5, 0.2 + sorte() * 0.16, sorte);
    }
    porArvore(enfeite, lado * 9, 3, 1.2, sorte);
    // Cano enferrujado que sai do barranco.
    const zCano = lado * 2.1;
    enfeite.forma(new THREE.CylinderGeometry(0.34, 0.34, 1.7, 12), '#a84d26', [lado * 5.85, 0.42, zCano], { giro: [0, 0, Math.PI / 2 - lado * 0.12] });
    enfeite.forma(new THREE.CylinderGeometry(0.41, 0.41, 0.18, 12), '#7f3519', [lado * 5.05, 0.33, zCano], { giro: [0, 0, Math.PI / 2 - lado * 0.12] });
    enfeite.forma(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 12), '#2a1710', [lado * 5.03, 0.33, zCano], { giro: [0, 0, Math.PI / 2 - lado * 0.12] });
  }
  // Fecha o fundo da tela, atrás do rival.
  for (let x = -5.5; x <= 5.5; x += 1.3) porArvore(enfeite, x, -12.4 - sorte() * 1.2, 1 + sorte() * 0.35, sorte);

  const agua = criarAgua(sorte);
  const malhaDaAreia = areia.malha({}, false);
  const materialDaAreia = malhaDaAreia.material as THREE.MeshLambertMaterial;
  const boiando = boia.malha();
  grupo.add(chao.malha(), enfeite.malha({ side: THREE.DoubleSide }), malhaDaAreia, boiando, agua.malha);

  // Vagalumes.
  const luzes = Array.from({ length: 26 }, () => ({ x: (sorte() - 0.5) * 12, y: 1 + sorte() * 1.6, z: (sorte() - 0.5) * 20, fase: sorte() * 9 }));
  const geoLuzes = new THREE.BufferGeometry();
  const posLuzes = new THREE.Float32BufferAttribute(new Float32Array(luzes.length * 3), 3);
  geoLuzes.setAttribute('position', posLuzes);
  const vagalumes = new THREE.Points(
    geoLuzes,
    new THREE.PointsMaterial({ color: 0xfff2a0, size: 0.16, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, map: bolinha() }),
  );
  vagalumes.frustumCulled = false;
  grupo.add(vagalumes);

  const mistura = THREE.MathUtils.lerp;
  return {
    grupo,
    /** cheia: 0 é maré baixa e 1 é maré alta. alerta pisca os caminhos que vão sumir. */
    animar(tempo: number, cheia: number, alerta: boolean) {
      const nivel = mistura(T.alturaAgua.baixa, T.alturaAgua.alta, cheia);
      agua.malha.position.y = nivel;
      agua.animar(tempo, cheia);
      boiando.position.y = nivel + Math.sin(tempo * 1.2) * 0.015;
      malhaDaAreia.position.y = mistura(T.alturaCaminhoLateral.baixa, T.alturaCaminhoLateral.alta, cheia);
      materialDaAreia.emissive.setHex(0xd9632b);
      materialDaAreia.emissiveIntensity = alerta ? 0.3 + Math.sin(tempo * 4) * 0.25 : 0;
      luzes.forEach((l, i) => {
        posLuzes.setXYZ(i, l.x + Math.sin(tempo * 0.4 + l.fase) * 0.8, l.y + Math.sin(tempo * 0.9 + l.fase * 2) * 0.3, l.z + Math.cos(tempo * 0.33 + l.fase) * 0.8);
      });
      posLuzes.needsUpdate = true;
    },
  };
}

/** Um fiapo de capim. */
function porCapim(m: Massa, x: number, z: number, sorte: Sorte) {
  const h = 0.2 + sorte() * 0.2;
  m.forma(new THREE.ConeGeometry(0.045, h, 3), sorte() < 0.5 ? '#6f9d36' : '#89b443', [x, TOPO + h / 2 - 0.02, z], {
    giro: [(sorte() - 0.5) * 0.5, sorte() * 3, (sorte() - 0.5) * 0.5],
  });
}

function bolinha() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  d.addColorStop(0, '#fff');
  d.addColorStop(0.35, 'rgba(255,255,255,.6)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
