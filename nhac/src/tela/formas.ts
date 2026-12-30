import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Vetor = [number, number, number];

/** Material fosco. É o único usado nos bonecos e no chão. */
export function tinta(cor: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.95, ...extra });
}

function peca(geo: THREE.BufferGeometry, mat: THREE.Material, pos: Vetor): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function esfera(mat: THREE.Material, raio: number, pos: Vetor, escala: Vetor = [1, 1, 1], lados = raio < 0.15 ? 9 : 16) {
  const m = peca(new THREE.SphereGeometry(raio, lados, Math.round(lados * 0.69)), mat, pos);
  m.scale.set(...escala);
  // Peça pequena quase não faz sombra, e cada sombra é um desenho a mais para o celular.
  m.castShadow = raio >= 0.18;
  return m;
}

export function caixa(mat: THREE.Material, medidas: Vetor, pos: Vetor) {
  return peca(new THREE.BoxGeometry(...medidas), mat, pos);
}

export function capsula(mat: THREE.Material, raio: number, comprimento: number, pos: Vetor) {
  return peca(new THREE.CapsuleGeometry(raio, comprimento, 6, 16), mat, pos);
}

export function disco(mat: THREE.Material, raio: number, altura: number, pos: Vetor, lados = raio < 0.5 ? 18 : 40) {
  return peca(new THREE.CylinderGeometry(raio, raio, altura, lados), mat, pos);
}

/** Disco de beirada redonda: o contorno dele não abre nas quinas. */
export function moeda(mat: THREE.Material, raio: number, altura: number, pos: Vetor, lados = 28, quina = 0.35) {
  const [h, q] = [altura / 2, altura * quina];
  const perfil = [[0, -h], [raio - q, -h], [raio - q * 0.3, -h + q * 0.3], [raio, -h + q], [raio, h - q], [raio - q * 0.3, h - q * 0.3], [raio - q, h], [0, h]];
  return peca(new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), lados), mat, pos);
}

export function argola(mat: THREE.Material, raio: number, grossura: number, pos: Vetor) {
  const m = peca(new THREE.TorusGeometry(raio, grossura, 7, 24), mat, pos);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Caixa de quinas arredondadas. */
export function bloco(mat: THREE.Material, medidas: Vetor, pos: Vetor, raio = 0.05, giro: Vetor = [0, 0, 0]) {
  const m = peca(new RoundedBoxGeometry(...medidas, 2, Math.min(raio, ...medidas.map((v) => v / 2 - 0.001))), mat, pos);
  m.rotation.set(...giro);
  return m;
}

export function espinho(mat: THREE.Material, raio: number, altura: number, pos: Vetor, giro: Vetor = [0, 0, 0], achatado = 1, lados = 7) {
  const m = peca(new THREE.ConeGeometry(raio, altura, lados), mat, pos);
  m.rotation.set(...giro);
  m.scale.x = achatado;
  return m;
}

/** Casca de esfera: boné, touca, pálpebra, capacete. abertura vai de 0 a 1, a esfera inteira. */
export function casca(mat: THREE.Material, raio: number, pos: Vetor, abertura: number, giro: Vetor = [0, 0, 0], escala: Vetor = [1, 1, 1]) {
  const g = new THREE.SphereGeometry(raio, 16, 8, 0, Math.PI * 2, 0, Math.PI * abertura);
  const m = peca(g, mat, pos);
  m.rotation.set(...giro);
  m.scale.set(...escala);
  return m;
}

/** Põe um conjunto montado em volta do 0 no lugar dele, sem criar grupo: cada grupo é um desenho a mais. */
export function encaixe<T extends THREE.Object3D>(pecas: T[], pos: Vetor, giro: Vetor = [0, 0, 0]): T[] {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro, 'YXZ')).setPosition(...pos);
  for (const p of pecas) p.applyMatrix4(m);
  return pecas;
}

/** Tampa de esfera virada para a frente. angulo é a metade da abertura, e cima e lado giram a tampa por cima da mesma bola. */
export function calota(mat: THREE.Material, raio: number, angulo: number, cima = 0, lado = 0, lados = 20) {
  const m = peca(new THREE.SphereGeometry(raio, lados, angulo > 1 ? 6 : 3, 0, Math.PI * 2, 0, angulo).rotateX(-Math.PI / 2), mat, [0, 0, 0]);
  m.rotation.set(cima, lado, 0, 'YXZ');
  m.castShadow = false;
  return m;
}

/** Uma mancha pintada em cima de uma bola achatada, sem nada saltado. tamanho é a metade da abertura. */
export function mancha(mat: THREE.Material, meio: Vetor, medidas: Vetor, tamanho: number, cima: number, lado: number, folga = 1.012) {
  const m = calota(mat, folga, tamanho, cima, lado, 14);
  m.updateMatrix();
  m.geometry.applyMatrix4(m.matrix);
  m.rotation.set(0, 0, 0);
  m.position.set(...meio);
  m.scale.set(...medidas);
  return miudo(m);
}

/** Pedaço de argola deitada, com o meio virado para a frente. altura deixa a tira mais larga que grossa. */
export function arco(mat: THREE.Material, raio: number, grossura: number, abertura: number, altura = 1, lados = 24) {
  const g = new THREE.TorusGeometry(raio, grossura, 8, lados, abertura).rotateZ(Math.PI / 2 - abertura / 2).scale(1, 1, altura).rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return peca(g, mat, [0, 0, 0]);
}

/**
 * Um olho em cúpula, virado para a frente: branco, íris, pupila e brilhos deitados na mesma bola,
 * sem nada saltado. raio é o da boca da cúpula, no plano do 0. fechado é a pálpebra do mesmo tamanho.
 */
export function olhoDeCupula(raio: number, { iris, pele, cima = 0, lado = 0 }: { iris: number; pele: THREE.Material; cima?: number; lado?: number }) {
  const abre = 1.12;
  const bola = raio / Math.sin(abre);
  const fundo = bola * Math.cos(abre);
  const [branco, cor, preto, luz] = [0xfffaf0, iris, 0x0f0b10, 0xffffff].map((c) => tinta(c));
  const aberto = [
    calota(branco, bola, abre),
    calota(cor, bola * 1.015, 0.66, cima, lado),
    calota(preto, bola * 1.03, 0.42, cima, lado),
    calota(luz, bola * 1.045, 0.17, cima + 0.33, lado - 0.27, 12),
    calota(luz, bola * 1.045, 0.08, cima - 0.28, lado + 0.24, 10),
  ];
  const cilio = arco(preto, bola * 1.05, raio * 0.09, 1.5, 1, 14);
  cilio.rotation.x = -0.28;
  const fechado = [calota(pele, bola * 1.05, abre), cilio];
  for (const p of [...aberto, ...fechado]) {
    p.position.z += fundo;
    miudo(p);
  }
  return { aberto, fechado };
}

/** Corte de uma roupa: de t, 0 embaixo e 1 em cima, para a altura e as medidas dos lados e da frente. */
export type Corte = (t: number) => [y: number, lado: number, frente: number];

/**
 * Pano que segue o corte, de um ângulo a outro (0 é bem na frente). Camisa e lapela usam o mesmo
 * corte do paletó com um fio de folga, e por isso encostam sem atravessar.
 */
export function veste(mat: THREE.Material, corte: Corte, de: number, ate: number, angulos: (t: number) => [number, number], folga = 0, lados = 16, fatias = 10) {
  const pos: number[] = [];
  const indice: number[] = [];
  for (let i = 0; i <= fatias; i++) {
    const t = de + (ate - de) * (i / fatias);
    const [y, x, z] = corte(t);
    // Da barra até em cima, t recomeça do 0 para o recorte.
    const [a0, a1] = angulos(i / fatias);
    for (let j = 0; j <= lados; j++) {
      const a = a0 + (a1 - a0) * (j / lados);
      pos.push(Math.sin(a) * (x + folga), y, -Math.cos(a) * (z + folga));
      if (i < fatias && j < lados) {
        const k = i * (lados + 1) + j;
        indice.push(k, k + lados + 1, k + 1, k + 1, k + lados + 1, k + lados + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indice);
  geo.computeVertexNormals();
  return peca(geo, mat, [0, 0, 0]);
}

/** Chapinha com o desenho que quiser e a quina toda arredondada: lente, crachá, emblema. */
export function lamina(mat: THREE.Material, forma: THREE.Shape, fundo: number, quina: number, espelhada = false) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: fundo, bevelThickness: quina, bevelSize: quina, bevelOffset: -quina, bevelSegments: 2, curveSegments: 5 });
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const lisa = mergeVertices(g.translate(0, 0, -fundo / 2), 1e-4);
  if (espelhada) {
    // Virada no espelho, os triângulos ficam do avesso.
    lisa.scale(-1, 1, 1);
    lisa.setIndex([...lisa.index!.array].reverse());
  }
  lisa.computeVertexNormals();
  return peca(lisa, mat, [0, 0, 0]);
}

/** Peça pequena demais para ter contorno. */
export function miudo<T extends THREE.Object3D>(m: T): T {
  m.userData.miudo = true;
  return m;
}

/** Um ponto do caminho: x, y, z e o raio para os lados e para cima (ou para a frente, se o caminho subir). */
export type Estacao = [number, number, number, number, number?];

/**
 * Forma roliça que segue um caminho mudando de grossura, com pontas redondas.
 * Serve para focinho, barriga, braço, pescoço, bico e rabo.
 */
export function rolo(mat: THREE.Material, estacoes: Estacao[], { lados = 12, passos = 3, ponta = 0.7, apoio }: { lados?: number; passos?: number; ponta?: number; apoio?: Vetor } = {}) {
  const pontos = estacoes.map((e) => [e[0], e[1], e[2], e[3], e[4] ?? e[3]]);
  const n = pontos.length;
  const mistura = (i: number, t: number, k: number) => {
    const [a, b, c, d] = [pontos[Math.max(0, i - 1)][k], pontos[i][k], pontos[Math.min(n - 1, i + 1)][k], pontos[Math.min(n - 1, i + 2)][k]];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  };
  const aneis: { c: THREE.Vector3; rx: number; ry: number }[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < passos; s++) {
      const [x, y, z, rx, ry] = [0, 1, 2, 3, 4].map((k) => mistura(i, s / passos, k));
      aneis.push({ c: new THREE.Vector3(x, y, z), rx: Math.max(0.004, rx), ry: Math.max(0.004, ry) });
    }
  }
  const fim = pontos[n - 1];
  aneis.push({ c: new THREE.Vector3(fim[0], fim[1], fim[2]), rx: fim[3], ry: fim[4] });
  // Pontas redondas.
  const tampar = (ultimo: (typeof aneis)[0], vizinho: (typeof aneis)[0]) => {
    const fora = ultimo.c.clone().sub(vizinho.c).normalize();
    const r = Math.min(ultimo.rx, ultimo.ry) * ponta;
    return [0.35, 0.7, 0.93, 1].map((t) => {
      const e = Math.max(0.02, Math.sqrt(1 - t * t));
      return { c: ultimo.c.clone().addScaledVector(fora, r * t), rx: ultimo.rx * e, ry: ultimo.ry * e };
    });
  };
  const todos = [...tampar(aneis[0], aneis[1]).reverse(), ...aneis, ...tampar(aneis.at(-1)!, aneis.at(-2)!)];
  const geral = todos.at(-1)!.c.clone().sub(todos[0].c).normalize();
  // apoio é a direção que o caminho nunca toma. Quem dobra de deitado para em pé precisa dela para não torcer.
  const cima = apoio ? new THREE.Vector3(...apoio) : Math.abs(geral.y) > 0.75 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const pos: number[] = [];
  todos.forEach(({ c, rx, ry }, i) => {
    const t = todos[Math.min(todos.length - 1, i + 1)].c.clone().sub(todos[Math.max(0, i - 1)].c).normalize();
    const r = cima.clone().cross(t).normalize();
    const u = t.clone().cross(r);
    for (let j = 0; j < lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      const p = c.clone().addScaledVector(r, Math.cos(a) * rx).addScaledVector(u, Math.sin(a) * ry);
      pos.push(p.x, p.y, p.z);
    }
  });
  const indice: number[] = [];
  for (let i = 0; i < todos.length - 1; i++) {
    for (let j = 0; j < lados; j++) {
      const k = (j + 1) % lados;
      const [a, b, c, d] = [i * lados + j, i * lados + k, (i + 1) * lados + j, (i + 1) * lados + k];
      indice.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indice);
  geo.computeVertexNormals();
  return peca(geo, mat, [0, 0, 0]);
}

/** Dois olhos vivos: globo, íris, pupila, reflexo e, se pedir, pálpebra. */
export function olhos(
  { x, y, z, raio, iris = 0x3a2a18, globo = 0xfffaf0, brilho = 0, palpebra, bravo = 0 }:
  { x: number; y: number; z: number; raio: number; iris?: number; globo?: number; brilho?: number; palpebra?: THREE.Material; bravo?: number },
): THREE.Mesh[] {
  const [cor, preto, luz] = [iris, 0x0f0b10, 0xffffff].map((c) => tinta(c));
  const branco = tinta(globo, brilho ? { emissive: globo, emissiveIntensity: brilho } : {});
  return [-1, 1].flatMap((lado) => {
    // Olha para a frente e um pouco para cima, porque a câmera vê de cima.
    const na = (f: number, r: number, m: THREE.Material, dx = 0, dy = 0) =>
      esfera(m, raio * r, [lado * x + raio * (dx - lado * 0.08 * f), y + raio * (0.5 * f + dy), z - raio * 0.72 * f]);
    const pecas = [esfera(branco, raio, [lado * x, y, z]), ...[na(0.6, 0.62, cor), na(0.86, 0.4, preto), na(1.12, 0.17, luz, 0.2, 0.2)].map(miudo)];
    if (palpebra) pecas.push(casca(palpebra, raio * 1.14, [lado * x, y, z], 0.42, [0.75 - bravo * 0.5, 0, lado * -bravo * 0.6]));
    return pecas;
  });
}
