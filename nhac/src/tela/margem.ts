import * as THREE from 'three';
import { deitado, laje, pintada } from './caminhos';
import { CANOS, FOLHAS_DAGUA, margemEm, POSTES, TABOAS } from './contorno';
import { bloco, Capim, type Medidas, type Pecas } from './ilha';
import { ruido, sorteador } from './ruido';

type Sorte = () => number;

/** Folhas largas em arco: samambaias, moitas e cipós. */
class Folhagem {
  private pos: number[] = [];
  private cor: number[] = [];
  constructor(private sorte: Sorte) {}

  folha(o: Medidas, rumo: number, comprida: number, larga: number, sobe: number, cai: number, tons: [string, string]) {
    const [pe, ponta] = tons.map((t) => new THREE.Color(t));
    const [cx, cz] = [Math.cos(rumo), Math.sin(rumo)];
    const partes = [0, 0.35, 0.72, 1].map((t) => {
      const meia = larga * Math.max(0, Math.sin(Math.PI * (0.12 + t * 0.88))) ** 0.8 * 0.5;
      const [x, y, z] = [o[0] + cx * comprida * t, o[1] + sobe * t - cai * t * t, o[2] + cz * comprida * t];
      return { x, y, z, meia, c: pe.clone().lerp(ponta, t) };
    });
    for (let n = 1; n < partes.length; n++) {
      const [a, b] = [partes[n - 1], partes[n]];
      for (const s of [-1, 1]) {
        // Meia folha mais clara e meia mais escura, dobradas na nervura.
        const luz = s * cx - cz * 0.4 > 0 ? 0.8 : 1.12;
        const p = (q: (typeof partes)[number], f: number) => [q.x - cz * q.meia * f * s, q.y - Math.abs(f) * q.meia * 0.35, q.z + cx * q.meia * f * s];
        for (const [v, q] of [[p(a, 0), a], [p(a, 1), a], [p(b, 1), b], [p(a, 0), a], [p(b, 1), b], [p(b, 0), b]] as const) {
          this.pos.push(...v);
          this.cor.push(q.c.r * luz, q.c.g * luz, q.c.b * luz);
        }
      }
    }
  }

  moita(x: number, y: number, z: number, t: number, claro = this.sorte()) {
    const s = this.sorte;
    const tons: [string, string][] = claro < 0.45
      ? [['#254f22', '#5c9434'], ['#2f5f26', '#79ab3a'], ['#1f4420', '#4c8232']]
      : [['#4d6d1c', '#b9c23f'], ['#5c7a20', '#d0cf4c'], ['#3f611c', '#94a934']];
    for (const [quantas, comprida, sobe] of [[7, 0.62, 0.2], [6, 0.48, 0.42], [4, 0.3, 0.52]]) {
      for (let n = 0; n < quantas; n++) {
        this.folha([x, y, z], (n / quantas) * Math.PI * 2 + s(), comprida * t * (0.8 + s() * 0.45), 0.2 * t, sobe * t * (0.8 + s() * 0.5), 0.34 * t, tons[Math.floor(s() * 3)]);
      }
    }
  }

  /** Cipó de folhinhas pendurado. */
  cipo(x: number, y: number, z: number, desce: number) {
    const s = this.sorte;
    for (let d = 0; d < desce; d += 0.075) {
      for (const lado of [-1, 1]) this.folha([x + Math.sin(d * 4) * 0.04, y - d, z], lado > 0 ? 0.6 + s() * 0.5 : 2 + s() * 0.5, 0.13, 0.075, 0, 0.09, ['#6c841f', '#d3cf45']);
    }
  }

  malha() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.cor, 3));
    const cima = new Float32Array(this.pos.length);
    for (let i = 1; i < cima.length; i += 3) cima[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(cima, 3));
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    // Folha vista por baixo recebe a mesma luz: nada de lado preto.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    const m = new THREE.Mesh(geo, material);
    m.receiveShadow = true;
    return m;
  }
}

/** Tronco ou raiz: tubo torto que afina de uma ponta à outra. */
function raiz(pontos: Medidas[], grosso: number, fino: number, cor: string): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  const partes = pontos.length * 5;
  const geo = new THREE.TubeGeometry(curva, partes, 1, 8);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= partes; i++) {
    const c = curva.getPointAt(i / partes);
    const r = (grosso + (fino - grosso) * (i / partes)) * (0.88 + ruido(i * 0.7, grosso * 50) * 0.28);
    for (let k = 0; k <= 8; k++) {
      const n = i * 9 + k;
      v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return pintada(geo, cor, 0.9);
}

function engrenagem({ metais }: Pecas, x: number, y: number, z: number, r: number, giro: Medidas) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro)).setPosition(x, y, z);
  const por = (g: THREE.BufferGeometry, cor: string) => metais.push(pintada(g.applyMatrix4(m), cor));
  por(new THREE.TorusGeometry(r * 0.78, r * 0.13, 6, 24).scale(1, 1, 1.3), '#a04c26');
  por(new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.36, 12).rotateX(Math.PI / 2), '#8a4425');
  for (let n = 0; n < 10; n++) {
    const a = (n / 10) * Math.PI * 2;
    por(new THREE.BoxGeometry(r * 0.24, r * 0.26, r * 0.3).translate(0, r, 0).rotateZ(a), '#a8522a');
    if (n % 2) por(new THREE.BoxGeometry(r * 0.12, r * 0.7, r * 0.14).translate(0, r * 0.4, 0).rotateZ(a), '#8a4425');
  }
}

/** Tudo que fica em volta da arena: mangue, sucata, canos com água caindo, e o que boia. */
export function criarMargem(pecas: Pecas) {
  const { pedras, metais, madeiras } = pecas;
  const grupo = new THREE.Group();
  const sorte = sorteador(77);
  const folhas = new Folhagem(sorte);
  const capim = new Capim(sorte);
  const x = (z: number, lado: number, fora = 0) => lado * (margemEm(z, lado) + fora);

  // Barranco escuro por baixo das folhas.
  const terra: number[] = [];
  for (const lado of [-1, 1]) {
    for (let z = -19; z < 24; z += 0.4) {
      const [a, b] = [margemEm(z, lado), margemEm(z + 0.4, lado)];
      const perfil: [number, number][] = [[0.05, -1], [0.1, -0.05], [0.4, 0.12], [30, 0.3]];
      for (let k = 1; k < perfil.length; k++) {
        const [[d0, y0], [d1, y1]] = [perfil[k - 1], perfil[k]];
        const q = [[lado * (a + d0), y0, z], [lado * (b + d0), y0, z + 0.4], [lado * (b + d1), y1, z + 0.4], [lado * (a + d1), y1, z]];
        for (const i of lado > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) terra.push(...q[i]);
      }
    }
  }
  const geoTerra = new THREE.BufferGeometry();
  geoTerra.setAttribute('position', new THREE.Float32BufferAttribute(terra, 3));
  geoTerra.computeVertexNormals();
  const barranco = new THREE.Mesh(geoTerra, new THREE.MeshLambertMaterial({ color: 0x2c4a1e }));
  barranco.receiveShadow = true;
  grupo.add(barranco);

  // Beirada: pedras com musgo, moitas e raízes que entram na água.
  for (const lado of [-1, 1]) {
    for (let z = -15; z < 13; z += 0.62 + sorte() * 0.3) {
      const r = 0.24 + sorte() * 0.26;
      pedras.push(bloco([r * 2.1, r * 1.5, r * 1.7], r * 0.42, ['#8a7b6c', '#75695d', '#968774'][Math.floor(sorte() * 3)],
        deitado(x(z, lado, 0.18 + sorte() * 0.15), -0.05, z, [0, sorte() * 3, (sorte() - 0.5) * 0.3]), { torto: 0.07, semente: z * 5, musgo: 0.55 }));
      folhas.moita(x(z + 0.3, lado, 0.12 + sorte() * 0.3), 0.2, z + 0.3, 0.7 + sorte() * 0.35);
      folhas.moita(x(z, lado, 0.8 + sorte() * 0.4), 0.35, z, 1 + sorte() * 0.5);
      if (z < -7) folhas.moita(x(z, lado, 2 + sorte()), 0.3, z, 1.4 + sorte() * 0.6);
    }
    for (const z of [-11.2, -6.6, -3.9, 0.2, 5.8, 8.6, 10.4]) {
      const b = x(z, lado);
      const s = 0.8 + sorte() * 0.5;
      madeiras.push(raiz([[b + lado * 1.3, 0.75 * s, z - 0.5], [b + lado * 0.6, 0.62 * s, z - 0.2], [b, 0.32 * s, z], [b - lado * 0.28 * s, -0.12, z + 0.16], [b - lado * 0.36 * s, -0.7, z + 0.22]], 0.17, 0.06, '#8a5f3c'));
      madeiras.push(raiz([[b + lado * 1.1, 0.5, z + 0.3], [b + lado * 0.35, 0.4 * s, z + 0.45], [b - lado * 0.05, 0.02, z + 0.62], [b - lado * 0.1, -0.7, z + 0.7]], 0.11, 0.05, '#79512f'));
    }
    // Árvores do fundo, com galhos sobre a água e cipós.
    for (const [z, t] of [[-9.4, 1], [-11.8, 1.25], [11.6, 1]]) {
      const b = x(z, lado, 0.75);
      madeiras.push(raiz([[b + lado * 0.2, -0.1, z], [b + lado * 0.1, 0.7 * t, z], [b - lado * 0.1, 1.35 * t, z - 0.1], [b - lado * 0.8 * t, 1.9 * t, z + 0.1], [b - lado * 1.5 * t, 2 * t, z + 0.2]], 0.3 * t, 0.08, '#8a5f3c'));
      for (let n = 0; n < 5; n++) folhas.moita(b - lado * (n * 0.36 - 0.5) * t, (1.75 + sorte() * 0.3) * t, z + (sorte() - 0.5) * 0.5, 0.95 * t, 0.8);
      for (let n = 0; n < 4; n++) folhas.cipo(b - lado * (0.2 + n * 0.38) * t, 1.9 * t, z + 0.3, 0.5 + sorte() * 0.6);
    }
  }

  // Sucata.
  engrenagem(pecas, x(-5.6, -1, 0.35), 0.42, -5.6, 0.62, [-0.35, 0.35, 0.2]);
  engrenagem(pecas, x(-5, -1, 0.15), 0.12, -4.95, 0.36, [-0.8, 0.2, 0.5]);
  engrenagem(pecas, x(-10.6, 1, -0.5), 0.35, -10.6, 0.72, [-0.25, -0.2, 0.1]);
  engrenagem(pecas, x(-10.9, 1, 0.35), 0.45, -10.9, 0.5, [-0.3, -0.4, 0.3]);

  // Boias: uma de cada lado, meio afundadas na beira.
  for (const [bx, bz] of [[x(2.5, -1, -0.1), 2.5], [x(0.6, 1, -0.05), 0.6]]) {
    metais.push(pintada(new THREE.SphereGeometry(0.3, 18, 12).translate(bx, -0.12, bz), '#ff5a35'));
    metais.push(pintada(new THREE.CylinderGeometry(0.305, 0.305, 0.07, 20).translate(bx, -0.1, bz), '#c07a55'));
    metais.push(pintada(new THREE.TorusGeometry(0.07, 0.02, 6, 12).translate(bx, 0.23, bz), '#80848c'));
  }

  // Postes de amarrar, com corda.
  for (const [px, pz] of POSTES) {
    const alto = 0.62 + sorte() * 0.2;
    madeiras.push(pintada(new THREE.CylinderGeometry(0.1, 0.12, alto + 0.8, 10).translate(px, (alto - 0.8) / 2, pz), '#8a5733', Math.PI / 2));
    madeiras.push(pintada(new THREE.CylinderGeometry(0.095, 0.1, 0.03, 10).translate(px, alto + 0.01, pz), '#d09a62'));
    for (const y of [0.3, 0.345, 0.39]) madeiras.push(pintada(new THREE.TorusGeometry(0.112, 0.024, 6, 14).rotateX(Math.PI / 2).translate(px, y, pz), '#cfae72'));
  }

  // Lanternas penduradas na beira, sem luz de verdade para não pesar.
  const vidro = new THREE.MeshBasicMaterial({ color: 0xffa62b });
  const brilhos: THREE.Sprite[] = [];
  const texturaDoBrilho = brilho();
  for (const [z, lado] of [[-7.9, -1], [-5.2, 1], [7.2, -1]]) {
    const lx = x(z, lado, 0.02);
    const y = 0.42;
    metais.push(pintada(new THREE.CylinderGeometry(0.2, 0.23, 0.12, 14).translate(lx, y - 0.24, z), '#a8522a'));
    metais.push(pintada(new THREE.CylinderGeometry(0.1, 0.22, 0.14, 14).translate(lx, y + 0.24, z), '#a8522a'));
    metais.push(pintada(new THREE.TorusGeometry(0.08, 0.018, 6, 12).translate(lx, y + 0.38, z), '#80848c'));
    for (let n = 0; n < 6; n++) {
      const a = (n / 6) * Math.PI * 2;
      metais.push(pintada(new THREE.CylinderGeometry(0.016, 0.016, 0.38, 5).translate(lx + Math.cos(a) * 0.185, y, z + Math.sin(a) * 0.185), '#8a4425'));
    }
    madeiras.push(pintada(new THREE.CylinderGeometry(0.15, 0.18, 0.9, 10).translate(lx, -0.27, z), '#7a4a2a', Math.PI / 2));
    const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 14), vidro);
    luz.position.set(lx, y, z);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDoBrilho, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.position.set(lx, y, z + 0.25);
    halo.renderOrder = 3;
    brilhos.push(halo);
    grupo.add(luz, halo);
  }

  // Canos enferrujados com água caindo.
  const queda = texturaDaQueda(sorte);
  const agua = new THREE.MeshBasicMaterial({ map: queda, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [cx, cz, y, lado] of CANOS) {
    const boca = cx + lado * 0.22;
    const deitar = (g: THREE.BufferGeometry, meio: number) => g.rotateZ(Math.PI / 2 - lado * 0.1).translate(meio, y + Math.abs(meio - boca) * 0.1, cz);
    metais.push(pintada(deitar(new THREE.CylinderGeometry(0.24, 0.24, 1.9, 16), boca + lado * 0.98), '#d9713c'));
    for (const d of [0.06, 0.85]) metais.push(pintada(deitar(new THREE.CylinderGeometry(0.3, 0.3, 0.13, 16), boca + lado * d), '#a04c26'));
    metais.push(pintada(deitar(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), boca - lado * 0.012), '#1a0c07'));
    const alto = y + 0.45;
    const jato = new THREE.Mesh(new THREE.PlaneGeometry(0.2, alto, 1, 6), agua);
    const p = jato.geometry.attributes.position;
    // Sai reto do cano e entorta para baixo.
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, 0.5 - p.getY(i) / alto);
      p.setX(i, p.getX(i) * (0.75 + t * 0.35) - lado * Math.sqrt(t) * 0.2);
    }
    jato.position.set(cx + lado * 0.2, y - 0.08 - alto / 2 + 0.05, cz + 0.02);
    jato.renderOrder = 2;
    grupo.add(jato);
  }

  // Barco velho encostado na direita.
  {
    const [bx, bz] = [x(5.1, 1, 0.25), 5.1];
    const m = deitado(bx, -0.1, bz, [0.08, 0.42, -0.14]);
    const v = new THREE.Vector3();
    const casco: number[] = [];
    const cor: number[] = [];
    const lados = 20;
    const anel = (r: number, y: number) => Array.from({ length: lados }, (_, n) => {
      const a = (n / lados) * Math.PI * 2;
      v.set(Math.sin(a) * 0.5 * r * (1 - 0.25 * Math.cos(a) ** 4), y + Math.cos(a) ** 4 * 0.12, Math.cos(a) * 1.05 * r);
      m(v);
      return v.toArray();
    });
    const aneis: [number[][], string][] = [[anel(0.7, -0.3), '#6b4229'], [anel(1, 0.3), '#8a5733'], [anel(1.06, 0.34), '#b06a40'], [anel(0.9, 0.34), '#b98055'], [anel(0.62, 0), '#5a3a24']];
    const c = new THREE.Color();
    const tri = (a: number[], b: number[], d: number[], tom: string) => {
      casco.push(...a, ...b, ...d);
      c.set(tom);
      for (let i = 0; i < 3; i++) cor.push(c.r, c.g, c.b);
    };
    for (let n = 0; n < lados; n++) {
      const o = (n + 1) % lados;
      for (let k = 1; k < aneis.length; k++) {
        const [a, b] = [aneis[k - 1][0], aneis[k][0]];
        tri(a[n], a[o], b[o], aneis[k][1]);
        tri(a[n], b[o], b[n], aneis[k][1]);
      }
      const f = aneis[4][0];
      tri(f[0], f[n], f[o], '#4c301e');
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(casco, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    geo.computeVertexNormals();
    const barco = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    barco.castShadow = barco.receiveShadow = true;
    grupo.add(barco);
    for (const d of [-0.35, 0.3]) madeiras.push(bloco([0.86, 0.05, 0.2], 0.012, '#a5673c', (q) => { q.y += 0.2; q.z += d; m(q); }));
  }

  // Taboas na água.
  for (const [tx, tz] of TABOAS) {
    for (let n = 0; n < 8; n++) {
      const claro = n % 2;
      capim.folha(tx + (sorte() - 0.5) * 0.22, -0.7, tz + (sorte() - 0.5) * 0.12, 1.05 + sorte() * 0.5, 0.075, sorte() * 6.3, 0.08 + sorte() * 0.25, claro ? '#3e6420' : '#2a481a', claro ? '#9db13c' : '#64832c');
    }
    for (let n = 0; n < 3; n++) {
      const [px, pz, h] = [tx + (n - 1) * 0.1, tz + (sorte() - 0.5) * 0.08, 0.42 + sorte() * 0.25];
      capim.folha(px, -0.6, pz, h + 0.7, 0.03, 0, 0, '#4d6a24', '#8a9a3a');
      madeiras.push(pintada(new THREE.CapsuleGeometry(0.036, 0.15, 3, 8).translate(px, h, pz), '#9a5a2c', Math.PI / 2));
    }
  }

  // O que boia sobe e desce com a maré.
  const boiando = new THREE.Group();
  const petalas: THREE.BufferGeometry[] = [];
  FOLHAS_DAGUA.forEach(([fx, fz, r], n) => {
    const giro = sorte() * 6;
    petalas.push(pintada(new THREE.CylinderGeometry(r, r * 0.94, 0.03, 22, 1, false, giro, Math.PI * 1.86).translate(fx, 0.02, fz), '#5f8a2c'));
    petalas.push(pintada(new THREE.CircleGeometry(r * 0.88, 22, giro, Math.PI * 1.86).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - giro * 2).translate(fx, 0.0365, fz), '#86ad3a'));
    if (n % 3 !== 1) return;
    for (const [quantas, longe, sobe, cor] of [[8, 0.12, 0.07, '#f0808a'], [6, 0.075, 0.12, '#f7a9a8'], [4, 0.03, 0.14, '#fbd0bf']] as const) {
      for (let k = 0; k < quantas; k++) {
        const a = (k / quantas) * Math.PI * 2 + longe * 9;
        petalas.push(pintada(new THREE.ConeGeometry(0.035, 0.13, 4).scale(1, 1, 0.5).rotateX(-0.9 + sobe * 4).rotateY(Math.PI / 2 - a).translate(fx + Math.cos(a) * longe * 0.8, 0.05 + sobe * 0.7, fz + Math.sin(a) * longe * 0.8), cor));
      }
    }
  });
  for (const [z, lado] of [[8.2, 1], [-1, -1]]) pedras.push(laje(x(z, lado, -0.25), -0.16, z, 0.26, sorte, 0.3));
  grupo.add(boiando, folhas.malha(), capim.malha());

  return {
    grupo,
    boiando,
    petalas,
    animar(tempo: number, altura: number) {
      boiando.position.y = altura + Math.sin(tempo * 1.4) * 0.012;
      queda.offset.y = (tempo * 1.5) % 1;
      brilhos.forEach((b, i) => b.scale.setScalar(1.25 * (1 + Math.sin(tempo * 5 + i * 2) * 0.06 + Math.sin(tempo * 11.3 + i) * 0.04)));
    },
  };
}

function texturaDaQueda(sorte: Sorte) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(120,214,214,.6)';
  g.fillRect(4, 0, 24, 128);
  for (let n = 0; n < 26; n++) {
    const [x, y, h] = [5 + sorte() * 20, sorte() * 128, 20 + sorte() * 50];
    g.fillStyle = n % 3 ? 'rgba(235,255,252,.65)' : 'rgba(60,160,170,.5)';
    // Repete embaixo para não ter emenda.
    for (const d of [0, -128]) g.fillRect(x, y + d, 1.5 + sorte() * 2.5, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function brilho() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,170,60,.45)');
  d.addColorStop(0.35, 'rgba(255,140,40,.2)');
  d.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
